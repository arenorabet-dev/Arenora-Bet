package com.example.data

object DisposableEmailDomains {
    private val blockedDomains = hashSetOf(
        "10minutemail.com", "10minutemail.net", "10minutemail.org", "10mail.org",
        "20minutemail.com", "33mail.com", "anonbox.net", "antichef.com",
        "burnermail.io", "byom.de", "cock.li", "cool.fr.nf",
        "crazymailing.com", "deadaddress.com", "despam.it", "discard.email",
        "discardmail.com", "discardmail.de", "disposable.cf", "disposable.ga",
        "disposable.ml", "disposableaddress.com", "disposableemailaddresses.com",
        "dispostable.com", "dodgit.com", "dropmail.me", "duck.com",
        "dumpmail.de", "e4ward.com", "emaildrop.io", "emailondeck.com",
        "emailtemporario.com.br", "fakeinbox.com", "fakemail.net", "fakemailgenerator.com",
        "fastacura.com", "filzmail.com", "fixmail.tk", "fleckens.hu",
        "forgetmail.com", "garbagemail.org", "getairmail.com", "getnada.com",
        "girlsundertheinfluence.com", "gishpuppy.com", "guerrillamail.biz",
        "guerrillamail.com", "guerrillamail.de", "guerrillamail.info",
        "guerrillamail.net", "guerrillamail.org", "guerrillamailblock.com",
        "harakirimail.com", "hatespam.org", "hidemail.de", "hmamail.com",
        "hopemail.biz", "ieatspam.eu", "ihateyoualot.info", "imails.info",
        "inboxalias.com", "inboxkitten.com", "incognitomail.com", "incognitomail.net",
        "instant-mail.de", "ipoo.org", "jetable.org", "junk1e.com",
        "kasmail.com", "keepmymail.com", "killmail.com", "killmail.net",
        "klzlk.com", "koszmail.pl", "kurzepost.de", "lifebyfood.com",
        "link2mail.net", "litedrop.com", "lookugly.com", "lopl.co.cc",
        "lr78.com", "m4ilweb.info", "mail-temporaire.fr", "mail.by",
        "mail.mezimages.net", "mail2rss.org", "mailbidon.com", "mailblocks.com",
        "mailcatch.com", "maildrop.cc", "maileater.com", "mailexpire.com",
        "mailfreeonline.com", "mailimate.com", "mailin8r.com", "mailinater.com",
        "mailinator.com", "mailinator.net", "mailinator.org", "mailinator2.com",
        "mailincubator.com", "mailismagic.com", "mailme.ir", "mailme.lv",
        "mailmetrash.com", "mailmoat.com", "mailnesia.com", "mailnull.com",
        "mailshell.com", "mailsiphon.com", "mailtothis.com", "mailzilla.com",
        "mbx.cc", "mega.zik.dj", "meltmail.com", "messagebeamer.de",
        "mintemail.com", "moakt.com", "mohmal.com", "moncourrier.fr.nf",
        "monemail.fr.nf", "monmail.fr.nf", "mt2009.com", "mt2014.com",
        "mycleaninbox.net", "mytemp.email", "mytempmail.com", "mytrashmail.com",
        "nada.email", "neomailbox.com", "nepwk.com", "nervmich.net",
        "nervtmich.net", "netmails.com", "netmails.net", "neverbox.com",
        "no-spam.ws", "nobulk.com", "noclickemail.com", "nogmailspam.info",
        "nomail.xl.cx", "nomail2me.com", "nomorespamemails.com", "nospam.ze.tc",
        "nospam4.us", "nospamfor.us", "nowmymail.com", "objectmail.com",
        "obobbo.com", "oneoffemail.com", "onewaymail.com", "otherinbox.com",
        "ourklips.com", "outlawspam.com", "ovpn.to", "owlpic.com",
        "pancakemail.com", "pimpedupmyspace.com", "pjjkp.com", "politikerclub.de",
        "poofy.org", "pookmail.com", "privacy.net", "proxymail.eu",
        "prtnx.com", "putthisinyourspamdatabase.com", "quickinbox.com", "rcpt.at",
        "reallymymail.com", "recode.me", "recursor.net", "regbypass.com",
        "rmqkr.net", "rppkn.com", "rtrtr.com", "s0ny.net",
        "safe-mail.net", "safersignup.de", "safetymail.info", "safetypost.de",
        "sandelf.de", "saynotospams.com", "selfdestructingmail.com", "sendspamhere.com",
        "sharklasers.com", "shieldemail.com", "shiftmail.com", "shitmail.me",
        "shortmail.net", "sibmail.com", "skeefmail.com", "slaskpost.se",
        "slopsbox.com", "smellfear.com", "snakemail.com", "sneakemail.com",
        "snkmail.com", "sofimail.com", "sofort-mail.de", "sogetthis.com",
        "soodonims.com", "spam.la", "spamavert.com", "spambob.com",
        "spambob.net", "spambog.com", "spambog.de", "spambog.ru",
        "spambox.info", "spambox.us", "spamcannon.com", "spamcannon.net",
        "spamcon.org", "spamcorptastic.com", "spamcowboy.com", "spamday.com",
        "spamex.com", "spamfree24.com", "spamfree24.de", "spamfree24.eu",
        "spamfree24.info", "spamfree24.net", "spamfree24.org", "spamgourmet.com",
        "spamherelots.com", "spamhereplease.com", "spamhole.com", "spamify.com",
        "spaminator.de", "spamkill.info", "spaml.com", "spaml.de",
        "spammotel.com", "spamobox.com", "spamspot.com", "spamthis.co.uk",
        "spamtrail.com", "speed.1s.fr", "supergreatmail.com", "supermailer.jp",
        "suremail.info", "teewars.org", "teleworm.com", "teleworm.us",
        "temp-mail.com", "temp-mail.de", "temp-mail.io", "temp-mail.org",
        "temp-mail.ru", "tempail.com", "tempalias.com", "tempe-mail.com",
        "tempemail.biz", "tempemail.co.za", "tempemail.com", "tempemail.net",
        "tempinbox.co.uk", "tempinbox.com", "tempmail.co", "tempmail.de",
        "tempmail.eu", "tempmail.it", "tempmail.net", "tempmail.us",
        "tempmail2.com", "tempmaildemo.com", "tempmailer.com", "tempmailer.de",
        "tempomail.fr", "temporarily.de", "temporarioemail.com.br", "temporaryemail.net",
        "temporaryforwarding.com", "temporaryinbox.com", "temporarymailaddress.com",
        "thankyou2010.com", "thisisnotmyrealemail.com", "throwawayemailaddress.com",
        "throwawaymail.com", "tilien.com", "tmpmail.net", "tmpmail.org",
        "tradermail.info", "trash-amil.com", "trash-mail.at", "trash-mail.com",
        "trash-mail.de", "trash2009.com", "trashdevil.com", "trashemail.de",
        "trashmail.at", "trashmail.com", "trashmail.de", "trashmail.me",
        "trashmail.net", "trashmail.org", "trashmailer.com", "trashymail.com",
        "trbvm.com", "turual.com", "twinmail.de", "tyldd.com",
        "uggsrock.com", "upliftnow.com", "uplipht.com", "venompen.com",
        "veryrealemail.com", "viditag.com", "viewcastmedia.com", "webm4il.info",
        "wegwerfadresse.de", "wegwerfemail.de", "wegwerfmail.de", "wegwerfmail.net",
        "wegwerfmail.org", "wetrainbayarea.com", "wetrainbayarea.org", "wh4f.org",
        "whyspam.me", "willselfdestruct.com", "winemaven.info", "wronghead.com",
        "wuzup.net", "wuzupmail.net", "xagloo.com", "xemaps.com",
        "xents.com", "xmaily.com", "xoxy.net", "yapped.net",
        "yep.it", "yogamaven.com", "yopmail.com", "yopmail.fr",
        "yopmail.net", "yourdomain.com", "ypmail.webarnak.fr.eu.org",
        "yuurok.com", "zehnminutenmail.de", "zippymail.info", "zoemail.net",
        "zoemail.org"
    )

    private val emailRegex = Regex("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$")

    fun validateRealEmail(rawEmail: String): String? {
        val email = rawEmail.trim().lowercase()
        if (!emailRegex.matches(email)) {
            return "Enter a valid email address."
        }
        val domain = email.substringAfter('@', "")
        if (domain in blockedDomains) {
            return "Disposable or temporary email domains are not allowed."
        }
        return null
    }

    fun validateIndianPhone(rawPhone: String): String? {
        val digits = rawPhone.filter { it.isDigit() }
        val ten = if (digits.length == 12 && digits.startsWith("91")) digits.drop(2) else digits
        if (ten.length != 10 || ten.first() !in '6'..'9') {
            return "Enter a valid 10-digit Indian mobile number (+91)."
        }
        return null
    }

    fun normalizeIndianPhone10(rawPhone: String): String {
        val digits = rawPhone.filter { it.isDigit() }
        return if (digits.length == 12 && digits.startsWith("91")) digits.drop(2) else digits.takeLast(10)
    }

    fun maskUserName(fullName: String): String {
        val parts = fullName.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
        if (parts.isEmpty()) return "Pl***r"
        val first = parts.first()
        val maskedFirst = when {
            first.length <= 2 -> "${first.first()}***"
            first.length <= 4 -> "${first.take(1)}***${first.last()}"
            else -> "${first.take(2)}***${first.last()}"
        }
        val lastInitial = if (parts.size > 1) " ${parts.last().first().uppercaseChar()}." else ""
        return "$maskedFirst$lastInitial"
    }
}
