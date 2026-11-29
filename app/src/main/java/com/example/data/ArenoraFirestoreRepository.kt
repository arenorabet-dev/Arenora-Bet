package com.example.data

import android.content.Context
import com.example.R
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID
import kotlin.math.min

class ArenoraFirestoreRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = FirebaseAuth.getInstance()
) {
    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private fun requireUserId(): String {
        val uid = auth.currentUser?.uid
        require(!uid.isNullOrBlank()) { "User must be signed in before accessing Firestore." }
        return uid
    }

    // --- Real-Time Streams (with ESTIMATE for pending @ServerTimestamp writes) ---

    fun observeAppConfig(): Flow<AppConfig?> =
        db.collection("app_config").document("payments")
            .snapshots()
            .map { it.toObject(AppConfig::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }

    fun observeAnnouncements(): Flow<List<Announcement>> =
        db.collection("announcements")
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .snapshots()
            .map { snap ->
                snap.toObjects(Announcement::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
            }

    fun observeUserProfile(userId: String): Flow<UserProfile?> {
        if (userId.isBlank()) return flowOf(null)
        return db.collection("users").document(userId)
            .snapshots()
            .map { it.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }
    }

    fun observeIsAdminDoc(userId: String): Flow<Boolean> {
        if (userId.isBlank()) return flowOf(false)
        return db.collection("admins").document(userId)
            .snapshots()
            .map { it.exists() }
    }

    fun observeTournaments(): Flow<List<Tournament>> =
        db.collection("tournaments")
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .snapshots()
            .map { it.toObjects(Tournament::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }

    fun observeUserRegistrations(userId: String): Flow<List<TournamentRegistration>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection("tournament_registrations")
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snap ->
                snap.toObjects(TournamentRegistration::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
            }
    }

    fun observeUserDeposits(userId: String): Flow<List<DepositRequest>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection("deposits")
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snap ->
                snap.toObjects(DepositRequest::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
            }
    }

    fun observeUserWithdrawals(userId: String): Flow<List<WithdrawalRequest>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection("withdrawals")
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snap ->
                snap.toObjects(WithdrawalRequest::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
            }
    }

    fun observeUserTransactions(userId: String): Flow<List<WalletTransaction>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection("transactions")
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { snap ->
                snap.toObjects(WalletTransaction::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
            }
    }

    fun observeGameRounds(): Flow<List<GameRound>> =
        db.collection("game_rounds")
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .snapshots()
            .map { it.toObjects(GameRound::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }

    fun observeUserGameEntries(userId: String): Flow<List<GameEntry>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection("game_entries")
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { it.toObjects(GameEntry::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }
    }

    fun observeUserTickets(userId: String): Flow<List<SupportTicket>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection("support_tickets")
            .whereEqualTo("userId", userId)
            .snapshots()
            .map { it.toObjects(SupportTicket::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }
    }

    // --- Admin Streams ---

    fun observeAllUsers(): Flow<List<UserProfile>> =
        db.collection("users").snapshots()
            .map { it.toObjects(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }

    fun observeAllDeposits(): Flow<List<DepositRequest>> =
        db.collection("deposits").snapshots()
            .map { it.toObjects(DepositRequest::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }

    fun observeAllWithdrawals(): Flow<List<WithdrawalRequest>> =
        db.collection("withdrawals").snapshots()
            .map { it.toObjects(WithdrawalRequest::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }

    fun observeAllRegistrations(): Flow<List<TournamentRegistration>> =
        db.collection("tournament_registrations").snapshots()
            .map { it.toObjects(TournamentRegistration::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }

    fun observeAllGameEntries(): Flow<List<GameEntry>> =
        db.collection("game_entries").snapshots()
            .map { it.toObjects(GameEntry::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }

    fun observeAllTickets(): Flow<List<SupportTicket>> =
        db.collection("support_tickets").snapshots()
            .map { it.toObjects(SupportTicket::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }

    fun observeAuditLogs(): Flow<List<AuditLog>> =
        db.collection("audit_logs")
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .limit(100)
            .snapshots()
            .map { it.toObjects(AuditLog::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }

    fun observeReferralSettings(): Flow<ReferralSettings?> =
        db.collection("referralSettings").document("config")
            .snapshots()
            .map { it.toObject(ReferralSettings::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }

    fun observeUserReferrals(userId: String): Flow<List<Referral>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection("referrals")
            .whereEqualTo("referrerId", userId)
            .snapshots()
            .map { it.toObjects(Referral::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }
    }

    fun observeUserReferralRewards(userId: String): Flow<List<ReferralReward>> {
        if (userId.isBlank()) return flowOf(emptyList())
        return db.collection("referralRewards")
            .whereEqualTo("referrerId", userId)
            .snapshots()
            .map { it.toObjects(ReferralReward::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }
    }

    fun observeAllReferrals(): Flow<List<Referral>> =
        db.collection("referrals").snapshots()
            .map { it.toObjects(Referral::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }

    fun observeAllReferralRewards(): Flow<List<ReferralReward>> =
        db.collection("referralRewards").snapshots()
            .map { it.toObjects(ReferralReward::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) }

    // --- User Onboarding, Live Referral Validation & Profile Mutations ---

    suspend fun validateReferralCode(rawCode: String): Result<String?> {
        val clean = rawCode.trim().uppercase()
        if (clean.isEmpty()) return Result.success(null)
        if (!clean.matches(Regex("^[A-Z0-9_-]{4,32}$"))) {
            return Result.failure(IllegalArgumentException("Referral code format is invalid."))
        }
        return try {
            val snap = db.collection("referral_codes").document(clean).get().await()
            if (!snap.exists()) {
                return Result.failure(IllegalArgumentException("Referral code not found."))
            }
            val ownerUid = snap.getString("userId")
            if (ownerUid.isNullOrBlank()) {
                return Result.failure(IllegalArgumentException("Referral code is invalid."))
            }
            if (ownerUid == auth.currentUser?.uid) {
                return Result.failure(IllegalArgumentException("You cannot use your own referral code."))
            }
            Result.success(ownerUid)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun syncEmailVerifiedReferral(): Result<Unit> {
        val currentUser = auth.currentUser ?: return Result.success(Unit)
        if (!currentUser.isEmailVerified) return Result.success(Unit)
        val uid = currentUser.uid
        val path = "referrals/$uid"
        return try {
            val refDoc = db.collection("referrals").document(uid)
            val snap = refDoc.get().await()
            if (snap.exists() && snap.getString("status") == "PENDING") {
                refDoc.update(
                    mapOf(
                        "status" to "VERIFIED",
                        "verifiedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun createUserProfile(
        name: String,
        phone: String,
        referredBy: String,
        ageAndStateDeclared: Boolean,
        tcAccepted: Boolean
    ): Result<Unit> {
        val currentUser = auth.currentUser
        val uid = currentUser?.uid
        val path = "users/${uid ?: "unauthenticated"}"
        return try {
            val validUid = requireUserId()
            val cleanName = name.trim()
            val email = (currentUser?.email ?: "").trim()
            require(cleanName.length in 2..50) { "Enter your full name (2-50 chars)." }
            DisposableEmailDomains.validateIndianPhone(phone)?.let { throw IllegalArgumentException(it) }
            val phone10 = DisposableEmailDomains.normalizeIndianPhone10(phone)
            require(ageAndStateDeclared) { "You must confirm you are 18+ and not in a restricted state." }
            require(tcAccepted) { "You must accept Terms & Privacy Policy." }

            val cleanRefInput = referredBy.trim().uppercase()
            var referrerId: String? = null
            if (cleanRefInput.isNotEmpty()) {
                referrerId = validateReferralCode(cleanRefInput).getOrThrow()
            }

            val refPrefix = cleanName.uppercase().filter { it.isLetter() }.take(4).ifEmpty { "AREN" }
            val candidateCode = "$refPrefix-${validUid.take(4).uppercase()}"
            val fallbackCode = "AREN-${validUid.take(6).uppercase()}"

            val phoneRef = db.collection("phone_index").document(phone10)
            val primaryCodeRef = db.collection("referral_codes").document(candidateCode)
            val fallbackCodeRef = db.collection("referral_codes").document(fallbackCode)
            val userRef = db.collection("users").document(validUid)
            val referralDocRef = db.collection("referrals").document(validUid)

            db.runTransaction { tx ->
                val phoneSnap = tx.get(phoneRef)
                if (phoneSnap.exists() && phoneSnap.getString("userId") != validUid) {
                    throw IllegalStateException("This mobile number is already registered to another account.")
                }
                val primaryCodeSnap = tx.get(primaryCodeRef)
                val myCode = if (!primaryCodeSnap.exists() || primaryCodeSnap.getString("userId") == validUid) {
                    candidateCode
                } else {
                    fallbackCode
                }
                val myCodeRef = if (myCode == candidateCode) primaryCodeRef else fallbackCodeRef
                val existingUserSnap = tx.get(userRef)
                if (existingUserSnap.exists()) {
                    return@runTransaction
                }

                if (!phoneSnap.exists()) {
                    tx.set(
                        phoneRef,
                        mapOf(
                            "userId" to validUid,
                            "createdAt" to FieldValue.serverTimestamp()
                        )
                    )
                }

                tx.set(
                    myCodeRef,
                    mapOf(
                        "userId" to validUid,
                        "code" to myCode,
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )

                val payload = mapOf(
                    "userId" to validUid,
                    "name" to cleanName,
                    "email" to email,
                    "phone" to "+91$phone10",
                    "role" to "USER",
                    "accountStatus" to "ACTIVE",
                    "kycStatus" to "UNVERIFIED",
                    "kycPanNumber" to "",
                    "kycGovIdNumber" to "",
                    "kycDocSummary" to "",
                    "kycImageBase64" to "",
                    "depositBalance" to 0.0,
                    "winningBalance" to 0.0,
                    "bonusBalance" to 0.0,
                    "savedUpiId" to "",
                    "savedBankAccount" to "",
                    "savedBankIfsc" to "",
                    "referralCode" to myCode,
                    "referredBy" to cleanRefInput.take(32),
                    "referralRewarded" to false,
                    "ageAndStateDeclared" to true,
                    "tcAccepted" to true,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                tx.set(userRef, payload)

                if (!referrerId.isNullOrBlank() && referrerId != validUid) {
                    val initialStatus = if (currentUser?.isEmailVerified == true) "VERIFIED" else "PENDING"
                    val referralPayload = mutableMapOf<String, Any>(
                        "referrerId" to referrerId,
                        "referredId" to validUid,
                        "referredNameMasked" to DisposableEmailDomains.maskUserName(cleanName),
                        "referralCodeUsed" to cleanRefInput,
                        "status" to initialStatus,
                        "qualifyingAmount" to 0.0,
                        "rewardAmountInr" to 0.0,
                        "walletBucket" to "BONUS",
                        "tierLabel" to "",
                        "fraudFlags" to "",
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                    if (initialStatus == "VERIFIED") {
                        referralPayload["verifiedAt"] = FieldValue.serverTimestamp()
                    }
                    tx.set(referralDocRef, referralPayload)
                }
            }.await()

            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun updateProfileDetails(
        name: String,
        phone: String,
        savedUpiId: String,
        savedBankAccount: String,
        savedBankIfsc: String
    ): Result<Unit> {
        val uid = auth.currentUser?.uid
        val path = "users/${uid ?: "unauthenticated"}"
        return try {
            val validUid = requireUserId()
            require(name.trim().length in 2..80) { "Name must be 2-80 characters." }
            require(phone.filter { it.isDigit() }.length >= 10) { "Enter a valid phone number." }

            db.collection("users").document(validUid).update(
                mapOf(
                    "name" to name.trim(),
                    "phone" to phone.trim(),
                    "savedUpiId" to savedUpiId.trim().take(100),
                    "savedBankAccount" to savedBankAccount.trim().take(30),
                    "savedBankIfsc" to savedBankIfsc.trim().uppercase().take(20),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun submitKyc(
        panNumber: String,
        govIdNumber: String,
        docSummary: String,
        imageBase64: String
    ): Result<Unit> {
        val uid = auth.currentUser?.uid
        val path = "users/${uid ?: "unauthenticated"}"
        return try {
            val validUid = requireUserId()
            val cleanPan = panNumber.trim().uppercase()
            val cleanGov = govIdNumber.trim()
            require(cleanPan.length in 8..15) { "Enter a valid PAN Card number." }
            require(cleanGov.length in 6..25) { "Enter a valid Aadhaar / Govt ID number." }
            require(imageBase64.length <= 290_000) { "Compressed ID image is too large." }

            db.collection("users").document(validUid).update(
                mapOf(
                    "kycStatus" to "PENDING",
                    "kycPanNumber" to cleanPan,
                    "kycGovIdNumber" to cleanGov,
                    "kycDocSummary" to docSummary.trim().take(200),
                    "kycImageBase64" to imageBase64,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    // --- Atomic Wallet & Tournament / Mini-Game Actions ---

    suspend fun joinTournament(tournamentId: String, ign: String, gameUid: String): Result<Unit> {
        val uid = auth.currentUser?.uid
        val path = "tournaments/$tournamentId"
        return try {
            val validUid = requireUserId()
            val cleanIgn = ign.trim()
            val cleanGameUid = gameUid.trim()
            require(cleanIgn.length in 2..40) { "Enter a valid Free Fire IGN (2-40 chars)." }
            require(cleanGameUid.length in 5..20 && cleanGameUid.all { it.isDigit() }) {
                "Enter a valid numeric Free Fire UID."
            }

            val refSettingsSnap = runCatching {
                db.collection("referralSettings").document("config").get().await()
            }.getOrNull()
            val refSettings = refSettingsSnap?.toObject(ReferralSettings::class.java) ?: ReferralSettings()

            val userRef = db.collection("users").document(validUid)
            val tourneyRef = db.collection("tournaments").document(tournamentId)
            val regRef = db.collection("tournament_registrations").document("${tournamentId}_${validUid}")
            val txRef = db.collection("transactions").document()
            val referralRef = db.collection("referrals").document(validUid)

            db.runTransaction { tx ->
                val userSnap = tx.get(userRef)
                val tourneySnap = tx.get(tourneyRef)
                val regSnap = tx.get(regRef)
                val referralSnap = tx.get(referralRef)

                if (!userSnap.exists()) throw IllegalStateException("User profile missing.")
                if (!tourneySnap.exists()) throw IllegalStateException("Tournament not found.")
                if (regSnap.exists()) throw IllegalStateException("You have already joined this tournament.")

                val status = tourneySnap.getString("status") ?: ""
                if (status != "UPCOMING") throw IllegalStateException("Tournament registration is closed.")

                val maxSlots = tourneySnap.getLong("maxSlots") ?: 0L
                val filledSlots = tourneySnap.getLong("filledSlots") ?: 0L
                if (filledSlots >= maxSlots) throw IllegalStateException("Tournament lobby is full.")

                val entryFee = tourneySnap.getDouble("entryFee") ?: 0.0
                val title = tourneySnap.getString("title") ?: "Tournament"
                val userName = userSnap.getString("name") ?: "Player"

                val dep = userSnap.getDouble("depositBalance") ?: 0.0
                val win = userSnap.getDouble("winningBalance") ?: 0.0
                val bon = userSnap.getDouble("bonusBalance") ?: 0.0

                val (newDep, newWin, newBon, bucket) = computeBalanceDeduction(dep, win, bon, entryFee)

                tx.update(
                    userRef,
                    mapOf(
                        "depositBalance" to newDep,
                        "winningBalance" to newWin,
                        "bonusBalance" to newBon,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                tx.update(
                    tourneyRef,
                    mapOf(
                        "filledSlots" to filledSlots + 1L,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                tx.set(
                    regRef,
                    mapOf(
                        "tournamentId" to tournamentId,
                        "userId" to validUid,
                        "userName" to userName,
                        "ign" to cleanIgn,
                        "uid" to cleanGameUid,
                        "entryFeePaid" to entryFee,
                        "kills" to 0L,
                        "prizeWon" to 0.0,
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )
                tx.set(
                    txRef,
                    mapOf(
                        "userId" to validUid,
                        "type" to "TOURNAMENT_ENTRY",
                        "walletBucket" to bucket,
                        "amount" to entryFee,
                        "tdsAmount" to 0.0,
                        "netAmount" to entryFee,
                        "referenceId" to tournamentId.take(40),
                        "description" to "Joined $title (IGN: $cleanIgn)",
                        "status" to "COMPLETED",
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )

                if (refSettings.enabled &&
                    refSettings.qualifyingAction == "FIRST_PAID_TOURNAMENT" &&
                    entryFee >= refSettings.minQualifyingAmount &&
                    referralSnap.exists() &&
                    referralSnap.getString("status") == "VERIFIED"
                ) {
                    tx.update(
                        referralRef,
                        mapOf(
                            "status" to "QUALIFIED",
                            "qualifyingAmount" to entryFee,
                            "qualifiedAt" to FieldValue.serverTimestamp()
                        )
                    )
                }
            }.await()

            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun ensureLiveGameRounds(
        bigSmallEnabled: Boolean = true,
        numberDrawEnabled: Boolean = true
    ): Result<Unit> {
        return try {
            val uid = auth.currentUser?.uid ?: return Result.success(Unit)
            if (uid.isBlank() || auth.currentUser?.isEmailVerified != true) return Result.success(Unit)

            val ist = TimeZone.getTimeZone("Asia/Kolkata")
            val nowMs = System.currentTimeMillis()
            val dayFmt = SimpleDateFormat("yyyyMMdd", Locale.US).apply { timeZone = ist }
            val shortDayFmt = SimpleDateFormat("ddMMM", Locale.US).apply { timeZone = ist }

            if (bigSmallEnabled) {
                val cal = Calendar.getInstance(ist).apply {
                    timeInMillis = nowMs
                    set(Calendar.HOUR_OF_DAY, 0)
                    set(Calendar.MINUTE, 0)
                    set(Calendar.SECOND, 0)
                    set(Calendar.MILLISECOND, 0)
                }
                val midnightMs = cal.timeInMillis
                val elapsedTodayMs = (nowMs - midnightMs).coerceAtLeast(0L)
                val dayKey = dayFmt.format(Date(nowMs))

                data class BsVariant(val periodMs: Long, val idPrefix: String, val market: String, val title: String, val codeTag: String)
                val variants = listOf(
                    BsVariant(60_000L, "BS_1M", "BS_1M", "Arena Big/Small 1Min", "01"),
                    BsVariant(180_000L, "BS", "BS_3M", "Arena Big/Small 3Min", "03"),
                    BsVariant(300_000L, "BS_5M", "BS_5M", "Arena Big/Small 5Min", "05"),
                    BsVariant(600_000L, "BS_10M", "BS_10M", "Arena Big/Small 10Min", "10")
                )

                variants.forEach { v ->
                    val slotIndex = (elapsedTodayMs / v.periodMs) + 1L
                    val slotEndMs = midnightMs + (slotIndex * v.periodMs)
                    val docId = "${v.idPrefix}_${dayKey}_${slotIndex}"
                    val periodCode = "${dayKey}${v.codeTag}${slotIndex.toString().padStart(4, '0')}"
                    val ref = db.collection("game_rounds").document(docId)
                    if (!ref.get().await().exists()) {
                        ref.set(
                            mapOf(
                                "gameType" to "BIG_SMALL",
                                "market" to v.market,
                                "title" to v.title,
                                "periodCode" to periodCode,
                                "status" to "OPEN",
                                "settlementMode" to "MANUAL",
                                "payoutMultiplier" to 1.95,
                                "singleNumberMultiplier" to 9.0,
                                "winningOutcome" to "",
                                "minStake" to 10.0,
                                "maxStake" to 10000.0,
                                "endsAtMillis" to slotEndMs,
                                "createdAt" to FieldValue.serverTimestamp(),
                                "updatedAt" to FieldValue.serverTimestamp()
                            )
                        ).await()
                    }
                }
            }

            if (numberDrawEnabled) {
                // Gali Daily Draw (23:30 IST)
                val galiCal = Calendar.getInstance(ist).apply {
                    timeInMillis = nowMs
                    set(Calendar.HOUR_OF_DAY, 23)
                    set(Calendar.MINUTE, 30)
                    set(Calendar.SECOND, 0)
                    set(Calendar.MILLISECOND, 0)
                    if (timeInMillis <= nowMs) add(Calendar.DAY_OF_YEAR, 1)
                }
                val galiDayKey = dayFmt.format(galiCal.time)
                val galiShort = shortDayFmt.format(galiCal.time).uppercase()
                val galiDocId = "GALI_${galiDayKey}"
                val galiRef = db.collection("game_rounds").document(galiDocId)
                if (!galiRef.get().await().exists()) {
                    galiRef.set(
                        mapOf(
                            "gameType" to "NUMBER_DRAW",
                            "market" to "GALI",
                            "title" to "Gali Super Jodi",
                            "periodCode" to "GALI-$galiShort",
                            "status" to "OPEN",
                            "settlementMode" to "MANUAL",
                            "payoutMultiplier" to 90.0,
                            "singleNumberMultiplier" to 9.0,
                            "winningOutcome" to "",
                            "minStake" to 10.0,
                            "maxStake" to 10000.0,
                            "endsAtMillis" to galiCal.timeInMillis,
                            "createdAt" to FieldValue.serverTimestamp(),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }

                // Disawar Daily Draw (05:00 IST)
                val disawarCal = Calendar.getInstance(ist).apply {
                    timeInMillis = nowMs
                    set(Calendar.HOUR_OF_DAY, 5)
                    set(Calendar.MINUTE, 0)
                    set(Calendar.SECOND, 0)
                    set(Calendar.MILLISECOND, 0)
                    if (timeInMillis <= nowMs) add(Calendar.DAY_OF_YEAR, 1)
                }
                val disawarDayKey = dayFmt.format(disawarCal.time)
                val disawarShort = shortDayFmt.format(disawarCal.time).uppercase()
                val disawarDocId = "DISAWAR_${disawarDayKey}"
                val disawarRef = db.collection("game_rounds").document(disawarDocId)
                if (!disawarRef.get().await().exists()) {
                    disawarRef.set(
                        mapOf(
                            "gameType" to "NUMBER_DRAW",
                            "market" to "DISAWAR",
                            "title" to "Disawar Royal Jodi",
                            "periodCode" to "DSWR-$disawarShort",
                            "status" to "OPEN",
                            "settlementMode" to "MANUAL",
                            "payoutMultiplier" to 90.0,
                            "singleNumberMultiplier" to 9.0,
                            "winningOutcome" to "",
                            "minStake" to 10.0,
                            "maxStake" to 10000.0,
                            "endsAtMillis" to disawarCal.timeInMillis,
                            "createdAt" to FieldValue.serverTimestamp(),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun placeGameEntry(roundId: String, selection: String, stake: Double): Result<Unit> {
        val path = "game_rounds/$roundId"
        return try {
            val validUid = requireUserId()
            val cleanRaw = selection.trim().uppercase()
            require(cleanRaw.isNotEmpty()) { "Select a prediction option." }
            require(stake >= 1.0) { "Stake must be positive." }

            val userRef = db.collection("users").document(validUid)
            val roundRef = db.collection("game_rounds").document(roundId)
            val entryRef = db.collection("game_entries").document()
            val txRef = db.collection("transactions").document()

            db.runTransaction { tx ->
                val userSnap = tx.get(userRef)
                val roundSnap = tx.get(roundRef)
                if (!userSnap.exists()) throw IllegalStateException("Profile missing.")
                if (!roundSnap.exists()) throw IllegalStateException("Game round not found.")

                val roundStatus = roundSnap.getString("status") ?: ""
                if (roundStatus != "OPEN") throw IllegalStateException("Round is no longer open.")

                val gameType = roundSnap.getString("gameType") ?: "BIG_SMALL"
                val endsAtMillis = roundSnap.getLong("endsAtMillis") ?: 0L
                val remainingMillis = endsAtMillis - System.currentTimeMillis()
                if (endsAtMillis > 0L && remainingMillis <= 0L) {
                    throw IllegalStateException("This round timer closed. Select the active live round.")
                }
                if (gameType == "BIG_SMALL" && endsAtMillis > 0L && remainingMillis <= 30_000L) {
                    throw IllegalStateException("Betting is locked in the final 30 seconds of a Big/Small round.")
                }

                val minStake = roundSnap.getDouble("minStake") ?: 10.0
                val maxStake = roundSnap.getDouble("maxStake") ?: 10000.0
                if (stake < minStake || stake > maxStake) {
                    throw IllegalStateException("Stake must be between ₹${minStake.toInt()} and ₹${maxStake.toInt()}.")
                }

                val market = (roundSnap.getString("market") ?: "").ifBlank {
                    if (gameType == "BIG_SMALL") "BIG_SMALL" else "GALI"
                }
                val baseMultiplier = roundSnap.getDouble("payoutMultiplier") ?: 1.95
                val singleDigitMultiplier = roundSnap.getDouble("singleNumberMultiplier") ?: 9.0

                val normalizedSelection = when (gameType) {
                    "BIG_SMALL" -> {
                        val validBs = setOf("BIG", "SMALL", "JADE", "VIOLET", "CYAN")
                        require(cleanRaw in validBs || (cleanRaw.length == 1 && cleanRaw[0].isDigit())) {
                            "Choose BIG, SMALL, JADE, VIOLET, CYAN, or a single number (0–9)."
                        }
                        cleanRaw
                    }
                    else -> {
                        val digits = cleanRaw.filter { it.isDigit() }
                        require(digits.length in 1..2) { "Pick a 2-digit number (00–99)." }
                        digits.padStart(2, '0')
                    }
                }

                val effectiveMultiplier = if (gameType == "BIG_SMALL") {
                    when {
                        normalizedSelection.length == 1 && normalizedSelection[0].isDigit() -> singleDigitMultiplier
                        normalizedSelection == "VIOLET" -> 4.5
                        normalizedSelection == "JADE" || normalizedSelection == "CYAN" -> 2.0
                        else -> baseMultiplier
                    }
                } else {
                    baseMultiplier
                }
                val periodCode = roundSnap.getString("periodCode") ?: roundId

                val dep = userSnap.getDouble("depositBalance") ?: 0.0
                val win = userSnap.getDouble("winningBalance") ?: 0.0
                val bon = userSnap.getDouble("bonusBalance") ?: 0.0
                val (newDep, newWin, newBon, bucket) = computeBalanceDeduction(dep, win, bon, stake)

                tx.update(
                    userRef,
                    mapOf(
                        "depositBalance" to newDep,
                        "winningBalance" to newWin,
                        "bonusBalance" to newBon,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                tx.set(
                    entryRef,
                    mapOf(
                        "userId" to validUid,
                        "roundId" to roundId,
                        "gameType" to gameType,
                        "market" to market,
                        "selection" to normalizedSelection,
                        "stake" to stake,
                        "potentialPayout" to (stake * effectiveMultiplier),
                        "status" to "OPEN",
                        "payout" to 0.0,
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )
                tx.set(
                    txRef,
                    mapOf(
                        "userId" to validUid,
                        "type" to "GAME_ENTRY",
                        "walletBucket" to bucket,
                        "amount" to stake,
                        "tdsAmount" to 0.0,
                        "netAmount" to stake,
                        "referenceId" to periodCode.take(40),
                        "description" to "$market ($periodCode) • $normalizedSelection",
                        "status" to "COMPLETED",
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )
            }.await()

            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    private data class DeductionResult(
        val deposit: Double,
        val winning: Double,
        val bonus: Double,
        val primaryBucket: String
    )

    private fun computeBalanceDeduction(
        deposit: Double,
        winning: Double,
        bonus: Double,
        amount: Double
    ): DeductionResult {
        val bonusCap = min(bonus, amount * 0.15)
        val afterBonus = amount - bonusCap
        if (deposit + winning + bonusCap + 0.001 < amount) {
            throw IllegalStateException("Insufficient wallet balance. Add cash via UPI deposit.")
        }
        val fromDep = min(deposit, afterBonus)
        val fromWin = afterBonus - fromDep
        val bucket = if (fromDep > 0) "DEPOSIT" else if (fromWin > 0) "WINNING" else "BONUS"
        return DeductionResult(
            deposit = (deposit - fromDep).coerceAtLeast(0.0),
            winning = (winning - fromWin).coerceAtLeast(0.0),
            bonus = (bonus - bonusCap).coerceAtLeast(0.0),
            primaryBucket = bucket
        )
    }

    // --- Manual Deposit & Withdrawal Requests ---

    suspend fun submitDepositRequest(
        amount: Double,
        utrNumber: String,
        upiIdUsed: String,
        screenshotBase64: String,
        userName: String,
        minDep: Double,
        maxDep: Double,
        paymentMethod: String = "UPI",
        cryptoNetwork: String = "",
        cryptoAmount: String = ""
    ): Result<Unit> {
        val path = "deposits"
        return try {
            val validUid = requireUserId()
            val cleanUtr = utrNumber.trim()
            val cleanMethod = if (paymentMethod.uppercase() == "CRYPTO") "CRYPTO" else "UPI"
            require(amount >= minDep && amount <= maxDep) {
                "Deposit must be between ₹${minDep.toInt()} and ₹${maxDep.toInt()}."
            }
            if (cleanMethod == "CRYPTO") {
                require(cleanUtr.length in 8..100 && cleanUtr.all { it.isLetterOrDigit() || it == '-' || it == '_' }) {
                    "Enter a valid Crypto Transaction Hash (TxHash)."
                }
                require(upiIdUsed.trim().length >= 8) { "Admin Crypto Wallet Address is not configured." }
            } else {
                require(cleanUtr.length in 8..32 && cleanUtr.all { it.isLetterOrDigit() }) {
                    "Enter a valid 12-digit UTR / transaction reference."
                }
                require(upiIdUsed.trim().length >= 3) { "Active Admin UPI ID is not configured." }
            }
            require(screenshotBase64.length <= 290_000) { "Screenshot size too large." }

            val docRef = db.collection("deposits").document()
            val payload = mutableMapOf<String, Any>(
                "userId" to validUid,
                "userName" to userName.ifBlank { "Player" },
                "amount" to amount,
                "paymentMethod" to cleanMethod,
                "cryptoNetwork" to cryptoNetwork.trim().take(50),
                "cryptoAmount" to cryptoAmount.trim().take(40),
                "utrNumber" to cleanUtr,
                "upiIdUsed" to upiIdUsed.trim().take(140),
                "status" to "PENDING",
                "adminRemark" to "",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (screenshotBase64.isNotBlank()) {
                payload["screenshotBase64"] = screenshotBase64
            }
            docRef.set(payload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun submitWithdrawalRequest(
        grossAmount: Double,
        payoutMethod: String,
        upiId: String,
        bankAccount: String,
        bankIfsc: String,
        minWithdraw: Double,
        maxWithdraw: Double,
        cryptoNetwork: String = "",
        cryptoAddress: String = ""
    ): Result<Unit> {
        val path = "withdrawals"
        return try {
            val validUid = requireUserId()
            val cleanMethod = payoutMethod.trim().uppercase()
            require(cleanMethod in listOf("UPI", "BANK", "CRYPTO")) { "Select UPI, BANK, or CRYPTO." }
            require(grossAmount >= minWithdraw && grossAmount <= maxWithdraw) {
                "Withdrawal must be between ₹${minWithdraw.toInt()} and ₹${maxWithdraw.toInt()}."
            }
            when (cleanMethod) {
                "UPI" -> require(upiId.contains("@") && upiId.trim().length >= 5) { "Enter a valid UPI ID." }
                "BANK" -> require(bankAccount.trim().length >= 6 && bankIfsc.trim().length >= 8) {
                    "Enter a valid Bank Account Number and IFSC code."
                }
                "CRYPTO" -> {
                    require(cryptoNetwork.trim().isNotEmpty()) { "Select or enter a Crypto Network." }
                    require(cryptoAddress.trim().length in 10..140) { "Enter a valid Crypto Wallet Address." }
                }
            }

            // 30% TDS on net winnings under Section 194BA
            val tdsAmount = (grossAmount * 0.30)
            val netPayout = (grossAmount - tdsAmount).coerceAtLeast(0.0)

            val userRef = db.collection("users").document(validUid)
            val wdRef = db.collection("withdrawals").document()
            val txRef = db.collection("transactions").document()

            db.runTransaction { tx ->
                val userSnap = tx.get(userRef)
                if (!userSnap.exists()) throw IllegalStateException("Profile not found.")
                val kyc = userSnap.getString("kycStatus") ?: "UNVERIFIED"
                if (kyc != "VERIFIED") throw IllegalStateException("KYC verification must be approved before withdrawing.")

                val winBal = userSnap.getDouble("winningBalance") ?: 0.0
                if (winBal + 0.001 < grossAmount) {
                    throw IllegalStateException("Insufficient Winning Balance (₹${winBal.toInt()} available).")
                }
                val userName = userSnap.getString("name") ?: "Player"

                tx.update(
                    userRef,
                    mapOf(
                        "winningBalance" to (winBal - grossAmount).coerceAtLeast(0.0),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                tx.set(
                    wdRef,
                    mapOf(
                        "userId" to validUid,
                        "userName" to userName,
                        "grossAmount" to grossAmount,
                        "tdsAmount" to tdsAmount,
                        "netPayoutAmount" to netPayout,
                        "payoutMethod" to cleanMethod,
                        "upiId" to upiId.trim(),
                        "bankAccount" to bankAccount.trim(),
                        "bankIfsc" to bankIfsc.trim().uppercase(),
                        "cryptoNetwork" to cryptoNetwork.trim().take(50),
                        "cryptoAddress" to cryptoAddress.trim().take(140),
                        "status" to "PENDING",
                        "payoutUtr" to "",
                        "adminRemark" to "",
                        "createdAt" to FieldValue.serverTimestamp(),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                tx.set(
                    txRef,
                    mapOf(
                        "userId" to validUid,
                        "type" to "WITHDRAWAL",
                        "walletBucket" to "WINNING",
                        "amount" to grossAmount,
                        "tdsAmount" to tdsAmount,
                        "netAmount" to netPayout,
                        "referenceId" to wdRef.id.take(24),
                        "description" to "$cleanMethod payout request (30% TDS: ₹${tdsAmount.toInt()})",
                        "status" to "PENDING",
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )
            }.await()

            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    // --- Support Tickets ---

    suspend fun createSupportTicket(
        userName: String,
        category: String,
        referenceId: String,
        subject: String,
        message: String
    ): Result<Unit> {
        val path = "support_tickets"
        return try {
            val validUid = requireUserId()
            require(subject.trim().length in 3..120) { "Enter a subject (3-120 chars)." }
            require(message.trim().length in 5..1500) { "Enter details (5-1500 chars)." }

            db.collection("support_tickets").document().set(
                mapOf(
                    "userId" to validUid,
                    "userName" to userName.ifBlank { "Player" },
                    "category" to category,
                    "referenceId" to referenceId.trim().take(80),
                    "subject" to subject.trim(),
                    "message" to message.trim(),
                    "status" to "OPEN",
                    "adminReply" to "",
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    // --- Admin Actions (Strictly Protected by Server Rules & Audit Logged) ---

    private suspend fun writeAuditLog(action: String, targetUserId: String, details: String) {
        val adminUid = requireUserId()
        val adminEmail = auth.currentUser?.email ?: "admin"
        db.collection("audit_logs").document().set(
            mapOf(
                "adminId" to adminUid,
                "adminEmail" to adminEmail,
                "action" to action.take(60),
                "targetUserId" to targetUserId.take(128),
                "details" to details.take(500),
                "createdAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    suspend fun adminSaveAppConfig(
        activeUpiId: String,
        merchantName: String,
        qrBase64: String,
        minDep: Double,
        maxDep: Double,
        minWd: Double,
        maxWd: Double,
        bigSmallEnabled: Boolean,
        numberDrawEnabled: Boolean,
        dailyBetLimit: Double,
        cryptoEnabled: Boolean = false,
        cryptoNetwork: String = "USDT (TRC20)",
        cryptoWalletAddress: String = "",
        cryptoInrRate: Double = 85.0
    ): Result<Unit> {
        val path = "app_config/payments"
        return try {
            requireUserId()
            require(activeUpiId.trim().length >= 3) { "Enter a valid Admin UPI ID." }
            if (cryptoEnabled) {
                require(cryptoWalletAddress.trim().length >= 8) { "Enter your Crypto Wallet Address when Crypto is enabled." }
                require(cryptoInrRate > 0.0) { "Enter a positive INR rate per Crypto unit." }
            }
            val payload = mutableMapOf<String, Any>(
                "activeUpiId" to activeUpiId.trim(),
                "merchantName" to merchantName.trim().ifBlank { "Arenora Esports" },
                "cryptoEnabled" to cryptoEnabled,
                "cryptoNetwork" to cryptoNetwork.trim().ifBlank { "USDT (TRC20)" }.take(50),
                "cryptoWalletAddress" to cryptoWalletAddress.trim().take(140),
                "cryptoInrRate" to cryptoInrRate.coerceAtLeast(1.0),
                "minDeposit" to minDep.coerceAtLeast(10.0),
                "maxDeposit" to maxDep.coerceAtLeast(minDep),
                "minWithdraw" to minWd.coerceAtLeast(100.0),
                "maxWithdraw" to maxWd.coerceAtLeast(minWd),
                "bigSmallEnabled" to bigSmallEnabled,
                "numberDrawEnabled" to numberDrawEnabled,
                "dailyBetLimit" to dailyBetLimit.coerceAtLeast(10.0),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (qrBase64.isNotBlank()) {
                payload["upiQrImageBase64"] = qrBase64
            }
            db.collection("app_config").document("payments").set(payload).await()
            writeAuditLog(
                "UPDATE_PAYMENT_CONFIG",
                "SYSTEM",
                "Updated UPI=$activeUpiId, Crypto=$cryptoEnabled ($cryptoNetwork) & limits"
            )
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun adminProcessDeposit(depositId: String, approve: Boolean, remark: String): Result<Unit> {
        val path = "deposits/$depositId"
        return try {
            val adminUid = requireUserId()
            val adminEmail = auth.currentUser?.email ?: "admin"
            val depRef = db.collection("deposits").document(depositId)

            val preDepSnap = depRef.get().await()
            if (!preDepSnap.exists()) throw IllegalStateException("Deposit request not found.")
            val preTargetUserId = preDepSnap.getString("userId") ?: ""

            val settingsSnap = runCatching {
                db.collection("referralSettings").document("config").get().await()
            }.getOrNull()
            val refSettings = settingsSnap?.toObject(ReferralSettings::class.java) ?: ReferralSettings()

            val referralRef = db.collection("referrals").document(preTargetUserId)
            val preReferralSnap = if (approve && preTargetUserId.isNotBlank()) {
                runCatching { referralRef.get().await() }.getOrNull()
            } else null

            val referrerId = preReferralSnap?.getString("referrerId") ?: ""
            val existingCreditedCount = if (approve && referrerId.isNotBlank()) {
                runCatching {
                    db.collection("referralRewards")
                        .whereEqualTo("referrerId", referrerId)
                        .whereEqualTo("status", "CREDITED")
                        .get()
                        .await()
                        .size()
                }.getOrDefault(0)
            } else 0

            db.runTransaction { tx ->
                val depSnap = tx.get(depRef)
                if (!depSnap.exists()) throw IllegalStateException("Deposit request not found.")
                if (depSnap.getString("status") != "PENDING") {
                    throw IllegalStateException("Deposit already processed.")
                }

                val targetUserId = depSnap.getString("userId") ?: ""
                val targetAmount = depSnap.getDouble("amount") ?: 0.0
                val utr = depSnap.getString("utrNumber") ?: ""
                val payMethod = depSnap.getString("paymentMethod") ?: "UPI"

                val userRef = db.collection("users").document(targetUserId)
                val userSnap = tx.get(userRef)
                if (!userSnap.exists()) throw IllegalStateException("User not found.")

                val txReferralSnap = if (approve && targetUserId.isNotBlank()) tx.get(referralRef) else null
                val txReferrerRef = if (approve && referrerId.isNotBlank() && referrerId != targetUserId) {
                    db.collection("users").document(referrerId)
                } else null
                val txReferrerSnap = txReferrerRef?.let { tx.get(it) }

                val finalRemark = remark.trim().ifBlank {
                    if (approve) "${if (payMethod == "CRYPTO") "TxHash" else "UTR"} verified & credited"
                    else "${if (payMethod == "CRYPTO") "TxHash" else "UTR"} could not be verified"
                }

                tx.update(
                    depRef,
                    mapOf(
                        "status" to if (approve) "APPROVED" else "REJECTED",
                        "adminRemark" to finalRemark,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )

                var shouldRewardReferral = false
                var tierLabel = ""
                var totalRewardInr = 0.0
                if (approve &&
                    refSettings.enabled &&
                    refSettings.qualifyingAction == "FIRST_APPROVED_DEPOSIT" &&
                    targetAmount >= refSettings.minQualifyingAmount &&
                    txReferralSnap != null && txReferralSnap.exists() &&
                    (txReferralSnap.getString("status") in listOf("PENDING", "VERIFIED", "QUALIFIED")) &&
                    (userSnap.getBoolean("referralRewarded") != true) &&
                    txReferrerSnap != null && txReferrerSnap.exists() &&
                    txReferrerSnap.getString("accountStatus") == "ACTIVE" &&
                    existingCreditedCount < refSettings.maxRewardsPerUser
                ) {
                    val (tier, baseReward) = refSettings.rewardForCount(existingCreditedCount)
                    val commission = if (refSettings.commissionPercent > 0.0) {
                        kotlin.math.round(targetAmount * refSettings.commissionPercent) / 100.0
                    } else 0.0
                    totalRewardInr = baseReward + commission
                    tierLabel = tier
                    shouldRewardReferral = totalRewardInr > 0.0
                }

                if (approve) {
                    val curDep = userSnap.getDouble("depositBalance") ?: 0.0
                    val userUpdates = mutableMapOf<String, Any>(
                        "depositBalance" to (curDep + targetAmount),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                    if (shouldRewardReferral) {
                        userUpdates["referralRewarded"] = true
                    }
                    tx.update(userRef, userUpdates)
                    tx.set(
                        db.collection("transactions").document(),
                        mapOf(
                            "userId" to targetUserId,
                            "type" to "DEPOSIT",
                            "walletBucket" to "DEPOSIT",
                            "amount" to targetAmount,
                            "tdsAmount" to 0.0,
                            "netAmount" to targetAmount,
                            "referenceId" to utr.take(90),
                            "description" to "Manual $payMethod Deposit Approved (Ref: ${utr.take(24)})",
                            "status" to "APPROVED",
                            "createdAt" to FieldValue.serverTimestamp()
                        )
                    )
                }

                if (shouldRewardReferral && txReferrerRef != null && txReferrerSnap != null && txReferralSnap != null) {
                    val bucket = refSettings.rewardWalletBucket
                    val field = if (bucket == "WINNING") "winningBalance" else "bonusBalance"
                    val curBal = txReferrerSnap.getDouble(field) ?: 0.0
                    tx.update(
                        txReferrerRef,
                        mapOf(
                            field to (curBal + totalRewardInr),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    )
                    tx.update(
                        referralRef,
                        mapOf(
                            "status" to "REWARDED",
                            "qualifyingAmount" to targetAmount,
                            "rewardAmountInr" to totalRewardInr,
                            "walletBucket" to bucket,
                            "tierLabel" to tierLabel,
                            "rewardedAt" to FieldValue.serverTimestamp()
                        )
                    )
                    tx.set(
                        db.collection("referralRewards").document(),
                        mapOf(
                            "referralId" to targetUserId,
                            "referrerId" to referrerId,
                            "referredId" to targetUserId,
                            "amountInr" to totalRewardInr,
                            "walletBucket" to bucket,
                            "tier" to tierLabel,
                            "status" to "CREDITED",
                            "createdAt" to FieldValue.serverTimestamp()
                        )
                    )
                    val maskedName = txReferralSnap.getString("referredNameMasked") ?: "friend"
                    tx.set(
                        db.collection("transactions").document(),
                        mapOf(
                            "userId" to referrerId,
                            "type" to "REFERRAL_BONUS",
                            "walletBucket" to bucket,
                            "amount" to totalRewardInr,
                            "tdsAmount" to 0.0,
                            "netAmount" to totalRewardInr,
                            "referenceId" to "REF-${targetUserId.take(8)}",
                            "description" to "$tierLabel referral reward ($maskedName)",
                            "status" to "COMPLETED",
                            "createdAt" to FieldValue.serverTimestamp()
                        )
                    )
                    tx.set(
                        db.collection("audit_logs").document(),
                        mapOf(
                            "adminId" to adminUid,
                            "adminEmail" to adminEmail,
                            "action" to "REFERRAL_REWARD_CREDITED",
                            "targetUserId" to referrerId,
                            "details" to "Credited ₹${totalRewardInr.toInt()} ($bucket, $tierLabel) for referral $targetUserId",
                            "createdAt" to FieldValue.serverTimestamp()
                        )
                    )
                }

                tx.set(
                    db.collection("audit_logs").document(),
                    mapOf(
                        "adminId" to adminUid,
                        "adminEmail" to adminEmail,
                        "action" to if (approve) "DEPOSIT_APPROVED" else "DEPOSIT_REJECTED",
                        "targetUserId" to targetUserId,
                        "details" to "${if (approve) "Approved" else "Rejected"} ₹${targetAmount.toInt()} (UTR: $utr)",
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )
            }.await()

            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun adminSaveReferralSettings(settings: ReferralSettings): Result<Unit> {
        val path = "referralSettings/config"
        return try {
            requireUserId()
            require(settings.tier1Max >= 1L) { "Tier 1 max referrals must be at least 1." }
            require(settings.tier2Max > settings.tier1Max) { "Tier 2 max referrals must exceed Tier 1 max." }
            require(settings.commissionPercent in 0.0..50.0) { "Commission % must be between 0 and 50." }
            require(settings.maxRewardsPerUser >= 1L) { "Max rewards per user must be at least 1." }

            db.collection("referralSettings").document("config").set(
                mapOf(
                    "enabled" to settings.enabled,
                    "qualifyingAction" to settings.qualifyingAction,
                    "minQualifyingAmount" to settings.minQualifyingAmount.coerceAtLeast(0.0),
                    "rewardWalletBucket" to settings.rewardWalletBucket,
                    "tier1Max" to settings.tier1Max,
                    "tier1RewardInr" to settings.tier1RewardInr.coerceAtLeast(0.0),
                    "tier2Max" to settings.tier2Max,
                    "tier2RewardInr" to settings.tier2RewardInr.coerceAtLeast(0.0),
                    "tier3RewardInr" to settings.tier3RewardInr.coerceAtLeast(0.0),
                    "commissionPercent" to settings.commissionPercent,
                    "maxRewardsPerUser" to settings.maxRewardsPerUser,
                    "wageringRuleNote" to settings.wageringRuleNote.trim().take(300),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            writeAuditLog(
                "UPDATE_REFERRAL_SETTINGS",
                "SYSTEM",
                "Enabled=${settings.enabled}, trigger=${settings.qualifyingAction}, bucket=${settings.rewardWalletBucket}, T1=₹${settings.tier1RewardInr.toInt()}"
            )
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun adminProcessReferralPayout(
        referralId: String,
        action: String, // CREDIT | REJECT | REVOKE
        reason: String
    ): Result<Unit> {
        val path = "referrals/$referralId"
        return try {
            val adminUid = requireUserId()
            val adminEmail = auth.currentUser?.email ?: "admin"
            val referralRef = db.collection("referrals").document(referralId)
            val preRefSnap = referralRef.get().await()
            if (!preRefSnap.exists()) throw IllegalStateException("Referral record not found.")

            val referrerId = preRefSnap.getString("referrerId") ?: ""
            val referredId = preRefSnap.getString("referredId") ?: ""
            if (referrerId == referredId) throw IllegalStateException("Self-referrals cannot be rewarded.")

            val settingsSnap = runCatching {
                db.collection("referralSettings").document("config").get().await()
            }.getOrNull()
            val settings = settingsSnap?.toObject(ReferralSettings::class.java) ?: ReferralSettings()

            val rewardsQuerySnap = db.collection("referralRewards")
                .whereEqualTo("referrerId", referrerId)
                .get()
                .await()
            val creditedCount = rewardsQuerySnap.documents.count { it.getString("status") == "CREDITED" }
            val activeRewardRefs = rewardsQuerySnap.documents.filter {
                it.getString("referralId") == referralId && it.getString("status") == "CREDITED"
            }.map { it.reference }

            db.runTransaction { tx ->
                val refSnap = tx.get(referralRef)
                if (!refSnap.exists()) throw IllegalStateException("Referral missing.")
                val curStatus = refSnap.getString("status") ?: ""
                val maskedName = refSnap.getString("referredNameMasked") ?: "friend"
                val referrerRef = db.collection("users").document(referrerId)
                val referredRef = db.collection("users").document(referredId)
                val referrerSnap = tx.get(referrerRef)
                val referredSnap = tx.get(referredRef)
                if (!referrerSnap.exists()) throw IllegalStateException("Referrer account missing.")

                when (action) {
                    "CREDIT" -> {
                        if (curStatus == "REWARDED") throw IllegalStateException("Referral is already rewarded.")
                        val (tierLabel, baseReward) = settings.rewardForCount(creditedCount)
                        val qualAmount = refSnap.getDouble("qualifyingAmount") ?: 0.0
                        val commission = if (settings.commissionPercent > 0.0 && qualAmount > 0.0) {
                            kotlin.math.round(qualAmount * settings.commissionPercent) / 100.0
                        } else 0.0
                        val totalReward = baseReward + commission
                        val bucket = settings.rewardWalletBucket
                        val field = if (bucket == "WINNING") "winningBalance" else "bonusBalance"
                        val curBal = referrerSnap.getDouble(field) ?: 0.0

                        tx.update(referrerRef, mapOf(field to (curBal + totalReward), "updatedAt" to FieldValue.serverTimestamp()))
                        if (referredSnap.exists()) {
                            tx.update(referredRef, mapOf("referralRewarded" to true, "updatedAt" to FieldValue.serverTimestamp()))
                        }
                        tx.update(
                            referralRef,
                            mapOf(
                                "status" to "REWARDED",
                                "rewardAmountInr" to totalReward,
                                "walletBucket" to bucket,
                                "tierLabel" to tierLabel,
                                "rewardedAt" to FieldValue.serverTimestamp()
                            )
                        )
                        tx.set(
                            db.collection("referralRewards").document(),
                            mapOf(
                                "referralId" to referralId,
                                "referrerId" to referrerId,
                                "referredId" to referredId,
                                "amountInr" to totalReward,
                                "walletBucket" to bucket,
                                "tier" to tierLabel,
                                "status" to "CREDITED",
                                "createdAt" to FieldValue.serverTimestamp()
                            )
                        )
                        tx.set(
                            db.collection("transactions").document(),
                            mapOf(
                                "userId" to referrerId,
                                "type" to "REFERRAL_BONUS",
                                "walletBucket" to bucket,
                                "amount" to totalReward,
                                "tdsAmount" to 0.0,
                                "netAmount" to totalReward,
                                "referenceId" to "REF-${referredId.take(8)}",
                                "description" to "Admin approved $tierLabel referral reward ($maskedName)",
                                "status" to "COMPLETED",
                                "createdAt" to FieldValue.serverTimestamp()
                            )
                        )
                        tx.set(
                            db.collection("audit_logs").document(),
                            mapOf(
                                "adminId" to adminUid,
                                "adminEmail" to adminEmail,
                                "action" to "REFERRAL_MANUAL_CREDIT",
                                "targetUserId" to referrerId,
                                "details" to "Credited ₹${totalReward.toInt()} ($bucket, $tierLabel) for $referralId ${reason.trim()}",
                                "createdAt" to FieldValue.serverTimestamp()
                            )
                        )
                    }

                    "REJECT" -> {
                        if (curStatus == "REWARDED") throw IllegalStateException("Use Revoke for an already rewarded referral.")
                        tx.update(
                            referralRef,
                            mapOf(
                                "status" to "REJECTED",
                                "fraudFlags" to reason.trim().ifBlank { "Rejected by Admin" }.take(200)
                            )
                        )
                        tx.set(
                            db.collection("audit_logs").document(),
                            mapOf(
                                "adminId" to adminUid,
                                "adminEmail" to adminEmail,
                                "action" to "REFERRAL_REJECTED",
                                "targetUserId" to referrerId,
                                "details" to "Rejected referral $referralId: ${reason.trim().ifBlank { "Ineligible" }}",
                                "createdAt" to FieldValue.serverTimestamp()
                            )
                        )
                    }

                    "REVOKE" -> {
                        if (curStatus != "REWARDED") throw IllegalStateException("Only rewarded referrals can be revoked.")
                        val rewardAmt = refSnap.getDouble("rewardAmountInr") ?: 0.0
                        val bucket = refSnap.getString("walletBucket") ?: "BONUS"
                        val field = if (bucket == "WINNING") "winningBalance" else "bonusBalance"
                        val curBal = referrerSnap.getDouble(field) ?: 0.0

                        tx.update(
                            referrerRef,
                            mapOf(
                                field to (curBal - rewardAmt).coerceAtLeast(0.0),
                                "updatedAt" to FieldValue.serverTimestamp()
                            )
                        )
                        tx.update(
                            referralRef,
                            mapOf(
                                "status" to "REVOKED",
                                "fraudFlags" to reason.trim().ifBlank { "Revoked by Admin" }.take(200)
                            )
                        )
                        activeRewardRefs.forEach { rRef ->
                            tx.update(rRef, mapOf("status" to "REVOKED"))
                        }
                        if (rewardAmt > 0.0) {
                            tx.set(
                                db.collection("transactions").document(),
                                mapOf(
                                    "userId" to referrerId,
                                    "type" to "REFERRAL_REVERSAL",
                                    "walletBucket" to bucket,
                                    "amount" to rewardAmt,
                                    "tdsAmount" to 0.0,
                                    "netAmount" to rewardAmt,
                                    "referenceId" to "REV-${referredId.take(8)}",
                                    "description" to "Referral reward reversed: ${reason.trim().ifBlank { "Policy violation" }}",
                                    "status" to "REVOKED",
                                    "createdAt" to FieldValue.serverTimestamp()
                                )
                            )
                        }
                        tx.set(
                            db.collection("audit_logs").document(),
                            mapOf(
                                "adminId" to adminUid,
                                "adminEmail" to adminEmail,
                                "action" to "REFERRAL_REVOKED",
                                "targetUserId" to referrerId,
                                "details" to "Revoked ₹${rewardAmt.toInt()} ($bucket) on $referralId: ${reason.trim().ifBlank { "Admin action" }}",
                                "createdAt" to FieldValue.serverTimestamp()
                            )
                        )
                    }

                    else -> throw IllegalArgumentException("Unknown referral action: $action")
                }
            }.await()

            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun adminProcessWithdrawal(
        withdrawalId: String,
        approve: Boolean,
        payoutUtr: String,
        remark: String
    ): Result<Unit> {
        val path = "withdrawals/$withdrawalId"
        return try {
            val adminUid = requireUserId()
            val adminEmail = auth.currentUser?.email ?: "admin"
            if (approve) {
                require(payoutUtr.trim().length >= 6) { "Enter the bank/UPI payout UTR reference." }
            }
            val wdRef = db.collection("withdrawals").document(withdrawalId)

            db.runTransaction { tx ->
                val wdSnap = tx.get(wdRef)
                if (!wdSnap.exists()) throw IllegalStateException("Withdrawal request not found.")
                if (wdSnap.getString("status") != "PENDING") {
                    throw IllegalStateException("Withdrawal already processed.")
                }

                val targetUserId = wdSnap.getString("userId") ?: ""
                val gross = wdSnap.getDouble("grossAmount") ?: 0.0
                val net = wdSnap.getDouble("netPayoutAmount") ?: 0.0
                val userRef = db.collection("users").document(targetUserId)
                val userSnap = tx.get(userRef)

                val finalRemark = remark.trim().ifBlank {
                    if (approve) "Paid manually (UTR: ${payoutUtr.trim()})" else "Withdrawal rejected & refunded"
                }

                tx.update(
                    wdRef,
                    mapOf(
                        "status" to if (approve) "APPROVED" else "REJECTED",
                        "payoutUtr" to if (approve) payoutUtr.trim() else "",
                        "adminRemark" to finalRemark,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )

                if (!approve && userSnap.exists()) {
                    val curWin = userSnap.getDouble("winningBalance") ?: 0.0
                    tx.update(
                        userRef,
                        mapOf(
                            "winningBalance" to (curWin + gross),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    )
                    tx.set(
                        db.collection("transactions").document(),
                        mapOf(
                            "userId" to targetUserId,
                            "type" to "WITHDRAWAL_REFUND",
                            "walletBucket" to "WINNING",
                            "amount" to gross,
                            "tdsAmount" to 0.0,
                            "netAmount" to gross,
                            "referenceId" to withdrawalId.take(24),
                            "description" to "Refund: $finalRemark",
                            "status" to "COMPLETED",
                            "createdAt" to FieldValue.serverTimestamp()
                        )
                    )
                }

                tx.set(
                    db.collection("audit_logs").document(),
                    mapOf(
                        "adminId" to adminUid,
                        "adminEmail" to adminEmail,
                        "action" to if (approve) "WITHDRAWAL_PAID" else "WITHDRAWAL_REJECTED",
                        "targetUserId" to targetUserId,
                        "details" to "${if (approve) "Paid ₹${net.toInt()} (UTR $payoutUtr)" else "Rejected & refunded ₹${gross.toInt()}"}",
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )
            }.await()

            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun adminCreateTournament(
        title: String,
        mode: String,
        mapName: String,
        entryFee: Double,
        prizePool: Double,
        perKillReward: Double,
        maxSlots: Long,
        startTimeLabel: String
    ): Result<Unit> {
        val path = "tournaments"
        return try {
            requireUserId()
            require(title.trim().length >= 3) { "Enter a valid tournament title." }
            db.collection("tournaments").document().set(
                mapOf(
                    "title" to title.trim(),
                    "mode" to mode,
                    "mapName" to mapName.trim().ifBlank { "Bermuda" },
                    "entryFee" to entryFee.coerceAtLeast(0.0),
                    "prizePool" to prizePool.coerceAtLeast(0.0),
                    "perKillReward" to perKillReward.coerceAtLeast(0.0),
                    "maxSlots" to maxSlots.coerceIn(2L, 100L),
                    "filledSlots" to 0L,
                    "startTimeLabel" to startTimeLabel.trim().ifBlank { "Scheduled" },
                    "status" to "UPCOMING",
                    "roomId" to "",
                    "roomPassword" to "",
                    "roomReleased" to false,
                    "resultSummary" to "",
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            writeAuditLog("TOURNAMENT_CREATED", "SYSTEM", "Created $title ($mode, ₹${prizePool.toInt()})")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun adminUpdateTournamentRoomAndStatus(
        tournamentId: String,
        roomId: String,
        roomPassword: String,
        roomReleased: Boolean,
        status: String
    ): Result<Unit> {
        val path = "tournaments/$tournamentId"
        return try {
            requireUserId()
            db.collection("tournaments").document(tournamentId).update(
                mapOf(
                    "roomId" to roomId.trim(),
                    "roomPassword" to roomPassword.trim(),
                    "roomReleased" to roomReleased,
                    "status" to status,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            writeAuditLog("TOURNAMENT_ROOM_UPDATED", "SYSTEM", "Tournament $tournamentId -> $status, released=$roomReleased")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun adminDistributeTournamentPrize(
        tournamentId: String,
        registrationId: String,
        kills: Long,
        prizeAmount: Double,
        resultSummary: String
    ): Result<Unit> {
        val path = "tournaments/$tournamentId"
        return try {
            val adminUid = requireUserId()
            val adminEmail = auth.currentUser?.email ?: "admin"
            val regRef = db.collection("tournament_registrations").document(registrationId)
            val tourneyRef = db.collection("tournaments").document(tournamentId)

            db.runTransaction { tx ->
                val regSnap = tx.get(regRef)
                val tourneySnap = tx.get(tourneyRef)
                if (!regSnap.exists() || !tourneySnap.exists()) {
                    throw IllegalStateException("Registration or tournament missing.")
                }
                val winnerUid = regSnap.getString("userId") ?: ""
                val ign = regSnap.getString("ign") ?: ""
                val userRef = db.collection("users").document(winnerUid)
                val userSnap = tx.get(userRef)
                if (!userSnap.exists()) throw IllegalStateException("Winner user missing.")

                val curWin = userSnap.getDouble("winningBalance") ?: 0.0
                val prevPrize = regSnap.getDouble("prizeWon") ?: 0.0

                tx.update(
                    userRef,
                    mapOf(
                        "winningBalance" to (curWin + prizeAmount),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                tx.update(
                    regRef,
                    mapOf(
                        "kills" to kills,
                        "prizeWon" to (prevPrize + prizeAmount)
                    )
                )
                tx.update(
                    tourneyRef,
                    mapOf(
                        "status" to "COMPLETED",
                        "resultSummary" to resultSummary.ifBlank { "Winner: $ign ($kills kills)" },
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )
                if (prizeAmount > 0.0) {
                    tx.set(
                        db.collection("transactions").document(),
                        mapOf(
                            "userId" to winnerUid,
                            "type" to "TOURNAMENT_WIN",
                            "walletBucket" to "WINNING",
                            "amount" to prizeAmount,
                            "tdsAmount" to 0.0,
                            "netAmount" to prizeAmount,
                            "referenceId" to tournamentId.take(24),
                            "description" to "Prize won in ${tourneySnap.getString("title") ?: "Match"} ($ign)",
                            "status" to "COMPLETED",
                            "createdAt" to FieldValue.serverTimestamp()
                        )
                    )
                }
                tx.set(
                    db.collection("audit_logs").document(),
                    mapOf(
                        "adminId" to adminUid,
                        "adminEmail" to adminEmail,
                        "action" to "PRIZE_DISTRIBUTED",
                        "targetUserId" to winnerUid,
                        "details" to "Credited ₹${prizeAmount.toInt()} to $ign ($kills kills)",
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )
            }.await()

            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun adminCreateGameRound(
        gameType: String,
        title: String,
        periodCode: String,
        multiplier: Double,
        minStake: Double,
        maxStake: Double,
        market: String = "",
        endsAtMillis: Long = 0L,
        singleNumberMultiplier: Double = 9.0
    ): Result<Unit> {
        val path = "game_rounds"
        return try {
            requireUserId()
            require(title.trim().length >= 2 && periodCode.trim().length >= 2) {
                "Enter round title and period code."
            }
            val resolvedMarket = market.trim().uppercase().ifBlank {
                if (gameType == "BIG_SMALL") "BIG_SMALL" else "GALI"
            }
            val payload = mutableMapOf<String, Any>(
                "gameType" to gameType,
                "market" to resolvedMarket,
                "title" to title.trim(),
                "periodCode" to periodCode.trim(),
                "status" to "OPEN",
                "settlementMode" to "MANUAL",
                "payoutMultiplier" to multiplier.coerceAtLeast(1.1),
                "singleNumberMultiplier" to singleNumberMultiplier.coerceIn(1.0, 10.0),
                "winningOutcome" to "",
                "minStake" to minStake.coerceAtLeast(10.0),
                "maxStake" to maxStake.coerceAtLeast(minStake),
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (endsAtMillis > 0L) {
                payload["endsAtMillis"] = endsAtMillis
            }
            db.collection("game_rounds").document().set(payload).await()
            writeAuditLog("GAME_ROUND_CREATED", "SYSTEM", "Opened $resolvedMarket round $periodCode")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun adminUpdateGameRoundSettlementMode(roundId: String, mode: String): Result<Unit> {
        val path = "game_rounds/$roundId"
        return try {
            requireUserId()
            val cleanMode = if (mode.uppercase() == "AUTO") "AUTO" else "MANUAL"
            db.collection("game_rounds").document(roundId).update(
                mapOf(
                    "settlementMode" to cleanMode,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            writeAuditLog("GAME_ROUND_MODE", "SYSTEM", "Round $roundId settlementMode -> $cleanMode")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun adminAutoSettleLeastPayoutRound(roundId: String): Result<String> {
        val path = "game_rounds/$roundId"
        return try {
            requireUserId()
            val roundSnap = db.collection("game_rounds").document(roundId).get().await()
            if (!roundSnap.exists()) throw IllegalStateException("Round not found.")
            if (roundSnap.getString("status") == "SETTLED") throw IllegalStateException("Round already settled.")

            val gameType = roundSnap.getString("gameType") ?: "BIG_SMALL"
            val entriesSnap = db.collection("game_entries")
                .whereEqualTo("roundId", roundId)
                .get()
                .await()
            val entries = entriesSnap.toObjects(GameEntry::class.java)
            val summary = LeastPayoutEngine.summarizeRoundPool(gameType, entries)
            val chosenOutcome = summary.leastPayoutOutcome

            adminSettleGameRound(roundId, chosenOutcome, isAutoMode = true).getOrThrow()
            Result.success(chosenOutcome)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun adminSettleGameRound(
        roundId: String,
        winningOutcome: String,
        isAutoMode: Boolean = false
    ): Result<Unit> {
        val path = "game_rounds/$roundId"
        return try {
            requireUserId()
            val rawOutcome = winningOutcome.trim().uppercase()
            require(rawOutcome.isNotEmpty()) { "Enter the winning outcome." }

            val roundRef = db.collection("game_rounds").document(roundId)
            val entriesSnap = db.collection("game_entries")
                .whereEqualTo("roundId", roundId)
                .get()
                .await()

            var settledOutcomeLabel = rawOutcome
            db.runTransaction { tx ->
                val roundSnap = tx.get(roundRef)
                if (!roundSnap.exists()) throw IllegalStateException("Round not found.")
                if (roundSnap.getString("status") == "SETTLED") {
                    throw IllegalStateException("Round already settled.")
                }

                val gameType = roundSnap.getString("gameType") ?: "BIG_SMALL"
                val cleanOutcome = if (gameType == "BIG_SMALL") {
                    if (rawOutcome.length == 1 && rawOutcome[0].isDigit()) {
                        rawOutcome
                    } else if (rawOutcome == "BIG" || rawOutcome == "SMALL") {
                        rawOutcome
                    } else {
                        throw IllegalArgumentException("For Big/Small, enter a digit (0–9), BIG, or SMALL.")
                    }
                } else {
                    val digits = rawOutcome.filter { it.isDigit() }
                    require(digits.length in 1..2) { "For Gali/Disawar, enter a 2-digit number (00–99)." }
                    digits.padStart(2, '0')
                }
                settledOutcomeLabel = cleanOutcome

                val digitOutcome = if (gameType == "BIG_SMALL" && cleanOutcome.length == 1 && cleanOutcome[0].isDigit()) {
                    cleanOutcome.toInt()
                } else null
                val bigOrSmallSize = when {
                    digitOutcome != null -> if (digitOutcome >= 5) "BIG" else "SMALL"
                    cleanOutcome == "BIG" || cleanOutcome == "SMALL" -> cleanOutcome
                    else -> ""
                }
                val colorParityKey = digitOutcome?.let { if (it % 2 == 1) "JADE" else "CYAN" } ?: ""
                val isVioletDigit = digitOutcome == 0 || digitOutcome == 5

                fun isWinningSelection(selection: String): Boolean {
                    val sel = selection.trim().uppercase()
                    if (gameType == "BIG_SMALL") {
                        return sel == cleanOutcome ||
                            (bigOrSmallSize.isNotEmpty() && sel == bigOrSmallSize) ||
                            (colorParityKey.isNotEmpty() && sel == colorParityKey) ||
                            (isVioletDigit && sel == "VIOLET")
                    }
                    return sel.padStart(2, '0') == cleanOutcome
                }

                // Read all winner user docs first before any writes
                val openEntries = entriesSnap.documents.filter { (it.getString("status") ?: "") == "OPEN" }
                val winningEntries = openEntries.filter { isWinningSelection(it.getString("selection") ?: "") }
                val losingEntries = openEntries.filter { !isWinningSelection(it.getString("selection") ?: "") }

                val payoutByUser = mutableMapOf<String, Double>()
                winningEntries.forEach { doc ->
                    val uid = doc.getString("userId") ?: ""
                    val pot = doc.getDouble("potentialPayout") ?: 0.0
                    if (uid.isNotEmpty() && pot > 0.0) {
                        payoutByUser[uid] = (payoutByUser[uid] ?: 0.0) + pot
                    }
                }
                val userSnaps = payoutByUser.keys.associateWith { uid ->
                    tx.get(db.collection("users").document(uid))
                }

                tx.update(
                    roundRef,
                    mapOf(
                        "status" to "SETTLED",
                        "settlementMode" to if (isAutoMode) "AUTO" else (roundSnap.getString("settlementMode") ?: "MANUAL"),
                        "winningOutcome" to cleanOutcome,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                )

                winningEntries.forEach { doc ->
                    val pot = doc.getDouble("potentialPayout") ?: 0.0
                    tx.update(doc.reference, mapOf("status" to "WON", "payout" to pot))
                }
                losingEntries.forEach { doc ->
                    tx.update(doc.reference, mapOf("status" to "LOST", "payout" to 0.0))
                }

                payoutByUser.forEach { (uid, winAmt) ->
                    val uSnap = userSnaps[uid]
                    if (uSnap != null && uSnap.exists()) {
                        val curWin = uSnap.getDouble("winningBalance") ?: 0.0
                        tx.update(
                            uSnap.reference,
                            mapOf(
                                "winningBalance" to (curWin + winAmt),
                                "updatedAt" to FieldValue.serverTimestamp()
                            )
                        )
                        tx.set(
                            db.collection("transactions").document(),
                            mapOf(
                                "userId" to uid,
                                "type" to "GAME_WIN",
                                "walletBucket" to "WINNING",
                                "amount" to winAmt,
                                "tdsAmount" to 0.0,
                                "netAmount" to winAmt,
                                "referenceId" to roundId.take(24),
                                "description" to "Won $gameType ($cleanOutcome)",
                                "status" to "COMPLETED",
                                "createdAt" to FieldValue.serverTimestamp()
                            )
                        )
                    }
                }
            }.await()

            writeAuditLog(
                if (isAutoMode) "GAME_ROUND_AUTO_SETTLED" else "GAME_ROUND_SETTLED",
                "SYSTEM",
                "Settled round $roundId (${if (isAutoMode) "AUTO Least-Payout" else "MANUAL"}) -> $settledOutcomeLabel"
            )
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun adminReviewKyc(targetUserId: String, approve: Boolean): Result<Unit> {
        val path = "users/$targetUserId"
        return try {
            requireUserId()
            val nextStatus = if (approve) "VERIFIED" else "REJECTED"
            db.collection("users").document(targetUserId).update(
                mapOf(
                    "kycStatus" to nextStatus,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            writeAuditLog(if (approve) "KYC_APPROVED" else "KYC_REJECTED", targetUserId, "Set KYC status to $nextStatus")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun adminToggleBanUser(targetUserId: String, ban: Boolean): Result<Unit> {
        val path = "users/$targetUserId"
        return try {
            requireUserId()
            val next = if (ban) "BANNED" else "ACTIVE"
            db.collection("users").document(targetUserId).update(
                mapOf(
                    "accountStatus" to next,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            writeAuditLog(if (ban) "USER_BANNED" else "USER_UNBANNED", targetUserId, "Set account status to $next")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun adminAdjustUserWallet(
        targetUserId: String,
        bucket: String,
        deltaAmount: Double,
        reason: String
    ): Result<Unit> {
        val path = "users/$targetUserId"
        return try {
            val adminUid = requireUserId()
            val adminEmail = auth.currentUser?.email ?: "admin"
            require(reason.trim().length >= 3) { "Mandatory reason required for wallet adjustment." }
            require(deltaAmount != 0.0) { "Adjustment amount cannot be zero." }

            val userRef = db.collection("users").document(targetUserId)
            db.runTransaction { tx ->
                val snap = tx.get(userRef)
                if (!snap.exists()) throw IllegalStateException("User not found.")
                val field = when (bucket) {
                    "WINNING" -> "winningBalance"
                    "BONUS" -> "bonusBalance"
                    else -> "depositBalance"
                }
                val current = snap.getDouble(field) ?: 0.0
                val updated = (current + deltaAmount).coerceAtLeast(0.0)

                tx.update(
                    userRef,
                    mapOf(field to updated, "updatedAt" to FieldValue.serverTimestamp())
                )
                tx.set(
                    db.collection("transactions").document(),
                    mapOf(
                        "userId" to targetUserId,
                        "type" to "ADMIN_ADJUSTMENT",
                        "walletBucket" to bucket,
                        "amount" to kotlin.math.abs(deltaAmount),
                        "tdsAmount" to 0.0,
                        "netAmount" to kotlin.math.abs(deltaAmount),
                        "referenceId" to "ADM-${UUID.randomUUID().toString().take(6).uppercase()}",
                        "description" to "${if (deltaAmount >= 0) "+" else "-"}₹${kotlin.math.abs(deltaAmount).toInt()}: ${reason.trim()}",
                        "status" to "COMPLETED",
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )
                tx.set(
                    db.collection("audit_logs").document(),
                    mapOf(
                        "adminId" to adminUid,
                        "adminEmail" to adminEmail,
                        "action" to "MANUAL_WALLET_ADJUST",
                        "targetUserId" to targetUserId,
                        "details" to "$bucket ${if (deltaAmount >= 0) "+" else ""}₹$deltaAmount | ${reason.trim()}",
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )
            }.await()

            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun adminReplyTicket(ticketId: String, reply: String, closeTicket: Boolean): Result<Unit> {
        val path = "support_tickets/$ticketId"
        return try {
            requireUserId()
            require(reply.trim().isNotEmpty() || closeTicket) { "Reply cannot be empty." }
            val nextStatus = if (closeTicket) "CLOSED" else "IN_PROGRESS"
            db.collection("support_tickets").document(ticketId).update(
                mapOf(
                    "adminReply" to reply.trim(),
                    "status" to nextStatus,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            writeAuditLog("TICKET_UPDATED", "SYSTEM", "Ticket $ticketId -> $nextStatus")
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun adminCreateAnnouncement(title: String, message: String): Result<Unit> {
        val path = "announcements"
        return try {
            requireUserId()
            require(title.trim().length >= 2 && message.trim().length >= 2) {
                "Enter announcement title and message."
            }
            db.collection("announcements").document().set(
                mapOf(
                    "title" to title.trim(),
                    "message" to message.trim(),
                    "active" to true,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).await()
            writeAuditLog("ANNOUNCEMENT_CREATED", "SYSTEM", title.trim())
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun adminToggleAnnouncement(announcementId: String, active: Boolean): Result<Unit> {
        val path = "announcements/$announcementId"
        return try {
            requireUserId()
            db.collection("announcements").document(announcementId).update("active", active).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }
}
