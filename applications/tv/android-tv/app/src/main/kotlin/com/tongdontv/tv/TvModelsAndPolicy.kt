package com.tongdontv.tv

/**
 * 2D 10-foot Smart TV D-pad focus state machine with column clamping and overlay back-restoration.
 */
class TvDpadFocusModel(
    private val rails: List<List<String>>,
) {
    private var railIndex: Int = 0
    private var itemIndex: Int = 0
    private var activeOverlay: String? = null
    private var savedFocus: Pair<Int, Int>? = null

    fun focusedItem(): String? = rails.getOrNull(railIndex)?.getOrNull(itemIndex)

    fun isOverlayOpen(): Boolean = activeOverlay != null

    fun moveRight() {
        val currentSize = rails.getOrNull(railIndex)?.size ?: return
        if (itemIndex + 1 < currentSize) itemIndex += 1
    }

    fun moveLeft() {
        if (itemIndex > 0) itemIndex -= 1
    }

    fun moveDown() {
        if (railIndex + 1 < rails.size) {
            railIndex += 1
            val targetSize = rails[railIndex].size
            itemIndex = if (targetSize == 0) 0 else itemIndex.coerceAtMost(targetSize - 1)
        }
    }

    fun moveUp() {
        if (railIndex > 0) {
            railIndex -= 1
            val targetSize = rails[railIndex].size
            itemIndex = if (targetSize == 0) 0 else itemIndex.coerceAtMost(targetSize - 1)
        }
    }

    fun openOverlay(overlayName: String) {
        savedFocus = railIndex to itemIndex
        activeOverlay = overlayName
    }

    fun pressBack(): Boolean {
        if (activeOverlay == null) return false
        activeOverlay = null
        savedFocus?.let { (r, i) ->
            railIndex = r
            itemIndex = i
        }
        savedFocus = null
        return true
    }
}

object TvErrorSanitizer {
    private val urlRegex = Regex("""https?://\S+""", RegexOption.IGNORE_CASE)
    private val secretParamRegex = Regex("""(?:token|sig|signature|secret|key)=[^&\s]+""", RegexOption.IGNORE_CASE)

    fun redactSignedUrls(raw: String): String {
        val strippedUrl = urlRegex.replace(raw, "[STREAM_URL_REDACTED]")
        return secretParamRegex.replace(strippedUrl, "[REDACTED]")
    }
}

data class TvMediaCapabilities(
    val preferredProtocol: String,
    val drmMode: String,
)

object Media3SandboxDrmAdapter {
    fun resolveCapabilities(widevineSupported: Boolean): TvMediaCapabilities {
        return TvMediaCapabilities(
            preferredProtocol = "hls",
            drmMode = if (widevineSupported) "widevine-l3-or-l1" else "clear-mediamtx-sandbox",
        )
    }
}

class TvSessionCoordinator {
    var userId: String? = null
        private set
    var activeProfileId: String? = null
        private set
    var registeredDeviceId: String? = null
        private set
    var isAuthenticated: Boolean = false
        private set
    var sessionExpired: Boolean = false
        private set
    var lastErrorMessage: String? = null
        private set

    fun activate(userId: String, profileId: String, deviceId: String) {
        this.userId = userId
        this.activeProfileId = profileId
        this.registeredDeviceId = deviceId
        this.isAuthenticated = true
        this.sessionExpired = false
        this.lastErrorMessage = null
    }

    fun handlePlaybackFailure(statusCode: Int, rawMessage: String) {
        if (statusCode == 401) {
            isAuthenticated = false
            sessionExpired = true
        }
        lastErrorMessage = TvErrorSanitizer.redactSignedUrls(rawMessage)
    }
}
