# Interface icons: dooicons (stroke style)

The line icons in the dashboard and the menu bar quick panel come from
**dooicons** by its author at https://dooicons.vercel.app (stroke style, 24 × 24
grid, `currentColor`). The SVG files here were downloaded on 4 Dec 2026 from
`https://dooicons.vercel.app/svg/stroke/<name>.svg` and are used unchanged.

They are vendored on purpose: Slothmore never loads icons from the internet
(its Content-Security-Policy only allows `'self'`). `tools/build_icons.py`
turns them into `static/doo-icons.js`, which the pages load from 127.0.0.1.

Licence: dooicons describes itself as "free, no account, no API key" but does
not publish a licence file or name a licence (MIT, CC0, ...). Usage in Slothmore
(including this public release) was confirmed by Markus Wulff, the owner of the
project, on 4 Dec 2026. If the terms ever turn out not to allow redistribution,
replace the files here and rerun the build script.

The sloth mark, app icons and menu bar template icon are Slothmore's own
(see ../NOTES.md).
