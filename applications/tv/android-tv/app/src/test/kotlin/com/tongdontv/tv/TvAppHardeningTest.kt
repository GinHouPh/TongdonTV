package com.tongdontv.tv

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TvAppHardeningTest {
    @Test
    fun dpadSpatialFocusNavigatesClampsAndRestoresAfterOverlayClose() {
        val model = TvDpadFocusModel(
            listOf(
                listOf("orbit-zero", "solar-forge", "stellar-drift"),
                listOf("night-horizon", "horizon-signal"),
            ),
        )
        assertEquals("orbit-zero", model.focusedItem())
        model.moveRight()
        model.moveRight()
        assertEquals("stellar-drift", model.focusedItem())

        // Column index clamps to second rail tail.
        model.moveDown()
        assertEquals("horizon-signal", model.focusedItem())

        model.openOverlay("player")
        assertTrue(model.isOverlayOpen())

        // Back closes overlay and restores exact pre-overlay focus item.
        val closed = model.pressBack()
        assertTrue(closed)
        assertFalse(model.isOverlayOpen())
        assertEquals("horizon-signal", model.focusedItem())
    }

    @Test
    fun sessionExpiryRequiresReActivationAndRedactsSignedUrls() {
        val state = TvSessionCoordinator()
        state.activate("u-tv-1", "prof-tv-1", "dev-androidtv-1")
        assertTrue(state.isAuthenticated)

        state.handlePlaybackFailure(
            statusCode = 401,
            rawMessage = "Unauthorized for http://localhost:8888/packaged/t-1/master.m3u8?token=leaked123&sig=xyz",
        )
        assertFalse(state.isAuthenticated)
        assertTrue(state.sessionExpired)
        assertFalse(state.lastErrorMessage.orEmpty().contains("leaked123"))
        assertTrue(state.lastErrorMessage.orEmpty().contains("STREAM_URL_REDACTED"))
    }

    @Test
    fun media3SandboxAdapterSelectsWidevineOrClearMediaMtxGracefully() {
        val widevineCap = Media3SandboxDrmAdapter.resolveCapabilities(widevineSupported = true)
        assertEquals("hls", widevineCap.preferredProtocol)
        assertEquals("widevine-l3-or-l1", widevineCap.drmMode)

        val sandboxCap = Media3SandboxDrmAdapter.resolveCapabilities(widevineSupported = false)
        assertEquals("clear-mediamtx-sandbox", sandboxCap.drmMode)
    }

    @Test
    fun mediaImageCachePolicyConfigures100MbDiskQuota() {
        val policy = MediaImageCache.defaultPolicy
        assertEquals(100L * 1024L * 1024L, policy.maxDiskBytes)
        assertEquals("media_cache", policy.directoryName)
        val resolved = MediaImageCache.resolveDiskCacheDir(java.io.File("/tmp/tv"), policy)
        assertEquals("media_cache", resolved.name)
    }
}
