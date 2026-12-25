# The cosmetics' art

`looks.js` holds the 39 designs (three per imp), `parts.js` the building blocks (hats, capes, gems...), `v.js` the small 3D helpers.

1. Put each imp's skin (`<imp>/col.webp`, saved as png) in `src/<imp>.png` here.
2. `node run.js export.js <out folder>/ parts.js looks.js` paints and exports every look (`ARG="diggler glutt"` for some imps only). Needs `CHROME_PATH` and `server/node_modules`.
3. `KIT=<rig kit folder> LOOKS_OUT=<out folder> python skin.py diggler1 pv` makes a preview of all moves; `bake` instead of `pv` writes the game's files into `diggler/1/`.

A new look also needs its name in `SKN` in `index.html` (and in `SKPLAIN` if it keeps the imp's own skin colours). Test with `tests/looks.js` and `tests/looks-server.js`.
