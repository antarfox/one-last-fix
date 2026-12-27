# Vendored Utility Design System

The optional editor and landing consume shared tokens and components generated together from the canonical design-system source. The local copies are byte-identical to that source and do not load remote stylesheets or fonts. Project-specific composition is kept in the editor stylesheet.

| File | SHA-256 |
| --- | --- |
| `tokens.css` | `83d3458ad1217b4dc92a6e7a4bf9f942170deda03d4d9141e3d55fc8eb9b8d83` |
| `components.css` | `d3be981264337868c0592c26f654dd0733d716895b5c40a5daf995328499dda1` |

Ki Light is resolved through browser local font lookup and is not bundled. IBM Plex Mono Light is bundled for selected UI symbols under SIL OFL 1.1 (see `fonts/OFL.txt`). The remaining glyphs retain the main local typeface and fallback chain. The shared CSS is licensed under the Sustainable Use License 1.0.

Resynchronize both stylesheets and font assets from the canonical source after changes; never patch the vendor copies.
