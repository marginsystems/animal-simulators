# Cat Simulator

**It is 3 a.m. The tree is right there.**

![The cat pushing a red bauble to the edge of the table and looking at you, a paw against a glass of milk, the cat looking over the edge of the table and waving goodbye to the falling glass, a bauble bursting on the floor, the cat hugging the trunk as the tree goes over, the cat’s face afterwards, two white paws climbing the tree with their claws out, the cat asleep in its basket, and a mug shot with both paws up](docs/pictures.jpg)

Follow your cat in third person as it walks, turns and jumps onto furniture. You are alone at night with a Christmas tree. Stretch out a paw and push something, slowly, towards the edge. Or let go and
whack it. Climb the tree, swat it in time with its own swing, and it goes. Noise wakes the people upstairs. When they come, be in your basket and look
innocent. Every round ends with a mug shot, and with luck the dog is blamed.

## Play

[Play it on Open Web Arcade](https://openwebarcade.com/games/cat-simulator), free, in the browser. Or on your own computer:

    npm install
    npm run dev      # http://localhost:5199
    npm run build    # a folder dist/ that any web server can serve

| | Keyboard and mouse | Touch |
| --- | --- | --- |
| Walk | WASD or arrows | Stick |
| Trot | Hold Shift while walking | |
| Orbit the cat | Mouse | Drag |
| Center the view behind the cat | C | |
| Inspect from the side or front | V | |
| Push, whack | Hold the button, let go | Hold Paw, let go |
| Jump, climb | Space | Jump |
| Pause, start over, sound | P or Escape, R, M | |

Face the coffee table and press **Space** or tap **Jump**, even with the cat's nose under the edge. The cat makes room, catches the top and brings its hind paws up. If its body is already underneath, walk out first. On the table, look level or down and press Jump to leap off in the direction the cat faces. Hold **S** to turn back toward the camera. You can also keep walking over an edge for a shorter hop. Aim up to jump to another perch.

The damage in dollars is the score. A perfect alibi doubles it. There are eight coats, so pick yours.

Aim at a cookie and tap to bat it. For a harder swat, hold until the toes press down, then let go. Aim at the red rim to move the whole plate. Try a glancing push to turn it, or a long shove to slide it out from under the cookies. Only the china goes on the bill.

![Eight cats with their paws on a table: orange tabby, grey tabby, black, tuxedo, calico, tortoiseshell, Siamese, and white with one blue and one amber eye](docs/coats.jpg)

## How the cat is made

The [third-person rig and local motion model](motion/README.md) use movement from three real cats. The [asset credits](public/motion-credits.txt) ship with the build. The portraits, furniture and sounds are built in code. Open the game with `?muted=1` to start silently, including after a reload.

The five cookies have separate bodies. Their contact points follow the well and rim in `src/plate.js`. The chocolate and crumb meshes in `src/biscuits.js` share three original 1024 × 1024 material maps. Run `uv run blender/biscuits.py` to regenerate them, then `uv run blender/biscuits_phone.py` for the half-size copies that phones load.

- **The portrait cat** is a few dozen smooth shapes melted into each other (`sdf.js`, `cat.js`), turned into a mesh, with over 370,000 strands of fur on desktop (`fur.js`), 96,000 of them on the body it sleeps in. A coat is a function of where you are on the cat (`coats.js`).
  Asleep in its basket it has a body of its own, curled round its head (`curl.js`).
- **The eyes** have a slit pupil behind a cornea that bends light, and the tree in them is the tree in the room. The skin, the fur and the
  eyeball share one rule for where the lids are (`lids.js`), so a slow blink closes all three.
- **When nobody plays** it still breathes, blinks, listens and sniffs, each on a clock of its own (`idle.js`). The eyes move first, the head follows.
- **Your own paws** stay planted while the shoulders move over them. Short steps, pivots and stops share a distance clock with the
  footfalls (`footfalls.js`, `gait.js`). The wrists fold on lift and the toes spread as they take weight (`legs.js`, `paws.js`).
  Before a jump they stay down while the cat gathers itself, then the wrists fold over the edge, and it lands one paw after the other (`jump.js`).
  Climbing paws hook over the same curved branches you see. Stop partway up and the free paw finds its nearest grip
  (`climb.js`, `perch.js`). A swat pauses vertical motion until the cat can climb with both paws again.
- **The tree** is a spring until you push it too far. Then it is a falling rod (`tree.js`). Its lamps light the room by a formula, and
  every bauble shows the room bent round it, cat included (`props.js`).
- **The floor** is polished, so everything on it stands on its own reflection: the room is drawn once more from under the boards (`below.js`).
- **The basket** is woven: seventeen willow rods go over and under forty stakes, with a twisted edge for the chin to lie on (`basket.js`).
- **Things that fall** follow a small physics of their own (`bodies.js`). Height, time and speed on the card are read from it.
- **The sound**, from the purr to breaking glass, is oscillators and filtered noise (`audio.js`). The tune is the opening of the Dance of
  the Sugar Plum Fairy (P. I. Tchaikovsky, 1892).

`cat.js`, `curl.js`, `coats.js`, `lids.js`, `fur.js`, `legs.js`, `gait.js`, `pieces.js` and `sdf.js` are the cat and know nothing of the room.

## Make it yours

![The same game with a raccoon](docs/raccoon.jpg)

Tell your coding agent "make it a raccoon" and give it [REMIX.md](REMIX.md): it says where everything is, and the raccoon in the picture is its example.

## What is true

The facts on the end screen each have a source that we opened, except one that is a guess and says so: [FACTS.md](FACTS.md). The prices are
made up.

Made with AI agents.

No tree was hurt. The dog has been released.

## Room light and asset credit

The cat and its reflection sample a Blender Cycles bake of the light coming through the window. The fire, tree lamps and hallway remain live. See `blender/room.py` and `src/probes.js`.

The 4096 × 2048 panorama is [Moonlit Golf](https://polyhaven.com/a/moonlit_golf) by Greg Zaal, provided by Poly Haven under [CC0](https://polyhaven.com/license). The game carries the whole panorama in full size, packed into .6 MB, with the lawn of the photograph under snow: `blender/sky.py` makes that picture from the original HDR, which lies next to it, and [sky.json](public/skies/moonlit_golf/sky.json) names the source and the alignment. The start does not wait for it. The window shader grades the moonlight in linear colour.

## Licence

MIT, Margin Systems. The lens, the frame pacing and the idea of the fur come from
[Spider Simulator](https://github.com/marginsystems/spider-simulator), also MIT.
