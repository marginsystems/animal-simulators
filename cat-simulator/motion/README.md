# Third-person cat

The game evaluates a small regression model in JavaScript at each 1/120 s simulation step during regular play. A single player uses one predictor and its reusable output buffer. To animate multiple animals, share the weights and keep the step phase, solver and buffers per animal.

## Training and inputs

Five sequences from three cats provided 1,930 poses. We tracked the body and paws and refit only the tail tracker for low and curled tails. We retargeted those poses to the same skeleton, estimated stride phase from the filtered forepaw separation and marked takeoff and landing events. Ridge regression reduced 1,600 locomotion and 330 jump samples to the two matrices in `model.json`.

- Walk uses speed in m/s divided by 1.25 and clamped to [0, 1], plus the first two harmonics of stride phase. The seven features include an intercept and quadratic speed.
- Jump uses eleven Gaussian features spaced by 0.1 in phase with width 0.092. Anticipation, takeoff, impact and recovery map to 0, 0.30, 0.68 and 1. The game's actual travel time determines how quickly the phase changes.

The 27 output values are pelvis height, chest height, spine arch, head pitch, paw lift, and eleven pairs of tail pitch cosines and sines. The model averages the training examples. No video, camera access, remote inference or animation clip is needed in the game.

## Constraints

`src/player.js` steers and limits the pose. The game determines velocity, collisions and where the jump lands. `src/stride.js` keeps a paw in place between steps, adjusts for props and shelf edges, bends the stifle forward and hock back, and reaches toward a swat. The 11 tail segments slide against the walls, floor and furniture in `src/player-tail.js`. A walk uses four beats. A trot draws the diagonal pairs together. Feet follow curved paths through a pivot, and the front paws take the landing first. This model has no independent ability to choose where to walk or to plan an attack.

The camera and aiming use `g.yaw`. Input turns the cat toward the camera-relative direction of travel. `g.bodyYaw` follows that turn at up to 5.5 radians per second. Orbiting at rest leaves the feet in place. `src/steering.js` checks for headroom and tests the intended trajectory against furniture before a jump. The camera can still orbit after takeoff.

For a close coffee-table approach, `src/table-jump.js` chooses a takeoff and a rim point. A setup step can back the cat out from under the lip or move it beside the laptop. `src/table-paws.js` anchors each forepaw to the top while the shoulders rise and the rear paws tuck. On departure, the cat walks to the edge, pushes off and catches its weight on the front legs. The pose uses the existing learned jump phase throughout the push, flight and recovery. The room supplies the exact support points. The training samples have no table geometry or separate paw contact channels.

The visible character is built in code. The 43-joint hierarchy comes from the retargeted study. The body and tail have a continuous skinned undercoat, with strands that use the same joint weights for lighting and shadows. The legs and paws follow the solver. The head shares the original portrait geometry, ears, eye materials, whiskers and coat. Portraits, close-ups and climbing retain the original camera choreography.

The game generates 1024 × 1024 undercoat colour, tangent-space normal and roughness maps at startup. The desktop groom plants 166,000 body hairs and 52,000 tail hairs before adding the head and legs. `src/pelt.js` controls the silhouette, hair length, clumping and tabby pattern. `src/player-legs.js` controls the four limbs. The existing strand shader in `src/fur.js` shades each hair in the room. If character construction fails, the original first-person controls stay playable.

See [asset credits and source recordings](../public/motion-credits.txt).
