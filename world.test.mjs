import test from 'node:test'
import assert from 'node:assert/strict'
import { Run, path, score, validate } from './world.js'

test('1,000 seeds have usable exits, a reachable key and enough evidence', () => {
  let sites = new Set()
  for (let i = 0; i < 1000; i++) {
    const game = new Run('seed-' + i, i % 3)
    sites.add(game.site)
    assert.ok(validate(game))
    for (const n of game.rooms) {
      if (n.e) {
        game.here = n
        game.dir = n.wall
        assert.equal(game.subject, n.e)
      }
    }
  }
  assert.equal(sites.size, 6)
})
test('all directions, subjects, doors and the patrol spawn replay from the seed', () => {
  const snapshot = (g) =>
    g.rooms.map((n) => [
      n.name,
      n.e,
      n.wall,
      n === g.man,
      n.links.map((e) => e && [e.to.index, e.open, e.lock]),
    ])
  assert.deepEqual(snapshot(new Run('midnight')), snapshot(new Run('midnight')))
})
test('door states are shared, cellar cannot be reached without key', () => {
  const g = new Run('basement')
  const base = g.rooms.find((n) => n.name === 'Cellar')
  assert.equal(path(g.here, base), null)
  g.here = g.rooms.find((n) => n.name === 'Back hall')
  g.act()
  assert.ok(g.door.lock)
  g.here = g.rooms.find((n) => n.key)
  g.dir = g.here.wall
  g.act()
  assert.ok(g.key)
  g.here = g.rooms.find((n) => n.name === 'Back hall')
  g.dir = 0
  g.act()
  assert.equal(base.links[2].open, true)
  assert.equal(base.links[2].lock, false)
  assert.equal(g.act(), 'move')
  assert.equal(g.here, base)
})
test('darkness, framing, best shot, deletion, card and battery limits', () => {
  let g = new Run('photography')
  g.here = g.rooms.find((n) => n.e?.id === 6)
  g.dir = g.here.wall
  g.here.lit = false
  g.shoot()
  assert.equal(score(g.photos), 0)
  g.light = true
  g.shoot()
  assert.equal(score(g.photos), 38)
  g.act()
  g.shoot()
  assert.equal(score(g.photos), 40)
  g.photos.pop()
  assert.equal(score(g.photos), 38)
  g.turn(1)
  g.shoot()
  assert.equal(score(g.photos), 38)
  g.limit = 3
  assert.ok(g.shoot())
  g.photos = []
  g.battery = 0
  assert.ok(g.shoot())
  assert.equal(g.photos.length, 0)
})
test('walls interrupt vision. A shutter draws an investigation. Capture requires contact', () => {
  const g = new Run('NIGHT')
  g.here = g.rooms.find((n) => n.name === 'Foyer')
  g.dir = 1
  g.man = g.door.to
  g.door.open = false
  assert.equal(g.visible(), false)
  g.shoot()
  assert.equal(g.target, g.here)
  g.wait = 0
  g.tick(0.1)
  assert.equal(g.visible(), true)
  assert.equal(g.caught, false)
  for (let i = 0; i < 90; i++) g.tick(0.1)
  assert.equal(g.caught, true)
})
test('hiding breaks vision, but cannot be started in front of the killer', () => {
  const g = new Run('NIGHT')
  g.here = g.rooms.find((n) => n.key)
  g.dir = 3
  g.man = g.door.to
  g.door.open = true
  g.hide()
  assert.equal(g.hidden, false)
  g.door.open = false
  g.hide()
  assert.equal(g.hidden, true)
  g.man = g.here
  for (let i = 0; i < 40; i++) g.tick(0.1)
  assert.equal(g.caught, false)
  g.act()
  g.tick(0.1)
  assert.ok(g.grace > 0)
})
test('a patrol only crosses connected open doors', () => {
  const g = new Run('TALL-PINES')
  for (let i = 0; i < 1800; i++) {
    const before = g.man,
      valid = before.links.filter((e) => e?.open).map((e) => e.to)
    g.tick(0.25)
    assert.ok(g.man === before || valid.includes(g.man))
    assert.ok(g.man.inside)
  }
})

test('three connected levels, unique floor cells, reciprocal stairs and furnished rooms', () => {
  const footprints = new Set()
  for (let i = 0; i < 1000; i++) {
    const g = new Run('floor-' + i)
    const occupied = new Set(),
      names = new Set(),
      levels = new Set()
    for (const n of g.rooms.filter((n) => n.inside)) {
      levels.add(n.level)
      const id = [n.x, n.y, n.level].join()
      assert.ok(!occupied.has(id) && !names.has(n.name), n.name)
      occupied.add(id)
      names.add(n.name)
      assert.equal(n.plan.walls.length, 4)
      const items = n.plan.walls.flatMap((w) => w.pieces)
      assert.equal(
        items.some((p) => p.kind === 'wardrobe'),
        n.hide,
      )
      for (let d = 0; d < 4; d++) {
        const link = n.links[d],
          wall = n.plan.walls[d]
        assert.equal(wall.pieces[0].kind === 'door', !!link)
        assert.ok(wall.pieces.every((p) => p.kind && p.width > 0))
        if (!wall.exterior)
          assert.ok(!wall.pieces.some((p) => p.kind === 'window'))
        if (!link?.to.inside) continue
        const other = link.to
        assert.equal(other.level - n.level, link.stairs || 0)
        if (link.stairs)
          assert.equal(other.links[(d + 2) % 4].stairs, -link.stairs)
        assert.equal(other.x - n.x, link.stairs ? 0 : [0, 1, 0, -1][d])
        assert.equal(other.y - n.y, link.stairs ? 0 : [1, 0, -1, 0][d])
      }
    }
    assert.equal(levels.size, 3)
    footprints.add([...occupied].sort().join(';'))
  }
  assert.ok(footprints.size > 100)
})
test('stairs support both directions, the cellar key and the patrol', () => {
  const g = new Run('NIGHT')
  const get = (name) => g.rooms.find((n) => n.name === name)
  g.here = get('Stair hall')
  g.dir = 1
  assert.equal(g.action(), 'Go upstairs')
  assert.equal(g.act(), 'move')
  assert.equal(g.here.level, 1)
  g.turn(2)
  g.cool = 0
  assert.equal(g.action(), 'Go downstairs')
  assert.equal(g.act(), 'move')
  assert.equal(g.here.level, 0)
  g.man = get('Landing')
  g.target = g.here
  g.state = 'pursuit'
  g.wait = 0
  g.tick(0.1)
  assert.equal(g.man, g.here)
  g.here = get('Back hall')
  g.dir = 0
  g.cool = 0
  assert.equal(path(g.man, get('Workshop')), null)
  g.key = true
  g.act()
  assert.equal(g.action(), 'Go downstairs')
  g.act()
  assert.equal(g.here.level, -1)
  assert.ok(path(g.man, get('Workshop')).some((e) => e.stairs === -1))
  g.turn(2)
  g.cool = 0
  g.act()
  assert.equal(g.here, get('Back hall'))
})

test('the room renderer puts each clue in view from its assigned wall', async () => {
  const { interior } = await import('./room-art.js')
  const { random } = await import('./art.js')
  const sites = new Set()
  for (let i = 0; sites.size < 6 && i < 100; i++) {
    const g = new Run('view' + i)
    if (sites.has(g.site)) continue
    sites.add(g.site)
    for (const n of g.rooms.filter((n) => n.inside)) {
      g.here = n
      for (const [w, h] of [
        [92, 96],
        [146, 52],
      ]) {
        g.dir = n.wall >= 0 ? n.wall : 0
        let subject = null,
          filled = 0
        interior(g, w, h, {
          at(x, y, ch, v) {
            if (!Number.isFinite(v) || typeof ch !== 'string')
              throw Error(n.name)
            filled++
          },
          random,
          stamp() {},
          evidence(e, x, y) {
            assert.ok(x > 17 && x < w - 17 && y > 8 && y < h - 1, n.name)
            subject = e
          },
        })
        assert.ok(filled > w * h * 0.4, n.name)
        assert.equal(subject, n.e || null)
      }
    }
  }
  assert.equal(sites.size, 6)
})
