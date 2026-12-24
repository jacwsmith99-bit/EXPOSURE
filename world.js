import { random } from './art.js'
import { planRoom } from './rooms.js'

const subjects = [
  ['A watch stopped at 03:16', 5],
  ['Unmarked portraits', 10],
  ['A missing hiker’s bag', 15],
  ['A list of dates and addresses', 20],
  ['Missing person’s ID', 25],
  ['A concealed cell', 30],
  ['Human remains', 40],
  ['A register of victims', 50],
]
const clues = [
  'The second hand is bent against the glass.',
  'The same clearing, five different winters.',
  'The patch reads M. VOSS. You recognize the name.',
  'Every date matches a disappearance.',
  'The face is scratched out. The name is still legible.',
  'The bolt is on the outside.',
  'You recognize the jacket from the search posters.',
  'The last row has a date, but no name yet.',
]
const styles = [
  ['Hunting lodge', 'Gun room', 'Trophy room', 'Game store'],
  ['Farmhouse', 'Breakfast room', 'Sewing room', 'Root cellar'],
  ['Caretaker house', 'Office', 'Box room', 'Tool room'],
  ['Woodland estate', 'Parlor', 'Reading room', 'Wine cellar'],
  ['Mill house', 'Den', 'Darkroom', 'Machine room'],
  ['Safe house', 'Radio room', 'Archive', 'Generator'],
]
const opposite = (d) => (d + 2) % 4
const edges = (n) => n.links.filter(Boolean)
export function path(from, to, allowLocked = false) {
  const queue = [[from, []]],
    seen = new Set([from])
  for (const [n, route] of queue) {
    if (n === to) return route
    for (const edge of edges(n)) {
      if (seen.has(edge.to) || (edge.lock && !allowLocked)) continue
      seen.add(edge.to)
      queue.push([edge.to, route.concat(edge)])
    }
  }
  return null
}
function build(seed) {
  const roll = random(seed),
    pick = (a) => a[Math.floor(roll() * a.length)]
  const rooms = [],
    style = Math.floor(roll() * styles.length),
    [site, ...special] = styles[style]
  function node(name, stage = -1) {
    const n = {
      name,
      index: rooms.length,
      stage,
      inside: stage < 0,
      links: Array(4).fill(null),
      lit: roll() > 0.54,
      skin: roll() > 0.5,
      hide: false,
      wall: -1,
      seen: false,
    }
    rooms.push(n)
    return n
  }
  function join(a, dir, b, open = true, lock = false) {
    if (a.links[dir] || b.links[opposite(dir)]) throw Error('Overlapping exit')
    const door = { open, lock }
    function link(to) {
      return {
        to,
        get open() {
          return door.open
        },
        set open(v) {
          door.open = v
        },
        get lock() {
          return door.lock
        },
        set lock(v) {
          door.lock = v
        },
      }
    }
    a.links[dir] = link(b)
    b.links[opposite(dir)] = link(a)
  }
  const trail = [
    'Roadside',
    'Pine trail',
    'Dry creek',
    'Trespass sign',
    'Front steps',
  ].map(node)
  for (let i = 1; i < trail.length; i++) join(trail[i - 1], 0, trail[i])
  // A stair connects two landings at the same plan coordinates on different
  // levels. Ordinary doors step to the adjoining square on this floor.
  const add = (a, d, name, open = roll() < 0.34, delta = 0, lock = false) => {
    const n = node(name)
    n.level = a.level + delta
    n.x = a.x + (delta ? 0 : [0, 1, 0, -1][d])
    n.y = a.y + (delta ? 0 : [1, 0, -1, 0][d])
    join(a, d, n, open, lock)
    if (delta) {
      a.links[d].stairs = delta
      n.links[opposite(d)].stairs = -delta
    }
    return n
  }
  const foyer = node('Foyer')
  Object.assign(foyer, { level: 0, x: 0, y: 0 })
  join(trail.at(-1), 0, foyer, false)
  const study = add(foyer, 1, 'Study', false),
    kitchen = add(foyer, 3, 'Kitchen')
  study.key = true
  const stair = add(foyer, 0, 'Stair hall', true)
  const dining = add(stair, 3, 'Dining room')
  join(kitchen, 0, dining, false)
  const long = roll() < 0.52
  const middle = long ? add(stair, 0, 'Gallery', true) : stair
  const rear = add(middle, 0, 'Back hall', true)
  const living = add(long ? middle : rear, 3, 'Living room', true)
  if (roll() < 0.67) join(dining, 0, living, true)
  if (long) {
    add(middle, 1, special[0])
    const service = add(rear, 3, 'Mudroom')
    if (roll() < 0.5) join(living, 0, service, false)
  }
  const laundry = add(rear, 1, 'Laundry')
  const side = pick([1, 3]),
    fork = pick([1, 2, 3])
  if (side === 1 && roll() < 0.62) add(kitchen, 3, 'Pantry')
  if (edges(living).length < 3 && roll() < 0.6) add(living, 3, 'Sunroom')
  if (roll() < 0.53) add(study, 1, 'Library')
  if (roll() < 0.51) add(laundry, 1, 'Garage')
  const bend = node('Fence gap', fork),
    yard = node('Side yard', 4)
  join(trail[fork], side, bend)
  join(bend, 0, yard)
  join(yard, 0, side === 1 ? study : kitchen, false)

  // Private rooms branch from an upper landing, with an optional en suite
  // and a second short passage in larger houses.
  const landing = add(stair, 1, 'Landing', true, 1)
  const upper = add(landing, 0, 'Upper hall', true)
  const bed = add(upper, pick([1, 3]), 'Main bedroom', false)
  const bath = add(upper, bed.x === 1 ? 3 : 1, 'Bathroom')
  const guest = add(landing, 2, 'Guest room', false)
  if (roll() < 0.65) add(guest, pick([1, 3]), 'Closet')
  if (roll() < 0.63) add(bed, 2, 'Dressing room')
  if (long) {
    const loft = add(upper, 0, 'Loft')
    add(loft, pick([1, 3]), special[1])
  } else add(upper, 0, special[1])

  // The cellar is a second connected floor with a single locked entrance.
  const cellar = add(rear, 0, 'Cellar', false, -1, true)
  const cold = add(cellar, 1, 'Cold room', false)
  const boiler = add(cellar, 3, 'Boiler room')
  const lower = add(boiler, 2, 'Service hall', true)
  const shop = add(lower, 1, 'Workshop')
  if (roll() < 0.64) {
    const stock = add(cold, 2, 'Stockroom')
    join(shop, 1, stock, false)
  }
  if (roll() < 0.74) add(lower, 2, special[2])

  const furnish = random(seed + '/furniture')
  const occupied = new Set(
    rooms.filter((n) => n.inside).map((n) => [n.level, n.x, n.y].join()),
  )
  const exposed = (n, d) =>
    n.level >= 0 &&
    !occupied.has(
      [n.level, n.x + [0, 1, 0, -1][d], n.y + [1, 0, -1, 0][d]].join(),
    )
  const used = new Set()
  function place(n, id) {
    const free = [0, 1, 2, 3].filter((d) => !n.links[d])
    if (!free.length) throw Error('No wall available in ' + n.name)
    n.wall = pick(free)
    used.add(n)
    if (id != null)
      n.e = { id, name: subjects[id][0], value: subjects[id][1], uid: n.index }
  }
  place(study)
  place(cellar, 6)
  place(cold, 7)
  place(shop, 5)
  const upstairs = pick([2, 4])
  place(bed, upstairs)
  place(guest, 6 - upstairs)
  const papers = pick([1, 3])
  place(dining, papers)
  place(kitchen, 4 - papers)
  place(living, 0)
  place(bath, roll() < 0.5 ? 6 : 3)
  const roomsWithSpace = rooms.filter(
    (n) =>
      n.inside &&
      !used.has(n) &&
      !n.name.includes('hall') &&
      !['Gallery', 'Foyer', 'Landing'].includes(n.name) &&
      edges(n).length < 4,
  )
  // Only a few of the remaining pieces carry clues. A credible house needs
  // ordinary rooms too, and a complete case is possible without the cellar.
  for (const id of [6, 4, 1, 2]) {
    if (!roomsWithSpace.length) break
    place(
      roomsWithSpace.splice(Math.floor(roll() * roomsWithSpace.length), 1)[0],
      id,
    )
  }
  for (const n of roomsWithSpace) place(n)
  for (const n of rooms)
    if (n.inside) {
      n.hide =
        n.wall >= 0 &&
        (n === study ||
          n === bed ||
          n === guest ||
          n === kitchen ||
          furnish() < 0.33)
      n.outside = [0, 1, 2, 3].map((d) => exposed(n, d))
      n.plan = planRoom(n, style, random(seed + '/interior/' + n.index))
    }
  return {
    rooms,
    style,
    site,
    here: trail[0],
    man: pick([bed, guest, upper, laundry]),
    profile: Math.floor(roll() * 5),
  }
}
export function validate(world) {
  let total = 0,
    accessible = 0
  for (const n of world.rooms) {
    if (!path(world.here, n, true)) return false
    if (
      n.inside &&
      n.plan.walls.some(
        (wall, d) =>
          !wall.pieces[0].kind ||
          (wall.pieces[0].kind === 'door') !== !!n.links[d],
      )
    )
      return false
    if (n.key && !path(world.here, n)) return false
    if ((n.e || n.key) && (n.wall < 0 || n.links[n.wall])) return false
    if (n.e) {
      total += n.e.value
      if (path(world.here, n)) accessible += n.e.value
    }
    if (n.links.some((edge, d) => edge && edge.to.links[opposite(d)]?.to !== n))
      return false
  }
  return total >= 180 && accessible >= 90 && world.man.inside
}
export function score(photos) {
  const best = new Map()
  for (const p of photos)
    if (p.e)
      best.set(
        p.e.uid,
        Math.max(
          best.get(p.e.uid) || 0,
          Math.round((p.e.value * p.quality) / 100),
        ),
      )
  return [...best.values()].reduce((a, b) => a + b, 0)
}
export class Run {
  constructor(seed, difficulty = 1) {
    for (let i = 0; i < 8; i++) {
      let w = build(i ? seed + '/' + i : seed)
      if (validate(w)) {
        Object.assign(this, w)
        break
      }
    }
    if (!this.here) throw Error('No connected layout')
    Object.assign(this, {
      seed,
      difficulty,
      limit: [32, 24, 16][difficulty],
      goal: [45, 60, 80][difficulty],
      dir: 0,
      time: 0,
      light: false,
      quiet: false,
      focus: false,
      hidden: false,
      flash: false,
      camera: false,
      battery: 100,
      photos: [],
      key: false,
      alert: 0,
      target: null,
      wait: 9,
      grace: 0,
      cool: 0,
      state: 'unaware',
      caught: false,
      roll: random(seed + 'patrol'),
      entered: false,
    })
    this.here.seen = true
  }
  get door() {
    return this.here.links[this.dir]
  }
  get subject() {
    return this.here.wall === this.dir ? this.here.e : null
  }
  get road() {
    return this.here.stage === 0 && this.dir === 2
  }
  visible() {
    return (
      this.man === this.here || !!(this.door?.open && this.door.to === this.man)
    )
  }
  action() {
    if (this.hidden) return 'Leave cover'
    if (this.camera) return 'Shoot'
    if (this.focus) return 'Step back'
    if (this.road) return 'Escape'
    if (this.door) {
      if (this.door.lock) return 'Unlock'
      if (!this.door.open) return this.door.stairs ? 'Cellar door' : 'Open door'
      if (this.door.stairs)
        return this.door.stairs > 0 ? 'Go upstairs' : 'Go downstairs'
      return this.door.to.seen
        ? this.door.to.name
        : this.door.to.name === 'Fence gap'
          ? 'Fence gap'
          : 'Move ahead'
    }
    if (this.here.key && this.here.wall === this.dir) return 'Take key'
    return this.here.inside ? 'Examine' : 'Look'
  }
  noise(radius) {
    if (!this.here.inside && this.here.stage < 4) return
    let route = path(this.man, this.here)
    let range =
      radius * [0.75, 1, 1.35][this.difficulty] * (this.profile === 2 ? 1.3 : 1)
    if (!route || route.reduce((v, e) => v + (e.open ? 1 : 1.6), 0) > range)
      return
    this.alert = Math.min(100, this.alert + radius * 12)
    this.target = this.here
    this.wait = Math.min(this.wait, 2.7)
  }
  turn(k) {
    if (!this.hidden) {
      this.dir = (this.dir + k + 4) % 4
      this.focus = false
    }
  }
  act() {
    const d = this.door,
      n = this.here
    if (this.hidden) {
      this.hidden = false
      return 'Out of cover.'
    }
    if (this.focus) {
      this.focus = false
      return ''
    }
    if (this.road) return 'escape'
    if (!d) {
      if (!n.inside) return 'Thick brush. Follow the trail.'
      if (n.key && n.wall === this.dir) {
        this.key = true
        n.key = false
        return 'Brass key. The tag reads CELLAR.'
      }
      if (this.subject) {
        this.focus = true
        return clues[this.subject.id]
      }
      return n.hide
        ? 'The wardrobe is deep enough to hide in.'
        : 'Nothing here.'
    }
    if (d.lock && !this.key)
      return 'Locked. A tag reads “Spare in foyer study”.'
    if (!d.open) {
      d.lock = false
      d.open = true
      this.noise(this.quiet ? 1 : 2.1)
      return 'door'
    }
    if (this.cool > 0) return this.quiet ? 'Stepping quietly...' : 'Moving...'
    this.here = d.to
    this.here.seen = true
    this.entered ||= this.here.inside
    this.cool = this.state === 'pursuit' ? 0.24 : this.quiet ? 1.25 : 0.45
    this.noise(this.quiet ? 0.45 : 1.5)
    if (this.here === this.man) this.detect()
    return 'move'
  }
  detect() {
    if (this.state !== 'pursuit') this.wait = 2.9
    this.focus = false
    this.state = 'pursuit'
    this.target = this.here
    this.alert = 100
    if (this.here === this.man && !this.grace)
      this.grace = [3.7, 2.8, 2.15][this.difficulty]
  }
  hide() {
    if (!this.here.hide) return 'No cover here.'
    if (
      this.here === this.man ||
      this.here.links.some((e) => e?.open && e.to === this.man)
    )
      return 'He can see you. Move!'
    this.focus = false
    this.hidden = true
    this.camera = false
    this.light = false
    return 'Behind the wardrobe doors.'
  }
  shoot() {
    if (this.photos.length >= this.limit) return 'Card full. Delete a frame.'
    if (this.battery <= 0) return 'Battery empty.'
    const e = this.subject
    let quality = this.flash ? 100 : this.light ? 94 : this.here.lit ? 81 : 25
    if (this.focus && quality >= 40) quality = Math.min(100, quality + 6)
    if (this.cool > 0) quality -= 10
    this.battery = Math.max(
      0,
      this.battery - (this.flash ? 5 : 2) * [0.7, 1, 1.2][this.difficulty],
    )
    this.photos.push({
      time: this.time,
      room:
        (this.here.inside
          ? ['B1', '1F', '2F'][this.here.level + 1] + ' / '
          : '') + this.here.name,
      quality,
      e: quality >= 40 ? e : null,
    })
    this.noise(this.flash ? 5.5 : 3.2)
    return null
  }
  tick(dt, emit = () => {}) {
    this.time += dt
    this.cool = Math.max(0, this.cool - dt)
    if (this.camera) this.battery = Math.max(0, this.battery - dt * 0.037)
    const route = path(this.man, this.here)
    const distance = route?.length ?? 99
    if (distance === 0 && !this.hidden) {
      this.detect()
      this.grace -= dt
      if (this.grace <= 0) this.caught = true
      return
    }
    this.grace = 0
    if (
      distance === 1 &&
      route[0].open &&
      !this.hidden &&
      (this.light || this.here.lit || !this.quiet || this.alert > 42)
    ) {
      this.detect()
    } else {
      this.alert = Math.max(0, this.alert - dt * 2.4)
      if (this.state !== 'pursuit' || this.alert < 89)
        this.state =
          this.alert > 50
            ? 'alerted'
            : this.target
              ? 'investigating'
              : this.alert > 0
                ? 'suspicious'
                : 'unaware'
    }
    this.wait -= dt
    if (this.wait > 0) return
    const chasing = this.state === 'pursuit'
    if (this.target === this.man) this.target = null
    const next = this.target && path(this.man, this.target)?.[0]
    const choices = edges(this.man).filter((e) => !e.lock && e.to.inside)
    let edge = next || choices[Math.floor(this.roll() * choices.length)]
    this.wait =
      (chasing
        ? 1.95
        : next
          ? 3.7
          : [13, 5, 8, 11, 4 + this.roll() * 10][this.profile] +
            this.roll() * 4) * [1.24, 1, 0.85][this.difficulty]
    if (!edge) return
    if (!edge.open) {
      edge.open = true
      this.wait = chasing ? 0.85 : 1.9
      emit('latch')
      return
    }
    this.man = edge.to
    if (this.man === this.here && !this.hidden) this.detect()
    emit('steps')
  }
}
