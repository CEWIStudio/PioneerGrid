import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { monitor, readBuildings } from '../../tools/livelink/watch.mjs'

test('LiveLink toont alleen nieuwe wijzigingen binnen één wereld', async t => {
  const state = { ready: true, session: 'a', sequence: 0, sample: 1, foundations: 0, walls: 0, scanMs: 1, events: [] }
  const server = createServer((req, res) => {
    if (req.url !== '/api/getPioneerGridBuildings') return res.writeHead(404).end()
    if (req.headers['x-frm-authorization'] !== 'test') return res.writeHead(401).end()
    res.end(JSON.stringify([state]))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port
  const lines = []
  const update = monitor(line => lines.push(line))
  const poll = async () => update(await readBuildings(url, 'test'))
  await poll()
  const part = { id: 1, wall: true, added: true, type: 'Wall', x: -800, y: 0, z: 400 }
  Object.assign(state, { sequence: 1, sample: 2, walls: 1, events: [part] })
  await poll()
  await poll()
  await assert.rejects(readBuildings(url, 'bad'), /token/)
  state.ready = false
  await assert.rejects(poll(), /wereld/)
  Object.assign(state, { ready: true, sequence: 2, sample: 3, walls: 0 })
  state.events.push({ ...part, id: 2, added: false })
  await poll()
  Object.assign(state, { session: 'b', sample: 1 })
  await poll()
  assert.equal(lines.filter(l => l.includes('nulmeting')).length, 2)
  assert.deepEqual(lines.filter(l => /^[+-]/.test(l)), [
    '+ Geplaatst · Muur · Wall · -8.00 / 0.00 / 4.00 m',
    '- Verwijderd · Muur · Wall · -8.00 / 0.00 / 4.00 m',
  ])
  update({ ...state, sequence: 5, sample: 2, events: [{ ...part, id: 5 }] })
  assert.ok(lines.includes('2 wijzigingen gemist'))
})
