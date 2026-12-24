# Mantis Shrimp Simulator

**You punch at 80 km/h. The aquarium is made of glass.**

![Eight moments: a peacock mantis shrimp tears a bubble into the water, evicts a snail, joins two breaks in the glass, sees the stress in it, knocks a loose piece out, lands the last blow with the cat's paw on the other side, flies out with the water and ends up in the cat's bowl](docs/pictures.jpg)

You are a peacock mantis shrimp, *Odontodactylus scyllarus*, fifteen centimetres long, in somebody's living room at
Christmas. Bend the spring in your arm, let go, evict a snail or two, find the weak spot in the glass, and get out
before the duct tape wins. A cat called Biscuit is watching.

## Play

[Open Web Arcade](https://openwebarcade.com/games/mantis-shrimp-simulator) has it, free, in the browser. Or on your own computer:

    npm install
    npm run dev      # http://localhost:5199
    npm run build    # a folder dist/ that any web server can serve

| | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move, and swim up and down at the glass | WASD or arrows | Stick |
| Aim | Mouse | Drag |
| Punch | Hold Space or the left button, let go | Hold Punch, let go |
| Mantis vision | Hold E or the right button | Hold Eyes |
| Dart backwards | Shift | |
| Pause, start over, sound | P or Escape, R, M | |

Your time is the score. The clock is the animal's own, so it nearly stops during slow motion.

## Remix it

Tell your coding agent what should change, for example "turn the cat into a dog and make the duct tape pink".
[REMIX.md](REMIX.md) shows it where everything is, and
[openwebarcade.com/games/mantis-shrimp-simulator/remix](https://openwebarcade.com/games/mantis-shrimp-simulator/remix) how to publish
the result as a game of your own.

## Made without a single model, picture or sound file

Everything is worked out when the page opens. The only files are fonts, and the whole game is about 300 KB to download.

- **The animal** is plates, limbs and paddles lofted in code onto 136 bones (`shrimp.js`, `build.js`). Its colours are a
  function of where you are on the plate. Its 5,000 or so bristles are real strands (`strands.js`). The three dark spots in each eye always
  face you, because the shader works out which facets look your way.
- **The water** is one small picture of caustics, drawn anew for every frame, that lights everything. Each ray is dimmed only by
  the stretch of it that runs through water, so the room outside stays warm (`water.js`).
- **The cracks** grow side by side and see each other (`crack.js`). None ever crosses another. Two breaks close together find
  each other: their cracks pass, curl in and cut out a lens, a shape Fender, Lechenault and Daniels measured in slowly pulled
  sheets ([PRL 105, 125505](https://doi.org/10.1103/PhysRevLett.105.125505)). Pieces that are cut off come loose, a blow sends them out, and the last wave is made of the pieces you made. The colours in mantis vision come from the stress at their
  tips, the way a polariscope shows it.
- **Things that break** carry their seams from the start: every piece owns the points nearest to its seed (`shatter.js`).
- **The wave** starts from Ritter's dam-break solution of 1892 (`finale.js`).
- **The sound**, from the ring of the pane to Deck the Halls through a wall of water, is oscillators and filtered noise (`audio.js`).

## What is true

- The numbers beside a strike come out of `punch.js`, a small simulation of spring, latch, club and bubble. Its few
  constants were set so that a full strike lies inside what was measured on this species: 14 to 23 m/s, 400 to 1,501 N for
  the club, up to 504 N for the bubble, 390 to 480 microseconds between the two. **80 km/h is one of its best strikes, not an average
  one**, which is about 49 km/h. Let go early and yours is slower too.
- Stressed glass does show bands of colour in polarised light, and this animal does see polarised light. What it makes of
  such a view nobody knows, and the game says so.
- Large mantis shrimps can chip or break glass. Nobody has measured how many blows an aquarium takes, so how fast this pane gives way is a
  rule of the game.
- Every fact in the game, with its source: [FACTS.md](FACTS.md).

No snail was hurt. They are only angry.

## Licence

[MIT](LICENSE). Uses [Three.js](https://threejs.org) (MIT) and the fonts Fraunces and Barlow (SIL Open Font License). The lens, its
frame pacing and the strand shader come from [Spider Simulator](https://github.com/marginsystems/spider-simulator) (MIT).
