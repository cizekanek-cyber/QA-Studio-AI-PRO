# Functional audit — 2026-12-09

Scope: QA Studio AI PRO local editor and release gates. This file records the current implementation, not a production certification.

| Tool | Current implementation | Required before claiming full functionality |
|---|---|---|
| Photo editor | Local image processing, scene canvas and PNG export | Test each control, actual mobile and desktop |
| Video | Local timeline preview, trimming and separate scene/motion exports | Combined timeline export with mixed audio; long clips now retained up to 120 s |
| Project | Version 2 local media archive save/open | Real browser round trip; archive excludes editable scene layers |
| Narration | Language-specific device speech, timing, approximate prosody | Genuine neural multilingual emotional speech and downloadable track |
| Recorded audio | Local DSP, WAV download, timeline insertion | Real microphone and export tests on devices |
| Translation | External text translator, limited request length; UI dictionary partial | Long text, full 15-language coverage and catalog localization |
| 2D motion | Procedural effects and local camera export | Actual anatomical AI animation requires provider |
| 3D | GLB preview and rotation, WebGL and remote module dependencies | Verify import, record and timeline integration on mobile |
| Lip-sync | Prompt/manual external handoff only | Actual audio-driven mouth animation and video export |
| AI image/video/music | External provider links, not integrated inference | Provider contracts, secure backend, budgets and genuine result tests |
| VIP/account | Server-gated access, 99 CZK/30 days displayed, test/live flows | Live account, actual price decision, successful real checkout and webhook entitlement verification |
| Sharing | Browser-native file share and download | Device/app tests; not direct platform publishing |

Do not label external handoffs as integrated AI generation. Keep keys on the server. No paid inference or live-payment changes in this audit. Preserve existing library and license checks. Browser smoke tests are isolated and do not prove actual production payments or device audio quality.

## Optional free local AI integration

See [QA_FREE_AI.md](QA_FREE_AI.md). The new module adds Kokoro English narration, Czech/English OPUS-MT translation and Whisper transcription as experimental on-device features. No paid API was activated. Actual model inference and mobile performance remain to be verified.

## Direct narrated video export (dub9)

Voice panel includes a local single-video + narration export. It uses Canvas capture and Web Audio mixing, supports selected timeline video or a device file and neural or imported audio, fit at 0.5–2× preserving pitch where supported, adjustable original sound, max 120 seconds and 1280 px long side. This is not a full multi-layer timeline exporter, 4K or lip-sync. Actual codec output and phone performance require end-to-end testing.
