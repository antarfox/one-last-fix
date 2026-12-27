# Privacy and security review

**Method:** Skill Scan read-only review workflow.  
**Review date:** December 27, 2026  
**Scope:** the local One Last Fix agent skill and optional browser editor source, including the shared Canvas renderer, GIF encoder, Node CLI, vendored CSS, documentation, examples and tests. This is a limited source review, not a security certification.

| Area | Observed behavior |
| --- | --- |
| Editor network and dependencies | No third-party libraries, remote fonts, analytics, service workers, fetch/XHR/WebSocket, authentication, or API credentials in the editor or renderer. HTML loads packaged local scripts and CSS; CSP sets `connect-src 'none'`. Shared CSS uses optional local Ki Light lookup and the bundled SIL OFL IBM Plex Mono Light symbol font; no remote font service is used. |
| Skill / local CLI | Node's standard library launches a locally installed Chromium-compatible browser with a new temporary profile, not a user's profile. Chrome receives only local files. Background networking is disabled, host resolution for external names is blocked, and the render document disallows connections. FFmpeg is optional and used only for an explicit local MP4 request. No external packages or applications are installed by the helper. |
| Browser-level limits | Browser vendors may still initiate their own background network attempts independently of any page. In an isolated Chrome netlog test the internal HTTP(S) requests failed host resolution and no socket-byte sends were logged. The supplied synthetic URL was drawn as text and never requested. This is evidence for the tested build, not a guarantee about every browser or OS; run in an offline/network-isolated environment if strict network isolation is required. |
| User data | The browser editor keeps input only in memory and resets on reload. The skill CLI accepts only an explicitly supplied JSON file, uses a private temporary directory to render it as data, then removes that directory. No account, repo metadata, browser session, environment tokens, or profile is queried. The helper's normal result includes only output paths, size, hash, dimensions, timing and Markdown. |
| Execution / filesystem | The browser editor draws Canvas pixels and encodes GIF locally; optional native video uses Canvas MediaRecorder, not the user's camera, mic or screen. The CLI launches explicit local executables without shell interpolation, validates a bounded JSON spec, and writes only requested new GIF/PNG/MP4 outputs. It refuses existing output paths. No arbitrary command execution from dialogue text. |
| Injection surface | Editor fields use DOM text properties and the dialogue renderer draws text into a canvas. The CLI transfers validated JSON as data in a separate local script, not markup or a shell command. |
| Publication | No commit, push, upload, profile edit or deploy action is implemented. Do not share private data in exported dialogue. |
| Hosting | The optional editor works from a file URL. If you choose the documented local static server, it binds to loopback and may log requests to its own local assets. |

## Verification and limitations

- The browser editor's isolated headless Chrome tests passed: optional blank identity, preview controls, presets/themes, clipboard, five GIF sizes and 1080 × 1920 H.264 MP4, desktop/mobile layout and reset. The editor generated zero HTTP(S) page requests or JavaScript page errors and used no localStorage.
- The independent GIF encoder tests passed (3/3) and generated media decoded with FFmpeg.
- The skill directory alone was copied into a temporary workspace and its Node CLI rendered a 960 × 340 GIF with 65 frames, preview PNG, and H.264 MP4. Repeating identical input produced byte-identical GIF bytes on the same runtime; an existing output was rejected. A Story 1080 × 1920 GIF/PNG/MP4 with a synthetic URL in the dialogue also rendered locally.
- The CLI uses deterministic frame timestamps and a local generic monospace font; browser/OS font rendering can change output bytes. Claude Code, Codex and Gemini CLI discovery paths are documented from their official sources, but their actual sessions were not invoked or installed for this check.
- Re-review changes before distributing a release. No claim is made about untested browser versions, OS network behavior, hosting services, social upload acceptance, or other parties' handling of exported files.

**Verdict:** suitable for a local, manually reviewed release candidate within this scope. No authorization to install, publish or disclose user content is implied.

## Pre-release independent static review

An independent read-only review of the candidate source and standalone archives, followed by a recheck of corrective changes, found no personal email, credentials, unrelated private project content or embedded telemetry in the release candidates. This was a scoped static review, not a penetration test or security guarantee. See LICENSE.md and NOTICE.md for the selected distribution terms.
