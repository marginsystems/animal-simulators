import {clamp, damp, ss} from './util.js'
import {PERCHES, ROOM} from './room.js'
import {catSolids} from './furniture.js'

const wrap = a => Math.atan2(Math.sin(a),Math.cos(a))
const rate = 5.5 // rad/s, including a standing pivot
const {table} = PERCHES

// Never spin the root just because the player swings the mouse. Use the
// same turn limit for a pivot, a change of direction and a committed jump.
export function turnTo(g, target, dt) {
  const diff = wrap(target-g.bodyYaw)
  const step = clamp(diff,-rate*dt,rate*dt)
  g.bodyYaw = wrap(g.bodyYaw+step)
  return Math.abs(diff-step)
}

export function jumpTurn(g) {
  const a = g.launch
  if (g.mode !== 'walk') return
  a.heading = Math.atan2(g.p.x-a.to.x,g.p.z-a.to.z)
  const difference = Math.abs(wrap(a.heading-g.bodyYaw))
  // Finish most of a reverse pivot before compressing the hind legs.
  a.pivot = Math.max(0,difference/rate-a.time*.36)
}

export function steer(g, x, y, dt) {
  const effort = Math.hypot(x,y)
  const reaching = g.paw.hold || g.paw.swing
  if (effort > .03 || reaching) {
    const heading = reaching ? g.yaw : g.yaw - Math.atan2(x,y)
    const off = turnTo(g,heading,dt)
    // Brake into a pivot. Carry momentum through shallow turns, keeping
    // the velocity along the body rather than skating across the carpet.
    const top = g.bot || g.fast ? 1.22 : .78
    const limit = g.perch && g.perch !== 'sofa' ? .6 : top
    const speed = Math.min(limit,top) * effort * (reaching ? .35 : 1) *
      (1-.42*g.duck) * ss(1.08,.20,off)
    const along = Math.max(0,-g.v.x*Math.sin(g.bodyYaw)-g.v.z*Math.cos(g.bodyYaw))
    const v = damp(along,speed,speed>along ? 10 : 21,dt)
    g.v.x = -v * Math.sin(g.bodyYaw)
    g.v.z = -v * Math.cos(g.bodyYaw)
  } else {
    g.v.x = damp(g.v.x,0,17,dt)
    g.v.z = damp(g.v.z,0,17,dt)
  }
}

// Lower the shoulders before the ears reach the apron. The same posture
// clears a turn underneath it, even with the tail pointing into the room.
export function duckAt(p,yaw) {
  if (p.y>.06) return 0
  function distance(offset) {
    const x=p.x-offset*Math.sin(yaw), z=p.z-offset*Math.cos(yaw)
    return Math.hypot(x-clamp(x,table.x0,table.x1),z-clamp(z,table.z0,table.z1))
  }
  return Math.max(ss(.34,.235,distance(0)),ss(.30,.135,distance(.26)))
}

export function bodyBlocked(g, x, z) {
  const y=g.p.y
  const margin = .31
  if (x<Math.min(ROOM.x0+margin,g.p.x) || x>Math.max(ROOM.x1-margin,g.p.x) ||
      z<Math.min(ROOM.z0+margin,g.p.z) || z>Math.max(ROOM.z1-margin,g.p.z)) return true
  for (const box of catSolids) {
    if (box[3]<=y+.04 || box[2]>=y+.30) continue
    // Keep the hindquarters out of the furniture even through a reversal.
    const r = .295
    const dx = x-clamp(x,box[0],box[1]), dz = z-clamp(z,box[4],box[5])
    if (dx*dx+dz*dz>=r*r) continue
    const oldX = g.p.x-clamp(g.p.x,box[0],box[1]), oldZ = g.p.z-clamp(g.p.z,box[4],box[5])
    if (dx*dx+dz*dz < oldX*oldX+oldZ*oldZ) return true
  }
  return false
}

// Intersect the horizontal sweep with each expanded box, then compare the
// *whole* interval of vertical travel. A single sample can miss a thin top.
export function clearArc(from,to,height) {
  const dx=to.x-from.x, dz=to.z-from.z
  const rise=Math.sqrt(height-from.y), fall=Math.sqrt(height-to.y)
  const apex=rise/(rise+fall)
  const y=t=>height-(rise-(rise+fall)*t)**2
  for (const box of catSolids) {
    if (box[3]<=Math.min(from.y,to.y)+1e-6 || box[2]>height+.4) continue
    let enter=0, leave=1
    const span=(a,d,lo,hi)=>{
      if (Math.abs(d)<1e-8) return a>=lo && a<=hi
      let first=(lo-a)/d, last=(hi-a)/d
      if (d<0) [first,last]=[last,first]
      enter=Math.max(enter,first)
      leave=Math.min(leave,last)
      return enter<=leave
    }
    const r=.215
    if (!span(from.x,dx,box[0]-r,box[1]+r) || !span(from.z,dz,box[4]-r,box[5]+r)) continue
    if (y(clamp(apex,enter,leave))+.40<box[2]) continue
    // On descent the back paws remain tucked as the front pair catch.
    // Allow the source edge to clear behind the body during a walk-off.
    if (from.y>=box[3]-1e-6 && leave<1 && y(leave)+.105>=box[3]) continue
    if (Math.min(y(enter),y(leave))<box[3]-1e-6) return false
  }
  return true
}

export function flightTop(from,to,extra) {
  const top=Math.max(from.y,to.y)+extra
  for (const lift of [0,.08,.18,.32]) {
    if (clearArc(from,to,top+lift)) return top+lift
  }
  return null
}
