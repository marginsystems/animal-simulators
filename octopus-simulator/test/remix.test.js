// The remix guide names files, functions and lines of code. This checks that each of them is still there.
import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import {test} from 'node:test'

const at = file => new URL('../' + file, import.meta.url), read = file => readFileSync(at(file), 'utf8'), guide = read('REMIX.md'), prose = guide.replace(/```[\s\S]*?```/g, '')

test('every file the guide names is there', () => {
  const files = new Set([...prose.matchAll(/`((?:src\/[\w./-]+|[\w-]+)\.(?:js|css|json|jpg|html|md))`/g)].map(m => m[1])); assert.ok(files.size > 20)
  for (const file of files) assert.ok(existsSync(at(file)), file)
})
test('every value in the table is where the guide says, as it is today', () => {
  const rows = guide.slice(guide.indexOf('| What a player notices'), guide.indexOf('Leave `HALL`')).trim().split('\n').slice(2).map(r => r.split(' | ')); assert.ok(rows.length > 14)
  for (const [, file, place, today] of rows) {
    const text = read(file.replaceAll('`', '')), name = place.replaceAll('`', ''); assert.match(text, new RegExp(`(function ${name}\\(|[ ,]${name} = )`), `${name} in ${file}`)
    for (const [, value] of today.matchAll(/`([^`]+)`/g)) assert.ok(text.includes(value), `${value} in ${file}`)
  }
})
test('what the guide tells to search for is there', () => {
  const has = {'src/game.js': ['SAYS', 'OFTEN', 'PLACES', 'DARES', 'const reset|function reset', "\\$\\('#sea'\\)"], 'src/octopus/skin.js': ['mix\\(vec3\\(\\.36,\\.048,\\.020\\),vec3\\(\\.56,\\.135,\\.036\\),id\\)', 'tissue', 'Hide hide\\(\\)'], 'src/world/guard.js': ["color: '#2c3f5c'", 'createGuard'], 'src/world/hall.js': ['// ---- the jelly column', 'function drawn\\(', 'const whale', 'createHall'], 'src/world/robot.js': ["k\\.fillText\\('Mavis', 0, 17\\)", 'createRobot'], 'src/style.css': ['--gold', '--paper', '--ink', '--pane'], 'index.html': ['id="night"', 'id="sea"']}
  for (const [file, list] of Object.entries(has)) for (const x of list) assert.match(read(file), new RegExp(x), `${x} in ${file}`)
})
