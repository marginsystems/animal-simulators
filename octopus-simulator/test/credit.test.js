// The start screen names who built the game. A copy may add a name, this only looks that ours has not dropped out by accident.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')

test('the start screen says who built the game, with a link', () => {
  const menu = read('index.html').match(/<main id="menu">[\s\S]*?<\/main>/)[0], line = menu.match(/<a id="maker"[\s\S]*?<\/a>/)?.[0]
  assert.ok(line, 'the line is gone'); assert.match(line, /Built by <b>Mergestorm<\/b>/); assert.match(line, /href="https:\/\/mergestorm\.ai\/\?utm_source=/); assert.match(line, /rel="noopener"/)
  assert.ok(read('src/game.js').includes("OWA?.open?.($('#maker').href)"), 'inside the arcade the link needs OWA.open')
})
