# 劍氣 Sword Qi

A 15-second pixel-art scene made with the art of *Moonshadow Castle II*: under the moon a swordsman stands with his back to
a skeleton soldier, his sword planted in the earth. As he speaks one line he draws it out and lays it on his shoulder —

> 恩怨難以改　取命百步內

— then spins round and finishes him with one of twenty finishing moves (招式).

**Play:** on this repository's GitHub Pages site. On the title screen pick the swordsman 劍客, his opponent 對手 and
the move 招式 with ◀ ▶ (or tap the portrait / the move's preview), 隨機 for a random pick of all three, ▶ 點擊播放 to
start; on a keyboard ←→ choose the swordsman, ↑↓ the opponent, Q / E (or PageUp / PageDown) the move, and Enter plays.
A fresh load picks at random unless you chose yourself (remembered in `localStorage`). 🔊 toggles sound; at the end
"再看一次 Replay" plays it again, "換招 Next move" plays the same pair with the next move and "換人 Change" goes back
to the picker. `?h=3&v=7&m=12` in the URL picks by number (1-based) or by id.

## 劇情 · 五嶽行 — story mode

**劇情・五嶽行 Story** on the title screen (or `?mode=story` in the URL) opens the story's start screen. It has two
tales, each with its own chapter list and progress: **沈孤鴻篇** (the original, `?mode=story&tale=shen` or plain
`?mode=story`) and **藍霞篇** (`?mode=story&tale=lanxia`, below). Tap 點擊開始 to begin (the tap also starts the sound);
from there the story plays straight through by itself — a tap moves on early, 自動 Auto turns the auto-advance off.

### 沈孤鴻篇
 沈孤鴻 (月下孤劍, the cast's first swordsman) climbs the five peaks of
天宇武林, 東嶽 → 西嶽 → 南嶽 → 北嶽 → 中嶽, and meets each one's guardian. There is no spoken voice: the lines are shown as
calligraphy text and advance on a tap, click, Space / Enter / → (A toggles auto-advance, S skips to the end of the chapter,
Esc opens the chapter list). Each chapter has its title card, a short exchange, the guardian's own technique, 沈孤鴻's
finishing move, the guardian's ending and last words, and then the five-peak map with a red seal pressed on the peak.
Chapters unlock as you reach them (remembered in `localStorage`, `swordqi.story`; 藍霞篇 in `swordqi.story.lanxia`).

| | Peak | Guardian | Who he is | His technique | 沈孤鴻's move | How it ends |
|---|---|---|---|---|---|---|
| 序章 | 五嶽之下 | — | the road at the foot of the five peaks, by night | | | |
| 第一章 | 東嶽 · dawn over a sea of clouds | 觀日翁 秦望日 | has watched the sun rise for forty years, no two alike | 旭日東昇 | 殘月一彎 | kneels and yields the peak |
| 第二章 | 西嶽 · a ledge on a sheer cliff at dusk | 絕壁劍 白千仞 | proud; waited ten years for someone able to push him off | 千仞墜 | 橫斷千山 | steps back over the edge into the clouds |
| 第三章 | 南嶽 · deep bamboo in the rain | 聽雨劍 蘇聽雨 | blindfolded; hears his heart through the rain | 雨絲千縷 | 秋風捲葉 | is struck down |
| 第四章 | 北嶽 · snowfield and stele | 埋雪刀 莫歸 | once climbed like him and has been the mountain's prisoner since | 風雪回刀 | 一劍霜寒 | laughs, breaks his own blade and walks down the mountain |
| 第五章 | 中嶽 · the temple on the summit at night | 鎮天劍 聞人無涯 | knew 沈孤鴻's master; asks what is at the top | 星河倒懸 · 天樞一劍 | 月蝕斷空 | the scene's own ending |
| 終章 | 天宇 · dawn above the clouds | — | the four other peaks below | | | |

![東嶽: the guardian's technique](shots/story_east.png)
![西嶽: over the edge](shots/story_west.png)
![南嶽](shots/story_south.png)
![北嶽](shots/story_north.png)
![中嶽: the eclipse](shots/story_centre.png)
![The five-peak map](shots/story_map.png)
![The end](shots/story_end.png)

### 藍霞篇 — the blue fan

藍霞, nineteen, a young scholar-swordsman (書生) in blue, carries a large blue folding fan his mother left him — its silk
face left blank, 「待題」. People say a fan is an ornament in a scholar's hand that can stop no blade; he takes it up the
five peaks to write on it. Every technique is a fan technique (扇招). His stance: his back to his opponent, fanning slowly;
at his first word he snaps the fan shut, turns, and rests it on his shoulder; he strikes with it opening. The fights are
exchanges with give and take — the master attacks, 藍霞 blocks with the fan snapped open or slides aside, counters, the
master answers with a named technique, a clash, a standoff in the wind, a stronger exchange, then 藍霞's finishing move —
longer at each peak.

| | Peak | Master | Who he is | The master's techniques | 藍霞's exchanges · finishing move | How it ends |
|---|---|---|---|---|---|---|
| 第一章 | 東嶽 · morning gold, an old dynasty's ruined gate | 前朝君 宇文朔 (as 無面客) | the last prince of a fallen dynasty; a silver mask for twenty years, sabre and sword | 崩岳掌 · 舊朝三劫 | 藍霞's fan cuts the mask away · **扇風三疊** | kneels; 藍霞 lays the split mask on the broken stele |
| 第二章 | 西嶽 · violet dusk, the hall of law and its steles | 衡律主 司空讖 | scholar and judge; reads fate on his floating star dial | 點星指 · 掌箭穿雲 · 神兵鎮獄 | 骨扇穿雲 · **回扇流輪** | breaks his judge's brush |
| 第三章 | 南嶽 · the yin peak, black bamboo, ghost fire | 司幽君 閻滄 — in truth 褚千面 | the real lord was murdered ten years ago; a green-faced, fanged, hunchbacked spy wears his face | 千絲散魄 (scattering threads) | 水墨扇面 tears the disguise away · 扇旋九霄 · **雲帷藏鋒** | exposed and struck down at the true lord's grave |
| 第四章 | 北嶽 · the silver polar waste, aurora, an ice shelf | 寒淵主 北堂凜 | proud and alone; founded a snake school of one | 寒錐透心 · 蛇鳳寒鋒 · 凝霜一劍 | **寒霞千瓣** | goes over the ice cliff rather than be followed |
| 第五章 | 中嶽 · the temple in snow, plum in flower | 太素尊 謝玄微 | white-haired, aloof; has seen through the red dust | 兩儀開闔 · 雙曜同天 · 逆浪歸墟 · 雪裡梅魂 | **一扇天開** | does not meet it: lowers his hands, lets it come apart into plum petals, gives 藍霞 the peak and walks into the snow |

藍霞's fan is a blade spec with `fan` set (`LANXIA` in `js/cast.js`; `drawBlade` draws it as a folding fan, shut at rest and
open in the cut); the masters are `LX_GUARDIANS`; his five finishing moves are `js/fanmoves.js` (not in the free duel's
picker); the script is `js/storylanxia.js`; the peaks' new weather is `SCENES.eastL` … `dawnL` in `js/peaks.js`; the
exchanges are the `LK` kinds in `js/story.js`. On the map his seals are a red 破 and a blue 霞.

The story drives the same duel scene as the free duel through a set of hooks (`ST` in `js/main.js`; null in the free
duel, which is unchanged). The script is `js/storydata.js`, the flow, the guardians' techniques, the map and the text
`js/story.js`, the five peaks' backdrops and weather `js/peaks.js`, and the guardians themselves are `GUARDIANS` in
`js/cast.js`. `window.__sq.story(chapter, beat, seconds)` holds any moment for a screenshot;
`node tools/shots.mjs story` shoots a tour of every chapter into `shots/story/`, and `node tools/shots.mjs storyplay`
plays the whole story through (auto-advanced, sped up) and reports any errors; add `--tale=lanxia` for 藍霞篇.

**Videos.** `?mode=story&tale=…&record=1` plays a whole tale with no buttons on screen and records the canvas and its
sound (MediaRecorder); `node tools/record.mjs lanxia|shen` drives that in a visible Chrome at 1920x1080 and makes a
YouTube-ready MP4 with ffmpeg in `video/` (not in git).

## The moves

Each move takes the scene from the spin to the kill: the swordsman's motion, what leaves his blade, the camera, the
timing and the sounds. The move's name is stamped down the left of the picture at the strike, and closes the ending.
The effects are drawn in the chosen swordsman's qi colours unless the move has its own (lightning, ice, fire, ink).

| # | 招式 | id | What happens |
|---|------|----|--------------|
| 1 | 殘月一彎 | canyue | the original: he spins round and one crescent of qi flies at the neck |
| 2 | 橫斷千山 | hengduan | one thin line of qi drawn across the whole world through the neck; the picture itself slides apart along it; letterbox closes in |
| 3 | 縱橫十字 | zongheng | a level cut and a falling cut; two bars of qi meet at the neck in a cross of light that turns from + to ×; the camera snaps in |
| 4 | 三疊月浪 | sandie | three crescents in one breath, arcing high, low and straight; the first two hit with sparks, the third kills; slow push-in |
| 5 | 影過無聲 | yingguo | iai: a crouch, a slow-motion dash through him; he lays the blade back on his shoulder beyond him, and only then the cut appears |
| 6 | 流星墜地 | zhuixing | a leap and a somersault (the camera follows him up), the blade slammed into the earth; a shock runs along the ground and bursts up under him |
| 7 | 回風飛劍 | huifeng | he throws his blade: it whirls through the neck, swings round the sky and returns to his hand |
| 8 | 劍雨天傾 | jianyu | blade to the sky, a rune ring opens above him, spectral swords rain down; the greatest plunges through the neck; the camera tilts up |
| 9 | 八荒劍陣 | bahuang | eight spectral blades open in a wheel round his neck, spin, and close all at once |
| 10 | 潛龍騰淵 | qianlong | the qi becomes a dragon: it coils up round the swordsman, climbs, and dives on the opponent |
| 11 | 雷鳴九天 | leiming | lightning strikes the raised blade (the picture inverts), and he throws it along the ground at the neck; sparks crawl over the body |
| 12 | 一劍霜寒 | shuanghan | ice spikes run along the ground; the opponent freezes in a shell of ice; it cracks; the head comes off as it shatters; snow |
| 13 | 赤焰燎原 | chiyan | the blade drags sparks along the ground, swings up; a crescent of fire rolls out over a trail of flames; embers |
| 14 | 秋風捲葉 | qiufeng | he spins on the spot; the wind becomes a whirlwind of leaves that walks over, swallows the opponent and cuts inside |
| 15 | 月蝕斷空 | yueshi | a great crescent rises and covers the moon; in the dark of the eclipse it falls on the opponent |
| 16 | 千刃無影 | qianren | he is gone; his afterimages strike from every side; he is standing where he was, and the opponent is cut in an X |
| 17 | 一點寒星 | hanxing | a slow gathering with the camera on his blade's point, one thrust, a needle of light through the neck; a long silence before the sound |
| 18 | 潑墨山河 | pomo | the cut is a stroke of a great brush; for an instant the scene is an ink painting with a red seal |
| 19 | 分光化影 | fenguang | his cut throws off an afterimage that leaps over the opponent and strikes him from behind |
| 20 | 落英繽紛 | luoying | a wide sweep throws a storm of petals that whirl round the opponent, cuts flash inside them, and they fall slowly after |

![The twenty moves, 1-10](shots/contact_moves_1.png)
![The twenty moves, 11-20](shots/contact_moves_2.png)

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

- `js/main.js` — the timeline, camera, actors, text and the title-screen picker
- `js/story.js`, `js/storydata.js`, `js/storylanxia.js`, `js/fanmoves.js`, `js/peaks.js` — story mode: its flow, its two scripts, 藍霞's fan moves, its backdrops
- `js/moves.js` — the twenty finishing moves (the per-move interface is described at the top of the file)
- `js/fx.js` — pixel-drawing helpers shared by the scene and the moves
- `js/cast.js` — the roster: palettes, accessories, blades, sword-qi colours, poses, and building each character's sheets
- `js/art.js` — loading the sheets and recolouring the backdrops
- `js/audio.js` — music (the duel's loop, the story's chapter tracks), synthesized sound effects, the spoken line (free duel only)
- `tools/` — the two sprite edits (`build_shoulder.py`, `build_death.py`) and a headless screenshot script (`shots.mjs`:
  `node tools/shots.mjs 6.5,9.74 1280x720 --pick=2,5` shoots a chosen pair; `node tools/shots.mjs roster` shoots every
  character and writes the contact sheets `shots/contact_*.png`; `--move=N` picks a move, and `node tools/shots.mjs moves`
  shoots four moments of every move into `shots/contact_moves_*.png`). In the page, `window.__sq.pick(h, v, m)` (0-based), `__sq.move(m)`,
  `__sq.seek(t)` and `__sq.cam(z, x, y)` drive it from a script.

Art and music credits: [CREDITS.md](CREDITS.md).
