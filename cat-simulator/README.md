# Cat Simulator

**It is 3 a.m. The tree is right there.**

![The cat behind a red bauble, a paw against a glass of milk, the cat looking over the edge of the table and waving goodbye to the falling glass, a bauble bursting on the floor, the cat hugging the trunk as the tree goes over, the cat’s face afterwards, two white paws climbing the tree with their claws out, the cat asleep in its basket, and a mug shot with both paws up](docs/pictures.jpg)

You are a cat, alone at night with a Christmas tree. Stretch out a paw and push something, slowly, towards the edge. Or let go and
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
| Look | Mouse | Drag |
| Push, whack | Hold the button, let go | Hold Paw, let go |
| Jump, climb | Space | Jump |
| Pause, start over, sound | P or Escape, R, M | |

The damage in dollars is the score. A perfect alibi doubles it. There are eight coats, so pick yours.

![Eight cats with their paws on a table: orange tabby, grey tabby, black, tuxedo, calico, tortoiseshell, Siamese, and white with one blue and one amber eye](docs/coats.jpg)

## Made without a single model, picture or sound file

Everything is worked out when the page opens. The only files are fonts, and the whole game is under 400 KB to download.

- **The cat** is a few dozen smooth shapes melted into each other (`sdf.js`, `cat.js`), turned into a mesh, with about 250,000 strands of
  fur grown on it (`fur.js`). A coat is a function of where you are on the cat (`coats.js`).
- **The eyes** have a slit pupil behind a cornea that bends light, and the tree in them is the tree in the room. The skin, the fur and the
  eyeball share one rule for where the lids are (`lids.js`), so a slow blink closes all three.
- **Your own paws** walk under you: one stays where it is while the other swings, in time with the steps you hear. They step round when
  you turn, keep to the ledge and go round the glass (`gait.js`, `legs.js`).
- **The tree** is a spring until you push it too far. Then it is a falling rod (`tree.js`). Its lamps light the room by a formula, and
  every bauble shows the room bent round it, cat included (`props.js`).
- **Things that fall** follow a small physics of their own (`bodies.js`). Height, time and speed on the card are read from it.
- **The sound**, from the purr to breaking glass, is oscillators and filtered noise (`audio.js`). The tune is the opening of the Dance of
  the Sugar Plum Fairy (P. I. Tchaikovsky, 1892).

`cat.js`, `coats.js`, `lids.js`, `fur.js`, `legs.js`, `gait.js`, `pieces.js` and `sdf.js` are the cat and know nothing of the room.

## Make it yours

![The same game with a raccoon](docs/raccoon.jpg)

Tell your coding agent "make it a raccoon" and give it [REMIX.md](REMIX.md): it says where everything is, and the raccoon in the picture is its example.

## What is true

The facts on the end screen each have a source that we opened, except one that is a guess and says so: [FACTS.md](FACTS.md). The prices are
made up.

Made with AI agents.

No tree was hurt. The dog has been released.

## Licence

MIT, Margin Systems. The lens, the frame pacing and the idea of the fur come from
[Spider Simulator](https://github.com/marginsystems/spider-simulator), also MIT.
