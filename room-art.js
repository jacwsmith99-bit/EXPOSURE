// Orthogonal camera directions let us scan-convert vertical faces by column
// and horizontal faces by row. Depth is stored at character resolution.
const clamp = (a, l, h) => Math.max(l, Math.min(h, a))
const frac = (a) => a - Math.floor(a)
const patterns = {
  paint: '  .:--+*#',
  concrete: '  .:;+x#%',
  wood: ' .:-=+*#M',
  fabric: ' .:;ox%#@',
  steel: ' .:!=+%#@',
  glass: '  .:+*%@@',
  paper: '  .::.++#',
  panel: '  .:|!I#%',
  brick: '  .:-==%#',
  check: ' .:+*x%#@',
  tile: ' .:=-+%#@',
  cement: '  .:;*x%#',
  planks: '  .:-=+#%',
  carpet: ' .:,+=o#%',
  foliage: '  .,;*x%#',
  abyss: '         ',
}
function camera(w, h, game, at) {
  const n = game.here,
    p = n.plan,
    dir = game.dir
  const depth = new Float32Array(w * h).fill(Infinity)
  const eye = 1.5,
    horizon = h * 0.445,
    back = p.radius[(dir + 2) % 4] * 0.73
  const portrait = w < h * 1.25
  const fx = w * (portrait ? 0.68 : 0.49),
    fy = h * (portrait ? 0.69 : 0.94)
  const cx = w / 2,
    near = 0.14
  const sx = (x, z) => cx + (fx * x) / z,
    sy = (y, z) => horizon + (fy * (eye - y)) / z
  function pixel(x, y, z, u, v, shade, mat, border) {
    if (z >= depth[y * w + x]) return
    depth[y * w + x] = z
    const hash =
      Math.imul(x + 1, 374761393) ^ Math.imul(y + 41, 668265263) ^ p.seed
    let noise = Math.imul(hash ^ (hash >>> 13), 1274126177) >>> 0
    noise = (noise ^ (noise >>> 16)) >>> 0
    const t = noise / 4294967296
    let val = shade * (0.76 + 0.41 * t)
    let surface = ''
    const stripe = (coord, scale) => frac(coord / scale)
    switch (mat) {
      case 'check':
      case 'tile': {
        const s = mat === 'check' ? 0.46 : 0.29
        if (mat === 'check' && (Math.floor(u / s) + Math.floor(v / s)) & 1)
          val *= 0.23
        if (stripe(u, s) < 0.072 || stripe(v, s) < 0.09) val *= 0.17
        break
      }
      case 'planks':
        if (
          stripe(u, 0.25) < 0.105 ||
          stripe(v + Math.floor(u / 0.25) * 0.87, 2.25) < 0.04
        )
          val *= 0.13
        else if (stripe(u, 0.09) < 0.19) surface = ':'
        break
      case 'carpet':
        if ((Math.floor(u * 9) + Math.floor(v * 8)) & 1) val *= 0.57
        break
      case 'panel':
        if (stripe(u, 0.21) < 0.19) surface = '|'
        else val *= 0.68
        break
      case 'brick':
        if (
          stripe(v, 0.19) < 0.19 ||
          stripe(u + 0.23 * (Math.floor(v / 0.19) % 2), 0.46) < 0.09
        )
          surface = '-'
        else val *= 0.59
        break
      case 'paper':
        if (stripe(u, 0.32) < 0.12) surface = ':'
        break
      case 'glass':
        if (stripe(u - v * 0.65, 0.71) < 0.12) surface = '/'
        break
      case 'wood':
        if (t < 0.18) surface = ':'
        break
      case 'foliage':
        if (t < 0.29) surface = ' '
        break
    }
    // Local pools of light keep distant walls and the edges of a room in shadow.
    const cone = (x / w - 0.5) ** 2 * 5 + (y / h - 0.48) ** 2 * 2
    if (mat !== 'glass' && mat !== 'steel')
      val *= 0.58 + 0.41 * Math.max(0, 1 - cone)
    let falloff = 1 / (1 + 0.46 * Math.max(z - 4.4, 0))
    if (mat !== 'glass')
      falloff *=
        1 -
        0.36 *
          Math.min(1, Math.hypot((x / w - 0.5) * 1.7, (y / h - 0.43) * 1.5))
    val *= falloff
    const ch =
      border ||
      surface ||
      patterns[mat][clamp(Math.floor(val * 0.032 + t * 1.25), 0, 8)]
    at(
      x,
      y,
      ch,
      border
        ? Math.min(250, shade * 0.91 + 94) *
            (0.84 + 0.21 * t) *
            Math.sqrt(falloff)
        : val * 1.17 + 19,
    )
  }
  function box(
    x,
    y,
    z,
    width,
    height,
    length,
    shade = 115,
    mat = 'wood',
    edge = true,
  ) {
    // x and z are the centre of the footprint, y is the bottom.
    const L = x - width / 2,
      R = x + width / 2,
      B = y,
      T = y + height,
      A = z + back - length / 2,
      F = A + length
    if (F <= near || (L > 0 && sx(L, F) > w) || (R < 0 && sx(R, F) < 0)) return
    const low = Math.max(A, near)
    const start = (v) => Math.max(0, Math.round(v)),
      end = (v, max) => Math.min(max - 1, Math.round(v))
    if (A >= near) {
      const l = Math.round(sx(L, A)),
        r = Math.round(sx(R, A)),
        b = Math.round(sy(B, A)),
        t = Math.round(sy(T, A))
      for (let j = start(t); j <= end(b, h); j++)
        for (let i = start(l); i <= end(r, w); i++)
          pixel(
            i,
            j,
            A,
            ((i - cx) * A) / fx,
            eye - ((j - horizon) * A) / fy,
            shade,
            mat,
            edge && (j === b || j === t ? '-' : i === l || i === r ? '|' : ''),
          )
    }
    if (L > 0 || R < 0) {
      const X = L > 0 ? L : R
      const a = sx(X, low),
        b = sx(X, F)
      for (let i = start(Math.min(a, b)); i <= end(Math.max(a, b), w); i++) {
        const Z = clamp((fx * X) / (i - cx || 0.001), low, F)
        const top = Math.round(sy(T, Z)),
          bottom = Math.round(sy(B, Z))
        for (let j = start(top); j <= end(bottom, h); j++)
          pixel(
            i,
            j,
            Z,
            Z - back,
            eye - ((j - horizon) * Z) / fy,
            shade * (X > 0 ? 0.72 : 0.88),
            mat,
            edge &&
              (j === top || j === bottom
                ? X > 0 === (j === top)
                  ? '/'
                  : '-'
                : ''),
          )
      }
    }
    if (T < eye || B > eye) {
      const Y = T < eye ? T : B
      const a = sy(Y, low),
        b = sy(Y, F)
      for (let j = start(Math.min(a, b)); j <= end(Math.max(a, b), h); j++) {
        const Z = clamp((fy * (eye - Y)) / (j - horizon || 0.001), low, F)
        const left = Math.round(sx(L, Z)),
          right = Math.round(sx(R, Z))
        for (let i = start(left); i <= end(right, w); i++)
          pixel(
            i,
            j,
            Z,
            ((i - cx) * Z) / fx,
            Z - back,
            shade * (T < eye ? 1.28 : 0.66),
            mat,
            edge && (i === left || i === right ? '/' : ''),
          )
      }
    }
  }
  // Each piece is authored square to its wall, then transformed with the wall.
  function wall(d) {
    const rot = (d - dir + 4) % 4
    return (x, y, inset, width, height, length, ...style) => {
      let z = p.radius[d] - inset
      if (rot === 0) box(x, y, z, width, height, length, ...style)
      if (rot === 1) box(z, y, -x, length, height, width, ...style)
      if (rot === 3) box(-z, y, x, length, height, width, ...style)
    }
  }
  return {
    box,
    wall,
    project: (x, y, z) => [
      Math.round(sx(x, z + back)),
      Math.round(sy(y, z + back)),
    ],
  }
}

function frame(b, x, y, z, w, h, color = 152) {
  b(x, y, z, w, h, 0.035, color, 'wood')
  b(
    x,
    y + 0.06,
    z + 0.03,
    w - 0.12,
    h - 0.12,
    0.035,
    color * 0.28,
    'paint',
    false,
  )
}
function picture(b, x, y, width) {
  frame(b, x, y, 0.053, width, 0.69, 144)
  b(x, y + 0.12, 0.098, width * 0.68, 0.45, 0.02, 120, 'paper', false)
  b(x, y + 0.3, 0.12, width * 0.2, 0.2, 0.02, 19, 'paint', false)
  b(x, y + 0.1, 0.12, width * 0.45, 0.19, 0.02, 25, 'paint', false)
}
function windowUnit(b, x, w, base = 0.94) {
  const height = 1.24
  b(x, base, 0.06, w, height, 0.1, 224, 'glass')
  for (let i of [-1, 0, 1]) {
    b(x + i * w * 0.48, base, 0.14, 0.055, height, 0.09, 40, 'wood', false)
    b(
      x,
      base + height * (0.48 + 0.48 * i),
      0.14,
      w,
      0.065,
      0.09,
      38,
      'wood',
      false,
    )
  }
  for (let side of [-1, 1]) {
    for (let j = 0; j < 4; j++)
      b(
        x + side * (w * 0.52 - j * 0.06),
        base - 0.12,
        0.18 + j * 0.02,
        0.066,
        1.47,
        0.09,
        54 + 31 * (j % 2),
        'fabric',
        false,
      )
  }
  b(x, base - 0.075, 0.16, w + 0.2, 0.09, 0.32, 158)
  b(x, base + height + 0.12, 0.14, w + 0.26, 0.045, 0.05, 167)
}
function passage(b, edge, main, straight) {
  const { stairs, open, lock, to } = edge
  const width = stairs ? 1.66 : straight ? 1.91 : 1.14
  const half = width / 2,
    top = straight ? 2.36 : 2.19
  for (let side of [-1, 1]) {
    b(side * (half + 0.05), 0, 0.05, 0.12, top + 0.13, 0.15, 152)
    b(side * (half + 0.13), 0, 0.035, 0.035, top + 0.15, 0.09, 85)
  }
  b(0, top, 0.09, width + 0.33, 0.15, 0.22, 167)
  if (!open) {
    b(0, 0, 0.01, width, top, 0.09, 79, 'panel')
    for (let k of [-1, 1])
      for (let j of [0, 1]) {
        frame(
          b,
          k * 0.226 * width,
          0.13 + j * 0.98,
          0.086,
          width * 0.39,
          0.83,
          99,
        )
      }
    b(half - 0.13, 0.91, 0.16, 0.1, 0.19, 0.075, 231, 'steel')
    if (lock) b(0, 1.26, 0.15, 0.56, 0.26, 0.08, 137, 'steel')
    return
  }
  if (stairs) {
    if (stairs < 0) {
      b(0, -1.32, -4.4, width, 3.65, 0.18, 103, 'brick', false)
      b(0, 0.8, -4.22, 0.42, 0.12, 0.19, 239, 'glass')
      for (let s of [-1, 1])
        b(s * half, -1.24, -2.2, 0.061, 3.84, 4.4, 108, 'panel', false)
    }
    // Each stair has a tread and a riser. The opening continues into shadow.
    for (let j = 0; j < 15; j++) {
      const height = stairs > 0 ? (j + 1) * 0.159 : -j * 0.039
      b(
        0,
        height - 0.16,
        -0.15 - j * 0.28,
        width,
        0.16,
        0.29,
        120 - j * 4,
        'wood',
      )
      b(0, height, -j * 0.28, width, 0.04, 0.086, 240 - j * 4, 'steel')
      for (let sign of [-1, 1]) {
        b(sign * (half - 0.06), height, -j * 0.28, 0.039, 0.86, 0.06, 115)
        b(
          sign * (half - 0.06),
          height + 0.86,
          -j * 0.28,
          0.092,
          0.11,
          0.33,
          172,
        )
      }
    }
    return
  }
  if (!main) return
  if (!to.inside) {
    b(0, 0, -3, 4, 3, 0.05, 106, 'foliage', false)
    for (let k = -2; k <= 2; k++)
      b(0.35 * k, 0, -2 + 0.2 * k, 0.09, 3, 0.09, 36, 'wood', false)
  } else {
    b(0, -0.1, -2, 4, 0.1, 4, 76, 'planks', false)
    for (let side of [-1, 1]) {
      b(side * (half + 0.1), 0, -2, 0.13, 3, 4, 92, 'panel', false)
      for (let j = 0; j < 4; j++)
        b(side * half, 0, -0.95 * j, 0.1, 2.41, 0.08, 154)
    }
    b(0, 0, -4, width, top, 0.08, to.lit ? 136 : 51, 'paper')
    if (to.lit) b(0, 1.27, -3.92, 0.55, 0.65, 0.03, 283, 'glass')
    else frame(b, 0, 0, -3.9, 0.94, 2.02)
    b(0, 2.15, -1, 0.45, 0.07, 0.22, 178, 'glass')
  }
}

function furnish(b, kind, x, W, r, lit, exterior) {
  // Shared joinery and small objects use the parent piece's local coordinates.
  const put = (u, y, z, w, h, d, s = 116, m = 'wood', edges = true) =>
    b(x + u, y, z, w, h, d, s, m, edges)
  const pair = (fn) => {
    fn(-1)
    fn(1)
  }
  const top = (y, z, d = 0.65, w = W) => put(0, y - 0.08, z, w, 0.08, d, 162)
  const legs = (y, z, w, d) =>
    pair((a) =>
      pair((c) => put(a * w * 0.44, 0, z + c * d * 0.4, 0.072, y, 0.07, 104)),
    )
  function drawers(y, h, z, count = 3, w = W) {
    put(0, y, z / 2, w, h, z, 79)
    for (let i = 0; i < count; i++) {
      put(
        0,
        y + (i * h) / count + 0.015,
        z + 0.02,
        w - 0.07,
        h / count - 0.04,
        0.04,
        123,
      )
      put(
        0,
        y + ((i + 0.48) * h) / count,
        z + 0.06,
        w * 0.24,
        0.045,
        0.043,
        225,
        'steel',
        false,
      )
    }
  }
  function jars(y, z, num, width) {
    for (let i = 0; i < num; i++) {
      let u = width * ((i + 0.5) / num - 0.5),
        H = 0.12 + r() * 0.19
      put(u, y, z, 0.091, H, 0.1, 70 + 135 * r(), 'glass', false)
      put(u, y + H, z, 0.054, 0.064, 0.054, 189, 'steel', false)
    }
  }
  function lamp(u, y, z) {
    put(u, y, z, 0.23, 0.065, 0.2, 124)
    put(u, y + 0.06, z, 0.044, 0.38, 0.045, 190, 'steel')
    for (let i = 0; i < 4; i++)
      put(
        u,
        y + 0.38 + i * 0.065,
        z,
        0.48 - 0.06 * i,
        0.074,
        0.32 - i * 0.025,
        lit ? 244 : 135,
        'fabric',
        false,
      )
  }
  function chair(u, z, flip) {
    for (let sign of [-1, 1]) {
      put(u + sign * 0.21, 0, z + 0.2 * flip, 0.05, 1, 0.05, 110)
      put(u + sign * 0.21, 0, z - 0.2 * flip, 0.05, 0.46, 0.05, 102)
    }
    for (let j = 0; j < 3; j++)
      put(u, 0.68 + j * 0.135, z + 0.2 * flip, 0.47, 0.059, 0.056, 159)
    put(u, 0.41, z, 0.51, 0.087, 0.48, 134)
  }
  function radiator(y, w) {
    put(0, y, 0.16, w, 0.58, 0.22, 76, 'steel')
    for (let u = -w * 0.45; u < w * 0.5; u += 0.105)
      put(u, y + 0.04, 0.29, 0.06, 0.52, 0.07, 162, 'steel', false)
  }
  switch (kind) {
    case 'twin':
    case 'cot': {
      const side = kind === 'twin' ? -1 : 1
      put(side * 0.34, 0.06, 0.12, W * 0.57, 0.84, 0.11, 127, 'panel')
      put(side * 0.34, 0.19, 1, W * 0.56, 0.26, 1.9, 98)
      put(side * 0.34, 0.45, 1, W * 0.56, 0.22, 1.91, 156, 'fabric')
      put(side * 0.34, 0.67, 0.45, W * 0.38, 0.15, 0.52, 200, 'fabric')
      for (let i = 0; i < 7; i++)
        put(
          side * 0.34,
          0.67,
          0.85 + i * 0.17,
          W * 0.59,
          0.07,
          0.17,
          i % 2 ? 85 : 136,
          'fabric',
          false,
        )
      lamp(-side * 0.77, 0.57, 0.32)
      put(-side * 0.77, 0, 0.35, 0.54, 0.58, 0.65, 93)
      picture(b, x + side * 0.32, 1.29, 0.76)
      return [0.75, 1.56]
    }
    case 'reading':
    case 'radio':
      if (kind === 'reading') furnish(b, 'books', x, W, r, lit, false)
      else {
        for (let i = 0; i < 3; i++) {
          put((i - 1) * 0.64, 1.25, 0.39, 0.58, 0.62, 0.57, 123, 'steel')
          frame(b, x + (i - 1) * 0.64, 1.33, 0.72, 0.49, 0.44, 112)
        }
        put(0, 1.17, 0.39, W, 0.07, 0.83, 153)
      }
      legs(0.81, 1.02, W * 0.82, 0.65)
      top(0.86, 1.02, 0.81, W * 0.9)
      lamp(0.71, 0.86, 1)
      for (let j = 0; j < 4; j++)
        put(
          -0.71,
          0.86 + j * 0.071,
          0.98,
          0.34,
          0.06,
          0.43,
          134 + j * 19,
          'paper',
        )
      return [0.88, 1.27]
    case 'hearth':
      put(0, 0.07, 0.28, W * 0.82, 2.71, 0.54, 108, 'brick', false)
      frame(b, x, 0.18, 0.58, W * 0.6, 0.82, 113)
      put(0, 0.2, 0.61, W * 0.51, 0.7, 0.04, 7, 'abyss', false)
      top(1.21, 0.38, 0.81, W)
      pair((s) => put(s * 0.74, 1.21, 0.65, 0.076, 0.3, 0.071, 193, 'paper'))
      legs(0.49, 1.61, W * 0.69, 0.61)
      top(0.52, 1.61, 0.63, W * 0.7)
      return [0.53, 1.72]
    case 'plants':
    case 'coatbench':
      if (kind === 'coatbench') {
        put(0, 1.94, 0.11, W, 0.12, 0.13, 165)
        for (let j = -2; j <= 2; j++) {
          const u = j * 0.39
          put(u, 1.83, 0.21, 0.058, 0.19, 0.14, 216, 'steel')
          if (j !== 0)
            put(
              u,
              0.74 + r() * 0.22,
              0.29,
              0.36,
              0.96,
              0.21,
              66 + r() * 68,
              'fabric',
            )
        }
      } else {
        if (exterior) windowUnit(b, x, W * 0.92)
        pair((s) => furnish(b, 'plant', x + s * 0.79, 0.65, r, lit))
      }
      legs(0.56, 0.83, W, 0.56)
      top(0.61, 0.83, 0.67)
      return [0.62, 0.95]
    case 'hutch':
      for (let j = 0; j < 4; j++) {
        put(0, 1.08 + j * 0.38, 0.18, W, 0.064, 0.37, 126)
        jars(1.15 + j * 0.38, 0.21, 8, W * 0.93)
      }
      drawers(0.04, 0.81, 0.82, 2)
      top(0.91, 0.46, 0.96)
      return [0.92, 0.88]
    case 'furnace':
    case 'garage':
    case 'freezer':
      if (kind === 'furnace') {
        furnish(b, 'pipes', x, W, r, lit)
        pair((s) => {
          put(s * 0.51, 0.07, 0.59, 0.93, 1.92, 0.82, 103, 'steel')
          frame(b, x + s * 0.51, 1.31, 1.04, 0.48, 0.47, 189)
          put(s * 0.51, 1.49, 1.09, 0.069, 0.18, 0.04, 214, 'steel')
          for (let i = 0; i < 3; i++)
            put(
              s * 0.51,
              0.21 + 0.44 * i,
              1.04,
              0.93,
              0.056,
              0.086,
              134,
              'steel',
            )
        })
      } else if (kind === 'garage') {
        for (let i = 0; i < 10; i++)
          put(0, 0.22 * i, 0.07, W, 0.21, 0.12, 88, 'steel')
      } else {
        put(0, 0.02, 0.31, W * 0.87, 2.28, 0.61, 88, 'steel')
        pair((s) => {
          frame(b, x + s * 0.48, 0.09, 0.67, 0.92, 2.17)
          put(s * 0.11, 0.85, 0.74, 0.05, 0.45, 0.11, 230, 'steel')
        })
      }
      legs(0.77, 1.46, W * 0.83, 0.57)
      top(0.81, 1.46, 0.61, W * 0.85)
      return [0.82, 1.61]
    case 'bed':
      put(0, 0.06, 0.13, W * 0.89, 1.02, 0.14, 96, 'panel')
      put(0, 1.08, 0.14, W * 0.96, 0.07, 0.18, 181)
      legs(0.32, 1, W * 0.9, 1.9)
      put(0, 0.26, 1, W * 0.88, 0.18, 1.92, 87)
      put(0, 0.44, 1, W * 0.89, 0.21, 1.94, 163, 'fabric')
      pair((s) =>
        put(s * W * 0.202, 0.65, 0.49, W * 0.37, 0.17, 0.45, 222, 'fabric'),
      )
      put(0, 0.65, 1.47, W * 0.92, 0.12, 1.14, 98, 'fabric')
      for (let j of [0.94, 1.04, 1.76])
        put(0, 0.77, j, W * 0.92, 0.031, 0.069, 191, 'fabric', false)
      if (exterior) windowUnit(b, x, W * 0.58, 1.27)
      else picture(b, x, 1.41, W * 0.59)
      return [0.78, 1.57]
    case 'range':
      put(0, 0.85, 0.03, W, 1.3, 0.04, 152, 'tile', false)
      put(0, 0.06, 0.38, W, 0.83, 0.74, 145, 'steel')
      pair((s) => {
        frame(b, x + s * W * 0.36, 0.11, 0.77, W * 0.24, 0.67)
        put(s * W * 0.34, 1.54, 0.19, W * 0.32, 0.77, 0.36, 123)
        pair((c) =>
          frame(
            b,
            x + s * W * 0.34 + c * W * 0.079,
            1.56,
            0.39,
            W * 0.146,
            0.7,
          ),
        )
      })
      put(0, 1.82, 0.19, 0.43, 0.61, 0.37, 102, 'steel')
      put(0, 1.68, 0.3, 0.82, 0.16, 0.6, 195, 'steel')
      frame(b, x, 0.16, 0.78, W * 0.42, 0.47, 180)
      for (let i = -2; i <= 2; i++)
        put(0.135 * i, 0.74, 0.8, 0.056, 0.062, 0.05, 41, 'steel', false)
      top(0.94, 0.385, 0.81)
      put(-0.23, 0.94, 0.38, 0.37, 0.23, 0.34, 91, 'steel')
      put(-0.23, 1.17, 0.38, 0.48, 0.05, 0.37, 211, 'steel')
      jars(0.94, 0.23, 5, W * 0.84)
      return [0.97, 0.74]
    case 'sofa':
      put(0, 0.12, 0.22, W, 1, 0.32, 78, 'fabric')
      pair((s) =>
        put(s * W * 0.46, 0.12, 0.57, 0.24, 0.64, 1.03, 118, 'fabric'),
      )
      for (let i = -1; i <= 1; i++) {
        put(i * W * 0.28, 0.19, 0.7, W * 0.27, 0.29, 0.78, 147, 'fabric')
        put(i * W * 0.28, 0.49, 0.32, W * 0.27, 0.54, 0.2, 112, 'fabric')
      }
      picture(b, x, 1.44, W * 0.59)
      legs(0.42, 1.6, W * 0.72, 0.58)
      top(0.49, 1.6, 0.65, W * 0.73)
      return [0.49, 1.68]
    case 'table':
      if (exterior) windowUnit(b, x, W * 0.67)
      else picture(b, x, 1.37, W * 0.56)
      pair((s) => chair(s * W * 0.23, 0.38, -1))
      legs(0.77, 1.18, W * 0.9, 0.88)
      top(0.83, 1.18, 1.01, W * 0.94)
      pair((s) => chair(s * W * 0.36, 1.96, 1))
      pair((s) => put(s * 0.6, 0.83, 1.12, 0.32, 0.036, 0.32, 212, 'glass'))
      return [0.86, 1.31]
    case 'desk':
    case 'workbench':
    case 'slab':
    case 'console': {
      if (kind === 'desk') {
        frame(b, x, 1.22, 0.073, W * 0.86, 0.97)
        for (let i = 0; i < 6; i++)
          put(
            ((i % 3) - 1) * 0.43,
            1.31 + Math.floor(i / 3) * 0.41 + r() * 0.05,
            0.13,
            0.27,
            0.29,
            0.04,
            95 + 92 * r(),
            'paper',
            false,
          )
        chair(-0.74, 1.34, 1)
      } else if (kind === 'workbench') {
        put(0, 1.13, 0.06, W * 0.93, 1.06, 0.11, 105, 'panel')
        for (let j = -3; j <= 3; j++) {
          put(
            j * 0.21,
            1.48 - r() * 0.25,
            0.14,
            0.052,
            0.54,
            0.05,
            174,
            'steel',
          )
          put(j * 0.21, 1.95, 0.14, 0.157, 0.1, 0.11, 210, 'steel')
        }
      } else if (kind === 'console') picture(b, x, 1.16, 1.04)
      else radiator(1.33, W * 0.7)
      legs(0.82, 0.53, W, 0.78)
      top(0.87, 0.52, 0.91)
      if (kind === 'desk' || kind === 'workbench') {
        put(0.37 * W, 0.03, 0.52, 0.49, 0.76, 0.75, 91)
        for (let j = 0; j < 3; j++)
          put(0.37 * W, 0.18 + j * 0.22, 0.93, 0.18, 0.05, 0.06, 205, 'steel')
        lamp(-W * 0.37, 0.87, 0.31)
        for (let i = 0; i < 5; i++)
          put(
            W * 0.36,
            0.87 + i * 0.05,
            0.41,
            0.32,
            0.041,
            0.36,
            104 + 27 * i,
            'paper',
            false,
          )
      }
      return [0.88, 0.82]
    }
    case 'washer':
    case 'vanity':
    case 'sink':
    case 'counter':
      if (kind === 'vanity' || kind === 'sink') {
        frame(b, x, 1.15, 0.06, W * 0.64, 1.01, 166)
        put(0, 1.21, 0.113, W * 0.58, 0.9, 0.04, 151, 'glass', false)
        put(0, 0.91, 0.14, 0.045, 0.26, 0.05, 223, 'steel')
        put(0, 1.13, 0.25, 0.05, 0.05, 0.21, 212, 'steel')
      } else if (kind === 'washer' && exterior) windowUnit(b, x, W * 0.6, 1.2)
      drawers(0.06, 0.81, 0.71, 2)
      if (kind === 'washer')
        pair((s) => {
          put(s * W * 0.24, 0.25, 0.8, W * 0.26, 0.46, 0.09, 36, 'steel')
          put(s * W * 0.24, 0.2, 0.81, W * 0.19, 0.56, 0.08, 46, 'glass', false)
        })
      top(0.94, 0.38, 0.78)
      if (kind !== 'washer')
        pair((s) =>
          put(s * 0.38 * W, 0.94, 0.21, 0.12, 0.23, 0.12, 160, 'glass'),
        )
      return [0.94, 0.64]
    case 'pallet':
      for (let i = 0; i < 3; i++) put(0, i * 0.22, 0.69, W, 0.16, 1.28, 97)
      pair((s) =>
        put(s * W * 0.23, 0.6, 0.43, W * 0.42, 0.56, 0.64, 133, 'panel'),
      )
      return [0.62, 1.27]
    case 'window':
      windowUnit(b, x, W * 0.88)
      radiator(0.08, W * 0.65)
      break
    case 'wardrobe':
    case 'fridge':
    case 'pantry':
      put(
        0,
        0,
        0.35,
        W,
        2.19,
        0.68,
        kind === 'fridge' ? 176 : 89,
        kind === 'fridge' ? 'steel' : 'panel',
      )
      if (kind === 'fridge') {
        put(0, 1.39, 0.71, W, 0.054, 0.05, 30, 'steel', false)
        put(-W * 0.35, 0.87, 0.74, 0.043, 0.39, 0.05, 214, 'steel')
        put(W * 0.15, 1.63, 0.73, 0.21, 0.22, 0.02, 88, 'paper')
      } else {
        pair((s) => {
          frame(b, x + s * W * 0.236, 0.13, 0.71, W * 0.45, 1.93, 103)
          put(s * 0.08, 1.01, 0.78, 0.035, 0.23, 0.042, 231, 'steel')
        })
        put(0, 2.18, 0.34, W + 0.044, 0.08, 0.8, 161)
      }
      break
    case 'books':
    case 'shelf':
    case 'hutch':
    case 'rack':
    case 'jars': {
      const book = kind === 'books'
      pair((s) => put(s * W * 0.46, 0, 0.22, 0.072, 2.19, 0.45, 103))
      for (let j = 0; j <= 5; j++) {
        let y = 0.09 + 0.414 * j
        put(0, y, 0.23, W, 0.056, 0.49, 154)
        if (j === 5) break
        if (book) {
          for (let u = -W * 0.4; u < W * 0.4; u += 0.1)
            if (r() < 0.87)
              put(
                u,
                y + 0.06,
                0.29,
                0.075,
                0.24 + r() * 0.11,
                0.28,
                57 + 145 * r(),
                'panel',
                false,
              )
        } else if (kind === 'jars' || r() < 0.51)
          jars(y + 0.06, 0.31, Math.ceil(W * 4), W * 0.85)
        else
          pair((s) =>
            put(
              s * W * 0.21,
              y + 0.066,
              0.21,
              W * 0.36,
              0.33,
              0.37,
              67 + r() * 80,
              'paper',
            ),
          )
      }
      break
    }
    case 'boiler':
    case 'turbine':
    case 'pipes':
    case 'tools':
      for (let j = 0; j < 4; j++) {
        let u = (j - 1.5) * W * 0.225
        put(u, 0, 0.15, 0.099, 2.72, 0.13, 106, 'steel')
        for (let y of [0.4, 1.74, 2.24])
          put(u, y, 0.16, 0.147, 0.085, 0.18, 182, 'steel')
      }
      if (kind === 'boiler' || kind === 'turbine') {
        put(0, 0, 0.62, W * 0.73, 1.5, 0.81, 91, 'steel')
        frame(b, x, 0.25, 1.06, 0.72, 0.55)
        radiator(1.13, W * 0.6)
      }
      break
    case 'dresser':
    case 'files':
      drawers(0, kind === 'files' ? 1.69 : 0.91, 0.58, 4)
      break
    case 'nightstand':
      drawers(0.06, 0.58, 0.5, 2)
      lamp(0, 0.64, 0.26)
      break
    case 'lamp':
      lamp(0, 1.06, 0.33)
      put(0, 0, 0.33, 0.044, 1.07, 0.043, 172)
      put(0, 0, 0.33, 0.39, 0.06, 0.38, 119)
      break
    case 'plant':
      put(0, 0.01, 0.3, 0.38, 0.44, 0.45, 116, 'panel')
      put(0, 0.38, 0.3, 0.47, 0.08, 0.47, 166)
      for (let j = 0; j < 14; j++) {
        const u = (r() - 0.5) * W * 0.68,
          y = 0.48 + r() * 0.68
        put(u * 0.38, 0.44, 0.34, 0.025, y - 0.39, 0.031, 106, 'wood', false)
        put(
          u,
          y,
          r() * 0.26 + 0.18,
          r() * 0.2 + 0.15,
          0.23,
          0.18,
          85 + 97 * r(),
          'foliage',
          false,
        )
      }
      break
    case 'tv':
    case 'fire':
      drawers(0.01, 0.45, 0.57, 1)
      frame(b, x, 0.59, 0.23, W * 0.83, 0.99, 144)
      if (kind === 'fire') put(0, 1.57, 0.26, W, 0.1, 0.6, 173)
      else put(0, 0.68, 0.278, W * 0.76, 0.84, 0.035, 75, 'glass', false)
      break
    case 'sconce':
    case 'portrait':
    case 'mirror':
    case 'board':
      if (kind === 'sconce') lamp(0, 1.22, 0.18)
      else picture(b, x, 1.29, W * 0.83)
      break
    case 'tub':
      put(0, 0.01, 0.46, W, 0.58, 0.9, 174, 'tile')
      put(0, 0.59, 0.46, W, 0.055, 0.92, 215, 'steel')
      break
    case 'towels':
    case 'bench':
    case 'trunk':
    case 'crates':
      for (let j = 0; j < (kind === 'crates' ? 3 : 1); j++) {
        put(0, 0.45 * j, 0.29, W, 0.41, 0.54, 95, 'panel')
        put(0, 0.45 * j + 0.4, 0.29, W, 0.057, 0.59, 154)
      }
      if (kind === 'towels')
        for (let j = 0; j < 5; j++)
          put(
            0,
            0.46 + j * 0.092,
            0.31,
            W * 0.81,
            0.085,
            0.41,
            117 + 23 * j,
            'fabric',
          )
      break
    default:
      put(0, 0, 0.3, W * 0.68, 0.82, 0.56, 79, 'steel')
      for (let y of [0.06, 0.69, 0.81])
        put(0, y, 0.3, W * 0.71, 0.061, 0.58, 174, 'steel')
  }
}

export function interior(g, w, h, { at, evidence, stamp, random }) {
  const n = g.here,
    p = n.plan,
    dir = g.dir,
    H = p.height
  const { box, wall, project } = camera(w, h, g, at)
  const reach = p.radius[dir],
    near = p.radius[(dir + 2) % 4],
    left = p.radius[(dir + 3) % 4],
    right = p.radius[(dir + 1) % 4]
  const width = left + right,
    length = reach + near
  const floorCenter = (reach - near) / 2
  box(
    (right - left) / 2,
    -0.15,
    floorCenter,
    width,
    0.15,
    length,
    106,
    p.floor,
    false,
  )
  box(
    (right - left) / 2,
    H,
    floorCenter,
    width,
    0.15,
    length,
    89,
    'paint',
    false,
  )
  // Basement service pipes run beneath the joists.
  if (n.level < 0) {
    for (let k of [-1, 1]) {
      const offset = (k < 0 ? -left : right) * 0.67
      for (let line of [0, 1]) {
        box(
          offset - k * 0.17 * line,
          H - 0.36,
          0,
          0.1,
          0.1,
          length,
          134,
          'steel',
        )
        for (let j = -1; j <= 1; j++)
          box(
            offset - k * 0.17 * line,
            H - 0.39,
            j * 1.32,
            0.15,
            0.17,
            0.12,
            185,
            'steel',
          )
      }
    }
  }
  if (p.rug) {
    const runner = p.family === 'hall'
    const a = runner ? 1.19 : width * 0.59,
      l = runner ? length - 0.1 : length * 0.55
    const carpet = (j, color) =>
      box(
        0,
        0.003 + j * 0.006,
        0,
        a - j * 0.119,
        0.006,
        l - j * 0.127,
        color,
        'carpet',
        false,
      )
    carpet(0, 149)
    carpet(1, 55)
    carpet(2, 164)
    carpet(3, 81)
  }
  let clue
  for (let turn of [0, 1, 3]) {
    const d = (dir + turn) % 4,
      b = wall(d),
      wallPlan = p.walls[d],
      edge = n.links[d],
      r = random(wallPlan.seed)
    const L = p.radius[(d + 3) % 4],
      R = p.radius[(d + 1) % 4]
    const straight = !!(
      edge &&
      edge.to.plan?.family === 'hall' &&
      p.family === 'hall' &&
      !edge.stairs
    )
    const gap = edge ? (edge.stairs ? 0.83 : straight ? 0.955 : 0.57) : 0
    const top = straight ? 2.36 : 2.19
    const fluted = !p.industrial && p.trim !== 'tile'
    const section = (x, a) => {
      if (a <= 0) return
      b(x, 0, -0.06, a, H, 0.12, p.trim === 'tile' ? 151 : 108, p.trim, false)
      b(x, 0, 0.045, a, 0.125, 0.09, 159)
      if (fluted) {
        b(x, 0.13, 0.014, a, 0.72, 0.03, 83, 'panel', false)
        b(x, 0.85, 0.053, a, 0.069, 0.11, 148)
      }
    }
    if (edge) {
      section(-(L + gap) / 2, L - gap)
      section((R + gap) / 2, R - gap)
      b(0, top, -0.06, gap * 2, H - top, 0.12, 94, p.trim, false)
      passage(b, edge, turn === 0, straight)
      if (edge.lock && turn === 0) {
        let [x, y] = project(0, 1.4, reach - 0.15)
        stamp(x - 3, y, ['[LOCK]'], 234)
      }
    } else section((R - L) / 2, L + R)
    b((R - L) / 2, H - 0.145, 0.08, L + R, 0.145, 0.17, p.beam ? 84 : 150)
    for (let side of [-1, 1]) {
      const inset = wallPlan.bay ? 0.38 : p.beam ? 0.2 : 0.094
      b(
        side * (side < 0 ? L - 0.105 : R - 0.105),
        0,
        inset / 2,
        0.21,
        H,
        inset,
        p.beam ? 94 : 132,
      )
    }
    for (const { kind, x, width } of wallPlan.pieces) {
      if (kind === 'door') continue
      const surface = furnish(b, kind, x, width, r, n.lit, wallPlan.exterior)
      if (d === n.wall && turn === 0 && surface)
        clue = project(0, surface[0], reach - surface[1])
    }
  }
  if (p.beam) {
    for (let k of [-1, 1]) {
      // Orient the structural beams along one world axis even after a turn.
      if (dir % 2) box(k * 1.34, H - 0.21, 0, 0.21, 0.21, length, 85)
      else box(0, H - 0.21, k * 1.34, width, 0.21, 0.21, 85)
    }
  }
  const z = 0
  if (p.fixture === 'tube') {
    box(0, H - 0.18, z, 1.23, 0.19, 0.34, 91, 'steel')
    box(0, H - 0.22, z, 1.16, 0.06, 0.26, n.lit ? 269 : 95, 'glass', false)
  } else {
    box(0, H - 0.49, z, 0.03, 0.49, 0.03, 142, 'steel')
    for (let i = 0; i < 4; i++) {
      const diameter = p.fixture === 'shade' ? 0.62 - 0.05 * i : 0.4 - 0.076 * i
      box(
        0,
        H - 0.64 + i * 0.073,
        z,
        diameter,
        0.078,
        diameter,
        75 + i * 22,
        'steel',
        false,
      )
    }
    box(0, H - 0.72, z, 0.19, 0.097, 0.18, n.lit ? 284 : 145, 'glass', false)
  }
  if (clue) {
    const [x, y] = clue
    if (n.e) evidence(n.e, x, y)
    else if (n.key) stamp(x - 4, y - 2, ['()___|_', '     | '], 255)
  }
}
