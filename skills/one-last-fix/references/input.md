# Input and local renderer

Use a UTF-8 JSON object, with only the keys below. The helper validates values and rejects unknown fields; dialogue is treated as data.

```json
{
  "title": "terminal",
  "theme": "ember",
  "format": "readme",
  "speed": 24,
  "hold": 2.5,
  "chrome": true,
  "rows": [
    {"speaker":"dev","text":"Ready to run the tests?"},
    {"speaker":"terminal","text":"All checks passed."}
  ]
}
```

| Field | Value and default |
| --- | --- |
| title | Optional text, up to 70 UTF-16 units; default terminal |
| theme | ember (default), mint, violet, paper |
| format | readme (default): 960×340; wide: 800×400; square: 1080×1080; post: 1080×1350; story: 1080×1920 |
| speed | Characters per second; 12–90, default 24 |
| hold | Seconds before looping; 0.3–5, default 2.5 |
| chrome | Whether to draw terminal window chrome; true by default |
| rows | 1–8 objects; speaker up to 18 UTF-16 units, text up to 160 UTF-16 units, both nonempty and without control characters |

The renderer wraps dialogue and rearranges the speaker label for portrait formats. It uses a fixed generic local monospace font stack; rasterization may differ by OS/browser. Frame timing is deterministic given the same input. A repeated render in an identical runtime should produce the same bytes.

## Options

- `--input dialogue.json` (required): existing JSON file under 64 KiB.
- `--out terminal.gif` (required): new output filename in an existing directory.
- `--preview preview.png` (optional): final frame, useful for visual verification.
- `--mp4 terminal.mp4` (optional): local FFmpeg/libx264 conversion of one GIF loop to 25 fps, H.264/yuv420p.
- `--chrome <path>` (optional): explicitly point to a locally installed Chromium-compatible browser executable. If necessary, an existing CHROME_PATH environment variable or normal PATH is also consulted. The browser is not installed or updated by the renderer.

All outputs must use their indicated extension and must not already exist. Each output is written exclusively, and the input is never modified.
