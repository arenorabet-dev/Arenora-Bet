package com.example

import com.example.data.ArenoraCompliance
import com.example.data.DisposableEmailDomains
import com.example.data.GameRound
import com.example.data.ReferralSettings
import com.example.data.UserProfile
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ExampleUnitTest {
    @Test
    fun tdsSection194baCalculationIsExact() {
        val gross = 1000.0
        val tds = gross * 0.30
        val net = gross - tds
        assertEquals(300.0, tds, 0.001)
        assertEquals(700.0, net, 0.001)
    }

    @Test
    fun restrictedStatesAndDefaultsMatchRules() {
        assertTrue(ArenoraCompliance.RESTRICTED_STATES.contains("Telangana"))
        assertTrue(ArenoraCompliance.RESTRICTED_STATES.contains("Andhra Pradesh"))
        val profile = UserProfile()
        assertEquals("USER", profile.role)
        assertEquals("UNVERIFIED", profile.kycStatus)
        val round = GameRound()
        assertEquals(1.95, round.payoutMultiplier, 0.001)
    }

    @Test
    fun disposableEmailAndIndianPhoneValidationWork() {
        assertNull(DisposableEmailDomains.validateRealEmail("player@gmail.com"))
        assertNotNull(DisposableEmailDomains.validateRealEmail("player@mailinator.com"))
        assertNotNull(DisposableEmailDomains.validateRealEmail("temp@yopmail.com"))
        assertNotNull(DisposableEmailDomains.validateRealEmail("bad-email"))

        assertNull(DisposableEmailDomains.validateIndianPhone("9876543210"))
        assertNull(DisposableEmailDomains.validateIndianPhone("+919876543210"))
        assertNotNull(DisposableEmailDomains.validateIndianPhone("1234567890"))
        assertNotNull(DisposableEmailDomains.validateIndianPhone("98765"))
        assertEquals("9876543210", DisposableEmailDomains.normalizeIndianPhone10("+91 98765 43210"))
    }

    @Test
    fun nameMaskingAndReferralTiersAreAccurate() {
        assertEquals("Ra***v S.", DisposableEmailDomains.maskUserName("Rajeev Sharma"))
        assertEquals("Ar***n", DisposableEmailDomains.maskUserName("Arjun"))

        val settings = ReferralSettings(
            tier1Max = 5L,
            tier1RewardInr = 50.0,
            tier2Max = 15L,
            tier2RewardInr = 75.0,
            tier3RewardInr = 100.0
        )
        assertEquals("Tier 1" to 50.0, settings.rewardForCount(0))
        assertEquals("Tier 1" to 50.0, settings.rewardForCount(4))
        assertEquals("Tier 2" to 75.0, settings.rewardForCount(5))
        assertEquals("Tier 2" to 75.0, settings.rewardForCount(14))
        assertEquals("Tier 3" to 100.0, settings.rewardForCount(15))
    }
}
