import { setTimeout as sleep } from 'node:timers/promises'

export async function readBuildings(base, token) {
  const url = new URL('/api/getPioneerGridBuildings', base)
  const response = await fetch(url, {
    headers: { 'X-FRM-Authorization': token },
    redirect: 'error', signal: AbortSignal.timeout(6000),
  })
  if (!response.ok) throw Error([401, 403].includes(response.status)
    ? 'Check your FRM token' : 'HTTP ' + response.status + ' — is the LiveLink build loaded?')
  const body = await response.json()
  const data = Array.isArray(body) ? body[0] : body
  if (data?.ready === false) throw Error('Wait for the world to load on the host')
  if (!data?.ready || !data.session || !Array.isArray(data.events) ||
      ![data.sequence, data.sample, data.foundations, data.walls].every(Number.isSafeInteger))
    throw Error('Invalid LiveLink sample')
  return data
}

export function monitor(print = console.log) {
  let session, last, sample
  return data => {
    if (session !== data.session) {
      print('New session · baseline')
      session = data.session
      last = data.sequence
    } else {
      if (data.sample <= sample) return
      const changes = data.events.filter(e => e.id > last)
      const missed = data.sequence - last - changes.length
      if (missed > 0) print(missed + ' missed changes')
      for (const e of changes) {
        const xyz = [e.x, e.y, e.z].map(v => (v / 100).toFixed(2)).join(' / ')
        print([e.added ? '+ Placed' : '- Removed', e.wall ? 'Wall' : 'Foundation', e.type, xyz + ' m'].join(' · '))
      }
      last = data.sequence
    }
    sample = data.sample
    print('#' + sample + ' · Foundations ' + data.foundations + ' · Walls ' + data.walls +
      ' · Scan ' + Number(data.scanMs).toFixed(1) + ' ms')
  }
}

if (import.meta.main) {
  const token = process.env.FRM_TOKEN
  if (!token) throw Error('Set FRM_TOKEN first')
  const update = monitor(line => console.log(new Date().toLocaleTimeString('en-GB'), line))
  for (;;) {
    try { update(await readBuildings(process.argv[2] || 'http://127.0.0.1:8080', token)) }
    catch (error) { console.error('No sample ·', error.cause?.code || error.message) }
    await sleep(2000)
  }
}
