package com.example

import com.example.data.ArenoraCompliance
import org.junit.Assert.assertTrue
import org.junit.Test

class ExampleRobolectricTest {
    @Test
    fun complianceTermsCoverRestrictedStatesAndTds() {
        assertTrue(ArenoraCompliance.TERMS_AND_PRIVACY_TEXT.contains("194BA"))
        assertTrue(ArenoraCompliance.TERMS_AND_PRIVACY_TEXT.contains("18 years"))
        assertTrue(ArenoraCompliance.faqs.isNotEmpty())
    }
}
