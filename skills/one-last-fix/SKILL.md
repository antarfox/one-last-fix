---
name: one-last-fix
description: Create an animated terminal dialogue GIF for a GitHub README or a social post using a local renderer. Use when the user wants a terminal-style conversation, looping GIF, README Markdown, or an optional local MP4; not for shell execution or publishing.
---

# One Last Fix

Produce the requested animation as a real local file. Use the bundled renderer; the web editor is optional and is not required.

## Workflow

1. Collect dialogue lines (speaker and message), an output location, and any format, palette, timing or window-title preferences. If the user asks you to write a dialogue, compose an original neutral one; do not invent personal facts, use a private project, read account data, or include tokens, emails or credentials. A name or GitHub username is not required.
2. Read [references/input.md](references/input.md) for the exact JSON schema and formats. Write a UTF-8 JSON input file in the requested working area; do not interpolate the text into shell commands. Use the supplied sample as a structure, not a required script.
3. Locate this skill's own directory (the one containing this SKILL.md). Run its bundled helper from there, quoting the absolute or workspace-relative input and output paths:

   ```sh
   node /path/to/one-last-fix/scripts/render-terminal.js \
     --input dialogue.json --out terminal.gif --preview terminal-preview.png
   ```

   The helper requires Node.js 18+ and a locally installed Chromium-compatible browser. It creates a temporary, isolated browser profile, renders deterministic frame timestamps, and deletes its own temporary files. The renderer loads no server, third-party packages, APIs, accounts or external resources. Browser-vendor internal network attempts are outside the page; the helper disables background networking and blocks external host resolution. It will not overwrite output files. Do not install tools automatically; if unavailable, ask the user to supply a compatible local browser or use an authorized local environment.

4. For an explicit video request, also pass `--mp4 terminal.mp4` if FFmpeg with libx264 is already installed. The MP4 is one complete animation loop, converted locally from the rendered GIF; browser preview/video export can produce a higher-color direct canvas recording.
5. Check that the returned JSON reports success, expected dimensions, a nonzero frame count and SHA-256. Inspect the optional PNG preview visually where possible. If the text is clipped or unreadable, shorten the dialogue or choose a taller format and render to a new filename. Do not claim visual verification if unavailable.
6. Return the animation, preview if useful, and the returned Markdown snippet for a GIF alongside the target README. Keep the user's original dialogue text unless they requested changes. Report any skipped verification or missing prerequisites.

Do not modify the user's README, deploy files, commit to Git, upload any media, or access a GitHub profile unless the user explicitly requests that separate action. Remind the user to review dialogue for private information before publishing.

## License and attribution

Original project by antarfox (https://andreyantar.com/). Preserve LICENSE.md and NOTICE.md when redistributing. This URL is attribution only; no network request is required.
