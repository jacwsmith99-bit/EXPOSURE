// A cell is a glyph and its reflected light. All scene geometry goes through this buffer.
export function random(seed) {
  let v = 2166136261
  for (const c of String(seed)) v = Math.imul(v ^ c.charCodeAt(0), 16777619)
  return () => {
    v ^= v << 13
    v ^= v >>> 17
    v ^= v << 5
    return (v >>> 0) / 4294967296
  }
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
let w, h, r, cells, light
const pick = (s) => s[Math.floor(r() * s.length)]
function at(x, y, ch, l = 160) {
  x = Math.round(x)
  y = Math.round(y)
  if (x < 0 || x >= w || y < 0 || y >= h) return
  const n = y * w + x
  cells[n] = ch
  light[n] = l
}
function fill(x, y, width, height, ch, l) {
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++)
      at(x + i, y + j, pick(ch), l * (0.65 + 0.45 * r()))
}
function line(x, y, X, Y, ch, l = 160) {
  const len = Math.max(1, Math.ceil(Math.hypot(x - X, y - Y)))
  for (let i = 0; i <= len; i++)
    at(
      x + ((X - x) * i) / len,
      y + ((Y - y) * i) / len,
      pick(ch),
      l * (0.78 + 0.24 * r()),
    )
}
function box(x, y, a, b, l = 170) {
  fill(x, y, a, b, ' ', 0)
  for (let i of [x, x + a - 1]) line(i, y, i, y + b - 1, '|', l)
  for (let j of [y, y + b - 1]) line(x, j, x + a - 1, j, '-', l)
}
function stamp(x, y, rows, l = 198) {
  for (let row of rows) {
    let i = 0
    for (let ch of row) {
      if (ch !== '~') at(x + i, y, ch, l * (0.84 + 0.16 * r()))
      i++
    }
    y++
  }
}
function pine(x, y, size, lum) {
  let width = size * (0.22 + r() * 0.22),
    lean = r() * size * 0.1
  for (let j = 0; j < size; j++) {
    const t = j / size,
      mid = x + lean * t,
      Y = y - size + j
    fill(mid - size * 0.018, Y, Math.max(1, size * 0.036), 1, '|!:|', lum)
    if (t > 0.88 || r() < 0.12) continue
    for (let side of [-1, 1]) {
      let reach = (0.35 + r() * 0.7) * width * t
      for (let a = 0; a <= reach; a++) {
        let X = mid + a * side,
          top = Y + a * (0.18 + 0.3 * t) + r()
        for (let k = 0; k < 1 + size * 0.035 * r(); k++)
          if (r() > 0.1)
            at(X, top + k, pick('#%*x\/;:MW^'), lum * (0.5 + r() * 0.7))
      }
    }
  }
}
function trunk(x, y, H, s) {
  let z = x
  for (let j = 0; j < H; j++) {
    z += r() * 0.75 - 0.4
    fill(z - s, y - j, s * 2, 1, '|/!.:| ', 28)
    at(z + (x < w / 2 ? s : -s), y - j, pick('|: .'), 100 * r())
    if (r() < 0.09 && j > H * 0.25) {
      let a = z,
        b = y - j
      for (let k = 0; k < 5; k++) {
        let A = a + (x < w / 2 ? 1 : -1) * (r() * 9 + 2),
          B = b - r() * 5
        line(a, b, A, B, x < w / 2 ? '/-' : '-\\', 22)
        line(A, B, A + r() * 6 - 3, B - r() * 5, '|/', 34)
        a = A
        b = B
      }
    }
  }
}
function windowPane(x, y, a, b, lit) {
  box(x - 1, y - 1, a + 2, b + 2, 103)
  fill(x, y, a, b, lit ? '#@%M@' : ' :.', lit ? 295 : 70)
  line(x + a / 2, y, x + a / 2, y + b - 1, '|', 12)
  line(
    x,
    y + Math.floor(b * 0.45),
    x + a - 1,
    y + Math.floor(b * 0.45),
    '-',
    12,
  )
}
function house(x, y, size, style = 0) {
  let H = Math.round(size),
    A = Math.round(H * 0.99),
    Y = y - H
  // Long side wing and a steep gable, with uneven clapboard courses.
  let wing = style % 2 ? -1 : 1
  let start = wing === 1 ? x + A - 1 : x - 2 * A
  fill(start, Y + H * 0.36, A * 2, H * 0.66, '=-: .--', 98)
  for (let j = 0; j < H * 0.44; j++) {
    fill(start - j * 0.82, Y + j, A * 2 + 1.6 * j, 1, '/::# ..', 52)
    at(start - j * 0.82, Y + j, '/', 165)
  }
  line(
    start - H * 0.35,
    Y + H * 0.44,
    start + A * 2 + H * 0.35,
    Y + H * 0.44,
    '=',
    188,
  )
  fill(start + A * 0.66, Y - H * 0.23, H * 0.23, H * 0.3, '#%:', 54)
  line(
    start + A * 0.66,
    Y - H * 0.23,
    start + A * 0.66 + H * 0.22,
    Y - H * 0.23,
    '=',
    180,
  )
  for (let i = 0; i < 2; i++)
    windowPane(
      start + A * (0.27 + i),
      Y + H * 0.58,
      Math.ceil(H * 0.36),
      Math.ceil(H * 0.22),
      i === 0,
    )
  for (let i = 0; i < H * 0.62; i++) {
    let a = i * 1.8
    fill(x - a, Y - H * 0.58 + i, 2 * a + 1, 1, '#-|.::', 80)
    for (let k of [-1, 1])
      at(x + k * a, Y - H * 0.58 + i, k < 0 ? '/' : '\\', 205)
  }
  for (let i = 0; i < H; i++) {
    fill(x - A, Y + i, 2 * A + 1, 1, '-.--: _', i % 3 ? 105 : 146)
    for (let k of [-1, 1]) at(x + k * A, Y + i, '|', 148)
  }
  windowPane(
    x - H * 0.16,
    Y - H * 0.27,
    Math.ceil(H * 0.32),
    Math.ceil(H * 0.21),
    true,
  )
  for (let k of [-1, 1])
    windowPane(
      x + k * A * 0.62 - H * 0.16,
      Y + H * 0.19,
      Math.ceil(H * 0.32),
      Math.ceil(H * 0.29),
      k < 0,
    )
  let a = Math.floor(H * 0.27)
  box(x - a, Y + H * 0.35, a * 2 + 1, H * 0.66, 186)
  fill(x - a + 2, Y + H * 0.4, 2 * a - 3, H * 0.6, '|:. ', 40)
  at(x + a - 2, y - H * 0.23, 'o', 237)
  line(x - A - 2, Y + H * 0.32, x + A + 2, Y + H * 0.32, '=', 164)
  for (let k of [-1, 1])
    line(x + k * A * 0.84, Y + H * 0.32, x + k * A * 0.84, y, '|', 170)
  for (let k = 0; k < 3; k++)
    line(x - a - 2 * k, y + k, x + a + 2 * k, y + k, '=', 188 - k * 34)
}
function study(g) {
  const n = g.here,
    x = Math.floor(w / 2),
    y = Math.floor(h * 0.52)
  // Close view of a surface, preserving an empty rectangle for remains even at maximum light.
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (j < h * 0.25) at(i, j, pick(' .:|'), 45 + r() * 75)
      else at(i, j, pick(' .--_=:'), r() * 74 + 32)
    }
  }
  for (let j = -5; j <= 5; j++)
    line(x + j * 11, h * 0.25, x + j * 23, h, '|:.', 126)
  line(0, h * 0.25, w, h * 0.25, '=', 176)
  if (!n.e) {
    stamp(x - 10, y - 2, [
      '  ________   _____',
      ' /      /|  |     |__',
      '/______/ |  |     |  )',
      '|______|/   |_____|--',
    ])
    return
  }
  if (n.e.id === 6) {
    const a = Math.floor(w * 0.35),
      b = Math.floor(h * 0.145)
    fill(x - a - 2, y - b - 2, 2 * a + 5, b * 2 + 5, '/#+::.%', 187)
    fill(x - a, y - b, 2 * a + 1, b * 2 + 1, ' ', 0)
    return
  }
  let scale = Math.max(2, Math.floor(Math.min(w / 38, h / 19)))
  const tmp = cells,
    lum = light
  cells = Array(w * h).fill(' ')
  light = new Float32Array(w * h)
  evidence(n.e, x, y + 2)
  const shape = cells
  cells = tmp
  light = lum
  shape.forEach((ch, i) => {
    if (ch !== ' ')
      fill(
        x + ((i % w) - x) * scale,
        y + (Math.floor(i / w) - y) * scale,
        scale,
        scale,
        ch,
        245,
      )
  })
}
function landmark(stage, toward, x, y, s) {
  if (stage === 1) {
    for (let i of [-1, 1])
      for (let j = 0; j < 4; j++) {
        let X = x + i * (s * 0.17 + s * 0.14 * j)
        line(X, y, X, y + s * (0.06 + j * 0.02), '|', 160)
        at(X, y, '+', 214)
        line(X, y + 1, X + i * s * 0.14, y, '-', 135)
      }
  }
  if (stage === 2) {
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < w; i++)
        if (r() < 0.48) at(i, y + 5 + j, pick('~.-_'), 75 + 110 * r())
    for (let j = 0; j < 10; j++) {
      let half = s * (0.06 + 0.009 * j)
      line(x - half, y + 3 + j, x + half, y + 3 + j, '=.#', 153)
    }
  }
  if (stage === 3) {
    let X = x + (toward ? -1 : 1) * Math.floor(w * 0.27)
    fill(X - 1, y - 6, 3, 14, '|:', 180)
    box(X - 10, y - 10, 21, 6)
    stamp(
      X - 9,
      y - 9,
      [
        '                   ',
        '      PRIVATE      ',
        '     PROPERTY      ',
        '                   ',
      ],
      254,
    )
  }
}
function exterior(g, home, portrait) {
  const n = g?.here,
    face = g?.dir || 0,
    forward = home || n.links[face] != null
  const near = home ? 0 : n.stage,
    toward =
      home || !!n.links[face]?.to.inside || n.links[face]?.to.stage > near
  let y = Math.floor(h * (home && portrait ? 0.39 : 0.61)),
    x = Math.floor(w * (home && !portrait ? 0.677 : 0.5))
  let scale = Math.min(w / 1.92, h)
  const mx = x + scale * (portrait ? -0.31 : 0.31),
    my = y - scale * 0.46
  for (let j = 0; j < y + 2; j++)
    for (let i = 0; i < w; i++) {
      let md = Math.hypot((i - mx) * 0.59, j - my),
        f = Math.hypot((i - x) * 0.49, (j - y + scale * 0.17) * 0.83) / scale
      let v = clamp(
        (0.66 - f) * 1.5 + 0.055 * Math.sin(j * 0.63 + i * 0.04) + r() * 0.14,
        0,
        1,
      )
      if (md < scale * 0.058) at(i, j, pick('@#M%'), 249)
      else if (v > r() * 0.86)
        at(
          i,
          j,
          pick(v > 0.67 ? '+-:.=~::' : '..::=- '),
          61 + v * 149 + r() * 39 + Math.max(0, 80 - md * 7),
        )
    }
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < w; i += 4 + r() * 7) {
      let f = Math.abs(i - x) / scale
      pine(
        i,
        y + r() * 3,
        scale * (0.115 + f * 0.25 + r() * (0.155 + f * 0.16)),
        100 - 42 * k,
      )
    }
  for (let j = y; j < h; j++) {
    let d = (j - y) / (h - y)
    for (let i = 0; i < w; i++) {
      let offset =
        (i - x + Math.sin(d * 6) * d * scale * 0.16 + scale * 0.28 * d) /
        (scale * (0.055 + d * 0.39))
      if (forward && Math.abs(offset) < 0.65 + r() * 0.45)
        at(i, j, pick(' ..-_:=-,.~'), (1 - d * 0.68) * (120 + 160 * r()))
      else if (r() < 0.48) at(i, j, pick(".'|,;*:."), r() * 91)
    }
  }
  if (home || toward)
    house(x, y, scale * (home ? 0.22 : 0.136 + near * 0.055), g?.style)
  // Silhouette the approach with irregular tree lines at both edges of the clearing.
  for (let sign of [-1, 1]) {
    let origin = x + sign * scale * (home ? 0.37 : 0.32 + near * 0.051)
    pine(origin, y, scale * (0.45 + r() * 0.35), 14)
    pine(origin + sign * scale * 0.14, y + 2, scale * 0.84, 20)
  }
  if (!home && n.stage === 0 && face === 2)
    stamp(x - 8, y - 7, [
      '+---------------+',
      '|   MAIN ROAD   |',
      '+---------------+',
      '        |        ',
      '        |        ',
      '        |        ',
      '        |        ',
    ])
  for (let k of [-1, 1]) {
    let edge = scale * (home ? 0.49 : 0.29 + near * 0.087)
    for (let a = 0; a < 10; a++)
      pine(
        x + k * (edge + scale * r() * 0.5),
        y + r() * 5,
        scale * (0.41 + r() * 0.59),
        9 + r() * 21,
      )
    for (let t = 0; t < 3; t++)
      trunk(
        x + k * (edge + 0.09 * scale + t * 0.19 * scale),
        y + scale * (0.13 + t * 0.13),
        h * 1.2,
        2 + t,
      )
    if (home || near >= 3) {
      for (let j = 0; j < 7; j++) {
        const X = x + k * scale * (0.19 + j * 0.156),
          Y = y + scale * (0.08 + j * 0.042)
        let a = scale * (0.11 + j * 0.018)
        for (let d of [0, 0.44])
          line(
            X,
            Y - a * (0.84 - d),
            X + k * scale * 0.156,
            Y - a * (0.84 - d) + scale * 0.03,
            '=-',
            114,
          )
        fill(X, Y - a, 2 + j * 0.3, a, '|!#', 47)
        at(X, Y - a, '=', 151)
      }
    }
  }
  if (!home && forward && n.name !== 'Fence gap')
    landmark(near, toward, x, y, scale)
  if (!home && n.name === 'Fence gap') {
    const turn = n.links[1] ? '>' : '<'
    stamp(
      x - 7,
      y - 6,
      [
        '+-------------+',
        '| ROAD   ' + turn + '    |',
        '+-------------+',
        '       |',
        '       |',
        '       |',
      ],
      206,
    )
  }
  if (!home && n.links[face]?.to.inside && n.links[face].open)
    fill(
      x - scale * 0.066,
      y - scale * 0.2,
      scale * 0.132,
      scale * 0.21,
      ' ',
      0,
    )
  if (!home && !toward && face !== 2 && forward && n.name !== 'Fence gap')
    stamp(x - 4, y - 5, ['  /\\  ', ' /  \\ ', '  ||  ', '  ||  '])
}
function evidence(e, x, y) {
  if (e.id === 6) {
    fill(x - 17, y - 6, 35, 7, '#./+=:*', 155)
    // A body has no underlying sprite. Its entire representation is an opaque mask.
    fill(x - 16, y - 5, 33, 5, ' ', 0)
    return
  }
  const art = [
    ['~  ____   ', '  /:   |  ', ' / ::::|  ', '|________|'],
    ['.-------.  .----.', '|  (o)  | / /# /', '| /##\\  |/____/', '|_______|'],
    ['~~ __ ~~', '~ /  \\ ~', '/======\\', '| [==] |', '|______|'],
    [
      '.----------.',
      '|  FILE 7  |',
      '| -------- |',
      '| -- ---   |',
      '|_ _____ __|',
    ],
    ['+------------+', '| [@]   ID   |', '| ###  ----  |', '+------------+'],
    [
      '|#|   |#|   |#|',
      '|#|   |#|   |#|',
      '|#|===|#|===|#|',
      '|#|   |#|   |#|',
      '|#|   |#|   |#|',
    ],
    [],
    [
      '.----------------.',
      '| [@]  [@]  [@]  |',
      '| /#\\  /#\\  /#\\  |',
      '| ---  ---  ---  |',
      '| [@]  [@]  [@]  |',
      '| /#\\  /#\\  /#\\  |',
      '|________________|',
    ],
  ][e.id]
  stamp(x - Math.floor(art[0].length / 2), y - art.length, art, 249)
}
function furniture(n, x, y, a, b) {
  let width = Math.max(35, Math.floor(a * 0.86)),
    X = x - Math.floor(width / 2)
  if (n.name === 'Bedroom' || n.name === 'Ward' || n.name === 'Guest room') {
    box(X, y - b * 0.4, width, b * 0.4)
    fill(X + 1, y - b * 0.4 + 1, width - 2, b * 0.4 - 1, '#;.|:', 112)
    fill(X + 3, y - 4, width * 0.38, 4, '#%.:', 200)
  } else if (n.name === 'Kitchen' || n.name === 'Laundry') {
    box(X, y - b * 0.5, width, b * 0.4)
    for (let i = 1; i < width - 6; i += 8)
      box(X + i, y - b * 0.5 + 1, 7, b * 0.32, 112)
  } else if (['Study', 'Office', 'Library', 'Den'].includes(n.name)) {
    box(X + 1, y - b * 0.85, width - 2, b * 0.74, 168)
    for (let j = 0; j < 3; j++) {
      fill(
        X + 2,
        y - b * 0.85 + 1 + j * b * 0.23,
        width - 4,
        b * 0.2,
        '|!I:/|',
        128,
      )
      line(
        X + 1,
        y - b * 0.85 + j * b * 0.23,
        X + width - 2,
        y - b * 0.85 + j * b * 0.23,
        '=',
        191,
      )
    }
  } else {
    box(X + 1, y - b * 0.4, width - 2, b * 0.34, 103)
    fill(X + 2, y - b * 0.4 + 1, width - 4, b * 0.34 - 2, '..: |', 70)
    for (let j = 0; j < 5; j++)
      stamp(
        X + 3 + Math.floor(r() * (width - 10)),
        y - 3,
        [' __ ', '|::|', '|__|'],
        103,
      )
  }
  for (let k of [X + 1, X + width - 2]) line(k, y, k, y + b * 0.45, '||', 188)
  fill(X, y, width, 2, '===--#', 220)
  if (n.e) evidence(n.e, x, y)
  else if (n.key) stamp(x - 4, y - 2, ['()___|_', '     | '], 251)
  else
    stamp(x - 7, y - 3, ['|  |    ____', '|::|   |   |)', '|__|   |___|'], 179)
}
function inside(g) {
  const n = g.here,
    face = g.dir,
    d = n.links[face],
    x = Math.floor(w / 2),
    Y = Math.floor(h * 0.48)
  let a = Math.floor(Math.min(w * 0.34, h * 0.84) / 2),
    b = Math.floor(h * 0.28),
    L = x - a,
    R = x + a,
    T = Y - b,
    B = Y + b
  // Side walls, floorboards and ceiling converge at a common vanishing point.
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let X = (i - x) / a,
        V = (j - Y) / b
      if (Math.abs(X) > Math.max(1, Math.abs(V)))
        at(i, j, pick(n.skin ? ' |:..|' : ' --:. '), 42 + r() * 84)
      else if (V > 1) at(i, j, pick('  .:--_'), 62 + r() * 67)
      else if (V < -1) at(i, j, pick(' .  -'), 90)
      else at(i, j, pick(n.skin ? '|.!  :' : ' .:-: '), 45 + r() * 70)
    }
  for (let i = -10; i <= 10; i++) {
    for (let k of [-1, 1]) {
      let dx = i * a * 0.25
      let f = Math.max(1, Math.abs(dx / a))
      line(
        x + dx / f,
        Y + (k * b) / f,
        x + dx * 4,
        Y + k * b * 4,
        Math.abs(i) > 3 ? (i < 0 === k > 0 ? '/' : '\\') : '|.:',
        i % 4 ? 97 : 188,
      )
    }
  }
  for (let i = 1; i < 3; i += i * 0.19)
    line(x - a * i, Y + b * i, x + a * i, Y + b * i, '-.', 139)
  for (let k of [-1, 1]) {
    let X = x + k * a
    line(X, T, X, B, '|', 168)
    line(
      X,
      Y + b * 0.67,
      X + k * w,
      Y + b * 0.67 + (w * b * 0.67) / a,
      '-=',
      90,
    )
    let side = n.links[(face + k + 4) % 4]
    let lo = a * 1.19,
      hi = Math.min(w * 0.45, a * 2.25)
    if (side) {
      for (let j = Math.floor(lo); j <= hi; j++) {
        fill(
          x + k * j,
          Y - (j / a) * b * 0.71,
          1,
          (j / a) * b * 1.71,
          side.open ? ' ' : '| .:',
          side.open ? 0 : 77,
        )
      }
      for (let j of [lo, hi])
        line(
          x + k * j,
          Y - (j / a) * b * 0.71,
          x + k * j,
          Y + (j / a) * b,
          '|',
          222,
        )
      line(
        x + k * lo,
        Y - (lo / a) * b * 0.71,
        x + k * hi,
        Y - (hi / a) * b * 0.71,
        '-',
        206,
      )
      if (!side.open) at(x + k * hi - k * 2, Y + b * 0.24, 'O', 224)
    } else {
      let sx = Math.round(x + k * a * 1.88)
      box(sx - 7, Y - 9, 15, 10, 150)
      fill(sx - 6, Y - 8, 13, 8, ';.%/ .*', 141)
      if (n.hide && k === 1) {
        box(sx - 9, Y - 11, 18, b + 16, 153)
        fill(sx - 8, Y - 10, 16, b + 13, '|.|:', 76)
        line(sx, Y - 10, sx, Y + b + 3, '|', 190)
        stamp(sx - 1, Y + 3, ['o|o'])
      }
    }
  }
  line(L, T, R, T, '=', 135)
  line(L, B, R, B, '=', 157)
  // Foreground props anchor the viewpoint and make room families recognizable.
  if (n.wall >= 0) {
    const industrial = [
      'Laundry',
      'Workshop',
      'Generator',
      'Storage',
      'Machine room',
      'Store',
      'Cellar',
      'Cold room',
    ].includes(n.name)
    const left = Math.round(w * 0.04),
      base = Math.round(h * 0.83)
    if (industrial) {
      for (let j of [1, 4, 7]) {
        line(left + j, 0, left + j, base, '|', 137)
        line(left + j + 1, 0, left + j + 1, base, '|', 74)
        for (let y of [5, base - 7]) stamp(left + j - 1, y, ['[==]'], 151)
      }
      stamp(
        left,
        base - 3,
        [
          '.----------.',
          '| || || || |',
          '| || || || |',
          '| || || || |',
          '| || || || |',
          '|__________|',
        ],
        172,
      )
    } else if (n.skin) {
      let p = w - left - 13
      stamp(
        p,
        base - 12,
        [
          '    ___   ',
          '   /:::' + String.fromCharCode(92) + '  ',
          '  /:::::' + String.fromCharCode(92) + ' ',
          ' /_______' + String.fromCharCode(92),
          '     |    ',
          '     |    ',
          '   __|__  ',
          '==========',
          '|--------|',
          '|   oo   |',
          '|--------|',
          '|        |',
          '|________|',
        ],
        131,
      )
    } else {
      stamp(
        left,
        base - 9,
        [
          ' _________',
          '| | | | | |',
          '| | | | | |',
          '| | | | | |',
          '|_|_|_|_|_|',
          '|_________|',
          '| |     | |',
          '| |     | |',
          '|         |',
        ],
        155,
      )
    }
  }
  let D = Math.floor(Math.min(a * 0.53, b * 0.62)),
    top = Y - Math.round(b * 0.65)
  if (d) {
    box(x - D - 1, top - 1, 2 * D + 3, B - top + 2, 220)
    if (d.open) {
      if (!d.to.inside) {
        for (let i = -D + 1; i < D; i += 3)
          pine(x + i, B - 2, b * (0.8 + r() * 0.9), 100)
      } else {
        for (let k of [-1, 1]) {
          line(
            x + k * D,
            top,
            x + k * D * 0.44,
            Y - b * 0.32,
            k < 0 ? '\\' : '/',
            130,
          )
          line(
            x + k * D,
            B,
            x + k * D * 0.44,
            Y + b * 0.45,
            k < 0 ? '/' : '\\',
            140,
          )
          line(
            x + k * D * 0.44,
            Y - b * 0.32,
            x + k * D * 0.44,
            Y + b * 0.45,
            '|',
            122,
          )
        }
        fill(x - 3, Y - b * 0.34, 7, 1, '=-', d.to.lit ? 226 : 74)
        for (let i = 0; i < 4; i++)
          line(
            x - D * 0.46 - i,
            Y + b * 0.46 + i,
            x + D * 0.46 + i,
            Y + b * 0.46 + i,
            '-.',
            116,
          )
      }
    } else {
      fill(x - D, top, D * 2 + 1, B - top, ' |:.!', 88)
      for (let j of [top + 2, Y + 2])
        box(x - D + 2, j, D * 2 - 3, b * 0.56, 135)
      at(x + D - 1, Y + 2, 'O', 255)
      if (d.lock) stamp(x - 3, Y - 3, ['[LOCK]'])
    }
  } else if (face === n.wall)
    furniture(n, x, Y + Math.floor(b * 0.62), a * 2, b)
  else if (n.hide) {
    box(x - 13, T + 2, 27, 2 * b - 2)
    for (let j of [-12, 1]) {
      fill(x + j, T + 3, 12, 2 * b - 4, '|: .', 87)
      for (let i = 0; i < 3; i++)
        line(x + j + 2, T + 5 + i, x + j + 9, T + 5 + i, '-', 188)
    }
    stamp(x - 2, Y + 1, ['o | o'])
  } else windowPane(x - 10, Y - 8, 20, 12, false)
  line(x, T, x, T + 3, '|', 186)
  fill(x - 5, T + 3, 11, 1, '=#', n.lit ? 280 : 94)
}
function figure(close) {
  let X = Math.floor(w / 2),
    Y = Math.floor(h * (close ? 0.18 : 0.425))
  const rows = [
    '~~~.:::.~~~',
    '~~/#####+~~',
    '~~|#####|~~',
    '~~|#####|~~',
    '~~~%###%~~~',
    '~./#####\\.~',
    '/#########\\',
    '|#########|',
    '|#########|',
    '|#########|',
    '|#########|',
    '|#########|',
    '|#|#####|#|',
    '~%|#####|%~',
    '~~|##|##|~~',
    '~~|##|##|~~',
    '~~|##|##|~~',
    '~~|##|##|~~',
    '~~|##|##|~~',
    '~%##~~~##%~',
  ]
  let s = close
    ? Math.max(2, Math.floor(h / 25))
    : Math.max(1, Math.floor(h / 45))
  rows.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch !== '~')
        fill(X + (i - 5) * s, Y + j * s, s, s, ch, ch === '#' ? 13 : 119)
    }),
  )
}
export function draw(cv, g, options = {}, flash = false) {
  let portrait = cv.clientWidth < cv.clientHeight * 0.93,
    home = !g
  w = home
    ? portrait
      ? 136
      : 244
    : portrait
      ? 92
      : options.detail === 'Fine'
        ? 204
        : 146
  h = Math.round(
    clamp(
      ((w * cv.clientHeight) / cv.clientWidth) * 0.57,
      home ? 70 : 52,
      home ? 155 : 96,
    ),
  )
  r = random(home ? 'thicket-19' : g.seed + '-' + g.here.index + '-' + g.dir)
  cells = Array(w * h).fill(' ')
  light = new Float32Array(w * h)
  if (home || !g.here.inside) exterior(g, home, portrait)
  else if (g.focus) study(g)
  else inside(g)
  if (!home && g.visible()) figure(g.here === g.man)
  const ctx = cv.getContext('2d', { alpha: false })
  cv.width = w * 7
  cv.height = h * 12
  ctx.fillStyle = '#030303'
  ctx.fillRect(0, 0, cv.width, cv.height)
  ctx.font = 'bold 12px "Courier New",monospace'
  ctx.textBaseline = 'top'
  const colors = Array.from(
    { length: 32 },
    (_, i) => 'rgb(' + [i * 8, i * 8, i * 8].join(',') + ')',
  )
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (cells[i] === ' ' && !g?.hidden) continue
      let v = light[i],
        d = Math.hypot((x / w - 0.5) * 1.52, y / h - 0.48)
      if (!home) {
        let base = g.here.inside ? (g.here.lit ? 1.16 : 0.66) : 0.91
        if (g.hidden && Math.abs(y / h - 0.47) > 0.115) {
          v = 22
          cells[i] = pick('|:  ')
        } else
          v *= flash
            ? 1.75
            : base +
              (!g.hidden && g.light ? 1.22 * Math.max(0, 1 - d * 2.14) : 0)
      }
      ctx.fillStyle = colors[clamp(Math.floor(v / 8), 0, 31)]
      ctx.fillText(cells[i], x * 7, y * 12)
    }
}
export function title(canvas) {
  const ctx = canvas.getContext('2d'),
    rand = random('emulsion')
  const chars = [
    '11111/10000/10000/11110/10000/10000/11111',
    '10001/10001/01010/00100/01010/10001/10001',
    '11110/10001/10001/11110/10000/10000/10000',
    '01110/10001/10001/10001/10001/10001/01110',
    '01111/10000/10000/01110/00001/00001/11110',
    '10001/10001/10001/10001/10001/10001/01110',
    '11110/10001/10001/11110/10100/10010/10001',
  ]
  canvas.width = 1200
  canvas.height = 232
  ctx.fillStyle = '#eee'
  ;[0, 1, 2, 3, 4, 5, 6, 0].forEach((letter, k) => {
    chars[letter].split('/').forEach((row, y) =>
      [...row].forEach((v, x) => {
        if (v === '1') ctx.fillRect(k * 154 + x * 22, y * 33, 31, 34)
      }),
    )
  })
  for (let i = 0; i < 6800; i++)
    ctx.clearRect(rand() * 1200, rand() * 232, rand() * 3 + 1, rand() * 3)
  for (let i = 0; i < 110; i++)
    ctx.clearRect(rand() * 1200, rand() * 232, rand() * 51, rand() * 2.1)
}
