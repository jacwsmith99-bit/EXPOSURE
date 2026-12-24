import { random } from './art.js'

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
  ['Hunting lodge', 4, 'Gun room', 'Mudroom', 'Den'],
  ['Farmhouse', 5, 'Pantry', 'Dairy', 'Loft'],
  ['Warehouse', 6, 'Loading bay', 'Packing room', 'Stockroom'],
  ['Woodland estate', 7, 'Library', 'Study', 'Guest room'],
  ['Mill', 5, 'Machine room', 'Workshop', 'Office'],
  ['Bunker', 6, 'Generator', 'Ward', 'Store'],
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
    [site, len, ...pool] = styles[style]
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
  let hall = []
  for (let j = 0; j < len; j++) {
    const n = node(
      j === 0 ? 'Foyer' : j === len - 1 ? 'Back hall' : 'Hall ' + j,
    )
    join(j ? hall[j - 1] : trail.at(-1), 0, n, j > 0)
    hall.push(n)
  }
  pool.push(
    'Bedroom',
    'Kitchen',
    'Laundry',
    'Living room',
    'Bathroom',
    'Closet',
    'Office',
    'Storage',
  )
  // A spine and two variable-depth wings. Neighbouring side rooms may share a door.
  let sides = [],
    keyRoom
  for (const side of [1, 3]) {
    let previous = null
    for (let j = 0; j < len; j++) {
      const n = node(j === 0 ? (side === 1 ? 'Study' : 'Kitchen') : pick(pool))
      join(hall[j], side, n, roll() < 0.33)
      if (j === 0 && side === 1) keyRoom = n
      if (previous && edges(previous).length < 3 && roll() < 0.48)
        join(previous, 0, n, false)
      previous = n
      sides.push(n)
      n.hide = j % 2 === 0 || roll() < 0.38
      if (roll() < 0.42 && j !== 0) {
        let annex = node(pick(pool))
        join(n, side, annex, false)
        sides.push(annex)
        annex.hide = roll() < 0.44
      }
    }
  }
  // A side trail loops around the fence to the kitchen or study entrance.
  // The fork varies per seed. South always leads back to the road from the spine.
  const forkRoll = random(seed + 'trail'),
    side = forkRoll() < 0.5 ? 1 : 3,
    fork = 1 + Math.floor(forkRoll() * 3)
  const wing = hall[0].links[side].to
  const bend = node('Fence gap', fork),
    yard = node('Side yard', 4)
  join(trail[fork], side, bend)
  join(bend, 0, yard)
  join(yard, 0, wing, false)
  const cellar = node('Cellar')
  join(hall.at(-1), 0, cellar, false, true)
  const back = node('Cold room')
  join(cellar, 1, back, false)
  keyRoom.key = true
  function place(n, id) {
    let free = [0, 1, 2, 3].filter((d) => !n.links[d])
    n.wall = free.includes(0) ? 0 : pick(free)
    if (id != null)
      n.e = { id, name: subjects[id][0], value: subjects[id][1], uid: n.index }
  }
  // Keep a complete case possible even if the locked rooms are missed.
  place(keyRoom)
  place(cellar, 6)
  place(back, 7)
  let list = sides.filter((n) => n !== keyRoom)
  const layout = [4, 2, 6, 5, 3, 1, 6, 0, 4, 2, 3, 1, 6, 0]
  for (let id of layout) {
    if (!list.length) break
    let n = list.splice(Math.floor(roll() * list.length), 1)[0]
    place(n, id)
  }
  for (let n of list) place(n)
  return {
    rooms,
    style,
    site,
    here: trail[0],
    man: pick(sides.slice(-3)),
    profile: Math.floor(roll() * 5),
  }
}
export function validate(world) {
  let total = 0,
    accessible = 0
  for (const n of world.rooms) {
    if (!path(world.here, n, true)) return false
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
      if (!this.door.open) return 'Open door'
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
      room: this.here.name,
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
