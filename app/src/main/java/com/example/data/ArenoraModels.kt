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
    val colorPredictionEnabled: Boolean = true,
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
    val imageBase64: String = "",
    val bannerType: String = "OFFER",
    val active: Boolean = true,
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class PromoCode(
    @DocumentId val id: String = "",
    val code: String = "",
    val description: String = "",
    val bonusType: String = "PERCENT", // PERCENT | FLAT
    val bonusValue: Double = 10.0,
    val minDeposit: Double = 100.0,
    val maxBonus: Double = 500.0,
    val maxUses: Long = 100L,
    val usedCount: Long = 0L,
    val active: Boolean = true,
    @ServerTimestamp val createdAt: Timestamp? = null
) {
    fun computeBonusForDeposit(depositAmount: Double): Double {
        if (!active || usedCount >= maxUses || depositAmount < minDeposit) return 0.0
        val raw = if (bonusType.equals("FLAT", ignoreCase = true)) {
            bonusValue
        } else {
            depositAmount * (bonusValue / 100.0)
        }
        val capped = if (maxBonus > 0.0) minOf(raw, maxBonus) else raw
        return kotlin.math.floor(capped).coerceAtLeast(0.0)
    }
}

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
    val bannerImageBase64: String = "",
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
    val promoCode: String = "",
    val promoBonusAmount: Double = 0.0,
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
    val settlementMode: String = "AUTO",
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
    val qualifyingAction: String = "FIRST_APPROVED_DEPOSIT",
    val minQualifyingAmount: Double = 50.0,
    val rewardWalletBucket: String = "BONUS",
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
    val status: String = "PENDING",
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
    val status: String = "CREDITED",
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
            category = "UPI, Crypto & Promo Codes",
            question = "How do manual UPI QR / Crypto deposits and Promo Codes work?",
            answer = "Copy the Admin UPI ID / scan QR or pay to the active USDT wallet, enter a valid Promo Code if available, and submit your 12-digit UTR or TxHash. Once Admin approves, your Deposit Cash plus any Promo Bonus is credited instantly."
        ),
        FaqItem(
            id = "faq_withdraw",
            category = "Withdrawals & 30% TDS",
            question = "How do Winning Balance withdrawals and TDS work?",
            answer = "You can withdraw directly from your Winning Balance to UPI, Bank Account, or Crypto Wallet without separate document upload. Under Indian Income Tax Section 194BA, 30% TDS applies on net winnings before manual payout."
        ),
        FaqItem(
            id = "faq_games",
            category = "3-Min Auto Games",
            question = "How do Big/Small 3-Min and Color Prediction 3-Min settle?",
            answer = "Both lobbies run 3-minute rounds and lock entries during the final 30 seconds. At 00:00, results settle automatically via Least-Payout (or Admin manual override if selected prior to cutoff)."
        ),
        FaqItem(
            id = "faq_room",
            category = "Free Fire Custom Rooms",
            question = "When are Room ID and Password visible?",
            answer = "Only players who have joined the tournament with their Free Fire IGN and numeric UID can view the Room ID and Password once released before match start."
        ),
        FaqItem(
            id = "faq_fairplay",
            category = "Fair-Play & Anti-Cheat",
            question = "What happens if teaming, hacking, or forged UTR is detected?",
            answer = "Any player using scripts, teaming in Solo/Duo, or submitting duplicate/fake UTR or TxHash entries is permanently blocked and forfeits contest winnings."
        )
    )

    const val TERMS_AND_PRIVACY_TEXT = """1. Eligibility & Restricted Jurisdictions (18+)
You must be 18 years or older to participate on Arenora Bet. Users residing in restricted Indian states (Andhra Pradesh, Assam, Nagaland, Odisha, Sikkim, and Telangana) or any jurisdiction prohibiting paid contests are barred from depositing or joining paid matches.

2. Manual UPI & Crypto Deposits (UTR / TxHash Verification)
All deposits are verified manually via the active Admin UPI ID / QR or Crypto Wallet published in the Wallet screen. Submitting duplicate or tampered UTR / TxHash references results in account suspension. Promo bonus amounts follow Bonus Cash wagering limits.

3. Withdrawals (UPI / Bank / Crypto) & Section 194BA TDS
Verified Winning Balance is eligible for withdrawal to your saved UPI ID, Bank Account, or Crypto Wallet. Net winnings are subject to 30% TDS under Section 194BA of the Income Tax Act.

4. Fair Play & Responsible Gaming
Play responsibly. Financial risk involved. Never share custom room credentials outside your lobby. Audit logs record all financial credits, bonus grants, and round settlements."""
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

        val isDigitGame = gameType == "BIG_SMALL" || gameType == "COLOR_PREDICTION"
        val candidates: List<String> = if (isDigitGame) {
            (0..9).map { it.toString() }
        } else {
            (0..99).map { it.toString().padStart(2, '0') }
        }

        val liabilities = candidates.map { outcome ->
            when (gameType) {
                "BIG_SMALL" -> {
                    val digit = outcome.toInt()
                    val sizeKey = if (digit >= 5) "BIG" else "SMALL"
                    val matching = openEntries.filter { e ->
                        val sel = e.selection.trim().uppercase()
                        sel == outcome || sel == sizeKey
                    }
                    OutcomeLiability(
                        outcome = outcome,
                        directStake = stakeBySel[outcome] ?: 0.0,
                        totalPayoutLiability = matching.sumOf { it.potentialPayout },
                        ticketCount = matching.size
                    )
                }

                "COLOR_PREDICTION" -> {
                    val digit = outcome.toInt()
                    val primaryColor = if (digit % 2 == 1) "GREEN" else "RED"
                    val isViolet = (digit == 0 || digit == 5)
                    val matching = openEntries.filter { e ->
                        val sel = e.selection.trim().uppercase()
                        sel == outcome || sel == primaryColor || (isViolet && sel == "VIOLET")
                    }
                    OutcomeLiability(
                        outcome = outcome,
                        directStake = stakeBySel[outcome] ?: 0.0,
                        totalPayoutLiability = matching.sumOf { it.potentialPayout },
                        ticketCount = matching.size
                    )
                }

                else -> {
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
        return if (gameType == "BIG_SMALL" || gameType == "COLOR_PREDICTION") {
            clean
        } else {
            val digits = clean.filter { it.isDigit() }
            if (digits.isNotEmpty()) digits.padStart(2, '0') else clean
        }
    }
}
