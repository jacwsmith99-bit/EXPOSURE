// Room plans use metres. The four walls run clockwise from north.
// Each row describes the focal furniture, secondary pieces and smaller corner props.
const kits = {
  eat: ['table', 'hutch window console', 'plant jars lamp trunk'],
  sleep: ['bed', 'dresser window vanity', 'nightstand trunk plant lamp'],
  cook: ['range', 'sink fridge pantry', 'fridge bin counter jars'],
  wash: ['vanity', 'tub sink mirror', 'towels plant hamper'],
  lounge: ['sofa', 'tv fire window', 'lamp plant speaker books'],
  records: ['desk', 'books files board', 'books lamp files plant'],
  utility: ['washer', 'sink shelf boiler', 'jars hamper pipes'],
  mechanical: ['workbench', 'boiler turbine shelf', 'pipes drum tools crates'],
  stock: ['pallet', 'shelf crates rack', 'crates drum jars'],
  cellar: ['slab', 'rack boiler shelf', 'pipes drum files crates'],
  hall: ['console', 'window board', 'lamp plant bench trunk'],
}
const families = {
  eat: 'Dining room|Breakfast room',
  sleep: 'Main bedroom|Bedroom|Guest room|Ward|Loft',
  cook: 'Kitchen|Dairy',
  wash: 'Bathroom',
  lounge: 'Living room|Den|Parlor|Sunroom|Trophy room',
  records:
    'Reading room|Sewing room|Radio room|Archive|Darkroom|Office|Library|Study',
  utility: 'Laundry|Mudroom',
  mechanical:
    'Tool room|Garage|Boiler room|Machine room|Workshop|Generator|Gun room',
  stock:
    'Box room|Dressing room|Game store|Store|Storage|Pantry|Closet|Packing room|Stockroom|Loading bay',
  cellar: 'Root cellar|Wine cellar|Cold room|Cellar',
}
const familyOf = Object.fromEntries(
  Object.entries(families).flatMap(([k, v]) => v.split('|').map((s) => [s, k])),
)

export function planRoom(n, style, roll) {
  const family = familyOf[n.name] || 'hall',
    [main, secondary, small] = kits[family]
  const signature = {
    'Guest room': 'twin',
    Loft: 'cot',
    'Boiler room': 'furnace',
    Generator: 'furnace',
    Library: 'reading',
    Archive: 'reading',
    'Reading room': 'reading',
    'Cold room': 'freezer',
    Mudroom: 'coatbench',
    'Dressing room': 'coatbench',
    Closet: 'coatbench',
    Pantry: 'hutch',
    'Wine cellar': 'hutch',
    'Root cellar': 'hutch',
    Sunroom: 'plants',
    Garage: 'garage',
    'Radio room': 'radio',
    Darkroom: 'radio',
    Den: 'hearth',
    Parlor: 'hearth',
  }
  const industrial = ['mechanical', 'stock', 'cellar'].includes(family)
  const tile = ['wash', 'utility', 'cook'].includes(family)
  const hall = family === 'hall',
    passage = hall && n.name !== 'Foyer' && n.name !== 'Stair hall'
  const height = industrial ? 3.05 + roll() * 0.45 : 2.65 + roll() * 0.29
  const primary = n.wall
  const span =
    family === 'lounge' || industrial
      ? 3.03
      : family === 'wash' || family === 'utility'
        ? n.hide
          ? 2.64
          : 2.25
        : 2.62
  const radius = Array.from({ length: 4 }, (_, i) =>
    passage ? (i % 2 ? 1.4 : 2.45) : span + roll() * 0.49,
  )
  const trim =
    n.level < 0
      ? 'brick'
      : industrial || style === 5
        ? 'concrete'
        : tile
          ? 'tile'
          : n.skin
            ? 'panel'
            : 'paper'
  const floor = industrial || n.level < 0 ? 'cement' : tile ? 'check' : 'planks'
  const walls = []
  let flanks = small.split(' ')
  const accentSign = roll() < 0.5 ? 1 : -1
  const others = secondary.split(' ')
  let wardrobe = n.hide
  for (let d = 0; d < 4; d++) {
    const left = radius[(d + 3) % 4],
      right = radius[(d + 1) % 4]
    const door = !!n.links[d],
      focal = d === primary
    const exterior = n.outside[d]
    let feature = door
      ? 'door'
      : focal
        ? signature[n.name] || main
        : others.splice(Math.floor(roll() * others.length), 1)[0]
    if (!exterior && feature === 'window') feature = 'board'
    if (!focal && feature === 'hutch') feature = 'shelf'
    const pieces = []
    const hallLink =
      door &&
      hall &&
      n.links[d].to.inside &&
      familyOf[n.links[d].to.name] === undefined
    const half = door
      ? n.links[d].stairs
        ? 1.0
        : hallLink
          ? 1.1
          : 0.72
      : Math.min(1.15, Math.min(left, right) - 1.3)
    pieces.push({ kind: feature, x: 0, width: half * 2 })
    for (const sign of [-1, 1]) {
      const span = sign === 1 ? right : left
      // Leave an empty return at every corner for the adjoining wall.
      const space = span - half - 0.8
      if (space < 0.47) continue
      let kind
      if (wardrobe && focal && sign === accentSign) {
        kind = 'wardrobe'
        wardrobe = false
      } else if (hall && passage)
        kind = sign === accentSign ? 'sconce' : 'portrait'
      else if (focal && family === 'sleep') kind = 'nightstand'
      else if (focal && family === 'cook')
        kind = sign === accentSign ? 'fridge' : 'counter'
      else if (focal && family === 'records') kind = 'books'
      else if (industrial && roll() < 0.23) kind = 'pipes'
      else {
        if (!flanks.length) flanks = small.split(' ')
        kind = flanks.splice(Math.floor(roll() * flanks.length), 1)[0]
      }
      const width = Math.min(1.12, space)
      pieces.push({ kind, x: sign * (half + 0.06 + width / 2), width })
    }
    const bay = !door && feature === 'window'
    walls.push({ pieces, bay, exterior, seed: Math.floor(roll() * 1e8) })
  }
  return {
    family,
    height,
    radius,
    walls,
    trim,
    floor,
    industrial,
    passage,
    rug: n.level >= 0 && !industrial && !tile && (hall || roll() < 0.82),
    beam: industrial || [0, 1, 4].includes(style) || roll() < 0.33,
    handed: accentSign,
    fixture:
      industrial || tile || n.level < 0
        ? 'tube'
        : hall
          ? 'pendant'
          : roll() < 0.5
            ? 'shade'
            : 'pendant',
    seed: Math.floor(roll() * 999999),
  }
}
