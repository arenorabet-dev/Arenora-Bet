package com.example.data

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

@Keep
@IgnoreExtraProperties
data class AppConfig(
    @DocumentId val id: String = "",
    val activeUpiId: String = "",
    val merchantName: String = "Arenora Esports",
    val upiQrImageBase64: String = "",
    val cryptoEnabled: Boolean = false,
    val cryptoNetwork: String = "USDT (TRC20)",
    val cryptoWalletAddress: String = "",
    val cryptoInrRate: Double = 85.0,
    val minDeposit: Double = 50.0,
    val maxDeposit: Double = 50000.0,
    val minWithdraw: Double = 200.0,
    val maxWithdraw: Double = 50000.0,
    val bigSmallEnabled: Boolean = true,
    val numberDrawEnabled: Boolean = true,
    val dailyBetLimit: Double = 10000.0,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class Announcement(
    @DocumentId val id: String = "",
    val title: String = "",
    val message: String = "",
    val active: Boolean = true,
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class UserProfile(
    @DocumentId val id: String = "",
    val userId: String = "",
    val name: String = "",
    val email: String = "",
    val phone: String = "",
    val role: String = "USER",
    val accountStatus: String = "ACTIVE",
    val kycStatus: String = "UNVERIFIED",
    val kycPanNumber: String = "",
    val kycGovIdNumber: String = "",
    val kycDocSummary: String = "",
    val kycImageBase64: String = "",
    val depositBalance: Double = 0.0,
    val winningBalance: Double = 0.0,
    val bonusBalance: Double = 0.0,
    val savedUpiId: String = "",
    val savedBankAccount: String = "",
    val savedBankIfsc: String = "",
    val referralCode: String = "",
    val referredBy: String = "",
    val referralRewarded: Boolean = false,
    val ageAndStateDeclared: Boolean = false,
    val tcAccepted: Boolean = false,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class Tournament(
    @DocumentId val id: String = "",
    val title: String = "",
    val mode: String = "SOLO",
    val mapName: String = "Bermuda",
    val entryFee: Double = 0.0,
    val prizePool: Double = 0.0,
    val perKillReward: Double = 0.0,
    val maxSlots: Long = 48L,
    val filledSlots: Long = 0L,
    val startTimeLabel: String = "",
    val status: String = "UPCOMING",
    val roomId: String = "",
    val roomPassword: String = "",
    val roomReleased: Boolean = false,
    val resultSummary: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class TournamentRegistration(
    @DocumentId val id: String = "",
    val tournamentId: String = "",
    val userId: String = "",
    val userName: String = "",
    val ign: String = "",
    val uid: String = "",
    val entryFeePaid: Double = 0.0,
    val kills: Long = 0L,
    val prizeWon: Double = 0.0,
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class DepositRequest(
    @DocumentId val id: String = "",
    val userId: String = "",
    val userName: String = "",
    val amount: Double = 0.0,
    val paymentMethod: String = "UPI",
    val cryptoNetwork: String = "",
    val cryptoAmount: String = "",
    val utrNumber: String = "",
    val upiIdUsed: String = "",
    val screenshotBase64: String = "",
    val status: String = "PENDING",
    val adminRemark: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class WithdrawalRequest(
    @DocumentId val id: String = "",
    val userId: String = "",
    val userName: String = "",
    val grossAmount: Double = 0.0,
    val tdsAmount: Double = 0.0,
    val netPayoutAmount: Double = 0.0,
    val payoutMethod: String = "UPI",
    val upiId: String = "",
    val bankAccount: String = "",
    val bankIfsc: String = "",
    val cryptoNetwork: String = "",
    val cryptoAddress: String = "",
    val status: String = "PENDING",
    val payoutUtr: String = "",
    val adminRemark: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class WalletTransaction(
    @DocumentId val id: String = "",
    val userId: String = "",
    val type: String = "",
    val walletBucket: String = "DEPOSIT",
    val amount: Double = 0.0,
    val tdsAmount: Double = 0.0,
    val netAmount: Double = 0.0,
    val referenceId: String = "",
    val description: String = "",
    val status: String = "COMPLETED",
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class GameRound(
    @DocumentId val id: String = "",
    val gameType: String = "BIG_SMALL",
    val market: String = "",
    val title: String = "",
    val periodCode: String = "",
    val status: String = "OPEN",
    val settlementMode: String = "MANUAL",
    val payoutMultiplier: Double = 1.95,
    val singleNumberMultiplier: Double = 9.0,
    val winningOutcome: String = "",
    val minStake: Double = 10.0,
    val maxStake: Double = 10000.0,
    val endsAtMillis: Long = 0L,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class GameEntry(
    @DocumentId val id: String = "",
    val userId: String = "",
    val roundId: String = "",
    val gameType: String = "BIG_SMALL",
    val market: String = "",
    val selection: String = "",
    val stake: Double = 0.0,
    val potentialPayout: Double = 0.0,
    val status: String = "OPEN",
    val payout: Double = 0.0,
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class SupportTicket(
    @DocumentId val id: String = "",
    val userId: String = "",
    val userName: String = "",
    val category: String = "",
    val referenceId: String = "",
    val subject: String = "",
    val message: String = "",
    val status: String = "OPEN",
    val adminReply: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class AuditLog(
    @DocumentId val id: String = "",
    val adminId: String = "",
    val adminEmail: String = "",
    val action: String = "",
    val targetUserId: String = "",
    val details: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class ReferralSettings(
    @DocumentId val id: String = "",
    val enabled: Boolean = true,
    val qualifyingAction: String = "FIRST_APPROVED_DEPOSIT", // FIRST_APPROVED_DEPOSIT | FIRST_PAID_TOURNAMENT
    val minQualifyingAmount: Double = 50.0,
    val rewardWalletBucket: String = "BONUS", // BONUS | WINNING
    val tier1Max: Long = 5L,
    val tier1RewardInr: Double = 50.0,
    val tier2Max: Long = 15L,
    val tier2RewardInr: Double = 75.0,
    val tier3RewardInr: Double = 100.0,
    val commissionPercent: Double = 0.0,
    val maxRewardsPerUser: Long = 50L,
    val wageringRuleNote: String = "Bonus Cash can be used up to 15% per paid tournament or game entry; tournament & match winnings move to Withdrawable Winning Balance.",
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun rewardForCount(existingRewardedCount: Int): Pair<String, Double> {
        val nextCount = existingRewardedCount + 1
        return when {
            nextCount <= tier1Max -> "Tier 1" to tier1RewardInr
            nextCount <= tier2Max -> "Tier 2" to tier2RewardInr
            else -> "Tier 3" to tier3RewardInr
        }
    }
}

@Keep
@IgnoreExtraProperties
data class Referral(
    @DocumentId val id: String = "",
    val referrerId: String = "",
    val referredId: String = "",
    val referredNameMasked: String = "",
    val referralCodeUsed: String = "",
    val status: String = "PENDING", // PENDING | VERIFIED | QUALIFIED | REWARDED | REJECTED | REVOKED
    val qualifyingAmount: Double = 0.0,
    val rewardAmountInr: Double = 0.0,
    val walletBucket: String = "BONUS",
    val tierLabel: String = "",
    val fraudFlags: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    val verifiedAt: Timestamp? = null,
    val qualifiedAt: Timestamp? = null,
    val rewardedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class ReferralReward(
    @DocumentId val id: String = "",
    val referralId: String = "",
    val referrerId: String = "",
    val referredId: String = "",
    val amountInr: Double = 0.0,
    val walletBucket: String = "BONUS",
    val tier: String = "Tier 1",
    val status: String = "CREDITED", // CREDITED | REVOKED
    @ServerTimestamp val createdAt: Timestamp? = null
)

data class FaqItem(
    val id: String,
    val category: String,
    val question: String,
    val answer: String
)

object ArenoraCompliance {
    val RESTRICTED_STATES = listOf(
        "Andhra Pradesh",
        "Assam",
        "Nagaland",
        "Odisha",
        "Sikkim",
        "Telangana"
    )

    val faqs = listOf(
        FaqItem(
            id = "faq_deposit",
            category = "Manual UPI Deposits",
            question = "How do manual UPI QR / UTR deposits work?",
            answer = "Copy the Admin UPI ID or scan the UPI QR code shown on the Add Cash screen, complete the transfer in your UPI app, then submit the exact amount and 12-digit UTR reference (plus optional receipt image). Once the Admin verifies the UTR, your Deposit Balance is credited."
        ),
        FaqItem(
            id = "faq_withdraw",
            category = "Withdrawals & 30% TDS",
            question = "What are the requirements for withdrawals and TDS deductions?",
            answer = "KYC verification (PAN + Govt ID approval) is mandatory before requesting a withdrawal from your Winning Balance. In compliance with Indian Income Tax Section 194BA, 30% TDS is calculated on net winnings before manual Bank/UPI payout."
        ),
        FaqItem(
            id = "faq_referral",
            category = "Real INR Referrals",
            question = "How do Real INR (₹) referral rewards work?",
            answer = "Share your unique invite code or link. When your friend signs up with a verified email and completes the qualifying deposit or paid tournament entry configured by Admin, your tiered INR reward is credited atomically to your Bonus or Winning Balance."
        ),
        FaqItem(
            id = "faq_room",
            category = "Free Fire Custom Rooms",
            question = "When are Room ID and Password visible?",
            answer = "Only players who have joined the tournament with their Free Fire IGN and numeric UID can view the Room ID and Password once the Admin releases them shortly before match start."
        ),
        FaqItem(
            id = "faq_fairplay",
            category = "Fair-Play & Anti-Cheat",
            question = "What happens if teaming, hacking, or emulator bypass is detected?",
            answer = "Any player using unauthorized scripts, teaming in Solo/Duo, or submitting forged UTR/KYC documents is permanently banned and forfeits contest winnings."
        )
    )

    const val TERMS_AND_PRIVACY_TEXT = """1. Eligibility & Restricted Jurisdictions (18+)
You must be 18 years or older to participate on Arenora. Users residing in restricted Indian states (Andhra Pradesh, Assam, Nagaland, Odisha, Sikkim, and Telangana) or any jurisdiction prohibiting paid skill/esports contests are strictly barred from depositing or joining paid matches.

2. Manual UPI & Crypto Deposits (UTR / TxHash Verification)
All deposits are processed manually via the active Admin UPI ID / QR or approved Crypto Wallet published in the Wallet screen. Submitting duplicate, tampered, or invalid UTR / TxHash references may result in permanent account suspension.

3. Withdrawals (UPI / Bank / Crypto), KYC & Section 194BA TDS
Only verified Winning Balance is eligible for withdrawal to your Bank Account, UPI ID, or Crypto Wallet after Admin KYC verification (PAN + Govt ID). Net winnings are subject to 30% TDS under Section 194BA of the Income Tax Act.

4. Fair Play & Responsible Gaming
Play responsibly. Financial risk involved. Do not share room credentials outside your registered lobby. Admin audit logs record every wallet adjustment, payout approval, and match settlement."""
}

data class OutcomeLiability(
    val outcome: String,
    val directStake: Double,
    val totalPayoutLiability: Double,
    val ticketCount: Int
)

data class RoundPoolSummary(
    val totalStake: Double,
    val totalTickets: Int,
    val stakeBySelection: Map<String, Double>,
    val ticketsBySelection: Map<String, Int>,
    val outcomeLiabilities: List<OutcomeLiability>,
    val leastPayoutOutcome: String,
    val leastPayoutAmount: Double
)

object LeastPayoutEngine {
    fun summarizeRoundPool(
        gameType: String,
        entries: List<GameEntry>,
        randomSeed: Int = kotlin.random.Random.nextInt()
    ): RoundPoolSummary {
        val openEntries = entries.filter { it.status == "OPEN" }
        val stakeBySel = mutableMapOf<String, Double>()
        val ticketsBySel = mutableMapOf<String, Int>()
        var totalStake = 0.0

        openEntries.forEach { e ->
            val key = normalizeSelection(gameType, e.selection)
            totalStake += e.stake
            stakeBySel[key] = (stakeBySel[key] ?: 0.0) + e.stake
            ticketsBySel[key] = (ticketsBySel[key] ?: 0) + 1
        }

        val candidates: List<String> = if (gameType == "BIG_SMALL") {
            (0..9).map { it.toString() }
        } else {
            (0..99).map { it.toString().padStart(2, '0') }
        }

        val liabilities = candidates.map { outcome ->
            if (gameType == "BIG_SMALL") {
                val digit = outcome.toInt()
                val sizeKey = if (digit >= 5) "BIG" else "SMALL"
                val parityColorKey = if (digit % 2 == 1) "JADE" else "CYAN"
                val isViolet = (digit == 0 || digit == 5)
                val matching = openEntries.filter { e ->
                    val sel = e.selection.trim().uppercase()
                    sel == outcome ||
                        sel == sizeKey ||
                        sel == parityColorKey ||
                        (isViolet && sel == "VIOLET")
                }
                val direct = stakeBySel[outcome] ?: 0.0
                val totalPay = matching.sumOf { it.potentialPayout }
                OutcomeLiability(
                    outcome = outcome,
                    directStake = direct,
                    totalPayoutLiability = totalPay,
                    ticketCount = matching.size
                )
            } else {
                val matching = openEntries.filter { e ->
                    normalizeSelection("NUMBER_DRAW", e.selection) == outcome
                }
                OutcomeLiability(
                    outcome = outcome,
                    directStake = stakeBySel[outcome] ?: 0.0,
                    totalPayoutLiability = matching.sumOf { it.potentialPayout },
                    ticketCount = matching.size
                )
            }
        }

        val minLiability = liabilities.minOf { it.totalPayoutLiability }
        val tied = liabilities.filter { kotlin.math.abs(it.totalPayoutLiability - minLiability) < 0.001 }
        val pickedIndex = kotlin.math.abs(randomSeed) % tied.size
        val best = tied[pickedIndex]

        return RoundPoolSummary(
            totalStake = totalStake,
            totalTickets = openEntries.size,
            stakeBySelection = stakeBySel,
            ticketsBySelection = ticketsBySel,
            outcomeLiabilities = liabilities,
            leastPayoutOutcome = best.outcome,
            leastPayoutAmount = best.totalPayoutLiability
        )
    }

    private fun normalizeSelection(gameType: String, raw: String): String {
        val clean = raw.trim().uppercase()
        return if (gameType == "BIG_SMALL") {
            clean
        } else {
            val digits = clean.filter { it.isDigit() }
            if (digits.isNotEmpty()) digits.padStart(2, '0') else clean
        }
    }
}
