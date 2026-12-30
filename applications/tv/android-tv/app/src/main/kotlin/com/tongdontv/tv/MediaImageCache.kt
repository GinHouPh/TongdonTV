package com.tongdontv.tv

import android.content.Context
import coil.ImageLoader
import coil.disk.DiskCache
import coil.memory.MemoryCache
import coil.request.CachePolicy
import java.io.File

/**
 * Bounded offline media cache policy for Android TV posters, backdrops, and thumbnails.
 */
data class MediaImageCachePolicy(
    val directoryName: String = "media_cache",
    val maxDiskBytes: Long = 100L * 1024L * 1024L,
    val maxMemoryPercent: Double = 0.20,
    val respectCacheHeaders: Boolean = true,
)

object MediaImageCache {
    val defaultPolicy = MediaImageCachePolicy()

    fun resolveDiskCacheDir(cacheRoot: File, policy: MediaImageCachePolicy = defaultPolicy): File {
        return File(cacheRoot, policy.directoryName)
    }

    fun createImageLoader(
        context: Context,
        policy: MediaImageCachePolicy = defaultPolicy,
    ): ImageLoader {
        val diskDir = resolveDiskCacheDir(context.cacheDir, policy)
        return ImageLoader.Builder(context)
            .memoryCachePolicy(CachePolicy.ENABLED)
            .diskCachePolicy(CachePolicy.ENABLED)
            .networkCachePolicy(CachePolicy.ENABLED)
            .respectCacheHeaders(policy.respectCacheHeaders)
            .memoryCache {
                MemoryCache.Builder(context)
                    .maxSizePercent(policy.maxMemoryPercent)
                    .build()
            }
            .diskCache {
                DiskCache.Builder()
                    .directory(diskDir)
                    .maxSizeBytes(policy.maxDiskBytes)
                    .build()
            }
            .build()
    }
}
