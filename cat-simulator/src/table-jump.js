// Coffee-table traversal. Measurements are relative to the rim along the
// locked line of travel. Orbiting the camera never changes a support.
import {separate} from './clearance.js'
import {PERCHES} from './room.js'
import {V, clamp, lerp, ss} from './util.js'
import {bodyBlocked, duckAt} from './steering.js'

const {table} = PERCHES
const axis = yaw => V(-Math.sin(yaw),0,-Math.cos(yaw))

// Distance from a point on the top to the first edge along a horizontal ray.
function toEdge(p,dir) {
  function span(x,d,a,b) {
    return Math.abs(d)<1e-7 ? Infinity : ((d>0 ? b : a)-x)/d
  }
  return Math.min(span(p.x,dir.x,table.x0,table.x1),span(p.z,dir.z,table.z0,table.z1))
}

export function underTable(p) {
  return p.y<.06 && p.x>=table.x0 && p.x<=table.x1 && p.z>=table.z0 && p.z<=table.z1
}

// Test above the keyboard. The screen stands in the path of the
// shoulders and shins even when the top has room for both paws.
function lidInWay(g,rim,dir) {
  const laptop=g.obstacles.find(it=>it.id==='laptop' && !it.broken && it.body.p.y>.39)
  if (!laptop) return false
  const test=V(), normal=V()
  for (const along of [.04,.13,.22]) {
    test.copy(rim).addScaledVector(dir,along).setY(table.y+.135)
    if (separate(test,.104,laptop,normal)>0) return true
  }
  return false
}

function clearSteps(g,to) {
  const steps=Math.max(1,Math.ceil(g.p.distanceTo(to)/.045))
  for (let i=1;i<=steps;i++) {
    const x=lerp(g.p.x,to.x,i/steps), z=lerp(g.p.z,to.z,i/steps)
    if (bodyBlocked(g,x,z)) return false
  }
  return true
}

function climb(g,at,dir) {
  const depth=toEdge(at,dir.clone().negate())
  const rim=at.clone().addScaledVector(dir,-depth)
  if (lidInWay(g,rim,dir)) return null
  // A cat with its nose under the top steps back before lifting its head.
  // A longer run-up closes the gap before the front legs reach for wood.
  const distance=Math.hypot(g.p.x-rim.x,g.p.z-rim.z)
  const takeoff=rim.clone().setY(0).addScaledVector(dir,-clamp(distance,.44,.56))
  if (!clearSteps(g,takeoff)) return null
  return {perch:'table',name:table.name,at,tableMove:{kind:'up',dir,rim,takeoff,depth}}
}

// A shallow look down at the edge should still work. The old pitch test
// selected a point at the far edge and rejected even a straight approach.
export function tableTarget(g,yaw) {
  const p=g.p
  if (g.perch || p.y>.06 || underTable(p)) return null
  const dx=p.x-clamp(p.x,table.x0,table.x1), dz=p.z-clamp(p.z,table.z0,table.z1)
  const gap=Math.hypot(dx,dz)
  if (gap>.92) return null
  const facing=axis(yaw)
  if ((dx*facing.x+dz*facing.z)/gap>-.45) return null
  const end = Math.abs(dx)>Math.abs(dz)
  const at=V(clamp(p.x+.34*facing.x,table.x0+.23,table.x1-.23),table.y,
    clamp(p.z+.34*facing.z,table.z0+.20,table.z1-.20))
  if (end) at.x=dx>0 ? table.x1-.29 : table.x0+.29
  else at.z=dz>0 ? table.z1-.28 : table.z0+.28
  const dir=at.clone().sub(p).setY(0).normalize()
  if (dir.dot(facing)<.51) return null
  const direct=climb(g,at,dir)
  if (direct) return direct

  // Step along the edge to the closest free approach beside the screen.
  const inward=end ? V(-Math.sign(dx),0,0) : V(0,0,-Math.sign(dz))
  for (let i=0;i<=12;i++) for (const sign of [-1,1]) {
    const q=at.clone()
    if (end) q.z=clamp(q.z+i*sign*.055,table.z0+.12,table.z1-.12)
    else q.x=clamp(q.x+i*sign*.055,table.x0+.15,table.x1-.15)
    const target=climb(g,q,inward)
    if (target) return target
  }
  return null
}

export function tableDrop(g,yaw,walkOff) {
  // Near a corner a tangential line may cross the rim without actually
  // clearing a leg. Select the closest safe departure to the input yaw.
  const depth=walkOff ? .55 : .76
  const floor={p:g.p.clone().setY(0)}
  let fallback=null
  for (let i=0;i<=18;i++) {
    const angle=Math.ceil(i/2)*Math.PI/18*(i%2 ? -1 : 1)
    const dir=axis(yaw+angle)
    const distance=toEdge(g.p,dir)
    const rim=g.p.clone().addScaledVector(dir,distance)
    const at=rim.clone().addScaledVector(dir,depth).setY(0)
    const dx=at.x-clamp(at.x,table.x0,table.x1), dz=at.z-clamp(at.z,table.z0,table.z1)
    if (Math.hypot(dx,dz)<.33 || bodyBlocked(floor,at.x,at.z)) continue
    if (g.obstacles.some(it=>it.gift && it.body.p.y<.4 &&
        Math.hypot(at.x-it.body.p.x,at.z-it.body.p.z)<it.reach+.09)) continue
    const takeoff=rim.clone().addScaledVector(dir,-Math.min(.16,distance))
    const drop={at,tableMove:{kind:'down',dir,rim,takeoff,depth}}
    if (!lidInWay(g,rim,dir.clone().negate())) return drop
    fallback ??= drop
  }
  return fallback
}

export function prepareTable(g,move) {
  const a=g.launch
  a.tableMove=move
  a.heading=Math.atan2(-move.dir.x,-move.dir.z)
  // Finish the pivot before the adjustment steps. Let the gait solver
  // plant real feet between the current location and the launch point.
  a.pivot=Math.abs(Math.atan2(Math.sin(a.heading-g.bodyYaw),Math.cos(a.heading-g.bodyYaw)))/5.5
  const d=move.takeoff.distanceTo(g.p)
  if (d>.001) {
    a.adjust={from:g.p.clone(),at:0,time:.065+d/(move.kind==='up'?.96:1.08)}
  }
}

export function approachStep(g,dt) {
  const a=g.launch, step=a.adjust
  const x=g.p.x,z=g.p.z
  step.at=Math.min(step.at+dt,step.time)
  g.p.lerpVectors(step.from,a.tableMove.takeoff,ss(0,step.time,step.at))
  g.pace=Math.hypot(g.p.x-x,g.p.z-z)/Math.max(dt,1e-6)
  g.duck=duckAt(g.p,g.bodyYaw)
  if (step.at>=step.time) a.adjust=null
}

// At first forepaw contact the shoulder is near the rim and the hips
// are still rising. The wrists bear weight through the second half.
export function tableFrame(air) {
  const m=air.tableMove, up=m.kind==='up'
  const t=clamp(air.at/air.time,0,1)
  const start=Math.hypot(m.takeoff.x-m.rim.x,m.takeoff.z-m.rim.z)
  if (up) {
    const x=t<.36 ? lerp(-start,-.16,t/.36) : lerp(-.16,m.depth,(t-.36)/.64)
    const y=table.y*(1-Math.max(0,1-t/.83)**2) + .016*ss(.58,.86,t)*ss(1,.86,t)
    return {x,y}
  }
  // The hind paws drive off the rim. After release the centre follows
  // a gravity arc, with the forelegs reaching down ahead of the hips.
  const x=lerp(-start,m.depth,t)
  const y=table.y + m.vy*air.at - .5*9.81*air.at**2
  return {x,y}
}

export function startTableFlight(g) {
  const a=g.air, m=a.tableMove
  const d=Math.hypot(m.rim.x-g.p.x,m.rim.z-g.p.z)
  if (m.kind==='up') {
    a.time=.48+.30*Math.max(0,d-.44)
    g.v.copy(m.dir).multiplyScalar((d-.16)/(.36*a.time))
    g.v.y=2*table.y/(.83*a.time)
  } else {
    m.vy=.94
    a.time=(m.vy+Math.sqrt(m.vy*m.vy+2*9.81*table.y))/9.81
    g.v.copy(m.dir).multiplyScalar((d+m.depth)/a.time)
    g.v.y=m.vy
  }
  g.duck=0
}

export function tableFlight(g,dt) {
  const a=g.air, m=a.tableMove
  const step=Math.min(dt,a.time-a.at)
  if (step<=0) return a.at>=a.time
  a.at+=step
  const {x,y}=tableFrame(a)
  g.v.copy(g.p)
  g.p.copy(m.rim).addScaledVector(m.dir,x).setY(y)
  if (a.at>=a.time) g.p.copy(a.to)
  g.v.sub(g.p).multiplyScalar(-1/step)
  return a.at>=a.time
}
