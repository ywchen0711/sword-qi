# 劍氣 Sword Qi

A 15-second pixel-art scene made with the art of *Moonshadow Castle II*: under the moon a swordsman stands with his back to
a skeleton soldier, his sword planted in the earth. As he speaks one line he draws it out and lays it on his shoulder —

> 恩怨難以改　取命百步內

— then spins round, and a single crescent of sword-qi takes the soldier's head.

**Play:** on this repository's GitHub Pages site (tap to start; 🔊 toggles sound; "再看一次 Replay" at the end).

![The swordsman and the soldier under the moon](shots/t_2.6.png)

Plain HTML, canvas and ES modules, no build step. Serve the folder with any static server (ES modules don't load from
`file://`). Everything is drawn into a 320×180 buffer and scaled up by whole pixels.

- `js/main.js` — the timeline, camera, actors, effects and text
- `js/art.js` — loading the sheets and recolouring the backdrops
- `js/audio.js` — music, synthesized sound effects, the spoken line
- `tools/` — the two sprite edits (`build_shoulder.py`, `build_death.py`) and a headless screenshot script (`shots.mjs`)

Art and music credits: [CREDITS.md](CREDITS.md).
