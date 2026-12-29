import {Group, Mesh, Vector3} from 'three'
import {createIdle} from './idle.js'
import {EYE} from './lids.js'
import {clamp} from './util.js'

// The portrait faces +Z, as does the animated skeleton. The pivot lies between
// the eyes and the centre of the cranium. At this scale the nose projects
// 9.5 cm forward, and the back of the ruff overlaps the animated neck.
const scale = .021

// Use a second transform hierarchy so the studio pose, the separate reflection
// portrait and the walking skeleton can all be posed in the same frame. The
// buffers, materials and shadow shaders belong to the original portrait.
export function bindPortraitHead(cat, actor, strip) {
  const joint = actor.getObjectByName('Head')
  if (!joint || !cat.head) throw Error('Both the portrait and the Head joint must be ready')
  const head = new Group(), links = []
  head.name = 'PortraitHead'
  head.scale.setScalar(scale)
  head.visible = false
  joint.add(head)

  function link(parent, source) {
    if (source === strip) return
    const child = source.isMesh ? new Mesh(source.geometry, source.material) : new Group()
    child.name = source.name
    child.renderOrder = source.renderOrder
    child.frustumCulled = source.frustumCulled
    child.castShadow = source.castShadow
    child.receiveShadow = source.receiveShadow
    if (source.isMesh) {
      // The coat changes the number of strand instances for each shadow pass.
      // Copy the hooks as well as the materials so that the main pass gets
      // all strands back. The face has a separate depth shader for the lids.
      child.customDepthMaterial = source.customDepthMaterial
      child.customDistanceMaterial = source.customDistanceMaterial
      child.onBeforeShadow = source.onBeforeShadow
      child.onAfterShadow = source.onAfterShadow
      child.onBeforeRender = source.onBeforeRender
      child.onAfterRender = source.onAfterRender
    }
    parent.add(child)
    links.push([source, child])
    for (const part of source.children) link(child, part)
  }
  for (const part of cat.head.children) link(head, part)

  // Run after cat.seat() so each cornea recedes with its own closing eyelid.
  // Copy only transforms below the head. The joint owns all head movement.
  function sync(on) {
    head.visible = on
    if (!on) return
    for (const [source, child] of links) {
      child.visible = source.visible
      child.position.copy(source.position)
      child.quaternion.copy(source.quaternion)
      child.scale.copy(source.scale)
    }
  }

  // The first-person view suppresses blinks. Reuse the portrait's independent
  // blink and attention clocks here, without advancing its breathing or ears
  // a second time. The regular cat.live() smooths gaze, pupils and ear turns.
  const look = new Vector3(), eyes = new Vector3(0, EYE.y, EYE.z).multiplyScalar(scale)
  const focus = {x: 0, y: 0}
  let attention, round
  function express(game, dt) {
    if (game.screen !== 'play' || game.mode === 'tree' || game.watch || game.ending) return
    if (!attention || round !== game.gait) {
      round = game.gait
      attention = createIdle(17)
    }
    const jump = !!(game.launch || game.air)
    const paw = game.paw.out > .1 ? game.paw.at : null
    const goal = game.launch?.to ?? game.air?.to ?? paw ?? game.goal?.at
    const active = jump || !!paw || game.pace > .08
    if (goal || active) {
      if (goal) look.copy(goal)
      else game.facing(look).add(game.eye)
      joint.worldToLocal(look).sub(eyes).normalize()
      focus.x = clamp(look.x, -.36, .36)
      focus.y = clamp(-look.y, -.27, .30)
    }
    attention.step(dt, {mode:'menu', focus:goal || active ? focus : null, active, scripted:jump || !!paw})
    const f = cat.face
    const gain = goal || active ? 1 : .32
    f.want.set(attention.x * gain, -attention.y * gain, 1).normalize()
    f.shut = attention.open
    f.wish = jump ? .93 : game.phase === 'awake' ? .65 : .78 + .08 * attention.interest
    f.squint = .13 * game.crouch + .12 * attention.soften
    const turn = .36 * f.want.x, lay = jump ? .22 : 0
    f.ears[0] = lay - turn
    f.ears[1] = lay + turn
  }

  // The temporal pass projects the face and the whisker pads separately,
  // matching the two head regions in pieces.js, in portrait coordinates.
  const piece = (a, b, r) => ({
    a, b, r, at: () => head.matrixWorld, seen: () => head.visible && actor.visible
  })
  const pieces = [
    piece(new Vector3(0, -.5, .5), new Vector3(0, 2.8, -.6), 5.6),
    piece(new Vector3(-6, -1.5, 3), new Vector3(6, -1.5, 3), 2)
  ]
  return {head, sync, express, pieces}
}
