import { draw, title } from './art.js'
import { Run, path, score } from './world.js'

const $ = (s) => document.querySelector(s)
const cv = $('#scene'),
  screen = $('#screen'),
  overlay = $('#overlay'),
  dock = $('#dock')
const btn = (action, label, cls = '') =>
  '<button class="' + cls + '" data-a="' + action + '">' + label + '</button>'
const back = btn('back', 'Back'),
  pad = (i) => String(Math.floor(i)).padStart(2, '0')
const clock = (t) => pad(t / 60) + ':' + pad(t % 60)
const levels = ['Investigator', 'Standard', 'Unforgiving'],
  compass = ['N', 'E', 'S', 'W']
const seed = () => Math.random().toString(36).slice(2, 10).toUpperCase()
let game,
  mode = '',
  index = 0,
  record,
  returnTo,
  notice = 0,
  subtime = 0,
  db
let settings = {
  volume: 72,
  captions: true,
  reduced: false,
  detail: 'Standard',
}
try {
  Object.assign(settings, JSON.parse(localStorage.exposure || '{}'))
} catch {}
const audio = {}
let ctx, wind, windGain
function soundInit() {
  if (!window.AudioContext) return
  if (ctx) {
    ctx.resume()
    return
  }
  ctx = new AudioContext()
  for (const name of ['steps', 'shutter', 'latch', 'woods']) {
    fetch('audio/' + name + '.mp3')
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((buf) => {
        audio[name] = buf
        if (name === 'woods') {
          wind = ctx.createBufferSource()
          wind.loop = true
          wind.buffer = buf
          windGain = ctx.createGain()
          wind.connect(windGain).connect(ctx.destination)
          mix()
          wind.start()
        }
      })
      .catch(() => {})
  }
}
function mix() {
  const v =
    game && (!mode || mode === 'photos') ? (game.here.inside ? 0.105 : 0.83) : 0
  windGain?.gain.setTargetAtTime(
    (v * settings.volume) / 100,
    ctx.currentTime,
    0.18,
  )
}
function sound(name, volume = 1, pan = 0) {
  if (!audio[name]) return
  const src = ctx.createBufferSource(),
    gain = ctx.createGain(),
    panner = ctx.createStereoPanner()
  src.buffer = audio[name]
  gain.gain.value = (volume * settings.volume) / 100
  panner.pan.value = pan
  src.connect(gain).connect(panner).connect(ctx.destination)
  src.start()
}
function hear(name) {
  const route = path(game.here, game.man),
    dist = route?.length ?? 99
  if (dist > 4) return
  const side = dist ? (game.here.links.indexOf(route[0]) - game.dir + 4) % 4 : 0
  const muffled = route.some((e) => !e.open)
  sound(
    name,
    (muffled ? 0.4 : 0.89) / (1 + dist * 0.4),
    [0, 0.82, 0, -0.82][side],
  )
  if (settings.captions) {
    $('#ambient').textContent =
      '[ ' +
      (name === 'steps' ? 'Footsteps' : 'Door') +
      ' ' +
      (dist
        ? ['ahead', 'to the right', 'behind', 'to the left'][side]
        : 'in here') +
      ' ]'
    subtime = game.time + 2.4
  }
}
function store(action, ...args) {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject()
      return
    }
    const tx = db.transaction(
      'cases',
      action === 'getAll' ? 'readonly' : 'readwrite',
    )
    const req = tx.objectStore('cases')[action](...args)
    tx.oncomplete = () => resolve(req.result)
    tx.onabort = tx.onerror = () => reject(tx.error)
  })
}
try {
  const open = indexedDB.open('exposure', 1)
  open.onupgradeneeded = () =>
    open.result.createObjectStore('cases', { keyPath: 'date' })
  open.onsuccess = () => (db = open.result)
} catch {}
function panel(id, heading, content) {
  mode = id
  overlay.hidden = false
  $('article').innerHTML = '<h2>' + heading + '</h2>' + content
  $('article').scrollTop = 0
  $('#home').inert = $('#play').inert = true
  mix()
}
function clearPanel() {
  overlay.hidden = true
  mode = ''
  $('article').innerHTML = ''
  $('#home').inert = $('#play').inert = false
  mix()
}
function msg(text = '', length = 3.3) {
  $('#caption').textContent = text
  notice = (game?.time || 0) + length
}
function resize() {
  if (game) {
    const px = dock.offsetHeight
    screen.style.setProperty('--dock', px + 'px')
    cv.style.height = 'calc(100% - ' + px + 'px)'
  } else cv.style.height = '100%'
  draw(cv, game, settings)
}
function home() {
  game = null
  record = null
  clearPanel()
  screen.className = ''
  $('#play').hidden = true
  $('#home').hidden = $('footer').hidden = false
  $('#status').innerHTML = '<span class="dot"></span> CAM 01 &nbsp; 00:00:00'
  $('#power').innerHTML = '100% <span class="battery"></span>'
  $('#ambient').textContent = ''
  msg()
  resize()
}
function setup(text = seed(), diff = 1) {
  panel(
    'new',
    'New investigation',
    '<p>Five people have disappeared along this road. Someone still lives in the house past the creek.</p>' +
      '<p>Get inside. Photograph what you find, then follow the trail south to the road and escape.</p>' +
      '<label>Case seed <input id="seed" maxlength="24" value="' +
      text +
      '" autocomplete="off" spellcheck="false"></label>' +
      '<label>Difficulty <select id="level">' +
      levels
        .map(
          (l, i) =>
            '<option ' + (diff === i ? 'selected' : '') + '>' + l + '</option>',
        )
        .join('') +
      '</select></label>' +
      '<small>Headphones recommended. Runs end on reload.</small>' +
      btn('start', 'Enter the woods', 'primary') +
      back,
  )
}
function start() {
  const id =
    $('#seed')
      .value.replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 24) || seed()
  game = new Run(id, $('#level').selectedIndex)
  clearPanel()
  record = null
  $('#play').hidden = false
  $('#home').hidden = $('footer').hidden = true
  screen.className = 'run'
  notice = subtime = 0
  $('#ambient').textContent = ''
  msg('Follow the lights north. Tap the path to move.', 6)
  refresh()
}
function info() {
  const g = game
  $('#status').textContent = g.camera
    ? (g.cool > 0 ? 'MOVING / -10%' : 'STEADY') + (g.flash ? ' / FLASH' : '')
    : compass[g.dir] +
      ' / ' +
      (g.here.inside ? ['B1', '1F', '2F'][g.here.level + 1] + ' ' : '') +
      g.here.name +
      (g.key ? ' +KEY' : '')
  let stats =
    pad(g.photos.length) +
    '/' +
    g.limit +
    ' &nbsp; ' +
    Math.ceil(g.battery) +
    '%'
  $('#power').innerHTML = stats + ' ' + btn('pause', 'II')
}
function refresh() {
  if (!game) return
  const g = game,
    n = g.here,
    door = g.door
  const toggle = (a, t, v) => btn(a, t, v ? 'on' : '')
  const side = (k, txt) =>
    btn(
      k === 1 ? 'right' : 'left',
      txt +
        (n.links[(g.dir + k + 4) % 4]?.stairs
          ? n.links[(g.dir + k + 4) % 4].stairs > 0
            ? ' UP'
            : ' DN'
          : n.links[(g.dir + k + 4) % 4]
            ? ' +'
            : ''),
    )
  $('#reticle').hidden = !g.camera
  info()
  let controls =
    side(-1, '&lt; Left') +
    btn('main', g.action(), 'primary wide') +
    side(1, 'Right &gt;') +
    btn('backTurn', 'Turn 180')
  let tools =
    toggle('camera', g.camera ? 'Lower' : 'Camera', g.camera) +
    toggle('light', 'Light', g.light)
  if (g.camera) tools += toggle('flash', 'Flash', g.flash)
  else {
    tools += toggle('quiet', 'Quiet', g.quiet)
    if (n.hide) tools += btn('hide', 'Hide')
    if (door?.open && !door.stairs && (n.inside || door.to.inside))
      tools += btn('close', 'Close')
    if (n.inside) tools += toggle('lamp', 'Lamp', n.lit)
  }
  if (g.hidden) {
    controls = btn('main', 'Leave cover')
    tools = ''
  }
  dock.innerHTML =
    '<div class="row">' +
    controls +
    '</div><div class="row">' +
    tools +
    btn('photos', 'Photos') +
    '</div>'
  resize()
  mix()
}
function guide() {
  panel(
    'guide',
    'Field notes',
    '<p><b>Look around.</b> Tap the middle of the scene to move, open or examine. Tap either edge to turn. A + beside Left or Right marks an exit. UP and DN mark stairs. Turn 180 to face behind you.</p>' +
      '<p><b>Three levels.</b> From the foyer go north to the stair hall, then east to climb. The locked cellar is north of the back hall. The spare key is in the study.</p>' +
      '<p><b>Collect proof.</b> Check the walls of side rooms for desks, IDs and black bars. Face a subject, examine it for a close-up, then raise Camera and shoot when steady. Light helps. Flash gives the clearest shot and draws attention from farther away.</p>' +
      '<p><b>Stay alive.</b> Listen at doors. Quiet slows your steps. Break line of sight before hiding. Photos keeps time running. Pause with II.</p>' +
      '<p><b>Return south.</b> From the foyer go south to the road. Escape there. Aim for 45 / 60 / 80 points by difficulty. Only the best shot of each subject counts.</p>' +
      '<small>A / D turn · S reverse · W / E interact · C camera · Space shoot · F light · Shift quiet · Tab photos · Esc pause</small>' +
      back,
  )
}
function prefs() {
  const check = (k) => (settings[k] ? 'checked' : '')
  panel(
    'settings',
    'Settings',
    '<label>Sound <input id="volume" type="range" min="0" max="100" value="' +
      settings.volume +
      '"></label>' +
      '<label>Sound captions <input id="captions" type="checkbox" ' +
      check('captions') +
      '></label>' +
      '<label>Reduced flash <input id="reduced" type="checkbox" ' +
      check('reduced') +
      '></label>' +
      '<label>ASCII detail <select id="detail"><option>Standard</option><option>Fine</option></select></label>' +
      btn('save', 'Save', 'primary') +
      back,
  )
  $('#detail').value = settings.detail
}
function pause() {
  panel(
    'pause',
    'Paused',
    '<small>' +
      game.site +
      ' / ' +
      clock(game.time) +
      ' / ' +
      levels[game.difficulty] +
      '</small>' +
      '<p>Case seed &nbsp;<code>' +
      game.seed +
      '</code></p>' +
      btn('resume', 'Resume', 'primary') +
      btn('guide', 'How to play') +
      btn('settings', 'Settings') +
      btn('abandon', 'Abandon investigation'),
  )
}
function gallery(pos = 0) {
  const list = game ? game.photos : record.photos
  const live = !!game
  index = (pos + list.length) % (list.length || 1)
  let p = list[index]
  panel(
    live ? 'photos' : 'view',
    p ? 'Frame ' + pad(index + 1) + ' / ' + pad(list.length) : 'No photographs',
    (p
      ? '<img alt="Captured ASCII photograph" src="' +
        p.img +
        '"><small>' +
        p.room +
        ' / ' +
        clock(p.time) +
        '</small>' +
        '<p>' +
        (p.e
          ? p.e.name + ' &nbsp; ' + p.quality + '% quality'
          : p.quality < 40
            ? 'Underexposed'
            : 'No clear evidence') +
        '</p>' +
        '<div class="row">' +
        btn('prev', '&lt; Prev') +
        (live ? btn('delete', 'Delete') : '') +
        btn('next', 'Next &gt;') +
        '</div>'
      : '') +
      (live ? '<small>Time is passing</small>' : '') +
      back,
  )
}
async function archive() {
  try {
    const list = (await store('getAll')).reverse()
    panel(
      'archive',
      'Archive',
      list
        .map((q, i) =>
          btn(
            'case-' + i,
            new Date(q.date).toLocaleDateString() +
              ' / ' +
              q.site +
              ' / ' +
              q.rating,
          ),
        )
        .join('') || '<p>No investigations on file.</p>',
    )
    $('article').insertAdjacentHTML('beforeend', back)
    returnTo = list
  } catch {
    panel('archive', 'Archive', '<p>Local storage unavailable.</p>' + back)
  }
}
function report(saved = false) {
  const q = record
  let note = q.lost
    ? 'The camera was never recovered.'
    : q.points >= q.goal
      ? 'The case has been reopened.'
      : 'You escaped, but the case remains open for lack of proof.'
  panel(
    'report',
    q.rating,
    '<small>' +
      q.site +
      ' / ' +
      clock(q.time) +
      ' / ' +
      levels[q.difficulty] +
      '</small>' +
      '<p>' +
      note +
      '</p><p>Evidence &nbsp; ' +
      q.points +
      ' / ' +
      q.goal +
      '<br>Recovered frames &nbsp; ' +
      q.photos.length +
      '</p>' +
      '<p>Case seed &nbsp;<code>' +
      q.seed +
      '</code></p>' +
      (q.error ? '<p>Could not save this run to the archive.</p>' : '') +
      (q.photos.length ? btn('review', 'Review photographs', 'primary') : '') +
      btn('replay', 'Replay seed') +
      (saved
        ? btn('remove', 'Delete record') + btn('archive', 'Archive')
        : btn('new', 'New investigation')) +
      btn('home', 'Main menu'),
  )
}
async function finish(lost) {
  const g = game,
    points = lost ? 0 : score(g.photos)
  record = {
    date: Date.now(),
    site: g.site,
    seed: g.seed,
    difficulty: g.difficulty,
    lost,
    points,
    goal: g.goal,
    time: g.time,
    photos: lost ? [] : g.photos,
    rating: lost
      ? 'Missing'
      : points >= 150
        ? 'Definitive'
        : points >= 100
          ? 'Substantial'
          : points >= g.goal
            ? 'Successful'
            : 'Inconclusive',
  }
  game = null
  mode = 'ending'
  screen.className = 'cut'
  $('#play').hidden = true
  $('#status').textContent = $('#power').textContent = ''
  overlay.hidden = true
  mix()
  if (lost) await new Promise((resolve) => setTimeout(resolve, 850))
  try {
    await store('put', record)
  } catch {
    record.error = true
  }
  returnTo = null
  report()
}
function snap() {
  let g = game,
    err = g.shoot()
  if (err) {
    msg(err)
    return
  }
  let p = g.photos.at(-1)
  draw(cv, g, settings, g.flash)
  p.img = cv.toDataURL('image/webp', 0.86)
  sound('shutter')
  if (g.flash && !settings.reduced) {
    screen.classList.add('flash')
    setTimeout(() => screen.classList.remove('flash'), 100)
  }
  msg(
    p.e
      ? 'Recorded / ' + p.e.name
      : p.quality < 40
        ? 'Underexposed. Try the light.'
        : 'Frame saved. No clear subject.',
  )
  info()
  setTimeout(() => {
    if (game === g) draw(cv, g, settings)
  }, 155)
}
function control(a) {
  const g = game
  if (a === 'pause') return pause()
  if (a === 'photos') return gallery(g.photos.length - 1)
  if (g.hidden && a !== 'main') return
  if (a === 'main' && g.camera) return snap()
  msg()
  if (a === 'main') {
    const result = g.act()
    if (result === 'escape') {
      panel(
        'escape',
        'Leave the woods?',
        '<p>' +
          g.photos.length +
          ' frames on the card. This ends your investigation.</p>' +
          btn('finish', 'Escape', 'primary') +
          back,
      )
      return
    }
    if (result === 'door') sound('latch', 0.59)
    else if (result === 'move') {
      if (!g.quiet) sound('steps', 0.18)
      if (!settings.reduced) {
        screen.classList.add('cut')
        setTimeout(() => screen.classList.remove('cut'), 85)
      }
      if (g.here.name === 'Foyer' && g.dir === 0)
        msg('Study east. Stair hall north. Road south.', 4)
      if (g.here.name === 'Stair hall')
        msg('Stairs up to the east. Back hall to the north.')
      if (g.here.name === 'Back hall')
        msg('The cellar door is on the north wall.')
      if (g.here.name === 'Landing')
        msg('Upper floor. Stairs down to the west.')
      if (g.here.name === 'Cellar') msg('Basement. Stairs up to the south.')
      if (g.here.stage === 0) msg('Face south to escape.')
      if (g.here.name === 'Fence gap')
        msg('Turn north for the yard or follow the side path back.')
      else if (
        !g.here.inside &&
        g.dir === 0 &&
        g.here.links.some((e) => e?.to.name === 'Fence gap')
      )
        msg('A gap in the fence. Check the side marked +.')
    } else msg(result)
  }
  if (a === 'left' || a === 'right' || a === 'backTurn')
    g.turn(a === 'left' ? -1 : a === 'right' ? 1 : 2)
  if (a === 'light' || a === 'quiet' || a === 'camera' || a === 'flash')
    g[a] = !g[a]
  if (a === 'camera' && g.camera && !g.photos.length)
    msg('Tap to shoot. Wait for STEADY for a clear frame.', 2.2)
  if (a === 'hide') msg(g.hide())
  if (a === 'lamp') {
    g.here.lit = !g.here.lit
    g.noise(1)
  }
  if (a === 'close' && g.door) {
    g.door.open = false
    g.noise(1)
    sound('latch', 0.52)
  }
  refresh()
}
function action(a) {
  soundInit()
  if (mode === 'ending') return
  if (a === 'new') return setup()
  if (a === 'start') return start()
  if (a === 'home') return home()
  if (a === 'guide') return guide()
  if (a === 'settings') return prefs()
  if (a === 'archive') return archive()
  if (a === 'save') {
    settings = {
      volume: +$('#volume').value,
      captions: $('#captions').checked,
      reduced: $('#reduced').checked,
      detail: $('#detail').value,
    }
    try {
      localStorage.exposure = JSON.stringify(settings)
    } catch {}
    resize()
    a = 'back'
  }
  if (a === 'resume') return clearPanel()
  if (a === 'back') {
    if (mode === 'view') return report(!!returnTo)
    if (game && ['settings', 'guide', 'abandon'].includes(mode)) return pause()
    if (mode === 'confirmDelete') return report(true)
    if (!game) return home()
    clearPanel()
    refresh()
    return
  }
  if (a === 'abandon')
    return panel(
      'abandon',
      'Abandon case?',
      '<p>All frames from this run will be lost.</p>' +
        btn('home', 'Abandon') +
        back,
    )
  if (a === 'finish') return finish(false)
  if (a.startsWith('case-')) {
    record = returnTo[+a.slice(5)]
    return report(true)
  }
  if (a === 'review') return gallery()
  if (a === 'next' || a === 'prev')
    return gallery(index + (a === 'next' ? 1 : -1))
  if (a === 'delete') {
    game.photos.splice(index, 1)
    info()
    return gallery(index)
  }
  if (a === 'remove')
    return panel(
      'confirmDelete',
      'Delete this record?',
      btn('confirm', 'Delete permanently') + back,
    )
  if (a === 'confirm')
    return store('delete', record.date).then(archive, () =>
      panel('error', 'Delete failed', back),
    )
  if (a === 'replay') return setup(record.seed, record.difficulty)
  if (game && !mode) control(a)
}
document.addEventListener('click', (event) => {
  let target = event.target.closest('[data-a]')
  if (target) return action(target.dataset.a)
  if (event.target === cv && game && !mode) {
    const x = event.clientX / cv.clientWidth
    action(x < 0.24 ? 'left' : x > 0.76 ? 'right' : 'main')
  }
})
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'Escape' && mode) {
    if (mode !== 'report' && mode !== 'ending') action('back')
    return
  }
  if (
    !game ||
    mode ||
    (e.key === ' ' && document.activeElement.matches('button:focus-visible'))
  )
    return
  let a = {
    a: 'left',
    d: 'right',
    arrowleft: 'left',
    arrowright: 'right',
    s: 'backTurn',
    w: 'main',
    e: 'main',
    arrowup: 'main',
    arrowdown: 'backTurn',
    c: 'camera',
    f: 'light',
    shift: 'quiet',
    tab: 'photos',
    escape: 'pause',
    ' ': 'main',
  }[e.key.toLowerCase()]
  if (a) {
    e.preventDefault()
    action(a)
  }
})
let last = performance.now()
setInterval(() => {
  const now = performance.now(),
    dt = Math.min(0.35, (now - last) / 1000)
  last = now
  const g = game
  if (!g || (mode && mode !== 'photos')) return
  let moving = g.cool > 0,
    old = g.man,
    seen = g.visible(),
    state = g.state,
    charge = Math.ceil(g.battery),
    open = g.door?.open
  g.tick(dt, hear)
  if (g.caught) return finish(true)
  if (g.grace || (state !== 'pursuit' && g.state === 'pursuit')) {
    if (g.camera) {
      g.camera = false
      refresh()
    }
    if (mode === 'photos') clearPanel()
    msg(g.grace ? 'He’s here. Move!' : 'He saw you. Run!', 2)
  }
  if (old !== g.man || seen !== g.visible() || open !== g.door?.open) refresh()
  if (Math.ceil(g.battery) !== charge || (g.camera && moving && g.cool === 0))
    info()
  if (g.time > notice) $('#caption').textContent = ''
  if (g.time > subtime) $('#ambient').textContent = ''
}, 100)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && (!mode || mode === 'photos')) pause()
})
window.addEventListener('resize', resize)
title($('#logo'))
home()
