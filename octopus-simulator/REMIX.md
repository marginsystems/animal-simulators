# Remix Octopus Simulator

Octopus Simulator is a 3D browser game about an octopus that slips out of its tank at night, takes on the pattern of the floor while the guard's torch goes over it, rides a cleaning robot and pours itself down a drain into the sea. It is built with Three.js, plain JavaScript and Vite: every animal, picture and sound is made in code, and fonts are the only files.

## Start here

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev      # http://localhost:5199, or the next free port: use the address it prints
npm test         # checks this guide against the code, one second
npm run build    # writes the finished game to dist/, about 1 MB
npx vite preview # serves dist/ at the address it prints
```

`dist/` has relative paths only and needs no server, key or camera.

Lines in `src/` are long and hold several things each. Search for the exact text this guide gives and replace only that.

**Give it your own name**, in `index.html`: `<title>`, the description, `<h1>`, `#night` and `#sea`. The two sentences are set again in `reset` in `src/game.js`. Then `README.md`, `cover.jpg` (a 1600 by 900 JPEG), the name in `package.json`, and all of `openwebarcade.json`, where `developer`, `developer_url`, `source_url` and `license_url` become the person you work for and their own copy: ask for the name.

## Change the numbers

There is no settings file. Each value stands where it is used. "Today" is the exact text to search for in that file.

| What a player notices | File | In | Today | Sensible |
| --- | --- | --- | --- | --- |
| Crawling speed in m/s, and the speed while hidden | `src/game.js` | `steer` | `lerp(.74, .09,` | .4 to 1.2, 0 to .3 |
| Seconds until the skin is dry | `src/game.js` | `crawl` | `dt / 42` | 20 to 90 |
| How fast the pattern runs over the skin, and back | `src/game.js` | `crawl` | `pressed ? 1.7 : -2.5` | 1 to 4 |
| How invisible you have to be before he stops wondering | `src/game.js` | `think` | `.80 + .09 * hard()` | .6 (blind as a mole) to .9 |
| How close he has to be to notice, in metres | `src/game.js` | `think` | `away < 5.2` | 3 to 7 |
| How long he looks before he gives up | `src/game.js` | `think` | `game.near > 2.4` | 1.5 to 5 |
| His walking speed, and what later nights add | `src/game.js` | `think` | `.78 + .34 * hard()` | .4 to 1.2 |
| His round through the hall, x and z | `src/game.js` | `ROUND` | `[[.5, -5.2], [.9, -3.4]` | x from -2 to 2.5, z from -17 to -2 |
| How much harder every night gets | `src/game.js` | `hard` | `(night - 1) * .28` | 0 for never, 1 for at once |
| Points for the dare of the night | `src/game.js` | `BONUS` | `BONUS = 300` | 0 to 1000 |
| Points: per percent, and per second under 90 | `src/game.js` | `finish` | `pct * 10`, `max(0, 90 - secs) * 5` | your own |
| Size of the port, of the drain | `src/game.js` | `startPour` | `r: .036`, `r: .050` | .025 to .08. The rings around them are in `src/world/hall.js` |
| Seconds for the squeeze, for the drain | `src/game.js` | `startPour` | `seconds: 4.0`, `seconds: 7.6` | the first 2 to 6. Leave the second: the camera and the fade count on it |
| Length and thickness of an arm | `src/octopus/sim.js` | `thick` | `LENGTH = ` | .5 to .9 |
| Puddles: x, z, radius | `src/world/hall.js` | `PUDDLES` | `[[-1.2, -1.6, .75], [1.5, -5.0, .6]` | keep five, the first under the tank and the last at the drain |
| Way of the cleaning robot | `src/world/robot.js` | `WAY` | `[[-1.0, -2.5], [-.75, -6.4]` | any loop on the free floor |

Leave `HALL`, `START` and `DRAIN` in `src/world/hall.js` alone: walls, camera and lights count on them.

## Change what things are

One unit is a metre. +Y is up, the hall runs from z = 3 to z = -19, and the floor is at y = 0. Use `random()` from `src/film.js` instead of `Math.random()`, then test pictures come out the same every time.

### The skin

`hide()` in `src/octopus/skin.js` is the whole coat, in GLSL. The calm colours are the lines with `pig1` (red), `pig2` (dark brown) and `tissue` (what shines through). A blue octopus: change `mix(vec3(.36,.048,.020),vec3(.56,.135,.036),id)` to `mix(vec3(.03,.10,.36),vec3(.08,.26,.56),id)`. The hidden colours come from the picture of the ground (`src/octopus/ground.js`) and need no change, whatever you put under the animal.

### The guard

`createGuard()` in `src/world/guard.js`. He is a formula: `limb`, `egg` and `ball` from `src/world/shape.js` give distances, `smin` melts them together, and the mesh is worked out when the page opens. Colours stand in his materials, `color: '#2c3f5c'` is the shirt. What he says is in `SAYS` and `OFTEN` in `src/game.js`, by the thing he looked at. He is kind, and the scene when he finds the animal is the kindest in the game. Please leave it so.

### Places to hide on

Everything solid is entered in `src/world/solid.js` with `solid.box(x, y, z, half width, half height, half depth, turn, tag)` or `solid.tube(x, y, z, radius, half height, tag)`. The animal crawls on whatever stands there, also up and over it. A new thing to hide on takes three steps: a mesh and a solid in `createHall()`, its tag and name in `PLACES`, and the tag in `DARES` if a night should ask for it. A cactus, for example, next to `// ---- the jelly column` in `src/world/hall.js`:

```js
  add(new T.CylinderGeometry(.16, .19, .30, 24), stuff({color: '#b5562f', roughness: .8}), 2.3, .15, -10.9); solid.tube(2.3, .15, -10.9, .18, .15, 'cactus')
  add(new T.CapsuleGeometry(.10, .55, 10, 24), stuff({color: '#3f7a3a', roughness: .7}), 2.3, .66, -10.9); solid.tube(2.3, .62, -10.9, .10, .33, 'cactus')
```

and `cactus: 'the cactus'` in `PLACES`.

### Posters

`src/world/hall.js`, `drawn(width, height, paint)` gives a canvas to paint on. `whale` is the big one. Whatever is painted there, the skin copies.

### The robot

`createRobot()` in `src/world/robot.js`. Her name is painted in one line, `k.fillText('Mavis', 0, 17)`, and said in `SAYS` and `PLACES`.

## Change the sound and the texts

- **Texts**: `index.html` has the menu and the labels, `src/game.js` the hints (`hint(...)`), the lines of the guard and the words at the end (`finish`). `facts.json` holds true facts with their sources: keep them, or replace them with facts that have a source of their own.
- **Interface**: colours at the top of `src/style.css`, `--gold`, `--paper`, `--ink` and `--pane`.
- **Sound**: `src/audio.js`, one entry for each effect. There are no audio files.

## How the code is laid out

| File | What it does |
| --- | --- |
| `src/game.js` | Everything that happens: parts of the night, the guard's mind, camera, lights, keys and touch, the loop |
| `src/octopus/sim.js`, `src/octopus/flesh.js`, `src/octopus/octopus.js` | Arms and body as points; the skin over them; suckers, eyes and lids |
| `src/octopus/skin.js`, `src/octopus/ground.js`, `src/octopus/tiles.js` | Colour cells and disguise; the picture of the ground; noise |
| `src/octopus/pour.js` | Going through a hole |
| `src/witness.js` | "97% invisible", measured from the guard's eyes |
| `src/world/hall.js`, `src/world/sea.js`, `src/world/guard.js`, `src/world/robot.js` | Places and people |
| `src/world/light.js`, `src/world/reflect.js`, `src/world/trail.js` | Glowing windows, the wet floor, the wet trail |
| `src/lens.js`, `src/steady.js`, `src/pace.js` | Camera and film finish; calm edges; how sharp a slow device draws |
| `src/film.js` | Fixed pictures: open the page with `?film` and use `film.shot('torch')`, `film.step(1)`, `film.draw(4)` in the console |

## Before you show it

`npm test` and `npm run build` without an error, one round played to the sea, one round lost, and a look at a phone in both directions: no text on a text, on a button, or on the animal. Phones draw at most 0.6 million triangles per picture here; keep it so.
