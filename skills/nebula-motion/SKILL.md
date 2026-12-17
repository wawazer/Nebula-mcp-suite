---
name: nebula-motion
description: >-
  Use this skill when the user asks to create animated videos, motion graphics,
  kinetic typography, word-highlighted TikTok/Reels/Shorts captions, bento-grid
  infographic animations, PMVs, or 3D explainer clips programmatically without
  opening After Effects or CapCut.
---

# Nebula Motion — Animated Video Workflow

Build studio-grade animated videos and motion graphics directly from code using
Remotion (React + TypeScript), Three.js / React Three Fiber, Manim, and FFmpeg.
Bundled with **Nebula MCP Suite**.

## 1. Choose the Right Engine

Pick the smallest stack that fits the requested visual style:

- **Kinetic typography, bento infographics, podcast edits, UI promos, PMVs (default):**
  Use **Remotion** (`npx create-video@latest --skills` or existing Remotion workspace)
  plus official Remotion Agent Skills (`npx skills add remotion-dev/skills`).
- **3D character / product motion + floating 2D UI overlays:**
  Use **Remotion + `@remotion/three` (React Three Fiber)** or **Blender MCP** for 3D assets
  composited with crisp 2D overlays in Remotion.
- **Math, algorithms, diagrams, 3Blue1Brown-style explainers:**
  Use **Manim** (`manim` MCP) or **`mcp-motion`** (`@ahmeterdempmk/mcp-motion`).
- **Auto-captions, jump cuts, silence removal, vertical crop, audio mixing on raw footage:**
  Use **`ffmpeg-studio`** (`uvx ffmpeg-mcp-studio`) or **`ffmpeg`** (`ffmpeg-mcp-server`).

## 2. Canvas & Safe-Zone Specs

Confirm aspect ratio before writing scenes (default to vertical `9:16` for TikTok/Reels/Shorts):

| Format | Resolution | FPS | Safe-Zone Padding |
| --- | --- | --- | --- |
| TikTok / Reels / Shorts (`9:16`) | `1080x1920` | `30` (or `60` for fast kinetic) | Top `180px`, Bottom `340px`, Right `140px`, Left `60px` |
| Instagram Feed / PMV (`4:5`) | `1080x1350` | `30` | All sides `80px` |
| YouTube / Landscape (`16:9`) | `1920x1080` | `30` or `60` | All sides `96px` |

Never place captions, badges, or bento cards inside TikTok/Reels right-hand icon rails or bottom description bars.

## 3. Motion & Visual Craft Rules

Avoid stiff, PowerPoint-like slides. Apply these defaults unless the user specifies another style:

1. **Physics-based motion:** Use `spring()` with snappy settle (`damping: 15`, `stiffness: 200`, `mass: 0.8`) or cubic ease-out `[0.16, 1, 0.3, 1]`. Avoid linear interpolation for text or card entrances.
2. **Choreographed stagger:** Stagger sibling cards, bullets, or words by `3-5 frames` at 30fps so attention flows sequentially instead of popping in all at once.
3. **Disciplined palette:** Pick 1 background canvas (e.g. deep charcoal `#0B0D12` or warm off-white `#F7F5F0`), 1 high-contrast foreground, and 1 bold accent color (e.g. juicy orange `#FF5A1F`, electric cobalt `#2563EB`, or acid lime `#A3E635`). Keep text contrast at WCAG AA (`>= 4.5:1`).
4. **Word-highlighted dynamic captions:**
   - Group `2-4` words per beat; highlight the active spoken word with accent fill or scale pop (`1.06-1.10`) synced to word timestamps (Whisper / SRT / JSON word timings).
   - Add a subtle dark pill or crisp `2-4px` stroke/shadow behind captions over busy video footage.
5. **Bento-grid infographic cards:**
   - Animate numbers (`Math.round(interpolate(...))`), progress rings (`strokeDashoffset`), and bar widths cleanly over `18-28 frames`.
   - Use generous inner padding (`24-32px`), clear typographic hierarchy (big tabular numerals + short uppercase label), and clean 1px subtle borders.
6. **Beat & audio sync:** Cut scenes on beat markers or speech pauses; layer subtle SFX (whoosh/pop at `-18dB` to `-14dB`) and duck background music under voiceover.

## 4. Build, Preview & Verify

1. **Scaffold / edit scenes** cleanly in modular components (`Scene01Hook`, `Scene02Bento`, `CaptionsOverlay`, `AudioTrack`).
2. **Verify visuals before full render:** Render 3 representative keyframe stills (hook, mid-scene infographic, end card) with `npx remotion still` (or extract frames via FFmpeg) and inspect them for clipping, text overflow, or safe-zone collisions.
3. **Export upload-ready MP4:** Always encode with `H.264` + `yuv420p` + `AAC` audio so mobile players (TikTok, Instagram, WhatsApp, iOS) never show a black screen:

```bash
# Remotion render example
npx remotion render src/index.ts MainComp out/final.mp4 --codec=h264 --pixel-format=yuv420p --crf=18

# FFmpeg compatibility re-encode (if rendering from Python/Manim/canvas)
ffmpeg -y -i raw.mp4 -c:v libx264 -pix_fmt yuv420p -crf 18 -preset medium -c:a aac -b:a 192k -movflags +faststart final.mp4
```

4. **Check final artifact:** Confirm output file exists, non-zero size, exact target resolution, duration, and audio stream via `ffprobe` before handing off to the user.

## 5. Status & Perkembangan Nebula MCP Suite

- **Versi saat ini:** Nebula MCP Suite `v1.3.0` (17 Desember 2026) — 45 MCP server, 8 bundle, 2 skill bawaan.
- **v1.3.0 (task 3.1):** `validate` / `npm run validate` memeriksa sinkronisasi dokumentasi dan frontmatter skill, termasuk file `SKILL.md` ini.
- **v1.3.0 (task 3.2):** bundle `motion-video` tetap berisi 7 server (`ffmpeg-studio`, `ffmpeg`, `lottie-creator`, `mcp-motion`, `21st`, `threejs`, `playwright`); katalog bertambah 6 server baru dan bundle `docs-knowledge`.
- **Berikutnya:** CI GitHub Actions Node 20/22/24, `CHANGELOG.md`, `CONTRIBUTING.md`, dan (opsional) skill `/nebula-security-audit` atau `/nebula-testing` (task 3.3/3.4).
