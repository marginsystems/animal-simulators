# Octopus Simulator

**The aquarium is closed. The sea is fifty metres away.**

You are an octopus on its way out. Squeeze through a port in the glass, crawl across a dark aquarium hall, hold one key
to take on the pattern of whatever you sit on while the guard's torch goes over you, and pour yourself down a drain into
the sea. At the end you get the picture he saw. Can you find the octopus?

It follows a true story: in 2016 a New Zealand aquarium told the world that an octopus called Inky had got out. Staff
think he crossed the floor and took a fifty-metre drainpipe to the sea.

## Play

[Open Web Arcade](https://openwebarcade.com/games/octopus-simulator) has it, free, in the browser. Or on your own computer:

    npm install
    npm run dev      # http://localhost:5199
    npm run build    # a folder dist/ that any web server can serve

| | Keyboard and mouse | Touch |
| --- | --- | --- |
| Crawl, up walls and glass too | WASD or arrows | Left thumb |
| Look | Mouse | Right thumb |
| Disappear | Hold Space or the left button | Hold the eye |
| Pause, start over, sound | P or Escape, R, M | |

Out of the water you dry, so cross the puddles. Every escape makes the next night a little harder, and from the second
night on there is a dare: one place to fool him on. Mavis, who cleans the
floor, does not mind passengers.

## Made without a single model, picture or sound file

Everything is worked out when the page opens. The only files are fonts.

- **The animal** is one closed skin, worked out anew for every frame from eight chains of points and a bag on a spring
  (`src/octopus/sim.js`, `flesh.js`). Each arm looks for holds of its own. Every sucker sits on the skin where it is at that moment.
- **The skin** is made of colour cells, dots that open and close (`skin.js`). To hide, the ground under the animal is drawn
  once more from straight above, without the animal, and every cell picks its colour from that picture. So it matches paint,
  not light, and stays a little bit findable.
- **"97% invisible" is measured.** `src/witness.js` draws the hall twice from the guard's eyes, with and without the octopus,
  and compares the two in a colour space made for human eyes.
- **The holes** press whatever is inside them down to their own width (`pour.js`).
- **The guard** is a formula: distances to skull, sleeve and thumb, turned into a mesh when the page opens (`src/world/shape.js`).
- **The light** comes from the tanks, treated as glowing windows that every surface works out for itself (`src/world/light.js`).
- **The sound** is oscillators and filtered noise (`src/audio.js`). The guard hums a tune of his own.
- The camera, with its light beams, blur and film finish, is taken over from
  [Spider Simulator](https://github.com/marginsystems/spider-simulator) (MIT).

## What is true

The facts shown in the game are in `facts.json`, each with its source. What is made up: the guard, the hall and its
posters, how fast the animal dries, and how well his eyes work. Real octopuses are thought to be colour-blind and match
colours all the same. How they do it is still being argued about, and the way it is done here is not a claim about it.

[REMIX.md](REMIX.md) shows what to change to make it a game of your own.

MIT licence.
