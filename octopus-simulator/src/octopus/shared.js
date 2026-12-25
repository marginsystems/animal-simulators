// Values the skin, the ground and the hall share.
import * as T from 'three'
export const u = value => ({value})
export const skin = {cells: u(null), cloud: u(null), ground: u(null), groundAt: u(new T.Matrix4()), wave: u(-.3), hush: u(0), time: u(0), mood: u(0), spike: u(.25), wet: u(1), upward: u(new T.Vector3(0, 1, 0)), floorAt: u(new T.Vector3()), show: u(0), pale: u(0), tuck: u(0), eyeglow: u(0), mirrorMap: u(null), mirrorAt: u(new T.Matrix4()), mirrorOn: u(0)}
