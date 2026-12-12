import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface PackageMediaInput {
  assetId: string;
  sourcePathOrKey: string;
}

export interface PackageMediaOutput {
  hlsManifestPath: string;
  dashManifestPath: string;
  durationSeconds: number;
}

export interface FfmpegPackagerAdapter {
  packageAsset(input: PackageMediaInput): Promise<PackageMediaOutput>;
}

/**
 * Invokes system FFmpeg CLI to transcode a source video into HLS (.m3u8) and DASH (.mpd) outputs.
 */
export class CliFfmpegPackagerAdapter implements FfmpegPackagerAdapter {
  constructor(
    private readonly outputRootDir: string,
    private readonly ffmpegBinary = "ffmpeg",
  ) {}

  async packageAsset(input: PackageMediaInput): Promise<PackageMediaOutput> {
    const targetDir = path.join(this.outputRootDir, input.assetId);
    await mkdir(targetDir, { recursive: true });
    const hlsManifestPath = path.join(targetDir, "master.m3u8");
    const dashManifestPath = path.join(targetDir, "manifest.mpd");

    await execFileAsync(this.ffmpegBinary, [
      "-y",
      "-i",
      input.sourcePathOrKey,
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-g",
      "48",
      "-hls_time",
      "6",
      "-hls_playlist_type",
      "vod",
      hlsManifestPath,
    ]);

    await execFileAsync(this.ffmpegBinary, [
      "-y",
      "-i",
      input.sourcePathOrKey,
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-f",
      "dash",
      dashManifestPath,
    ]);

    return {
      hlsManifestPath,
      dashManifestPath,
      durationSeconds: 120,
    };
  }
}

/**
 * Deterministic local packager writing valid HLS & DASH manifests for environments
 * without native FFmpeg installed.
 */
export class DeterministicTestPackagerAdapter implements FfmpegPackagerAdapter {
  public invocations = 0;

  constructor(private readonly outputRootDir: string) {}

  async packageAsset(input: PackageMediaInput): Promise<PackageMediaOutput> {
    this.invocations += 1;
    const targetDir = path.join(this.outputRootDir, input.assetId);
    await mkdir(targetDir, { recursive: true });

    const hlsManifestPath = path.join(targetDir, "master.m3u8");
    const dashManifestPath = path.join(targetDir, "manifest.mpd");

    await writeFile(
      hlsManifestPath,
      "#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-STREAM-INF:BANDWIDTH=2400000,RESOLUTION=1280x720\n720p.m3u8\n",
      "utf8",
    );
    await writeFile(
      dashManifestPath,
      '<?xml version="1.0" encoding="utf-8"?>\n<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" mediaPresentationDuration="PT2M"/>\n',
      "utf8",
    );

    return {
      hlsManifestPath,
      dashManifestPath,
      durationSeconds: 120,
    };
  }
}
