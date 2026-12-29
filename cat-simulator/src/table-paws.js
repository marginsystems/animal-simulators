import {clamp, lerp, ss, V} from './util.js'

const up = V(0,1,0)

// Keep the shelf grip fixed in the room while the chest travels over it.
// The root's height is not a floor during a climb: a pad can be below
// the hips, on the rug, or taking weight on the table.
export function createTablePaws(pad) {
  const grip=V(), end=V(), trail=V()
  return function tablePaw(g,p,out,left,yaw,first,catchHeight,tuck) {
    const a=g.air, m=a.tableMove
    const t=clamp(a.at/a.time,0,1)
    const rear=p.rear, lag=first ? 0 : 1
    const side=(rear ? .052 : .049)*p.side
    out.copy(p.departure).applyAxisAngle(up,yaw).add(a.start.p)
    out.y+=pad+p.departRise
    end.copy(a.to).addScaledVector(left,side).addScaledVector(m.dir,rear ? -.148 : .167)
    end.y+=pad+catchHeight
    g.footing(end,a.support)
    p.floor=0
    if (m.kind==='up' && !rear) {
      const catchAt=.36+.06*lag, release=.54+.11*lag
      grip.copy(m.rim).addScaledVector(m.dir,.073+.014*lag).addScaledVector(left,side)
      grip.y+=pad
      g.footing(grip,a.support)
      if (t<catchAt) {
        // Lift the toes almost vertically first, then open the wrist
        // over the rim. The second paw follows a fraction later.
        const u=ss(.03*lag,catchAt,t)
        const high=ss(0,.27+.025*lag,t)
        const y=lerp(out.y,grip.y,high)+(.031+.012*tuck)*high*ss(1,.77,u)
        out.lerp(grip,ss(.092,catchAt,t)).setY(y)
        return p.departPitch*(1-u)+.42*tuck*ss(0,.37,u)*ss(.93,.44,u)
      }
      p.floor=m.rim.y
      const step=ss(release,.88+.12*lag,t)
      out.lerpVectors(grip,end,step)
      const arc=Math.sin(Math.PI*step)
      out.y+=.054*arc
      return .27*arc
    }

    if (m.kind==='up') {
      // The hind feet hang below the pelvis through the catch. Refer to
      // the floor and the lip here. Adding tuck to the rising root too
      // early would pull both feet up inside the haunches.
      const peel=ss(.055+.022*lag,.285,t)
      const fold=ss(.32+.02*lag,.765,t)
      const y=lerp(out.y,m.rim.y+pad+.039+.026*tuck,ss(.155+.025*lag,.75,t))
      trail.copy(g.p).addScaledVector(m.dir,-.262+.142*fold).addScaledVector(left,side)
      out.lerp(trail,peel).setY(y)
      const land=ss(.75,1,t)
      out.lerp(end,land)
      if (t>.72) p.floor=m.rim.y
      return lerp(p.departPitch,.74-.43*fold,peel)*(1-land)
    }

    // Release the hind pads last, then draw the hocks under the body.
    // During a drop the forepaws reach down while the hind legs are
    // still above the wood. The four contact heights join absorb().
    const peel=ss(rear ? .055+.022*lag : 0,rear ? .31 : .23,t)
    const fold=ss(.13,.54,t)
    const reach=rear ? -.247+.132*fold : .19+.077*ss(.09,.42,t)
    trail.copy(g.p).addScaledVector(m.dir,reach).addScaledVector(left,side)
    trail.y+=pad+(rear ? .026+(.076+.031*tuck)*fold : .047-.092*ss(.1,.65,t))
    out.lerp(trail,peel)
    const land=ss(rear ? .71 : .62,1,t)
    // Blend horizontal placement independently of the falling body.
    // Preserve impact velocity up to touchdown instead of hovering.
    const y=out.y
    out.lerp(end,land)
    out.y=lerp(y,end.y+(g.p.y-a.to.y),land)
    if (rear) {
      const over=(out.x-m.rim.x)*m.dir.x+(out.z-m.rim.z)*m.dir.z
      p.floor=m.rim.y*ss(.16,.03,over)
    }
    return lerp(p.departPitch,rear ? .75-.42*fold : .29*tuck*(1-fold),peel)*(1-land)
  }
}
