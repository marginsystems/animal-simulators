# Remix Mantis Shrimp Simulator

Mantis Shrimp Simulator is a 3D browser game about a real peacock mantis shrimp in a living room aquarium at Christmas. The player bends the spring in its arm, punches snails out of their shells for strength, finds the weak spot in the glass and breaks out, while a cat called Biscuit watches and somebody comes with duct tape. It is built with Three.js, plain JavaScript and Vite: every animal, picture and sound is made in code, and fonts are the only files.

## Start here

Use Node.js 22.12 or newer. The game is one folder of a repository that holds more than one: everything here happens in `mantis-shrimp-simulator`.

```sh
npm ci
npm run dev      # http://localhost:5199, or the next free port: use the address it prints
npm test         # checks this guide against the code, one second
npm run build    # writes the finished game to dist/, about 1 MB
npx vite preview # serves dist/ at the address it prints
```

A remix can be hosted on the arcade as it is: `dist/` has relative paths only and needs no server, key or camera. To publish, follow `https://openwebarcade.com/games/mantis-shrimp-simulator/remix.md`.

Lines in `src/` are long, some over 1,000 characters, and hold several things each. Search for the exact text this guide gives and replace only that. The text is as it is in the original, so do it before you change anything near it.

**Give it your own name**, in `index.html`: `<title>`, the description, the two lines in `<h1>`, `#story`. In `src/main.js`, `HOME` is the address that "Challenge a friend" shares: make it `https://openwebarcade.com/games/` and your slug, which is your title in small letters with dashes. The sentence it sends is in the same place, `$('#share').onclick`. The rest still describes the original: `README.md`, `cover.jpg` (a 1600 by 900 JPEG), the name in `package.json`, and all of `openwebarcade.json`, where `developer`, `developer_url`, `source_url` and `license_url` become the person you work for and their own copy: ask for the name. The README shows pictures from `docs/`, which are not part of the game.

## Change the numbers

There is no settings file. Each value stands where it is used. "Today" is the exact text to search for in that file.

| What a player notices | File | In | Today | Sensible |
| --- | --- | --- | --- | --- |
| Speed and force shown beside a punch | `src/punch.js` | `strike` | `.55 * cocked ** 1.4` | `.25` is 60 km/h, `.55` is 80, `3` is 166. Only the numbers and the bubble: it does not break the glass sooner |
| Seconds to bend the spring | `src/main.js` | `walk` | `dt / .55` | .2 to 1.5. It is there twice, change both |
| Length of the slow motion: first two punches, next three, all later ones | `src/main.js` | `release` | `game.punches < 2 ? 1 : game.punches < 5 ? .74 : .52` | .3 to 1.5 |
| How much of the pane a blow takes: at the weak spot, near a crack, elsewhere | `src/glass.js` | `hit` | `runs: .080, grows: .049, star: .037` | half to three times. For the game's own bot, three times makes a round about a third shorter, half makes it about half longer: walking and snails take time too. Fit the ranks to it |
| The same for a loose piece that pops out, and extra when two breaks join | `src/glass.js` | `hit` | `.10 * power + min(.05, loose.area * .1)`, `gain += .034 * power` | change them together with the row above |
| When the duct tape comes, as a share of the broken pane | `src/main.js` | `after` | `glass.state.damage > .48` | .1 to .9, 2 for never |
| What the tape repairs | `src/hand.js` | `createHand` | `glass.state.damage - .07` | 0 to .2 |
| Colour of the tape | `src/hand.js` | `createHand` | `color: '#8d9498', roughness: .42, metalness: .35` | any colour, with `metalness: 0` for a bright one |
| Walking speed | `src/main.js` | `walk` | `2.05 * slow` | 1.2 to 4 |
| Speed along the glass, and up and down | `src/main.js` | `walk` | `1.75 * slow`, `1.5 * slow` | .8 to 3 |
| How long a dart backwards lasts | `src/main.js` | `dart` | `p.dart = .32` | .2 to .6 |
| Snacks until full strength | `src/main.js` | `shut` | `game.snacks / 4` | 1 to 6 |
| How many snails, and where: x and z | `src/prey.js` | `createPrey` | `[[.55, .55], [-1.55, .35], [1.75, -.35], [-1.25, -1.05]]` | 1 to 8, x within 2.6, z from -1.2 to 1.2 |
| Blows a snail takes | `src/prey.js` | `createPrey` | `food: 1, r: .22, up: .17` | add `, hp: 2` or 3 |
| What a thing on the sand is when its `make(...)` call does not say: hardness, blows it takes, width, height of the middle | `src/prey.js` | `createPrey` | `hard: o.hard ?? .8`, `hp: o.hp ?? 1`, `r: o.r ?? .2`, `up: o.up ?? .16` | `hard` is 0 to 1 and only changes the force shown beside the punch. Add it to one call, `hard: .5`, to change one thing |
| Pieces a shell breaks into | `src/prey.js` | `createPrey` | `LOOK.snail, {pieces: 11}` | 5 to 14. More than 14 stops the game |
| Colours of the shrimp | `src/shrimp.js` | `COLOUR` | `EMER=vec3(.012,.17,.085)` | red, green, blue from 0 to 1. `OLIVE`, `TEAL`, `RED`, `ORANGE`, `BLUE` and `CREAM` stand beside it |
| Colours of the cat | `src/cat.js` | `ginger` | `ginger = new T.Color('#c4702c')` | any colour. `dark` (stripes), `pale` (face, edge of the ears) and `white` (muzzle, chest) stand beside it. Paw, eyelids, ears, eyes and nose have colours of their own, see below |
| Colour of the water, and how thick it is | `src/water.js` | `shared` | `murk: {value: new T.Color(.004, .040, .056)}, thick: {value: .105}` | thick .03 to .3 |
| The lamp over the tank | `src/main.js` | `lampFor` | `sun.color.set('#eafff6'); sun.intensity = 16` | 8 to 30 |
| Coloured lights on the tree | `src/room.js` | `createRoom` | `['#ff2a1c', '#2f7bff', '#25d15a', '#ff4fa0', '#ffb300']` | five colours |
| Ranks at the end, by seconds | `src/main.js` | `score` | `s < 22 ? 'Heavyweight champion of the living room' : s < 32 ? 'Contender' : s < 45 ? 'Promising young thug' : s < 70 ? 'Slow but furious' : 'Thoughtful puncher'` | your own times and words |

Leave `TANK` in `src/water.js` alone: the camera, the rocks, the glass and every position count on it.

## Change what things are

One unit is 10 cm. +Y is up, the sand is near y = 0, and the glass is at z = 2.4 with the cat behind it. In the tank a material goes through `soak()` from `src/water.js`, or it stands in the water without its light and tint. Use `random()` from `src/film.js` instead of `Math.random()`, then test pictures come out the same every time.

### The one who watches: the cat

`createCat()` in `src/cat.js` builds it and moves it. `skull()` is the shape of the head as a distance in every direction, and the fur, the nose and the mouth sit on it by themselves. `coat()` gives the colour of the head for the same directions `d`: x to the side, y up, z towards the nose, length 1. The eyes are at about (.47, .12, .87) and (-.47, .12, .87), the nose at (0, -.11, .99), the mouth at (0, -.26, .97), the ears at (.66, .75, -.1) and its mirror image. A patch around both eyes is `bump(d, .47, .12, .87, .3) + bump(d, -.47, .12, .87, .3)`, 1 in the middle and falling off outwards.

For another furry animal change those two and what has a look of its own:

| Part | Search in `src/cat.js` for |
| --- | --- |
| Chest and shoulders | `bodyCoat = (d, c)` |
| Paw: skin, then fur | `vec3(.62,.27,.07),vec3(.9,.8,.68)`, `s.tint.copy(ginger).lerp(dark, .55 * smooth(.35, .8, sin(y * 24 + 1))).lerp(white, smooth(-.02, .22, y))` |
| Eyelids, seen at every blink | `vec3(.52,.28,.13)` |
| Ears: place, outline, outside, inside, fur | `e.position.set(s * .37, .42, -.05)`, `wide = .275`, `vec3(.55,.20,.05),vec3(.30,.09,.02)`, `vec3(.86,.44,.36)`, `rimHair ? pale : ginger` |
| Eyes: pupil, iris | `float pw=mix(.06,.62,pupil)`, `vec3(.42,.50,.06),vec3(.80,.42,.03)` |
| Nose: colour, size | `k=vec3(.70,.24,.20);`, `nm.scale.setScalar(1.25)` |
| Mouth, flat and of a fixed size: smaller on a wide muzzle | `mouth.scale.setScalar(1.2)` |
| Whiskers, then the hairs over the eyes | `s.length = .52 + .22 * random()`, `s.length = .36 }`, colour `s.tint.set('#fff4e4')` |

A tall head loses its ears at the top of the menu and of the cover: lower it with `cat.st.y = 1.52` in `menu()` and `cat.st.y = 1.46` in the `cover` shot, both in `src/main.js`. For long ears try 1.1. Fur on something new, a tail for instance, is `createStrands(count, (i, s) => {...}, random, {light: L, gloss: .5})`: copy the call that is added to `body`.

To put something quite different there, give back `{group, st, pose}`:

- `group` looks along +Z and is about 1.3 wide at the head. While `st.free` is false, `pose(dt)` has to place it: x and y from `st.x` and `st.y`, z from 4.5 when `st.near` is 0 to 3.3 when it is 1. While `st.free` is true, the game places it, at the bowl in `catAtBowl()`.
- `st` needs all of `x`, `y`, `near`, `startle`, `paw`, `wide`, `blink`, `tilt`, `open` and `free`, and two vectors, `gaze` (where to look, in the world) and `pawAt`. The game writes them, `pose(dt)` uses the ones you like.

### Example: turn the cat into a dog

This makes Biscuit a puppy called Waffle, with hanging ears, a tongue, a bark, its name on the bowl, and pink duct tape. Save it as `dog.mjs` in this folder, run `node dog.mjs` once, and delete it.

```js
import {readFileSync, writeFileSync} from 'node:fs'
const edits = [
  // the skull: a long muzzle and flat cheeks
  ['src/cat.js', 'r += .115 * bump(d, .85, -.32, .42, .45) + .115 * bump(d, -.85, -.32, .42, .45)', 'r += .05 * bump(d, .85, -.32, .42, .45) + .05 * bump(d, -.85, -.32, .42, .45) + .30 * bump(d, 0, -.30, 1, .36)'],
  // the coat: brown on top, a white blaze and a white muzzle. The cat's own coat stays below, unused
  ['src/cat.js', 'function coat(d, out) {', `function coat(d, out) {
  const side = smooth(.10, .24, abs(d.x)), blaze = (1 - smooth(.07, .16, abs(d.x))) * smooth(0, .4, d.z)
  return out.copy(ginger).lerp(dark, smooth(-.1, .5, d.y) * side * .8).lerp(white, clamp(blaze + 1.3 * bump(d, 0, -.34, 1, .50)))
}
function tabby(d, out) {`],
  ['src/cat.js', 'c.copy(ginger).lerp(dark, s * .6 * smooth(.2, .5, abs(d.x)))', 'c.copy(ginger).lerp(dark, .5 * smooth(.2, .5, abs(d.x)))'],
  // the ears hang
  ['src/cat.js', 'e.position.set(s * .37, .42, -.05); e.rotation.set(-.12, s * .25, s * -.32)', 'e.position.set(s * .50, .38, .16); e.rotation.set(.05, s * .25, s * -2.50); e.scale.set(1.25, 1.75, .6)'],
  ['src/cat.js', 'wide = .275 * (1 - w ** 1.7) ** .8 + .004', 'wide = .235 * (1 - w ** 5) ** .5 + .004'],
  ['src/cat.js', 'k=mix(vec3(.55,.20,.05),vec3(.30,.09,.02),f)', 'k=mix(vec3(.30,.10,.03),vec3(.16,.05,.02),f)'],
  ['src/cat.js', 'k=mix(k,vec3(.86,.44,.36),pink*.9);', ''],
  ['src/cat.js', 'h.tint.copy(rimHair ? pale : ginger)', 'h.tint.copy(ginger)'],
  // brown eyes with round pupils, a big black nose, short whiskers, a tongue
  ['src/cat.js', 'float pw=mix(.06,.62,pupil),pu=length(vec2(g.x/pw,g.y/mix(.70,.64,pupil)));', 'float pw=mix(.38,.62,pupil),pu=length(g/pw);'],
  ['src/cat.js', 'mix(vec3(.42,.50,.06),vec3(.80,.42,.03),', 'mix(vec3(.30,.13,.04),vec3(.13,.05,.015),'],
  ['src/cat.js', 'k=vec3(.70,.24,.20);', 'k=vec3(.018,.014,.014);'],
  ['src/cat.js', 'nm.scale.setScalar(1.25)', 'nm.scale.setScalar(2.1)'],
  ['src/cat.js', 's.length = .52 + .22 * random()', 's.length = .12 + .06 * random()'],
  ['src/cat.js', 's.length = .36 }', 's.length = .05 }'],
  ['src/cat.js', '  // ---- chest and shoulders', `  const tongue = new T.Mesh(new T.CapsuleGeometry(.075, .13, 8, 20).scale(1, 1, .28), skin('k=vec3(.80,.22,.24)*(1.-.35*smoothstep(.014,.0,abs(vL.x)));')); tongue.position.copy(mouth.position).add(V(0, -.11, -.01)); tongue.rotation.x = .25; head.add(tongue)
  // ---- chest and shoulders`],
  // its name and what the hints call it
  ['src/main.js', 'The way out is by the cat', 'The way out is by the dog'],
  ['src/main.js', 'to the cat, that is the way out', 'to the dog, that is the way out'],
  ['src/main.js', 'where the cat is', 'where the dog is'],
  ['src/finale.js', "fillText('BISCUIT'", "fillText('WAFFLE'"],
  // two barks. The game still asks for the sound by the name meow
  ['src/audio.js', '  meow: k => {', `  meow: k => { for (const t of [0, .24]) { k.tone({f: 330, f1: 150, d: .13, v: .34, type: 'sawtooth', a: .008, t}); k.tone({f: 165, f1: 90, d: .14, v: .3, type: 'triangle', a: .006, t}); k.hiss({f: 900, f1: 420, d: .11, v: .9, q: 1.2, a: .006, t}) } },
  oldMeow: k => {`],
  ['src/hand.js', "color: '#8d9498', roughness: .42, metalness: .35", "color: '#ff4f9a', roughness: .42, metalness: 0"]
]
const files = {}
for (const [file, from, to] of edits) {
  const text = files[file] ??= readFileSync(file, 'utf8'), n = text.split(from).length - 1
  if (n !== 1) throw new Error(`Nothing was written. ${file} has this ${n} times, not once: ${from}`)
  files[file] = text.replace(from, () => to)
}
for (const [file, text] of Object.entries(files)) writeFileSync(file, text)
```

For your own animal, change the right-hand sides, and add lines for the parts in the table above that this puppy leaves alone. In `skull()`, `r += .1 * bump(d, x, y, z, s)` raises the head by .1 in the direction x, y, z, as wide as s. The listing in `openwebarcade.json` names the cat as well.

### The prey

`createPrey()` in `src/prey.js` puts everything on the sand with `make(kind, mesh, x, z, options)`. Kinds are snail, clam, castle, sign, chest, hermit and crab.

- **What breaks** is `breakable(geometry, look, {pieces})` from `src/shatter.js`: any closed geometry about .4 wide, and colours in GLSL as in `LOOK`. The options are `r` (how wide it is), `up` (height of the middle), `hp`, `hard` (0 to 1), `turn` and `food: 1` for a snack.
- **Who lives in a snail shell** is `slug(scale)`. A replacement is a `T.Group` that looks along +Z, about .5 long, with its feet at y = 0. `glare()` turns its eyes to the player: give it `userData.eyes = []` if yours do not turn.
- **Who walks about** is `crab(size)`. A replacement gives back the same `{group, root, body, pose, st, size}`, looks along +Z, and has its feet at y = 0. Crabs run sideways: it turns to the player only while it runs, and stands with its back to you when a round begins. For something with a face, change `{turn: .2, food: 0,` in its `make('crab', ...)` to `turn: 3.3`. `st` needs `phase`, `go` (0 to 1, how fast it runs), `threat` (0 to 1, the player is close), `tumble` and `t`. The game rolls `root` over after a punch, so move only `body` in `pose(dt, way)`. `way` is 1 or -1, the side it runs to. If it is much taller than .25, raise `up` in the same `make` call, or the punch lands at its feet.
- **What is said**: `LINES` in `src/main.js`, by kind, first the headline, then the jokes. `score()` and `$('#share').onclick` count the evicted neighbours.

A rubber duck instead of the crab, as a new file, `src/duck.js`:

```js
import * as T from 'three'
import {soak} from './water.js'
export function duck(size = 1) {
  const group = new T.Group(), root = new T.Group(), body = new T.Group(), st = {phase: 0, go: 0, threat: 0, tumble: 0, t: 0}
  const paint = c => soak(new T.MeshPhysicalMaterial({color: c, roughness: .3, clearcoat: 1})), yellow = paint('#ffc414'), orange = paint('#ff5a10'), black = paint('#0a0506')
  const ball = (m, x, y, z, a, b, c) => { const o = new T.Mesh(new T.SphereGeometry(1, 28, 20), m); o.position.set(x, y, z); o.scale.set(a, b, c); o.castShadow = true; body.add(o); return o }
  ball(yellow, 0, .10, 0, .13, .10, .17); ball(yellow, 0, .16, -.15, .06, .05, .07); ball(yellow, 0, .24, .08, .085, .085, .085)
  for (const s of [-1, 1]) { ball(black, s * .045, .265, .148, .014, .018, .012); ball(yellow, s * .12, .12, -.02, .03, .06, .10) }
  const beak = ball(orange, 0, .225, .17, .045, .018, .05); root.scale.setScalar(size); root.add(body); group.add(root)
  function pose(dt) {
    st.t += dt; st.phase += dt * st.go * 17; body.rotation.set(-.35 * st.threat, 0, Math.sin(st.phase) * .16 * st.go)
    body.position.y = .02 * Math.abs(Math.sin(st.phase)) * st.go; beak.scale.y = .018 + .02 * st.threat * Math.abs(Math.sin(st.t * 9))
  }
  return {group, root, body, pose, st, size}
}
```

In `src/prey.js` add `import {duck} from './duck.js'` at the top and make `crab(1.05)` into `duck(1.05)`. The hermit crab under the borrowed shell is `crab(.62)`, and stays one unless you change that too. Its lines are under `crab` in `LINES`, and "The crab will be writing a review." is one of them.

### The player: the shrimp

`createShrimp()` in `src/shrimp.js` builds 136 bones and moves them. The strike, the camera and the slow motion need its clubs to be where they are, so change it rather than replace it:

- **Colours**: `COLOUR`, one block for each part, with the names of `ID`. The bristles have their own, in the `fringe(...)` calls.
- **Something to wear**: put a mesh on `head`, just before `// ---- life`. The top of the head is near `(0, .11, .17)`. A Christmas hat:

```js
  const hat = new T.Group(), felt = soak(new T.MeshPhysicalMaterial({color: '#b00d12', roughness: .8})), wool = soak(new T.MeshPhysicalMaterial({color: '#fff', roughness: 1}))
  hat.add(new T.Mesh(new T.ConeGeometry(.075, .17, 24).translate(0, .085, 0), felt), new T.Mesh(new T.TorusGeometry(.075, .02, 12, 28).rotateX(Math.PI / 2), wool), new T.Mesh(new T.SphereGeometry(.028, 16, 12).translate(0, .18, 0), wool))
  hat.position.set(0, .115, .17); hat.rotation.x = -.35; hat.traverse(o => { o.castShadow = true }); head.add(hat)
```

- **Another animal altogether** has to give back `{group, root, body, head, st, arms, eyes, mesh, bristles, pose, solid, heel, legs, bones, hairs}`. `head` is the point the camera looks at. `arms` are two objects with `cock`, `swing`, `up` and `side`, which the game sets from 0 to 1. `heel(i, out)` says where club `i` is in the world now: the body is moved until it lands on the target. `solid` lists the moving parts for the smooth picture and may be `[]`. `pose(dt)` runs at every step. Keep every field of `st`.

### Model files

Shapes in code are the easy way here. A `.glb` works too: make a folder `public/`, put it there, and load it in `ready` in `src/main.js` before the scene is put together, with `GLTFLoader` and an address like `new URL('dog.glb', document.baseURI).href`. Send each of its materials through `soak()`.

## Change the look, the sound and the texts

- **Texts**: `index.html` has the menu and the labels, `src/main.js` the jokes (`LINES`, `joke(...)`), hints (`hint(...)`) and the words at the end (`score()`). `FACTS` in `src/facts.js` are true facts with sources in `FACTS.md`: keep them, or replace them with facts that have a source of their own.
- **Interface**: colours at the top of `src/style.css`, `--gold`, `--paper`, `--ink` and `--glass`.
- **Sound**: `cues` in `src/audio.js` has one line for each effect, made of `tone()` and `hiss()`. `audio.play('name')` in `src/main.js` plays it. The music is `CAROL` and `TUNE`, pairs of a MIDI note and its length in eighths, 0 for a rest. There are no audio files.
- **Room and tree**: `createRoom()` in `src/room.js`, painted in one shader. **Sand, rocks and weeds**: `createTank()` in `src/tank.js`. **The hand and its sleeve**: `createHand()` in `src/hand.js`.
- **The wave and the bowl**: `createFinale()` in `src/finale.js`. The name on the bowl has room for about eight letters. To see it, set the shot `out` and `film.step(4)`.

## How the code is laid out

| File | What it does |
| --- | --- |
| `src/main.js` | Everything that happens: rules, strike, camera, hints, keys and touch, the loop |
| `src/shrimp.js`, `src/build.js`, `src/strands.js` | The player's animal; plates and bones; bristles and fur |
| `src/cat.js`, `src/hand.js`, `src/prey.js`, `src/shatter.js` | Who else is there, and how things break |
| `src/glass.js`, `src/crack.js` | The pane, its damage, mantis vision; how cracks grow and meet |
| `src/punch.js` | The physics behind the numbers of a strike |
| `src/tank.js`, `src/room.js`, `src/water.js`, `src/fx.js`, `src/finale.js` | The set, light and water, bubbles, the end |
| `src/lens.js`, `src/steady.js`, `src/pace.js` | Blur and bloom, a steady picture, sharpness on slow machines |
| `src/audio.js`, `src/facts.js`, `src/film.js` | Sound, facts, the test mode below |

## Keep it working

- **Scores**: the time in seconds is the score. `score()` sends it with `window.OWA?.score(...)` in milliseconds, where less is better. On the arcade your remix has leaderboards of its own, so keep the call. If more should be better in your game, send points without `unit: 'ms'` and give `board` a new name. The clock is `game.clock`.
- **Slow motion**: `runBlow()` runs a strike and gives back how fast the rest of the world goes meanwhile. `game.clock` slows down with it, so punching costs almost no time. Whatever you move takes the `dt` it is given, never the time of day.
- **Saves**: `localStorage` works on the arcade, for each game and player. `store` in `src/main.js` keeps the best time and the sound switch, inside `try`. Do the same.
- **Sharing**: in the arcade's frame only the old way of copying works, and `$('#share').onclick` knows that. Change its words and `HOME`, not how it copies.
- **Touch**: `coarse` is true on phones. They get fewer hairs, larger steps of time, the stick `#pad` and the buttons `#punch` and `#eyes`. Hints have two versions, for keys and for fingers. A new action needs a key in `KEYS`, a case in `press()`, and a button beside `#punch` in `index.html`, in `src/style.css` and in the list with `['#punch', 'punch']`.
- Only relative paths, no requests to other servers, no camera and no multiplayer server in a remix.
- Sound starts with the first click and can be switched off with M. Keep both.

## Check your remix

An agent needs Chromium with `--mute-audio --use-angle=swiftshader --enable-unsafe-swiftshader`. That draws without a graphics card, a few seconds for a picture, and plays no sound. Open the game with `?film` at the end of the address, from `npm run dev` or from the build. Nothing moves by itself then, and `window.film` runs it. With Playwright, in a folder of its own outside this one (`npm i playwright && npx playwright install chromium`, unless the machine has it), saved as `look.mjs` and run with `node look.mjs http://localhost:5199/`. The pictures land in the folder you run it in:

```js
import {chromium} from 'playwright'
const browser = await chromium.launch({args: ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']})
const page = await browser.newPage({viewport: {width: 1280, height: 720}})
page.on('pageerror', e => console.log('ERROR', e.message)); page.on('console', m => m.type() === 'error' && console.log('ERROR', m.text()))
await page.goto(process.argv[2] + '?film'); await page.evaluate(() => film.ready)
for (const name of ['cover', 'menu', 'cat', 'shell', 'tape', 'burst', 'catface', 'portrait', 'bowl']) {
  await page.evaluate(n => { film.shot(n); film.draw(2) }, name); await page.screenshot({path: name + '.png'})
}
// up to the crab, then a punch at it
await page.evaluate(() => { film.shot('play'); for (let i = 0; i < 3; i++) film.look(.27, 0); film.press('up'); film.step(.3); film.press('up', false); film.step(.5); film.draw(2) }); await page.screenshot({path: 'crab.png'})
await page.evaluate(() => { film.press('punch'); film.step(.6); film.press('punch', false); film.step(1.5); film.draw(2) }); await page.screenshot({path: 'crab-hit.png'})
// a whole round, played by the game's own bot
console.log(await page.evaluate(() => { film.shot('play'); film.bot(true); for (let i = 0; i < 400 && film.state().screen !== 'over'; i++) film.step(.5); film.draw(2); return film.state() }))
await page.screenshot({path: 'end.png'}); await browser.close()
```

1. The round ends with `screen: 'over'`. The original takes the bot 12 or 13 punches and 23 to 28 seconds, depending on what was drawn before. Nobody can lose this game, it only takes longer.
2. Look at the pictures. `cover`: the menu without words, good for a new cover. `catface`: the watcher close up. `cat`: the watcher as a player sees it, with its paw. `portrait`: the shrimp. `shell`: a snail loses its shell. `tape`: hand and tape. `burst`: out with the water. `bowl` and `end`: the last screen. `crab`: whoever walks about, close by. `film.shots` lists the rest. `catface` and `portrait` hide everything on the sand until a shot like `bowl` follows: keep the order. If its eyes are shut, `film.step(.6)` and draw again. To play by hand: `film.press('punch')`, `film.press('punch', false)`, `film.press('up')`, `film.look(x, y)` (in radians, to the right and down, .36 at most in one call), `film.step(seconds)`, then `film.draw()`, or the picture is the old one.
3. Open it once without `?film` too, press the button, and once more as a phone (in Playwright `hasTouch` and `isMobile`): the stick and the two buttons appear. There are no scores in `?film`.
4. `npm test` looks for the original's names and numbers in the code, so it fails after a change like the ones above. Delete `test/remix.test.js` in your copy then. `test/credit.test.js` can stay: it only looks for the line described under Credit.
5. `curl -fsSLO https://openwebarcade.com/cli/openwebarcade.mjs` outside this folder, then `node openwebarcade.mjs check dist`. It has to find no problems.

## Credit

`LICENSE` and its copyright line stay as they are, and so does the "Licence" part of `README.md`, which names Three.js, the fonts and Spider Simulator. The build needs `LICENSE` at its top: the uploader adds it. Add your own name next to ours if you like.

The start screen says "Built by Mergestorm" (`maker` in `index.html`). Please keep that line and its link, and put your own name beside it. The licence does not demand it, we just ask.
