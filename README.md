# 劍氣 Sword Qi

A 15-second pixel-art scene made with the art of *Moonshadow Castle II*: under the moon a swordsman stands with his back to
a skeleton soldier, his sword planted in the earth. As he speaks one line he draws it out and lays it on his shoulder —

> 恩怨難以改　取命百步內

— then spins round, and a single crescent of sword-qi takes the soldier's head.

**Play:** on this repository's GitHub Pages site. On the title screen pick the pair — ◀ ▶ (or tap the portrait) for
the swordsman 劍客 and for his opponent 對手, 隨機 for a random pair, ▶ 點擊播放 to start; on a keyboard ←→ / ↑↓ choose
and Enter plays. A fresh load picks a random pair unless you chose one yourself (remembered in `localStorage`). 🔊 toggles
sound; at the end "再看一次 Replay" plays the same pair again and "換人 Change" goes back to the picker.
`?h=3&v=7` in the URL picks by number (1-based) or by id.

## The cast

Ten swordsmen and ten villains, plus the original silver-haired swordsman (#1) and skeleton soldier (opponent #11). All are
built on Moonshadow's gothic hero sheet: a remap of his exact sprite colours, pixel accessories drawn in code that follow
the head in every frame (the red eye pixel of each frame is the anchor), a blade of their own and, for the swordsmen, a
colour of sword-qi.

| # | 劍客 | Look | Blade · qi |
|---|------|------|-----------|
| 1 | 月下孤劍 沈孤鴻 | the original: silver hair, crimson cloak, gold armour | steel jian · blue |
| 2 | 白衣劍仙 葉無塵 | white robes, topknot with a jade pin, long hair down the back | long slender glowing jian · white |
| 3 | 斗笠浪人 蕭寒舟 | straw 斗笠, grey scarf streaming, indigo and iron | curved dao, round guard · icy cyan |
| 4 | 紅袍刀狂 燕赤霄 | wild red hair, black headband with long ribbons, red robe | broad blazing dao · crimson |
| 5 | 青衫劍俠 柳青嵐 | jade-green robe, ponytail tied with a jade ribbon | jade jian with tassel · jade |
| 6 | 獨眼刀客 霍長風 | eye patch, stubble, brown leather | heavy square cleaver-dao · amber |
| 7 | 紫電劍客 雷驚鴻 | spiky violet-black hair, silver circlet with a violet gem | crackling lightning jian · violet |
| 8 | 夜行刀 墨無痕 | black face mask, dark-red headband, night clothes | black blade, silver edge · ink |
| 9 | 金甲少將 岳凌霄 | gold helmet with a red tassel, gold armour, blue cloak | broad golden jian · gold |
| 10 | 桃花醉俠 杜三杯 | messy hair, goatee, wine gourd at the hip, peach robe | pink jian with tassel · pink |

| # | 對手 | Look | Weapon, stance |
|---|------|------|----------------|
| 1 | 黑風寨主 雷霸天 | shaved head and topknot, black beard, fur collar | nine-ring 鬼頭刀 on the shoulder |
| 2 | 東廠督主 曹無傷 | black eunuch's hat, white face, red lips, plum silk | needle-sword pointed at the hero |
| 3 | 血影刺客 夜無聲 | hood and mask, burning red eyes | short dao in a reverse grip |
| 4 | 血佛魔僧 了塵 | shaved head with ordination marks, prayer beads, red eyes | glowing 戒刀 dragged low |
| 5 | 鐵甲將軍 拓跋烈 | horned steel helmet, black beard, dark-red cloak | 偃月 glaive upright |
| 6 | 蛇蠍娘子 柳如煙 | high bun with gold pins, long hair, green eyes | snaking wavy sword raised |
| 7 | 鬼面刀 厲無鬼 | white-and-red demon mask with horns, grey wild hair | nodachi held high |
| 8 | 天狼刀主 赫連狼 | a wolf's head worn as a hood, war paint, grey fur | great crescent sabre held low |
| 9 | 邪劍仙 墨千秋 | long hair, small gold crown, violet eyes | black jian with violet fire, point down |
| 10 | 狂沙刀客 沙千里 | turban and veil, rust cloak, brass | scimitar trailing behind |
| 11 | 荒塚骷髏兵 無名枯骨 | the original skeleton soldier | his sword and shield |

The villains run in on the hero sheet's run row (weapon slung on the back) and wait in its idle frames with the weapon in
hand. When the sword-qi strikes, the frame they stand in is split at the neck: the head (with whatever is worn on it)
flies and rolls, the body staggers, buckles at the knees and pitches forward, and the weapon drops flat.

![All twenty](shots/contact_all.png)

![The swordsman and the soldier under the moon](shots/t_2.6.png)

Plain HTML, canvas and ES modules, no build step. Serve the folder with any static server (ES modules don't load from
`file://`). Everything is drawn into a 320×180 buffer and scaled up by whole pixels.

- `js/main.js` — the timeline, camera, actors, effects, text and the title-screen picker
- `js/cast.js` — the roster: palettes, accessories, blades, sword-qi colours, poses, and building each character's sheets
- `js/art.js` — loading the sheets and recolouring the backdrops
- `js/audio.js` — music, synthesized sound effects, the spoken line
- `tools/` — the two sprite edits (`build_shoulder.py`, `build_death.py`) and a headless screenshot script (`shots.mjs`:
  `node tools/shots.mjs 6.5,9.74 1280x720 --pick=2,5` shoots a chosen pair; `node tools/shots.mjs roster` shoots every
  character and writes the contact sheets `shots/contact_*.png`). In the page, `window.__sq.pick(h, v)` (0-based),
  `__sq.seek(t)` and `__sq.cam(z, x, y)` drive it from a script.

Art and music credits: [CREDITS.md](CREDITS.md).
