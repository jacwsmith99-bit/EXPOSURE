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
