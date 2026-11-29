package com.example.ui

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.Announcement
import com.example.data.AppConfig
import com.example.data.ArenoraFirestoreRepository
import com.example.data.AuditLog
import com.example.data.DepositRequest
import com.example.data.GameEntry
import com.example.data.GameRound
import com.example.data.PromoCode
import com.example.data.Referral
import com.example.data.ReferralReward
import com.example.data.ReferralSettings
import com.example.data.SupportTicket
import com.example.data.Tournament
import com.example.data.TournamentRegistration
import com.example.data.UserProfile
import com.example.data.WalletTransaction
import com.example.data.WithdrawalRequest
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

enum class MainTab(val label: String) {
    HOME("Home"),
    PLAY("Play"),
    WALLET("Wallet"),
    SUPPORT("Support"),
    PROFILE("Profile"),
    ADMIN("Admin")
}

enum class GameModeTab(val label: String) {
    FREE_FIRE("Free Fire"),
    BIG_SMALL("Big / Small"),
    COLOR_PREDICTION("Color Win"),
    NUMBER_DRAW("Gali / Disawar")
}

enum class WalletModeTab(val label: String) {
    DEPOSIT("Deposit"),
    WITHDRAW("Withdraw"),
    PASSBOOK("Passbook")
}

data class ToastBanner(
    val id: Long = System.currentTimeMillis(),
    val message: String,
    val isError: Boolean = false
)

sealed interface UiState<out T> {
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String) : UiState<Nothing>
}

private fun <T> Flow<T>.toUiStateFlow(
    scope: kotlinx.coroutines.CoroutineScope,
    tag: String,
    errorMsg: String
): StateFlow<UiState<T>> =
    this.map<T, UiState<T>> { UiState.Success(it) }
        .catch { error ->
            val firestoreError = generateSequence(error) { it.cause }
                .filterIsInstance<FirebaseFirestoreException>()
                .firstOrNull()
            if (firestoreError == null && error is CancellationException) throw error
            val root = firestoreError ?: error
            Log.w("ArenoraVM", "$tag stream error: ${root.message}", root)
            emit(UiState.Error(root.localizedMessage ?: errorMsg))
        }
        .stateIn(
            scope = scope,
            started = SharingStarted.WhileSubscribed(5000L),
            initialValue = UiState.Loading
        )

private fun <T> Flow<List<T>>.toSafeListStateFlow(
    scope: kotlinx.coroutines.CoroutineScope,
    tag: String
): StateFlow<List<T>> =
    this.catch { error ->
        val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
        if (firestoreError == null && error is CancellationException) throw error
        val root = firestoreError ?: error
        Log.w("ArenoraVM", "$tag list stream error: ${root.message}", root)
        emit(emptyList())
    }.stateIn(
        scope = scope,
        started = SharingStarted.WhileSubscribed(5000L),
        initialValue = emptyList()
    )

@OptIn(ExperimentalCoroutinesApi::class)
class ArenoraViewModel(
    private val repository: ArenoraFirestoreRepository,
    val currentUserId: String,
    val currentUserEmail: String
) : ViewModel() {

    private val _currentTab = MutableStateFlow(MainTab.HOME)
    val currentTab: StateFlow<MainTab> = _currentTab.asStateFlow()

    private val _selectedGameMode = MutableStateFlow(GameModeTab.FREE_FIRE)
    val selectedGameMode: StateFlow<GameModeTab> = _selectedGameMode.asStateFlow()

    private val _selectedWalletMode = MutableStateFlow(WalletModeTab.DEPOSIT)
    val selectedWalletMode: StateFlow<WalletModeTab> = _selectedWalletMode.asStateFlow()

    private val _toast = MutableStateFlow<ToastBanner?>(null)
    val toast: StateFlow<ToastBanner?> = _toast.asStateFlow()

    private val _isBusy = MutableStateFlow(false)
    val isBusy: StateFlow<Boolean> = _isBusy.asStateFlow()

    private var lastAutoSettleCallMs: Long = 0L

    // Core User & Config Real-Time Streams
    val userProfileState: StateFlow<UiState<UserProfile?>> =
        repository.observeUserProfile(currentUserId)
            .toUiStateFlow(viewModelScope, "userProfile", "Failed to load profile")

    val appConfig: StateFlow<AppConfig?> =
        repository.observeAppConfig()
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                emit(null)
            }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), null)

    val announcements: StateFlow<List<Announcement>> =
        repository.observeAnnouncements().toSafeListStateFlow(viewModelScope, "announcements")

    val promoCodes: StateFlow<List<PromoCode>> =
        repository.observePromoCodes()
            .map { list -> list.sortedByDescending { it.createdAt?.seconds ?: 0L } }
            .toSafeListStateFlow(viewModelScope, "promoCodes")

    val tournaments: StateFlow<List<Tournament>> =
        repository.observeTournaments().toSafeListStateFlow(viewModelScope, "tournaments")

    val userRegistrations: StateFlow<List<TournamentRegistration>> =
        repository.observeUserRegistrations(currentUserId).toSafeListStateFlow(viewModelScope, "userRegs")

    val userDeposits: StateFlow<List<DepositRequest>> =
        repository.observeUserDeposits(currentUserId)
            .map { list -> list.sortedByDescending { it.createdAt?.seconds ?: 0L } }
            .toSafeListStateFlow(viewModelScope, "userDeposits")

    val userWithdrawals: StateFlow<List<WithdrawalRequest>> =
        repository.observeUserWithdrawals(currentUserId)
            .map { list -> list.sortedByDescending { it.createdAt?.seconds ?: 0L } }
            .toSafeListStateFlow(viewModelScope, "userWithdrawals")

    val userTransactions: StateFlow<List<WalletTransaction>> =
        repository.observeUserTransactions(currentUserId)
            .map { list -> list.sortedByDescending { it.createdAt?.seconds ?: 0L } }
            .toSafeListStateFlow(viewModelScope, "userTransactions")

    val gameRounds: StateFlow<List<GameRound>> =
        repository.observeGameRounds().toSafeListStateFlow(viewModelScope, "gameRounds")

    val userGameEntries: StateFlow<List<GameEntry>> =
        repository.observeUserGameEntries(currentUserId)
            .map { list -> list.sortedByDescending { it.createdAt?.seconds ?: 0L } }
            .toSafeListStateFlow(viewModelScope, "userGameEntries")

    val userTickets: StateFlow<List<SupportTicket>> =
        repository.observeUserTickets(currentUserId)
            .map { list -> list.sortedByDescending { it.createdAt?.seconds ?: 0L } }
            .toSafeListStateFlow(viewModelScope, "userTickets")

    // Strict exclusive Admin Authorization matching firestore.rules isAdmin()
    private val isExclusiveAdminEmail: Boolean =
        currentUserEmail.equals("arenorabet@gmail.com", ignoreCase = true)

    val isAdmin: StateFlow<Boolean> = MutableStateFlow(isExclusiveAdminEmail).asStateFlow()

    // Admin Streams — subscribed ONLY when isAdmin == true
    val allUsers: StateFlow<List<UserProfile>> = isAdmin
        .flatMapLatest { admin -> if (admin) repository.observeAllUsers() else flowOf(emptyList()) }
        .toSafeListStateFlow(viewModelScope, "adminUsers")

    val allDeposits: StateFlow<List<DepositRequest>> = isAdmin
        .flatMapLatest { admin -> if (admin) repository.observeAllDeposits() else flowOf(emptyList()) }
        .map { list -> list.sortedByDescending { it.createdAt?.seconds ?: 0L } }
        .toSafeListStateFlow(viewModelScope, "adminDeposits")

    val allWithdrawals: StateFlow<List<WithdrawalRequest>> = isAdmin
        .flatMapLatest { admin -> if (admin) repository.observeAllWithdrawals() else flowOf(emptyList()) }
        .map { list -> list.sortedByDescending { it.createdAt?.seconds ?: 0L } }
        .toSafeListStateFlow(viewModelScope, "adminWithdrawals")

    val allRegistrations: StateFlow<List<TournamentRegistration>> = isAdmin
        .flatMapLatest { admin -> if (admin) repository.observeAllRegistrations() else flowOf(emptyList()) }
        .toSafeListStateFlow(viewModelScope, "adminRegs")

    val allGameEntries: StateFlow<List<GameEntry>> = isAdmin
        .flatMapLatest { admin -> if (admin) repository.observeAllGameEntries() else flowOf(emptyList()) }
        .toSafeListStateFlow(viewModelScope, "adminGameEntries")

    val allTickets: StateFlow<List<SupportTicket>> = isAdmin
        .flatMapLatest { admin -> if (admin) repository.observeAllTickets() else flowOf(emptyList()) }
        .map { list -> list.sortedByDescending { it.createdAt?.seconds ?: 0L } }
        .toSafeListStateFlow(viewModelScope, "adminTickets")

    val auditLogs: StateFlow<List<AuditLog>> = isAdmin
        .flatMapLatest { admin -> if (admin) repository.observeAuditLogs() else flowOf(emptyList()) }
        .toSafeListStateFlow(viewModelScope, "adminAuditLogs")

    // Referral Real-Time Streams
    val referralSettings: StateFlow<ReferralSettings?> =
        repository.observeReferralSettings()
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                emit(null)
            }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), null)

    val userReferrals: StateFlow<List<Referral>> =
        repository.observeUserReferrals(currentUserId)
            .map { list -> list.sortedByDescending { it.createdAt?.seconds ?: 0L } }
            .toSafeListStateFlow(viewModelScope, "userReferrals")

    val userReferralRewards: StateFlow<List<ReferralReward>> =
        repository.observeUserReferralRewards(currentUserId)
            .map { list -> list.sortedByDescending { it.createdAt?.seconds ?: 0L } }
            .toSafeListStateFlow(viewModelScope, "userReferralRewards")

    val allReferrals: StateFlow<List<Referral>> = isAdmin
        .flatMapLatest { admin -> if (admin) repository.observeAllReferrals() else flowOf(emptyList()) }
        .map { list -> list.sortedByDescending { it.createdAt?.seconds ?: 0L } }
        .toSafeListStateFlow(viewModelScope, "adminReferrals")

    val allReferralRewards: StateFlow<List<ReferralReward>> = isAdmin
        .flatMapLatest { admin -> if (admin) repository.observeAllReferralRewards() else flowOf(emptyList()) }
        .map { list -> list.sortedByDescending { it.createdAt?.seconds ?: 0L } }
        .toSafeListStateFlow(viewModelScope, "adminReferralRewards")

    init {
        viewModelScope.launch {
            runCatching { repository.ensureLiveGameRounds() }
        }
    }

    fun ensureLiveRounds() {
        val cfg = appConfig.value
        viewModelScope.launch {
            runCatching {
                repository.ensureLiveGameRounds(
                    bigSmallEnabled = cfg?.bigSmallEnabled ?: true,
                    colorPredictionEnabled = cfg?.colorPredictionEnabled ?: true,
                    numberDrawEnabled = cfg?.numberDrawEnabled ?: true
                )
            }
        }
    }

    fun triggerAutoSettleExpired() {
        val now = System.currentTimeMillis()
        if (now - lastAutoSettleCallMs < 4_500L) return
        lastAutoSettleCallMs = now
        viewModelScope.launch {
            runCatching { repository.triggerSettleExpiredGameRounds() }
            val cfg = appConfig.value
            runCatching {
                repository.ensureLiveGameRounds(
                    bigSmallEnabled = cfg?.bigSmallEnabled ?: true,
                    colorPredictionEnabled = cfg?.colorPredictionEnabled ?: true,
                    numberDrawEnabled = cfg?.numberDrawEnabled ?: true
                )
            }
        }
    }

    // --- Navigation & Toast ---

    fun selectTab(tab: MainTab) {
        if (tab == MainTab.ADMIN && !isAdmin.value) return
        _currentTab.value = tab
    }

    fun openGameMode(mode: GameModeTab) {
        _selectedGameMode.value = mode
        _currentTab.value = MainTab.PLAY
    }

    fun openWalletMode(mode: WalletModeTab) {
        _selectedWalletMode.value = mode
        _currentTab.value = MainTab.WALLET
    }

    fun showToast(message: String, isError: Boolean = false) {
        val banner = ToastBanner(message = message, isError = isError)
        _toast.value = banner
        viewModelScope.launch {
            delay(3600)
            if (_toast.value?.id == banner.id) {
                _toast.value = null
            }
        }
    }

    fun dismissToast() {
        _toast.value = null
    }

    private fun runMutation(successMessage: String, block: suspend () -> Result<Unit>) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            try {
                val res = block()
                res.onSuccess {
                    if (successMessage.isNotBlank()) showToast(successMessage, isError = false)
                }.onFailure { err ->
                    showToast(err.localizedMessage ?: "Operation failed", isError = true)
                }
            } finally {
                _isBusy.value = false
            }
        }
    }

    // --- User Actions ---

    fun completeOnboarding(
        name: String,
        phone: String,
        referredBy: String,
        ageAndStateDeclared: Boolean,
        tcAccepted: Boolean
    ) {
        runMutation("Welcome to Arenora! Wallet ready.") {
            repository.createUserProfile(name, phone, referredBy, ageAndStateDeclared, tcAccepted)
        }
    }

    fun updateProfileDetails(
        name: String,
        phone: String,
        savedUpiId: String,
        savedBankAccount: String,
        savedBankIfsc: String
    ) {
        runMutation("Profile & payout details updated.") {
            repository.updateProfileDetails(name, phone, savedUpiId, savedBankAccount, savedBankIfsc)
        }
    }

    fun joinTournament(tournamentId: String, ign: String, gameUid: String) {
        runMutation("Joined tournament! Room details unlock before start.") {
            repository.joinTournament(tournamentId, ign, gameUid)
        }
    }

    fun placeGameEntry(roundId: String, selection: String, stake: Double) {
        runMutation("Entry placed on $selection!") {
            repository.placeGameEntry(roundId, selection, stake)
        }
    }

    suspend fun validatePromoCode(code: String, depositAmount: Double) =
        repository.validatePromoCode(code, depositAmount)

    fun submitDeposit(
        amount: Double,
        utrNumber: String,
        upiIdUsed: String,
        screenshotBase64: String,
        userName: String,
        minDep: Double,
        maxDep: Double,
        paymentMethod: String = "UPI",
        cryptoNetwork: String = "",
        cryptoAmount: String = "",
        promoCode: String = ""
    ) {
        val label = if (paymentMethod == "CRYPTO") {
            "Crypto deposit submitted! Pending Admin TxHash verification."
        } else {
            "Deposit submitted! Pending Admin UTR verification."
        }
        runMutation(label) {
            repository.submitDepositRequest(
                amount = amount,
                utrNumber = utrNumber,
                upiIdUsed = upiIdUsed,
                screenshotBase64 = screenshotBase64,
                userName = userName,
                minDep = minDep,
                maxDep = maxDep,
                paymentMethod = paymentMethod,
                cryptoNetwork = cryptoNetwork,
                cryptoAmount = cryptoAmount,
                promoCode = promoCode
            )
        }
    }

    fun submitWithdrawal(
        grossAmount: Double,
        payoutMethod: String,
        upiId: String,
        bankAccount: String,
        bankIfsc: String,
        minWithdraw: Double,
        maxWithdraw: Double,
        cryptoNetwork: String = "",
        cryptoAddress: String = ""
    ) {
        runMutation("Withdrawal submitted! Pending manual payout.") {
            repository.submitWithdrawalRequest(
                grossAmount = grossAmount,
                payoutMethod = payoutMethod,
                upiId = upiId,
                bankAccount = bankAccount,
                bankIfsc = bankIfsc,
                minWithdraw = minWithdraw,
                maxWithdraw = maxWithdraw,
                cryptoNetwork = cryptoNetwork,
                cryptoAddress = cryptoAddress
            )
        }
    }

    fun createSupportTicket(
        userName: String,
        category: String,
        referenceId: String,
        subject: String,
        message: String
    ) {
        runMutation("Support ticket raised.") {
            repository.createSupportTicket(userName, category, referenceId, subject, message)
        }
    }

    // --- Admin Actions ---

    fun adminSaveAppConfig(
        activeUpiId: String,
        merchantName: String,
        qrBase64: String,
        minDep: Double,
        maxDep: Double,
        minWd: Double,
        maxWd: Double,
        bigSmallEnabled: Boolean,
        colorPredictionEnabled: Boolean = true,
        numberDrawEnabled: Boolean,
        dailyBetLimit: Double,
        cryptoEnabled: Boolean = false,
        cryptoNetwork: String = "USDT (TRC20)",
        cryptoWalletAddress: String = "",
        cryptoInrRate: Double = 85.0
    ) {
        runMutation("Payment, Crypto & game settings saved.") {
            repository.adminSaveAppConfig(
                activeUpiId = activeUpiId,
                merchantName = merchantName,
                qrBase64 = qrBase64,
                minDep = minDep,
                maxDep = maxDep,
                minWd = minWd,
                maxWd = maxWd,
                bigSmallEnabled = bigSmallEnabled,
                colorPredictionEnabled = colorPredictionEnabled,
                numberDrawEnabled = numberDrawEnabled,
                dailyBetLimit = dailyBetLimit,
                cryptoEnabled = cryptoEnabled,
                cryptoNetwork = cryptoNetwork,
                cryptoWalletAddress = cryptoWalletAddress,
                cryptoInrRate = cryptoInrRate
            )
        }
    }

    fun adminProcessDeposit(depositId: String, approve: Boolean, remark: String) {
        runMutation(if (approve) "Deposit approved & wallet credited." else "Deposit rejected.") {
            repository.adminProcessDeposit(depositId, approve, remark)
        }
    }

    fun adminProcessWithdrawal(withdrawalId: String, approve: Boolean, payoutUtr: String, remark: String) {
        runMutation(if (approve) "Withdrawal marked PAID." else "Withdrawal rejected & refunded.") {
            repository.adminProcessWithdrawal(withdrawalId, approve, payoutUtr, remark)
        }
    }

    fun adminCreateTournament(
        title: String,
        mode: String,
        mapName: String,
        entryFee: Double,
        prizePool: Double,
        perKillReward: Double,
        maxSlots: Long,
        startTimeLabel: String,
        bannerImageBase64: String = ""
    ) {
        runMutation("Tournament published!") {
            repository.adminCreateTournament(
                title = title,
                mode = mode,
                mapName = mapName,
                entryFee = entryFee,
                prizePool = prizePool,
                perKillReward = perKillReward,
                maxSlots = maxSlots,
                startTimeLabel = startTimeLabel,
                bannerImageBase64 = bannerImageBase64
            )
        }
    }

    fun adminUpdateTournamentRoom(
        tournamentId: String,
        roomId: String,
        roomPassword: String,
        roomReleased: Boolean,
        status: String
    ) {
        runMutation("Room & status updated.") {
            repository.adminUpdateTournamentRoomAndStatus(tournamentId, roomId, roomPassword, roomReleased, status)
        }
    }

    fun adminDistributePrize(
        tournamentId: String,
        registrationId: String,
        kills: Long,
        prizeAmount: Double,
        resultSummary: String
    ) {
        runMutation("Winner prize credited to Winning Balance.") {
            repository.adminDistributeTournamentPrize(tournamentId, registrationId, kills, prizeAmount, resultSummary)
        }
    }

    fun adminCreateGameRound(
        gameType: String,
        title: String,
        periodCode: String,
        multiplier: Double,
        minStake: Double,
        maxStake: Double,
        market: String = "",
        endsAtMillis: Long = 0L,
        singleNumberMultiplier: Double = 9.0
    ) {
        runMutation("Mini-game round opened.") {
            repository.adminCreateGameRound(
                gameType = gameType,
                title = title,
                periodCode = periodCode,
                multiplier = multiplier,
                minStake = minStake,
                maxStake = maxStake,
                market = market,
                endsAtMillis = endsAtMillis,
                singleNumberMultiplier = singleNumberMultiplier
            )
        }
    }

    fun adminQuickOpenStandardRounds() {
        runMutation("3-Min Big/Small, Color Prediction & Gali/Disawar synced!") {
            repository.ensureLiveGameRounds(
                bigSmallEnabled = true,
                colorPredictionEnabled = true,
                numberDrawEnabled = true
            )
        }
    }

    fun adminSetRoundSettlementMode(roundId: String, mode: String) {
        runMutation("Round mode set to $mode.") {
            repository.adminUpdateGameRoundSettlementMode(roundId, mode)
        }
    }

    fun adminAutoSettleLeastPayoutRound(roundId: String) {
        if (_isBusy.value) return
        viewModelScope.launch {
            _isBusy.value = true
            try {
                repository.adminAutoSettleLeastPayoutRound(roundId)
                    .onSuccess { outcome ->
                        showToast("Auto-settled (Least Payout): Outcome $outcome!", isError = false)
                    }
                    .onFailure { err ->
                        showToast(err.localizedMessage ?: "Auto-settlement failed", isError = true)
                    }
            } finally {
                _isBusy.value = false
            }
        }
    }

    fun adminSettleGameRound(roundId: String, winningOutcome: String) {
        runMutation("Round settled & winners credited.") {
            repository.adminSettleGameRound(roundId, winningOutcome)
        }
    }

    fun adminToggleBanUser(targetUserId: String, ban: Boolean) {
        runMutation(if (ban) "User blocked." else "User unblocked.") {
            repository.adminToggleBanUser(targetUserId, ban)
        }
    }

    fun adminAdjustWallet(targetUserId: String, bucket: String, deltaAmount: Double, reason: String) {
        runMutation("Wallet adjusted & audit logged.") {
            repository.adminAdjustUserWallet(targetUserId, bucket, deltaAmount, reason)
        }
    }

    fun adminGrantBonus(targetUserId: String, amount: Double, reason: String) {
        runMutation("Bonus cash credited to user.") {
            repository.adminGrantBonus(targetUserId, amount, reason)
        }
    }

    fun adminSetUserBalances(
        targetUserId: String,
        depositBalance: Double,
        winningBalance: Double,
        bonusBalance: Double,
        reason: String
    ) {
        runMutation("User balances updated.") {
            repository.adminSetUserBalances(targetUserId, depositBalance, winningBalance, bonusBalance, reason)
        }
    }

    fun adminChangeUserPassword(targetUserId: String, newPassword: String) {
        runMutation("User password updated.") {
            repository.adminChangeUserPassword(targetUserId, newPassword)
        }
    }

    fun adminDeleteUser(targetUserId: String) {
        runMutation("User deleted.") {
            repository.adminDeleteUser(targetUserId)
        }
    }

    fun adminCreatePromoCode(
        code: String,
        description: String,
        bonusType: String,
        bonusValue: Double,
        minDeposit: Double,
        maxBonus: Double,
        maxUses: Long
    ) {
        runMutation("Promo code created!") {
            repository.adminCreatePromoCode(code, description, bonusType, bonusValue, minDeposit, maxBonus, maxUses)
        }
    }

    fun adminTogglePromoCode(code: String, active: Boolean) {
        runMutation("Promo code updated.") {
            repository.adminTogglePromoCode(code, active)
        }
    }

    fun adminDeletePromoCode(code: String) {
        runMutation("Promo code deleted.") {
            repository.adminDeletePromoCode(code)
        }
    }

    fun adminReplyTicket(ticketId: String, reply: String, closeTicket: Boolean) {
        runMutation("Ticket updated.") {
            repository.adminReplyTicket(ticketId, reply, closeTicket)
        }
    }

    fun adminCreateAnnouncement(
        title: String,
        message: String,
        imageBase64: String = "",
        bannerType: String = "OFFER"
    ) {
        runMutation("Banner / announcement published.") {
            repository.adminCreateAnnouncement(title, message, imageBase64, bannerType)
        }
    }

    fun adminToggleAnnouncement(announcementId: String, active: Boolean) {
        runMutation("Banner visibility updated.") {
            repository.adminToggleAnnouncement(announcementId, active)
        }
    }

    fun adminDeleteAnnouncement(announcementId: String) {
        runMutation("Banner deleted.") {
            repository.adminDeleteAnnouncement(announcementId)
        }
    }

    fun adminSaveReferralSettings(settings: ReferralSettings) {
        runMutation("Referral program settings saved.") {
            repository.adminSaveReferralSettings(settings)
        }
    }

    fun adminProcessReferralPayout(referralId: String, action: String, reason: String) {
        val label = when (action) {
            "CREDIT" -> "Referral reward credited to referrer wallet."
            "REJECT" -> "Referral marked rejected."
            "REVOKE" -> "Referral reward revoked & wallet debited."
            else -> "Referral updated."
        }
        runMutation(label) {
            repository.adminProcessReferralPayout(referralId, action, reason)
        }
    }
}
