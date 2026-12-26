# Remix Cat Simulator

Cat Simulator is a 3D browser game. It is 3 a.m., the player is a cat, alone with a Christmas tree: push things off tables, climb the tree and swat it until it falls, then get to the basket and look innocent. It is built with Three.js, plain JavaScript and Vite. The animals and sound are made in code. The night outside the window is a photograph in `public/skies/`, packed by `blender/sky.py`. Regenerate the room light with `blender/room.py` if you change the static room.

## Start here

Use Node.js 22.12 or newer. The game is one folder of a repository that holds more than one: everything here happens in `cat-simulator`.

```sh
npm ci
npm run dev      # http://localhost:5199, or the next free port: use the address it prints
npm test         # checks this guide against the code, one second
npm run build    # writes the finished game to dist/, including the 4K night panorama
npx vite preview # serves dist/ at the address it prints
```

A remix can be hosted on the arcade as it is: `dist/` has relative paths only and needs no server, key or camera. To publish, follow `https://openwebarcade.com/games/cat-simulator/remix.md`.

Lines in `src/` are long, some over 1,000 characters, and hold several things each. Search for the exact text this guide gives and replace only that. The text is as it is in the original, so do it before you change anything near it.

**Give it your own name**, in `index.html`: `<title>`, the descriptions, the two parts of `<h1>`, `#story`. In `src/main.js` the saved mug shot is signed with the name and with the address `openwebarcade.com/games/cat-simulator`: make it your slug, which is your title in small letters with dashes. The rest still describes the original: `README.md`, `cover.jpg` (a 1600 by 900 JPEG), the name in `package.json`, and all of `openwebarcade.json`, where `developer`, `developer_url`, `source_url` and `license_url` become the person you work for and their own copy: ask for the name.

## Example: turn the cat into a raccoon

![A raccoon with its paws on a table beside a red bauble, and its mug shot next to the dog that was blamed](docs/raccoon.jpg)

A ninth coat with a mask, a ringed tail, black gloves and round ears. Save it as `raccoon.mjs` in this folder, run `node raccoon.mjs` once, and delete it.

```js
import {readFileSync, writeFileSync} from 'node:fs'
const edits = [
  // a ninth coat, and the one the game starts with
  ['src/coats.js', "  white: {name: 'White'", `  raccoon: {name: 'Raccoon', base: C('#8a8378'), dark: C('#1c1714'), pale: C('#cfc8ba'), white: C('#efe9dc'), nose: '#1a1614', rim: '#0b0807', eye: ['#6a3d18', '#2c1608'], tabby: 0, bib: .45, mask: 1, ear: '#8d7a6e', swatch: ['#8a8378', '#1c1714']},
  white: {name: 'White'`],
  ['src/main.js', "store.get('cat-coat') || 'orange'", "store.get('cat-coat') || 'raccoon'"],
  ['src/main.js', "if (cat.coat !== 'orange') wear('orange')", "if (cat.coat !== 'raccoon') wear('raccoon')"],
  // the face: a black mask over the eyes, white brows above it, a dark line down the nose
  ['src/coats.js', '      if (c.points) { dark = ss(3.6, 1.5,', `      if (c.mask) { dark = Math.max(ss(1.95, 1.5, Math.hypot(ex * .78 - .22, ey * 1.15 + .3) + wob * .3), ss(.42, .2, X) * ss(.2, .9, y) * .7); white = Math.max(white * (1 - dark), ss(.62, .3, abs(y - 1.95 + .14 * X)) * ss(3.3, 2.6, X) * ss(.5, 1.1, X)) }
      if (c.points) { dark = ss(3.6, 1.5,`],
  // the body: rings round the tail, black gloves
  ['src/coats.js', '      if (c.points) dark = part === 1 ?', `      if (c.mask) dark = part === 2 ? ss(.30, .18, abs(l * 6 - Math.floor(l * 6) - .5)) : part === 4 ? ss(.45, .75, l) : dark
      if (c.points) dark = part === 1 ?`],
  // short, round ears
  ['src/cat.js', 'W = 22, H = 3.95', 'W = 22, H = 2.7'],
  ['src/cat.js', 'Math.pow(1 - max(0, v), .66)', 'Math.pow(1 - max(0, v), .42)'],
  // the words
  ['index.html', '<h1><span>Cat</span>', '<h1><span>Raccoon</span>'],
  ['index.html', '<title>Cat Simulator</title>', '<title>Raccoon Simulator</title>'],
  ['index.html', '>Be the cat<', '>Be the raccoon<'],
  ['src/main.js', 'Are you sure you are a cat?', 'Are you sure you are a raccoon?']
]
const files = {}
for (const [file, from, to] of edits) {
  const text = files[file] ??= readFileSync(file, 'utf8'), n = text.split(from).length - 1
  if (n !== 1) throw new Error(`Nothing was written. ${file} has this ${n} times, not once: ${from}`)
  files[file] = text.replace(from, () => to)
}
for (const [file, text] of Object.entries(files)) writeFileSync(file, text)
```

For your own animal, change the right-hand sides.

## Change the numbers

There is no settings file. Each value stands where it is used. "Today" is the exact text to search for in that file.

| What a player notices | File | In | Today | Sensible |
| --- | --- | --- | --- | --- |
| Seconds in a round, and seconds from the alarm until somebody stands in the door | `src/game.js` | `createGame` | `ROUND = 75, ALARM = 9` | 40 to 180, 5 to 20 |
| How fast the paw pushes, in metres a second | `src/game.js` | `pawStep` | `.03 + .055 * ss(.3, 2.2, w.creep)` | up to twice as much. The slowness is the joke |
| Full forward step in metres. Slow and sideways steps are shorter | `src/footfalls.js` | `STEP` | `STEP = .22` | .15 to .3 |
| How hard a whack is | `src/game.js` | `whack` | `1.5 + Math.min(1, w.t) * .7` | 1 to 4 |
| Noise of something heavy that breaks, and of a bauble. 100 wakes the house | `src/game.js` | `createGame` | `it.bauble ? 3.2 : 11 *` | half to double |
| How far the tree can lean before it goes, in radians | `src/tree.js` | `createTree` | `LIMIT = .3` | .2 to .45 |
| Price of the tree. It stands in both places | `src/game.js` | `createGame` | `name: 'The tree', price: 1250` | whole dollars |
| The same on the card | `src/main.js` | `treeDown` | `$1,250<small>With everything on it</small>` | the same number |
| Lamps on the tree | `src/tree.js` | `createTree` | `LAMPS = phone ? 150 : 210` | 60 to 300 |
| Prices and names of the special baubles | `src/props.js` | `SPECIAL` | `Grandmother’s bauble, 1962', price: 350` | any |
| Where the furniture is, in metres | `src/room.js` | `PERCHES` | `table: {x0: .15, x1: 1.35, z0: -.42, z1: .22, y: .42` | small steps: the things on it and the cameras expect it there |
| Speed of the music | `src/audio.js` | `BEAT` | `BEAT = .155` | .1 to .3, seconds for each step |

## Change what things are

In the room one unit is one metre and +Y is up. The animals are drawn in centimetres and made small afterwards. Use `random()` from `src/film.js` instead of `Math.random()`, then test pictures come out the same every time.

### The animal

- **Coats** are `COATS` in `src/coats.js`: `base`, `dark`, `pale` and `white` are colours of the fur, `eye` is the iris inside and outside, `swatch` the button on the menu. `tabby` gives stripes, `bib` a white chest, `points` a dark face and paws. A new entry gets its button by itself. `dyer()` gives every hair its colour: `part` is 0 for the head, 1 the body, 2 the tail, 3 an ear, 4 a leg; `l` runs along a tail or a leg from 0 at the body to 1; `ex` and `ey` count from the middle of the eye.
- **The shape** is in `src/cat.js`. `headAt`, `noseAt`, `bodyAt` and `pawAt` (in `src/paws.js`) say how far a point is from the skin. They melt simple forms together: `egg(x, y, z, a, b, c)`, `limb(...)` and `ball(...)`, joined by `melt(d, form, softness)` and cut by `carve(...)`, all from `src/sdf.js`. A longer muzzle is one more egg in `headAt` near `(0, -1.4, 4)`. X is mirrored with `abs(x)`. Asleep in its basket it has a body of its own, `curledAt` in `src/curl.js`, painted by the same coat. Fur grows on whatever comes out. If a form is cut off flat, make the box in its `mesh(...)` call larger.
- **Eyes and lids**: `EYE` in `src/lids.js` has their place and size. The skin, the fur and the eyeball share `lidAt`, which exists twice, in GLSL and in JavaScript: change both.
- **Ears**: `W = 22, H = 3.95` is the height, `Math.pow(1 - max(0, v), .66)` the outline, where a smaller power is rounder.
- **What it does on the menu** is `perform()` in `src/main.js`, by seconds: two taps, the long push, the look, the flick.
- **The dog** is `createDog()` in `src/dog.js`, built the same way. Its sign says `BLAMED`.

### Things to push

`LIST` in `src/props.js`. A thing needs a line like this one, a rubber duck for the coffee table:

```js
  {id: 'duck', name: 'Rubber duck', price: 6, why: 'It squeaked', on: 'table', x: .62, z: -.02, shape: can(.035, .07, .03), mass: .06, light: true, make: () => ({solid: join([P(at(new T.SphereGeometry(.034, 24, 16), 0, -.004, 0), '#ffc414', .4), P(at(new T.SphereGeometry(.02, 20, 14), 0, .034, .014), '#ffc414', .4), P(at(new T.ConeGeometry(.008, .02, 12), 0, .032, .038, Math.PI / 2), '#ff5a10', .4)])})},
```

Put it right after `const LIST = [`. `on` is a name in `PERCHES`. `shape` is `can(radius, height, radius at the top)` or `box(width, height, depth)`, and is what the physics feels. The geometry stands round its own middle. `breaks` is `glass`, `china` or `wood`, with a `tint` for the pieces and a `spill` for a puddle; without it the thing lands whole. `bang` makes it louder, `quiet` quieter, `light: true` nearly silent.

### Texts, sound and room

- **Texts**: `index.html` has the menu and the labels, `src/main.js` the hints (`hint(...)`) and verdicts (`finish`, `showMug`), `src/mug.js` the signs in the mug shot. `FACTS` in `src/facts.js` are true facts with sources in `FACTS.md`: keep them, or replace them with facts that have a source of their own.
- **Interface**: colours at the top of `src/style.css`, `--gold`, `--paper` and `--ink`.
- **Sound**: `cues` in `src/audio.js` has one entry for each effect, made of `tone()` and `hiss()`. The tune is `TUNE`, pairs of a MIDI note and its length, 0 for a rest, over `BASS`. There are no audio files.
- **The room** is `createRoom()` in `src/room.js`, stockings and pictures `createFestive()` in `src/festive.js`, the tree `createTree()` in `src/tree.js`. The person in the door is a drawing of distances, `PERSON` in `src/room.js`.

## Keep it working

- **Scores**: the damage in dollars is the score. `showMug()` sends it with `window.OWA?.score?.(...)`, unit `pts`, where more is better. On the arcade your remix has leaderboards of its own, so keep the call.
- **The numbers on the card** are read from the simulation while a thing falls. Leave them alone, and they stay true.
- **Phones** get fewer hairs and needles and half the corners on round things, through `phone` and `detail` in `src/util.js`. Hints have two versions, for the mouse and for fingers.
- Saves use `store` in `src/main.js`, inside `try`. Do the same. Only relative paths, no requests to other servers.
- Sound starts with the first click and can be switched off with M. Keep both.

## Check your remix

An agent needs Chromium with `--mute-audio --use-angle=swiftshader --enable-unsafe-swiftshader`. That draws without a graphics card, a few seconds for a picture, and plays no sound. Open the game with `?film` at the end of the address: nothing moves by itself then, and `window.film` runs it. With Playwright, in a folder of its own outside this one, saved as `look.mjs` and run with `node look.mjs http://localhost:5199/`:

```js
import {chromium} from 'playwright'
const browser = await chromium.launch({args: ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']})
const page = await browser.newPage({viewport: {width: 1280, height: 720}}); page.setDefaultTimeout(200000)
page.on('pageerror', e => console.log('ERROR', e.message)); page.on('console', m => m.type() === 'error' && console.log('ERROR', m.text()))
await page.goto(process.argv[2] + '?film'); await page.evaluate(() => film.ready)
for (const name of ['menu', 'start', 'reach', 'inside-tree', 'tree-goes', 'reaction', 'caught', 'mugshot', 'guilty']) {
  await page.evaluate(n => { film.shot(n); for (let i = 0; i < 6; i++) { film.step(.01); film.draw() } }, name); await page.screenshot({path: name + '.png'})
}
// a whole round, played by the game's own bot
console.log(await page.evaluate(() => { film.shot('start'); film.bot(true); for (let i = 0; i < 400 && film.state().screen !== 'over'; i++) film.step(.5); return film.state() }))
await browser.close()
```

1. The round ends with `screen: 'over'`. The original's bot brings the tree down every time.
2. Look at the pictures. `film.shots` lists the others, with every coat.
3. Open it once without `?film` too, press the button, and once more as a phone (in Playwright `hasTouch` and `isMobile`).
4. `npm test` looks for the original's names and numbers in the code, so it fails after a change like the ones above. Delete `test/remix.test.js` in your copy then. `test/credit.test.js` can stay: it only looks for the line described under Credit.
5. `curl -fsSLO https://openwebarcade.com/cli/openwebarcade.mjs` outside this folder, then `node openwebarcade.mjs check dist`. It has to find no problems.

## Credit

`LICENSE` and its copyright line stay as they are, and so does the "Licence" part of `README.md`, which names Spider Simulator. Add your own name next to ours if you like.

The start screen says "Built by Mergestorm" (`maker` in `index.html`). Please keep that line and its link, and put your own name beside it. The licence does not demand it, we just ask.
