// Lists which of the 40 weekly GLB models are uploaded and valid. Usage: node tools/check-fetus-models.mjs
import { readFileSync, existsSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'models', 'fetus')
const man = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
let ok = 0
for (const w of man.weeks) {
  const f = w.model
  if (/^https?:/.test(f)) { console.log('Week ' + String(w.week).padStart(2), 'remote  ', f); ok++; continue }
  const p = join(dir, f)
  if (!existsSync(p)) { console.log('Week ' + String(w.week).padStart(2), 'MISSING ', f); continue }
  const b = readFileSync(p)
  const magic = b.length >= 12 && b.toString('ascii', 0, 4) === 'glTF'
  const mb = (statSync(p).size / 1048576).toFixed(1)
  console.log('Week ' + String(w.week).padStart(2), magic ? 'ok      ' : 'INVALID ', f, mb + ' MB' + (statSync(p).size > 8 * 1048576 ? '  (large: compress it)' : ''))
  if (magic) ok++
}
console.log('\n' + ok + ' of 40 weeks have a usable model.')
