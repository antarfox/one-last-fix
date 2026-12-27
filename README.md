# One Last Fix

**An agent skill for turning a short terminal dialogue into a shareable animated GIF.** Use it in Claude Code, Codex or Gemini CLI with a local renderer. No accounts, API keys, analytics, network resources or model-service integrations.

![Actual One Last Fix animated terminal dialogue GIF](site/media/preview.gif)

*Generated locally with the included skill renderer from the [four-line sample](docs/preview.json).*

[Project page](https://antarfox.github.io/one-last-fix/) · [Open the browser editor](https://antarfox.github.io/one-last-fix/app/?theme=bento)

## 1. Use the skill

Review [skills/one-last-fix/SKILL.md](skills/one-last-fix/SKILL.md), then copy the entire `skills/one-last-fix` directory, including its scripts, reference and example, to **one** skill discovery location. Keep the folder named `one-last-fix`. Do not overwrite an existing skill with the same name without reviewing it first.

| Agent | Project / workspace | Personal | Invoke |
| --- | --- | --- | --- |
| [Claude Code](https://code.claude.com/docs/en/skills) | `.claude/skills/one-last-fix/` | `~/.claude/skills/one-last-fix/` | `/one-last-fix` |
| [Codex CLI](https://developers.openai.com/codex/skills/) | `.agents/skills/one-last-fix/` | `~/.agents/skills/one-last-fix/` | `$one-last-fix` or `/skills` |
| [Gemini CLI](https://geminicli.com/docs/cli/skills/) | `.gemini/skills/one-last-fix/` or `.agents/skills/one-last-fix/` | `~/.gemini/skills/one-last-fix/` or `~/.agents/skills/one-last-fix/` | Ask to use One Last Fix, and approve normal skill activation; `/skills list` shows discovery |

Example prompt:

> Use One Last Fix to create a four-line, playful terminal dialogue about finishing a build. Export a wide README GIF with the Mint palette and provide the Markdown.

Only the skill directory is needed. A clean standalone ZIP can also be extracted locally if one is provided; the ZIP contains this same folder. No web editor, GitHub access, configuration, or plugin is required. The command-line renderer requires Node.js 18+ and an already installed local Chromium-compatible browser. If the browser cannot be discovered, provide its executable with `--chrome`. Optional MP4 conversion requires locally installed FFmpeg with libx264.

### Run the packaged renderer directly

From this repository, render the neutral example with:

```sh
node skills/one-last-fix/scripts/render-terminal.js \
  --input skills/one-last-fix/assets/example.json \
  --out terminal.gif --preview terminal-preview.png
```

Use your own JSON dialogue with the [input schema](skills/one-last-fix/references/input.md). This command generates the actual GIF using the same canvas renderer as the demo, a preview PNG and JSON metadata including dimensions, frame count, duration, hash and a Markdown snippet. It does not overwrite output files. For a one-loop social video, optionally add `--mp4 terminal.mp4`.

The helper creates a new temporary browser profile, renders local files without a web server and removes its temporary directory. The animation timing is deterministic; browser/OS font rasterization may vary. No user profile is opened.

## 2. Optional web editor

For non-agent users, open `index.html` in a modern browser (Chrome, Firefox or Safari with Canvas 2D support). It previews and exports locally, with no build required. If local scripts are restricted by your browser, run:

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Then visit `http://localhost:8080`. The example server binds to loopback and may log requests to local assets.

- Enter up to eight dialogue lines, select a theme, format, typing speed, pause and terminal chrome. Optional name/GitHub username only label local output hints; no profile is queried.
- Export a looping GIF and copy its Markdown. Native H.264 MP4 recording is preferred where supported; otherwise the video button is explicitly labeled WebM. A browser that cannot record video still supports GIF export.
- Supported formats: README 960×340 (default), wide 800×400, square 1080×1080, portrait 1080×1350, Story 1080×1920. Social sites may convert or reject GIFs.
- The editor uses the shared Utility Design System, including optional local Ki Light and a packaged IBM Plex Mono Light symbol fallback under SIL OFL 1.1. No remote font service is used. See [vendor provenance and checksums](vendor/DESIGN-SYSTEM.md). The CLI uses a generic local monospace font instead.

The editor is a free-standing local demonstration of the reusable skill; installing the skill is sufficient to render from an agent.

## Privacy and verification

Reviewed using the Skill Scan read-only workflow. The agent skill and editor do not publish files or connect to external services. Review dialogue before sharing; do not include credentials, contact details or private project paths. See [SECURITY.md](SECURITY.md) for scope, limitations and actual tests.

## Tests

```sh
node --test tests/*.test.js
```

The original GIF encoder tests validate pixel indices, timing, frame count, loop extension, dictionary growth and resets. The skill tests cover the packaged metadata, invalid inputs and non-overwrite protection. To opt into a real deterministic standalone render test using the local browser, run `OLF_TEST_RENDER=1 node --test tests/skill.test.js`.

## Project layout

- `skills/one-last-fix/SKILL.md`: portable workflow
- `skills/one-last-fix/scripts/`: local CLI, render worker, shared canvas renderer and GIF encoder
- `skills/one-last-fix/references/`, `assets/`: validated input spec and neutral example
- `index.html`, `style.css`, `app.js`, `vendor/`: optional browser demo
- `tests/`: encoder and validation tests

## License and attribution

Original project by [antarfox — andreyantar.com](https://andreyantar.com/). Licensed under [Sustainable Use License 1.0](LICENSE.md). See [NOTICE.md](NOTICE.md) and preserve the original attribution in copies and public forks. Third-party components retain their own licenses.

[Project page](https://antarfox.github.io/one-last-fix/) · [Contributing](CONTRIBUTING.md)

The published static editor is built from the same local editor with `node scripts/build-site-app.mjs`; no application backend is deployed.
