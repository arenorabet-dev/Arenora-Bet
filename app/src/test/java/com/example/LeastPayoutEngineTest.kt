package com.example

import com.example.data.GameEntry
import com.example.data.LeastPayoutEngine
import com.example.data.PromoCode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class LeastPayoutEngineTest {

    @Test
    fun bigSmallLeastPayoutPicksLowestCombinedLiabilityDigit() {
        val entries = listOf(
            GameEntry(id = "1", roundId = "r1", gameType = "BIG_SMALL", selection = "BIG", stake = 500.0, potentialPayout = 975.0, status = "OPEN"),
            GameEntry(id = "2", roundId = "r1", gameType = "BIG_SMALL", selection = "SMALL", stake = 100.0, potentialPayout = 195.0, status = "OPEN"),
            GameEntry(id = "3", roundId = "r1", gameType = "BIG_SMALL", selection = "2", stake = 50.0, potentialPayout = 450.0, status = "OPEN"),
            GameEntry(id = "4", roundId = "r1", gameType = "BIG_SMALL", selection = "0", stake = 20.0, potentialPayout = 180.0, status = "OPEN"),
            GameEntry(id = "5", roundId = "r1", gameType = "BIG_SMALL", selection = "1", stake = 900.0, potentialPayout = 8100.0, status = "WON")
        )

        val summary = LeastPayoutEngine.summarizeRoundPool(
            gameType = "BIG_SMALL",
            entries = entries,
            randomSeed = 0
        )

        assertEquals(670.0, summary.totalStake, 0.01)
        assertEquals(4, summary.totalTickets)
        assertEquals(195.0, summary.leastPayoutAmount, 0.01)
        assertTrue(summary.leastPayoutOutcome in listOf("1", "3", "4"))

        val digit2 = summary.outcomeLiabilities.first { it.outcome == "2" }
        assertEquals(645.0, digit2.totalPayoutLiability, 0.01) // 195 (SMALL) + 450 (digit 2)
    }

    @Test
    fun colorPredictionIncludesGreenRedVioletLiabilities() {
        val entries = listOf(
            GameEntry(id = "1", roundId = "c1", gameType = "COLOR_PREDICTION", selection = "GREEN", stake = 100.0, potentialPayout = 200.0, status = "OPEN"),
            GameEntry(id = "2", roundId = "c1", gameType = "COLOR_PREDICTION", selection = "VIOLET", stake = 100.0, potentialPayout = 450.0, status = "OPEN"),
            GameEntry(id = "3", roundId = "c1", gameType = "COLOR_PREDICTION", selection = "RED", stake = 50.0, potentialPayout = 100.0, status = "OPEN")
        )
        val summary = LeastPayoutEngine.summarizeRoundPool("COLOR_PREDICTION", entries, randomSeed = 0)
        // Digits 2,4,6,8 only pay RED = 100; 0 pays RED+VIOLET = 550; odd digits pay GREEN = 200 (+450 for 5)
        assertEquals(100.0, summary.leastPayoutAmount, 0.01)
        assertTrue(summary.leastPayoutOutcome in listOf("2", "4", "6", "8"))
    }

    @Test
    fun numberDrawLeastPayoutPicksZeroLiabilityUnbetJodi() {
        val entries = listOf(
            GameEntry(id = "1", roundId = "g1", gameType = "NUMBER_DRAW", selection = "07", stake = 100.0, potentialPayout = 9000.0, status = "OPEN"),
            GameEntry(id = "2", roundId = "g1", gameType = "NUMBER_DRAW", selection = "42", stake = 50.0, potentialPayout = 4500.0, status = "OPEN")
        )

        val summary = LeastPayoutEngine.summarizeRoundPool(
            gameType = "NUMBER_DRAW",
            entries = entries,
            randomSeed = 0
        )

        assertEquals(150.0, summary.totalStake, 0.01)
        assertEquals(0.0, summary.leastPayoutAmount, 0.01)
        assertEquals("00", summary.leastPayoutOutcome)
        assertEquals(100, summary.outcomeLiabilities.size)
    }

    @Test
    fun promoCodeCalculatesPercentAndFlatBonusesCorrectly() {
        val pctPromo = PromoCode(code = "WIN20", bonusType = "PERCENT", bonusValue = 20.0, minDeposit = 100.0, maxBonus = 150.0, maxUses = 50L, usedCount = 1L, active = true)
        assertEquals(100.0, pctPromo.computeBonusForDeposit(500.0), 0.01)
        assertEquals(150.0, pctPromo.computeBonusForDeposit(1000.0), 0.01)
        assertEquals(0.0, pctPromo.computeBonusForDeposit(50.0), 0.01)

        val flatPromo = PromoCode(code = "FLAT75", bonusType = "FLAT", bonusValue = 75.0, minDeposit = 200.0, maxBonus = 75.0, maxUses = 10L, usedCount = 0L, active = true)
        assertEquals(75.0, flatPromo.computeBonusForDeposit(200.0), 0.01)
    }
}
