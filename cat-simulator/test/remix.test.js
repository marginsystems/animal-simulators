// The remix guide names files, functions, constants and lines of code. This checks that each of them is still there.
import assert from 'node:assert/strict'
import {existsSync, readdirSync, readFileSync} from 'node:fs'
import {test} from 'node:test'

const at = file => new URL('../' + file, import.meta.url), read = file => readFileSync(at(file), 'utf8'), once = (text, part) => text.split(part).length === 2
const guide = read('REMIX.md'), prose = guide.replace(/```[\s\S]*?```/g, ''), blocks = [...guide.matchAll(/```js\n([\s\S]*?)```/g)].map(m => m[1])
const sources = Object.fromEntries([...readdirSync(at('src/')).map(f => 'src/' + f), 'index.html'].map(f => [f, read(f)])), all = Object.values(sources).join('\n')

test('every file the guide names is there', () => {
  const files = new Set([...prose.matchAll(/`((?:src|test)\/[\w.-]+)`/g)].map(m => m[1])); assert.ok(files.size > 12)
  for (const file of [...files, 'FACTS.md', 'LICENSE', 'README.md', 'cover.jpg', 'docs/raccoon.jpg', 'openwebarcade.json', 'package.json']) assert.ok(existsSync(at(file)), file)
})

test('every value in the table is where the guide says, as it is today', () => {
  const rows = guide.slice(guide.indexOf('| What a player notices'), guide.indexOf('## Change what things are')).trim().split('\n').slice(2).map(r => r.split(' | ')); assert.ok(rows.length > 8)
  for (const [, file, place, today] of rows) {
    const text = sources[file.replaceAll('`', '')]; assert.ok(text, file); assert.ok(text.includes(place.replaceAll('`', '')), `${place} in ${file}`)
    for (const [, value] of today.matchAll(/`([^`]+)`/g)) assert.ok(text.includes(value), `${value} in ${file}`)
  }
})

test('every function and constant the guide names exists', () => {
  const names = new Set([...prose.matchAll(/`([A-Za-z]\w*)\(\)`/g), ...prose.matchAll(/`([A-Z][A-Z]+)`/g)].map(m => m[1])); assert.ok(names.size > 12)
  for (const name of names) if (!['LICENSE', 'BLAMED'].includes(name)) assert.match(all, new RegExp(`function ${name}\\(|[ ,(]${name} = |^  ${name}\\(`, 'm'), name)
  for (const name of ['headAt', 'noseAt', 'bodyAt', 'pawAt', 'egg', 'limb', 'ball', 'melt', 'carve', 'lidAt', 'dyer', 'detail', 'store', 'finish']) assert.match(all, new RegExp(`(function|const|,|\\b)\\s*${name}\\b`), name)
  assert.ok(sources['src/dog.js'].includes('BLAMED')); assert.ok(sources['src/props.js'].includes('const LIST = [')); assert.ok(sources['src/main.js'].includes('openwebarcade.com/games/cat-simulator')); assert.ok(sources['src/cat.js'].includes('W = 22, H = 3.95') && sources['src/cat.js'].includes('Math.pow(1 - max(0, v), .66)'))
  for (const [, shot] of blocks.at(-1).match(/for \(const name of \[(.*?)\]/)[1].matchAll(/'([\w-]+)'/g)) assert.match(sources['src/main.js'], new RegExp(`^  '?${shot}'?: \\{about:`, 'm'), shot)
})

test('the example finds each line it changes exactly once', () => {
  const block = blocks.find(b => b.includes('const edits = [')), edits = new Function(block.slice(block.indexOf('const edits'), block.indexOf('const files')) + 'return edits')(); assert.ok(edits.length > 8)
  for (const [file, from] of edits) assert.ok(once(sources[file], from), `${file}: ${from}`)
})
