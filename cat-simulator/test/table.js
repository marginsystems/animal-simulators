import * as T from 'three'
import {createProps} from '../src/props.js'
import {V} from '../src/util.js'

// Only the decorative laptop display needs a canvas. No renderer or audio.
export function room() {
  const tree = {hooks: [], group: new T.Group(), toWorld: (p, q) => q.copy(p),
    state: {rate: V()}, step() {}, reset() {}}
  tree.group.position.set(-1.15, 0, -1.45)
  const previous = globalThis.document
  globalThis.document = {createElement: () => ({getContext: () => ({fillRect() {}, fillText() {}, strokeRect() {}})})}
  try {
    return {tree, props: createProps(new T.Scene(), tree, {phone: true})}
  } finally {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  }
}
