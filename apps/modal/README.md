# lms-modal

Modal-hosted video processing pipeline for the LMS monorepo.

> **Location:** this lives at `apps/modal/` (was previously `packages/modal/`).
> The directory is excluded from pnpm workspace resolution because it is a
> Python project managed by `uv`, not a TypeScript package.

## What it does

For each request the pipeline:

1. Downloads a source video from R2 (mp4, up to 4K).
2. Probes duration / dimensions / audio via `ffprobe`.
3. Generates a main poster thumbnail (one frame at ~10% of the timeline).
4. Generates a hover-preview sprite sheet (10x10 by default) plus a WebVTT
   cue file mapping timestamps to `xywh` regions of the sprite — the
   standard "scrub-bar thumbnails on hover" idiom used by video.js/HLS.js.
5. Extracts a 16 kHz mono WAV and transcribes it with `faster-whisper`.
6. **Encodes a multi-rendition HLS ladder** (480p / 720p / 1080p / 4K) in
   a single ffmpeg pass using `libx264 preset=slow`. Produces a master
   `.m3u8`, per-rendition variant playlists, and MPEG-TS segments.
7. Writes:
   - main thumbnail (JPEG) to `videos/thumbnails/{id}/main.jpg`
   - hover sprite (JPEG) + VTT to `videos/thumbnails/{id}/sprite.{jpg,vtt}`
   - cue-formatted captions (WebVTT) to `videos/subtitles/{id}/captions.vtt`
   - full plain-text transcript (TXT) to `videos/transcriptions/{id}/transcript.txt`
   - master playlist + variant playlists + .ts segments under `videos/playlist/{id}/`
8. Returns the public CDN URLs of every artifact.

The audio WAV is extracted to a local tempfile, fed to faster-whisper, and
**never uploaded to R2** — the workdir is cleaned up when the function
returns. Only the derived artifacts land in storage.

Only artifacts that map to a user-facing feature are produced. We do not
emit a JSON transcript (the plain-text one is the canonical human-readable
form, the JSON has no UI consumer), nor a separate metadata payload for
renditions/segment counts (the master playlist already carries variant
information; counts are diagnostic and only live in the server log).

The pipeline runs on a Modal CPU container (16 cores, 32 GB RAM); cold
start is dominated by the Whisper model download (~1.5 GB for `medium`).
A warm container handles a 30-minute 1080p video in roughly 15-25 min
(transcode + whisper), 30-60 min for 4K source.

## Layout

```
apps/modal/
├── pyproject.toml          # uv-managed
├── .python-version         # 3.12
├── .env.example            # local-dev env vars
├── src/lms_modal/
│   ├── app.py              # modal.App + @modal.asgi_app() entry
│   ├── api.py              # FastAPI app (/health, /process)
│   ├── process.py          # end-to-end orchestration
│   ├── ffmpeg.py           # ffmpeg/ffprobe wrappers
│   ├── hls.py              # multi-rendition HLS encoder (ffmpeg HLS muxer)
│   ├── sprites.py          # hover sprite + VTT generation
│   ├── vtt.py              # WebVTT writers (cues + captions)
│   ├── transcribe.py       # faster-whisper wrapper
│   ├── r2.py               # boto3 S3-compatible client (R2)
│   └── config.py           # env config
└── README.md
```

This is a standalone Python application — there is no `package.json`. The
`apps/` directory is normally for Next.js + Express apps; the Modal app
lives there for proximity to the other deployable services, not because
it participates in the TypeScript toolchain.

## Prerequisites

- [`uv`](https://docs.astral.sh/uv/) 0.5+ (Python package manager)
- Python 3.12 (auto-installed by `uv` from `.python-version`)
- [`modal`](https://modal.com) CLI (`uv tool install modal` or `pip install modal`)
- A Modal account + token (`modal token new`)
- Cloudflare R2 account + bucket + API token (see "R2 setup" below)

## Setup

```bash
cd apps/modal
uv sync
cp .env.example .env   # then fill in the R2 values
```

## Local dev

Two modes:

```bash
# 1. Run the FastAPI app directly with uvicorn (no Modal)
uv run lms-modal-dev
# → POST http://localhost:8000/process

# 2. Run the same app on a Modal container with hot reload
uv run modal serve src/lms_modal/app.py
# → Modal prints a temporary https URL
```

The first request on a cold Modal container pays the image build + whisper
download cost; subsequent requests reuse the warm container.

## Deploy

```bash
# One-time: create the R2 secret on Modal
modal secret create r2 \
  R2_ACCOUNT_ID=... \
  R2_ACCESS_KEY_ID=... \
  R2_SECRET_ACCESS_KEY=... \
  R2_S3_CLIENT_URL=https://<account>.r2.cloudflarestorage.com \
  R2_BUCKET=lms-private

# Required for in-flight progress reporting. The Modal container
# POSTs one message per pipeline step (5 → 10 → 15 → 25 → 35 → 60 →
# 80 → 88) to this Cloudflare Queue, and the LMS server's
# ``cloudflare-queue-consumer`` worker polls the same queue every 1 s
# and mirrors the value into the BullMQ job progress. Find the
# account id in the Cloudflare dashboard right sidebar; the queue id
# is shown in the queue's detail page; create the API token with
# ``Account: Queues: Edit`` scope.
modal secret create lms-cf-queue \
  CLOUDFLARE_ACCOUNT_ID=<32-char hex> \
  CLOUDFLARE_QUEUE_ID=<queue id> \
  CLOUDFLARE_API_TOKEN=<api token>

# Deploy
uv run modal deploy -m src/lms_modal/app.py
# → prints a permanent https://<app>-<hash>.modal.run URL
```

After creating the secrets you must redeploy Modal (`modal deploy`)
for the new `secrets=[...]` list in `src/lms_modal/app.py` to pick
them up — the secret list is captured at deploy time, not at container
start.

The CDN bucket is **not** configured here — modal only writes to the
private main bucket and never builds public URLs. The server-side storage
route performs the CDN lazy-fill (HEAD the CDN bucket, copy from the
private bucket on 404, then 302 to the CDN URL) and wraps the raw R2
keys in its own storage URLs before persisting them to the database.

## Request shape

```http
POST /process
Content-Type: application/json

{
  "contentId": "clx1234abcd",
  "sourceKey": "videos/source/abcd/source.mp4",
  "language": "en",                  // optional, faster-whisper auto-detects
  "skipTranscription": false,
  "skipThumbnails": false,
  "skipSprite": false,
  "skipHls": false,                  // skip the ABR encode pass
  "thumbnailSecond": 12.5,           // optional, default 1.0
  "spriteIntervalSeconds": 5,        // optional, default = duration/100
  "hlsRenditions": ["480p","720p","1080p","4k"],  // subset to encode
  "hlsSegmentDuration": 6            // seconds, 2-30
}
```

Response (all URLs are R2 public/CDN):

```json
{
  "contentId": "clx1234abcd",
  "durationSeconds": 1832.4,
  "width": 3840,
  "height": 2160,
  "thumbnailUrl": "https://cdn.example.com/videos/thumbnails/clx1234abcd/main.jpg",
  "thumbnailSize": 142331,
  "spriteUrl": "https://cdn.example.com/videos/thumbnails/clx1234abcd/sprite.jpg",
  "spriteVttUrl": "https://cdn.example.com/videos/thumbnails/clx1234abcd/sprite.vtt",
  "captionsUrl": "https://cdn.example.com/videos/subtitles/clx1234abcd/captions.vtt",
  "transcriptTextUrl": "https://cdn.example.com/videos/transcriptions/clx1234abcd/transcript.txt",
  "playlistUrl": "https://cdn.example.com/videos/playlist/clx1234abcd/master.m3u8",
  "language": "en"
}
```

## HLS ladder

| Rendition | Resolution | Video bitrate | Audio |
| --------- | ---------- | ------------- | ----- |
| 480p      | 854x480    | 800 kbps      | 96 k  |
| 720p      | 1280x720   | 2.5 Mbps      | 128 k |
| 1080p     | 1920x1080  | 5 Mbps        | 192 k |
| 4k        | 3840x2160  | 15 Mbps       | 192 k |

Codec: `libx264 preset=slow, crf=20, yuv420p`. 6-second segments by default
with `independent_segments` flag. Single ffmpeg pass via `-filter_complex`
split + per-rendition scale. Output layout in R2:

```
videos/playlist/{id}/master.m3u8
videos/playlist/{id}/stream_480p.m3u8
videos/playlist/{id}/stream_720p.m3u8
videos/playlist/{id}/stream_1080p.m3u8
videos/playlist/{id}/stream_4k.m3u8
videos/playlist/{id}/seg_480p_00001.ts
videos/playlist/{id}/seg_480p_00002.ts
...
videos/playlist/{id}/seg_4k_00100.ts
```

All variant playlists reference segments with flat relative paths; the
player resolves them against the CDN base with no URL rewriting. Segment
files get `cache-control: public, max-age=31536000, immutable`; playlists
get `max-age=60` so we can re-issue them on re-encode.

## Config (env)

| Var                       | Default  | Notes                                     |
| ------------------------- | -------- | ----------------------------------------- |
| `WHISPER_MODEL`           | `medium` | `tiny`/`base`/`small`/`medium`/`large-v3` |
| `WHISPER_DEVICE`          | `auto`   | `auto`/`cpu`/`cuda`                       |
| `WHISPER_COMPUTE_TYPE`    | `int8`   | `int8`/`float16`/`float32`                |
| `SPRITE_COLS`             | `10`     | sprite grid columns                       |
| `SPRITE_ROWS`             | `10`     | sprite grid rows                          |
| `SPRITE_THUMB_WIDTH`      | `160`    | px                                        |
| `SPRITE_THUMB_HEIGHT`     | `90`     | px                                        |
| `SPRITE_INTERVAL_SECONDS` | unset    | override; default = duration/tile_count   |

## Concurrency & cost

- Single Modal function: `@app.function(cpu=16, memory=32768, max_containers=10)`.
  Each container handles one request at a time (modal ASGI auto-scales).
- Server-side `apps/server/src/workers/video.ts` runs with BullMQ
  `concurrency: 10`, so 10 jobs can be in-flight against up to 10 Modal
  containers simultaneously.
- Cost per video: ~$0.10-0.40 depending on length. A 30-min 4K source
  takes ~30-60 min and writes ~6-8 GB to R2.

## Notes

- The pipeline assumes the source is a single mp4. For multi-variant HLS
  input, pick a single rendition upstream and write the resulting mp4 to
  R2, then trigger `/process` against that.
- Whisper runs on CPU with CTranslate2 (`faster-whisper`) at ~2-5x
  realtime on 16 cores. For `large-v3` quality on long-form content,
  consider a separate GPU function dedicated to transcription.
- All uploads use `cache-control: public, max-age=31536000, immutable` for
  thumbnails/sprites/segments and `max-age=3600` for transcripts/captions.
  Playlists get `max-age=60` so re-encodes propagate quickly.
