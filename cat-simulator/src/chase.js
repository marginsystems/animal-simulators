import {Box3, Ray, MathUtils, Vector3} from 'three'
import {PERCHES, ROOM, TREE} from './room.js'
import {duckAt} from './steering.js'
import {catSolids} from './furniture.js'

const {clamp, damp, radToDeg, smoothstep, lerp} = MathUtils
const boxes = catSolids.map(([x0, x1, y0, y1, z0, z1]) =>
  new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1)).expandByScalar(.038))
const room = new Box3(new Vector3(ROOM.x0+.07,.08,ROOM.z0+.07),
  new Vector3(ROOM.x1-.07,ROOM.h-.07,ROOM.z1-.07))
const {table,sill} = PERCHES
// Horizontal footprint, padded for the near plane and the table apron.
const rim = new Box3(new Vector3(table.x0,-1,table.z0),new Vector3(table.x1,1,table.z1)).expandByScalar(.06)
const landmarks = [
  // nose, ears, tail and feet in the cat's frame
  [.40, .32, 0], [.30, .455, 0], [-.62, .115, 0], [-.62, .64, 0],
  [.27, 0, .1], [.27, 0, -.1], [-.27, 0, .1], [-.27, 0, -.1]
]

// The arm can shorten, rise against a wall or duck under a table. It never
// changes the player's heading. In particular, there is no shoulder offset.
export function createChase() {
  const last = new Vector3(), pivot = new Vector3(), target = new Vector3()
  const ray = new Ray(pivot), hit = new Vector3(), sample = new Vector3()
  let tilt, distance, fov, height, playing, passing = false, crawl = 0, backLimit

  function clearance(s, c, angle, length, tree) {
    const horizontal = Math.cos(angle)
    ray.direction.set(horizontal*s,Math.sin(angle),horizontal*c)
    if (ray.intersectBox(room,hit)) length = Math.min(length, pivot.distanceTo(hit))
    if (ray.direction.z < 0) length = Math.min(length,(backLimit-pivot.z) / ray.direction.z)
    for (const box of boxes) {
      if (!box.containsPoint(pivot) && ray.intersectBox(box,hit)) {
        length = Math.min(length,pivot.distanceTo(hit))
      }
    }
    if (tree && Math.hypot(pivot.x-TREE.x,pivot.z-TREE.z) < length+1.1) {
      // A conical canopy, with a small allowance for the bright tips.
      const at = i => {
        ray.at(i,sample)
        return Math.hypot(sample.x-TREE.x,sample.z-TREE.z) - Math.max(.11,1.01-.44*sample.y)
      }
      // Outside the canopy, stop before entering it. Inside, stop where the ray leaves it.
      const inside = at(0) < 0
      for (let i=.05; i<=length+.05; i+=.05) {
        if (inside ? at(i)>0 : at(i)<0) return inside ? Math.min(i,length) : Math.min(i-.05,length)
      }
      if (inside) return 0
    }
    return length
  }

  return function chase(camera, g, dt, reset = false, view = 0) {
    const {p} = g
    const cut = reset || tilt === undefined || last.distanceToSquared(p) > .81 || playing !== view
    playing = view
    const body = g.bodyYaw ?? g.yaw
    const yaw = view ? body + (view===1 ? Math.PI/2 : Math.PI) : g.yaw
    const s = Math.sin(yaw), c = Math.cos(yaw)
    const portrait = clamp((1 - camera.aspect) / .55, 0, 1)
    const pitch = g.pitch ?? 0
    const reach = (view === 2 ? 1.18 : view === 1 ? 1.37 : 1.43) + .32*portrait
    const desired = view ? .22 : clamp(.36 - pitch*.72, -.075, 1.25)
    const tree = !g.treeDown
    const bs = Math.sin(body), bc = Math.cos(body)
    // The shoulders lead on entry. On exit the body can stand while the
    // lens is still below the rails. Keep the whole camera path clear.
    const grounded = p.y < .06 && !g.air && (!g.launch || !!g.launch.tableMove)
    const duck = grounded ? (g.launch ? g.duck : duckAt(p,body)) : 0
    if (cut || !grounded) passing = false
    if (grounded && rim.containsPoint(p)) passing = true
    else if (passing) {
      ray.origin.copy(p)
      ray.direction.set(s,0,c)
      passing = !!ray.intersectBox(rim,hit) && hit.distanceTo(p) <= reach
    }
    const low = passing ? 1 : duck
    crawl = cut || !grounded ? low : Math.max(low,damp(crawl,low,10,dt))
    const base = p.y + lerp(.22,.155,crawl)
    // Separate the leap's vertical arc from the lens. Planar motion stays
    // exactly centred and the camera takes a little of the impact out.
    height = cut || crawl>.25 ? base : clamp(damp(height,base,15,dt),base-.115,base+.085)
    pivot.set(p.x,height,p.z)
    // Leave room to descend in front of the window sill instead of
    // catching its top edge. Release that margin near the window itself.
    backLimit = lerp(room.min.z,sill.z1+.04,smoothstep(p.z-sill.z1,.1,.6))
    const wanted = lerp(desired,.015,crawl)
    let best = wanted, available = clearance(s,c,wanted,reach,tree)
    let score = available
    if (available < reach-.005) {
      for (let i=1;i<=40;i++) {
        const a = lerp(wanted,1.566,i/40)
        const length = clearance(s,c,a,reach,tree)
        const quality = length - (a-wanted)*.51
        if (quality>score) { score=quality; best=a; available=length }
        if (length>=reach-.001) break
      }
    }
    // Resolve the actual interpolated arm as well. Never lerp through an
    // obstacle, or across the cat on a fast 180-degree mouse turn.
    // Ease down from a wall-supported high angle even when the low
    // arm becomes usable all at once, particularly in portrait.
    tilt = cut ? best : Math.max(tilt-2.7*dt,damp(tilt,best,16,dt))
    if (passing) tilt = Math.min(tilt,.055)
    let open = clearance(s,c,tilt,reach,tree)
    if (open < Math.min(.88,available)) { tilt=best; open=clearance(s,c,tilt,reach,tree) }
    distance = cut ? open : Math.min(open,damp(distance,open,8,dt))
    ray.at(Math.max(.08,distance),camera.position)
    last.copy(p)
    const lead = view ? -.04 : lerp(.17,.035,crawl)
    target.set(p.x-lead*s,height+(view ? .005 : .055*(1-crawl)),p.z-lead*c)
    camera.lookAt(target)
    camera.updateMatrixWorld(true)

    // Protect both ends in portrait and tight corners. The lens ignores
    // changes in the target hint, so looking past props cannot cause a zoom.
    let required = view ? 43 : 49
    for (const [forward, y, right] of landmarks) {
      sample.set(p.x-forward*bs+right*bc,p.y+y*(1-.45*duck),p.z-forward*bc-right*bs)
      sample.applyMatrix4(camera.matrixWorldInverse)
      const extent = Math.max(Math.abs(sample.x) / camera.aspect,Math.abs(sample.y))
      required = Math.max(required,2*radToDeg(Math.atan2(extent,-.89*sample.z)))
    }
    required = Math.min(required,90+20*portrait)
    fov = cut ? required : Math.max(required,damp(fov,required,5,dt))
    camera.fov=fov
    camera.updateProjectionMatrix()
  }
}
