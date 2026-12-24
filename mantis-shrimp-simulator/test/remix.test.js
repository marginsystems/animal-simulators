// The remix guide names files, functions, constants and lines of code. This checks that each of them is still there.
import assert from 'node:assert/strict'
import {existsSync, readdirSync, readFileSync} from 'node:fs'
import {test} from 'node:test'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8'), here = file => existsSync(new URL('../' + file, import.meta.url))
const guide = read('REMIX.md'), prose = guide.replace(/```[\s\S]*?```/g, ''), blocks = [...guide.matchAll(/```js\n([\s\S]*?)```/g)].map(m => m[1])
const sources = Object.fromEntries(readdirSync(new URL('../src/', import.meta.url)).map(f => ['src/' + f, read('src/' + f)]))
const word = (name, text) => new RegExp(`(?<![\\w$])${name.replace(/\$/g, '\\$&')}(?![\\w$])`).test(text)
// The guide tells people to make these themselves.
const OWN = new Set(['src/duck.js'])

test('every file the guide names is there', () => {
  const files = new Set([...prose.matchAll(/`((?:src|test)\/[\w.-]+)`/g)].map(m => m[1]))
  assert.ok(files.size > 20)
  for (const file of files) if (!OWN.has(file)) assert.ok(here(file), file)
  for (const file of ['FACTS.md', 'LICENSE', 'README.md', 'cover.jpg', 'index.html', 'openwebarcade.json', 'package.json']) assert.ok(here(file), file)
})

test('every value in the table is where the guide says, as it is today', () => {
  const rows = guide.slice(guide.indexOf('| What a player notices'), guide.indexOf('Leave `TANK`')).trim().split('\n').slice(2).map(r => r.split(' | '))
  assert.ok(rows.length > 15)
  for (const [, file, place, today] of rows) {
    const text = sources[file.replaceAll('`', '')]; assert.ok(text, file)
    assert.ok(word(place.replaceAll('`', ''), text), `${place} in ${file}`)
    for (const [, value] of today.matchAll(/`([^`]+)`/g)) assert.ok(text.includes(value), `${value} in ${file}`)
  }
  // all four times of the ranks stand in the guide, so the loop above has checked them
  assert.deepEqual([...rows.find(r => r[2] === '`score`')[3].matchAll(/s < (\d+)/g)].map(m => +m[1]), [22, 32, 45, 70])
})

test('every part of the cat is found by the text the guide gives', () => {
  const rows = guide.slice(guide.indexOf('| Part | Search'), guide.indexOf('A tall head loses')).trim().split('\n').slice(2)
  assert.ok(rows.length > 6)
  for (const row of rows) for (const [, text] of row.split(' | ')[1].matchAll(/`([^`]+)`/g)) assert.equal(sources['src/cat.js'].split(text).length, 2, text)
  for (const text of ['cat.st.y = 1.52', 'cat.st.y = 1.46']) assert.equal(sources['src/main.js'].split(text).length, 2, text)
})

// Where each function and constant that the guide names is made.
const HOME = {
  'src/audio.js': ['CAROL', 'TUNE', 'hiss', 'tone'],
  'src/cat.js': ['bump', 'coat', 'createCat', 'pose', 'skull'],
  'src/facts.js': ['FACTS'],
  'src/film.js': ['random'],
  'src/finale.js': ['createFinale'],
  'src/hand.js': ['createHand'],
  'src/main.js': ['HOME', 'KEYS', 'LINES', 'catAtBowl', 'coarse', 'hint', 'joke', 'menu', 'press', 'runBlow', 'score', 'store'],
  'src/prey.js': ['LOOK', 'crab', 'createPrey', 'glare', 'make', 'pose', 'slug'],
  'src/room.js': ['createRoom'],
  'src/shatter.js': ['breakable'],
  'src/shrimp.js': ['BLUE', 'COLOUR', 'CREAM', 'ID', 'OLIVE', 'ORANGE', 'RED', 'TEAL', 'createShrimp', 'fringe', 'heel', 'pose'],
  'src/strands.js': ['createStrands'],
  'src/tank.js': ['createTank'],
  'src/water.js': ['TANK', 'soak']
}

test('every function and constant the guide names is made in the file it gives', () => {
  for (const [file, names] of Object.entries(HOME)) for (const name of names) assert.match(sources[file], new RegExp(`function ${name}\\(|(?:const |vec3 |, |,)${name} ?= ?[^=]`), `${name} in ${file}`)
  const named = new Set([...prose.matchAll(/`([A-Za-z]\w*)\([^`]*\)`/g), ...prose.matchAll(/`([A-Z][A-Z]+)`/g)].map(m => m[1])), known = new Set(Object.values(HOME).flat())
  assert.ok(named.size > 25)
  // LICENSE is a file, vec3 belongs to GLSL, and the duck is made by the reader
  for (const name of named) if (!['LICENSE', 'duck', 'vec3'].includes(name)) assert.ok(known.has(name), `${name} is missing in the list above`)
  for (const id of ['pad', 'punch', 'eyes', 'story']) assert.ok(read('index.html').includes(`id="${id}"`), id)
  for (const shot of ['cover', 'menu', 'catface', 'cat', 'portrait', 'shell', 'tape', 'burst', 'bowl', 'play', 'out']) assert.match(sources['src/main.js'], new RegExp(`^    ${shot}: \\{about:`, 'm'), shot)
  for (const text of ["$('#share').onclick", "['#punch', 'punch']"]) assert.ok(sources['src/main.js'].includes(text), text)
  assert.ok(sources['src/shrimp.js'].includes('// ---- life')); assert.ok(sources['src/prey.js'].includes('crab(1.05)')); assert.ok(sources['src/prey.js'].includes('crab(.62)')); assert.ok(sources['src/prey.js'].includes('{turn: .2, food: 0,'))
})

test('the example finds each line it changes exactly once', () => {
  const block = blocks.find(b => b.includes('const edits = [')), edits = new Function(block.slice(block.indexOf('const edits'), block.indexOf('const files')) + 'return edits')()
  assert.ok(edits.length > 15)
  for (const [file, from] of edits) assert.equal(sources[file].split(from).length, 2, `${file}: ${from}`)
})
