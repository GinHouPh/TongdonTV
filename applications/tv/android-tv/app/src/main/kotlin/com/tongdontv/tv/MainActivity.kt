package com.tongdontv.tv

import android.os.Bundle
import android.view.KeyEvent
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView

/**
 * Android TV / Google TV 10-foot activity (ADR-009): overscan-safe margins, D-pad & Media3 playback.
 */
class MainActivity : ComponentActivity() {
    private val focusModel = TvDpadFocusModel(
        listOf(
            listOf("Orbit Zero", "Solar Forge", "Stellar Drift"),
            listOf("Night Horizon", "Horizon Signal"),
        ),
    )
    private val sessionCoordinator = TvSessionCoordinator()
    private lateinit var statusView: TextView
    private lateinit var playerView: PlayerView
    private var exoPlayer: ExoPlayer? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val caps = Media3SandboxDrmAdapter.resolveCapabilities(widevineSupported = false)
        val density = resources.displayMetrics.density
        val overscanPadPx = (48 * density).toInt()

        statusView = TextView(this).apply {
            textSize = 20f
            text = "TongdonTV Android TV (${caps.preferredProtocol} · ${caps.drmMode})\n" +
                "Focused: ${focusModel.focusedItem()} | Use D-pad Arrows, Center to play, Back to exit overlay."
        }
        playerView = PlayerView(this).apply {
            useController = true
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(overscanPadPx, overscanPadPx, overscanPadPx, overscanPadPx)
            addView(statusView)
            addView(playerView)
        }
        setContentView(root)
    }

    override fun onStart() {
        super.onStart()
        if (exoPlayer == null) {
            exoPlayer = ExoPlayer.Builder(this).build().also {
                playerView.player = it
            }
        }
    }

    override fun onStop() {
        super.onStop()
        playerView.player = null
        exoPlayer?.release()
        exoPlayer = null
    }

    fun prepareAuthorizedStream(streamUrl: String) {
        exoPlayer?.setMediaItem(MediaItem.fromUri(streamUrl))
        exoPlayer?.prepare()
        exoPlayer?.playWhenReady = true
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        when (keyCode) {
            KeyEvent.KEYCODE_DPAD_RIGHT -> focusModel.moveRight()
            KeyEvent.KEYCODE_DPAD_LEFT -> focusModel.moveLeft()
            KeyEvent.KEYCODE_DPAD_DOWN -> focusModel.moveDown()
            KeyEvent.KEYCODE_DPAD_UP -> focusModel.moveUp()
            KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER -> {
                focusModel.openOverlay("player")
                statusView.text = "Overlay: ${focusModel.focusedItem()} (Profile active=${sessionCoordinator.activeProfileId ?: "pending"})"
            }
            KeyEvent.KEYCODE_BACK -> {
                if (focusModel.pressBack()) {
                    statusView.text = "Restored D-pad focus: ${focusModel.focusedItem()}"
                    return true
                }
                return super.onKeyDown(keyCode, event)
            }
            else -> return super.onKeyDown(keyCode, event)
        }
        statusView.text = "Focused: ${focusModel.focusedItem()}"
        return true
    }
}
