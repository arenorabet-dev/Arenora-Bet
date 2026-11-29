package com.example

import com.example.data.GameEntry
import com.example.data.LeastPayoutEngine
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
            // Settled entry must be ignored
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
    fun bigSmallColorBetsIncludedInLiability() {
        val entries = listOf(
            GameEntry(id = "1", roundId = "r2", gameType = "BIG_SMALL", selection = "JADE", stake = 100.0, potentialPayout = 200.0, status = "OPEN"),
            GameEntry(id = "2", roundId = "r2", gameType = "BIG_SMALL", selection = "VIOLET", stake = 100.0, potentialPayout = 450.0, status = "OPEN"),
            GameEntry(id = "3", roundId = "r2", gameType = "BIG_SMALL", selection = "CYAN", stake = 50.0, potentialPayout = 100.0, status = "OPEN")
        )
        val summary = LeastPayoutEngine.summarizeRoundPool("BIG_SMALL", entries, randomSeed = 0)
        assertEquals(100.0, summary.leastPayoutAmount, 0.01) // even non-0 digits (2,4,6,8) only owe CYAN = 100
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
}
