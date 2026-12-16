// All coordinates are in island space. +Z is the staircase, Y=0 is the lawn.
export type Block = [x: number, y: number, z: number, width: number, height: number, depth: number, color: string, roll?: number]
export type Point = [number, number, number]

export function randomSequence(seed: number) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223
    return (seed >>> 0) / 4294967296
  }
}

export const lanterns: Point[] = [
  [-2, .44, 2.6], [2, .44, 2.6], [-3.8, .44, .9], [3.8, .44, .9],
  [-2.4, .44, -2.6], [2.4, .44, -2.6],
]
export const crystals: Point[] = [
  [-1.1, 4.17, 1.07], [1.1, 4.17, 1.07],
  [-.32, 5.21, .22], [.62, 5.02, -.59], [1.46, 4.62, -.24],
  [-1.5, 4.55, -1.38], [.18, 5.27, -1.74],
  [1.61, 4.54, -1.66], [.47, 5.06, .53],
]

export function buildIsland() {
  const random = randomSequence(531)
  const pick = (palette: string[]) => palette[Math.floor(random() * palette.length)]
  const stone = () => pick(['#ece2d6', '#f7eee5', '#dbd4ce', '#eee7e1', '#fff3dd'])
  const moss = () => pick(['#737e1c', '#a3b527', '#496014', '#758e1e', '#4d6a21'])
  const bark = () => pick(['#572e33', '#351e2b', '#713539', '#462330'])
  const marble: Block[] = [], gold: Block[] = [], blocks: Block[] = []
  const slab = (...block: Block) => marble.push(block)
  const trim = (x: number, y: number, z: number, w: number, h: number, d: number, roll = 0) =>
    gold.push([x, y, z, w, h, d, '#ffbd51', roll])
  const detail = randomSequence(196)
  const box = (...block: Block) => blocks.push(block)

  function ivy(x: number, y: number, z: number, count: number) {
    for (let i = 0; i < count; i++) {
      const size = .085 + random() * .08
      x += (random() - .5) * .08
      box(x, y - .099 * i, z, size, .15, size, moss())
      if (random() < .65) box(x + (random() - .5) * .28, y - .099 * i, z, .09, .09, .12, moss())
    }
  }

  // Decreasing terraces, with shorter columns and mineral seams along the exposed edges.
  const rock = ['#674045', '#523437', '#60403c', '#83503f', '#4b3537', '#75483b']
  const shale = ['#442436', '#462436', '#68354c', '#854358', '#53263c', '#362233']
  const lawn = ['#75a126', '#7ca529', '#739721', '#91b72e', '#85b12b', '#74a331']
  const radius = (x: number, z: number) => Math.pow((x / 4.52) ** 4 + (z / 3.85) ** 4, .25)
  for (let i = -13; i <= 13; i++) {
    for (let j = -11; j <= 11; j++) {
      const x = i * .34, z = j * .34
      const r = radius(x, z)
      if (r > .978 + random() * .05) continue
      const soil = .65 + random() * .54
      const depth = 1.13 + 3.8 * (1 - r) ** 1.35 + random() * .46
      const grass = .15 + random() * .14
      const bank = Math.abs(x) < .8 && z >= 2.38
      const top = bank ? -.12 : random() * .008
      box(x, top - grass / 2, z, .341, grass, .341, bank ? '#83736a' : pick(lawn))
      box(x, top - (grass + soil) / 2, z, .342, soil - grass, .342, pick(rock))
      box(x, top - (soil + depth) / 2, z, .341, depth - soil, .341, pick(shale))
      if (r > .89 && detail() < .23 && !bank) {
        const ore = detail() < .4 ? '#d18762' : '#713e56'
        for (let k = 0; k < 3; k++)
          box(x * 1.044, -.85 - detail() * .48, z * 1.044, .13, .12 + detail() * .22, .14, ore)
      }
      if (r > .91 && random() < .21 && !bank) {
        box(x * 1.036, -.64, z * 1.036, .27, random() * .83 + .28, .27, pick(rock))
        if (random() < .35) ivy(x * 1.069, 0, z * 1.069, 5 + random() * 8)
      }
      if (r > .56 && !bank && random() < .14 && (z < 0 || Math.abs(x) > 1.16)) {
        for (let blade = 0; blade < 4; blade++) {
          box(x + random() * .19, .04, z + random() * .12, .038, .06 + random() * .15, .044, moss(), random() - .5)
        }
        if (detail() < .42) {
          const flower = detail() > .5 ? '#ff84a3' : '#fff6bb'
          box(x, .15, z, .15, .058, .065, flower)
          box(x, .15, z, .065, .058, .15, flower)
          box(x, .18, z, .06, .045, .06, '#ffa720')
        }
      }
    }
  }

  // Marble plinth, flagstones, side rails and stairs.
  for (let i = 0; i < 3; i++) {
    for (let j = -3; j <= 3; j++) {
      slab(j * .552, .14 + i * .28, -.75, .55, .278, 3.18, pick(['#c3b7a5', '#c8bba7', '#cec3b4']))
    }
  }
  for (let i = -2; i <= 2; i++) {
    ivy(i * .77, 1.03, -2.47, 3 + random() * 6)
    slab(i * .67, .17, -2.52, .67, .34, .38, stone())
  }
  for (let x = -2; x <= 2; x++) {
    for (let z = -2; z <= 2; z++) {
      slab(x * .82, .9, -.75 + z * .69, .817, .22, .687, stone())
    }
  }
  for (let i = 0; i < 6; i++) {
    const y = (6 - i) * .165, z = 1.08 + i * .255
    trim(0, y - .064, z + .133, 1.53, .026, .025)
    slab(0, y / 2, z, 1.56, y, .26, stone())
    slab(0, y - .018, z + .02, 1.57, .048, .28, '#fffbf1')
    for (const side of [-1, 1]) {
      slab(side * .924, y / 2 + .09, z, .27, y + .18, .26, stone())
      if (random() < .32) ivy(side * 1.06, y + .15, z, 3)
    }
  }

  for (const side of [-1, 1]) {
    for (const z of [-2.02, -.75, .52]) {
      const x = side * 1.5
      for (const y of [1.32, 3.42]) {
        trim(x, y, z, .49, .076, .49)
        trim(x, y + (y < 2 ? .105 : -.105), z, .45, .029, .45)
      }
      trim(x, 3.59, z, .61, .067, .61)
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        trim(x + .254 * a, 3.62, z + .254 * b, .136, .136, .136, Math.PI / 4)
      }
      slab(x, 1.1, z, .65, .22, .65, stone())
      slab(x, 1.26, z, .52, .12, .52, stone())
      slab(x, 2.4, z, .395, 2.22, .395, stone())
      for (const s of [-1, 1]) {
        slab(x + s * .18, 2.4, z, .072, 2.2, .31, stone())
        slab(x, 2.4, z + s * .18, .31, 2.2, .072, stone())
      }
      slab(x, 3.51, z, .51, .15, .51, stone())
      slab(x, 3.64, z, .66, .14, .66, stone())
      slab(x, 3.76, z, .78, .11, .78, stone())
      ivy(x + side * .29, 3.68, z + .08, 5 + random() * 16)
      ivy(x - side * .24, 3.65, z, 3 + random() * 9)
      ivy(side * 2.02, 1, z, 4 + random() * 5)
    }
    ivy(side * 1.33, .93, 1, 7)
    // Broken pillars and loose blocks in the garden.
    const x = 2.94 * side, z = side === 1 ? 1.52 : 2.04
    slab(x, .09, z, .75, .19, .71, '#aca18c')
    for (const dx of [-.1, .1]) {
      for (const dz of [-.1, .1]) {
        const h = .47 + random() * .7
        slab(x + dx, .17 + h / 2, z + dz, .2, h, .2, stone())
      }
    }
    for (let i = 0; i < 9; i++) {
      const size = .09 + random() * .18
      box(x + random() - .5, .09, z + random() - .5, size, size, size, pick([stone(), moss(), '#69545a']))
    }
    for (let i = 0; i < 6; i++) {
      slab(side * (.83 + random() * .18), 0, 2.56 + .23 * i, .22, .18 + random() * .1, .24, stone())
    }
  }

  // Stepped gables, raised tile edges and patches of moss on the roof.
  slab(0, 3.93, -.75, 4.34, .28, 3.7, stone())
  slab(0, 3.8, -.75, 4.15, .1, 3.56, '#ded0b8')
  for (let step = 0; step < 10; step++) {
    const w = 2.05 - step * .2, y = 4.1 + step * .105
    slab(0, y, -.75, w * 2, .11, 3.35, '#ded4cd')
    for (const side of [-1, 1]) {
      for (let tile = 0; tile < 7; tile++) {
        const z = -2.28 + tile * .51
        slab(side * (w - .09), y + .035, z, .204, .166, .508, stone())
        if (tile !== 0 && tile !== 6 && random() < .41) {
          for (let k = 0; k < 4; k++) {
            box(side * (w - .09) + (random() - .5) * .15, y + .12, z + k * .117 - .21, .16, .08 + random() * .16, .15, moss())
          }
        }
      }
      for (const z of [1, -2.5]) slab(side * (w - .11), y + .04, z, .23, .16, .22, '#fff6e9')
    }
  }
  for (const side of [-1, 1]) {
    ivy(side * 2.16, 4.1, -.85, 9)
    ivy(side * 2.15, 4.1, -.64, 4)
  }

  // Gilded cornice, Doric frieze and paired laurel branches around the lambda.
  for (const y of [3.808, 4.055]) trim(0, y, -.75, 4.38, .052, 3.75)
  trim(0, .95, -.75, 4.11, .046, 3.47)
  for (const side of [-1, 1]) {
    for (let i = -7; i <= 7; i++) {
      trim(i * .28, 3.93, -.75 + side * 1.86, .073, .14, .03)
      trim(side * 2.18, 3.93, -.75 + i * .24, .03, .14, .073)
    }
    for (const z of [.948, -2.448]) {
      trim(.117 * side, 4.46, z, .079, .56, .09, side * .44)
      for (let k = 0; k < 5; k++) {
        trim(side * (.38 + k * .132), 4.23 + k * .047, z, .077, .16, .064, -.7 * side)
      }
    }
  }
  // Crystal socket
  slab(0, 1.085, .1, .94, .15, .93, stone())
  trim(0, 1.18, .1, .8, .055, .8)
  slab(0, 1.248, .1, .67, .09, .67, stone())

  function crown(x: number, y: number, z: number, size: number) {
    const leaves = ['#fb8fb3', '#ffabca', '#e5749f', '#ee729e', '#f99ebe']
    const underside = ['#b64870', '#873652', '#c2577c', '#a54368']
    for (let i = -4; i <= 4; i++) {
      for (let j = -4; j <= 4; j++) {
        const r = Math.hypot(i, j) / 4.4
        if (r > .91 + random() * .16) continue
        const h = Math.round(4 * (1 - r * r)) + 1
        const dx = x + i * size, dz = z + j * size
        const drop = (.1 + random() * 1.7) * size
        box(dx, y + (h - 1) * size / 2, dz, size * 1.01, (h + 1) * size, size * 1.01, r < .54 ? pick(['#ffbad1', '#ffdaec', '#ff99bb']) : pick(leaves))
        box(dx, y - size - drop / 2, dz, size, drop, size, pick(underside))
      }
    }
  }
  function tree(x: number, z: number, h: number, side: number) {
    box(x, h / 2, z, .32, h, .37, bark())
    for (let i = -1; i <= 1; i++) {
      box(x + i * .19, .17, z, .26, .36, .57, bark())
      box(x + i * .11, h * .46, z + .2, .113, h * .9, .09, bark())
    }
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4
      const r = .26 + random() * .29
      box(x + Math.sin(a) * r, .067, z + Math.cos(a) * r, .15, .1 + random() * .14, .16, moss())
    }
    for (const s of [-1, 1]) {
      const y = h * (s === 1 ? .5 : .68)
      for (let i = 1; i <= 4; i++) {
        box(x + i * .217 * s * side, y + .119 * i, z + i * .14 * s, .28, .28, .27, bark())
      }
      crown(x + s * side * .87, y + .64, z + .56 * s, s === 1 ? .093 : .11)
    }
    crown(x, h, z, .177)
  }
  tree(-3.28, -.15, 2.16, -1)
  tree(3.49, -1.47, 2.69, 1)
  tree(-2.72, -2.42, 1.66, 1)

  for (const [x, y, z] of lanterns) {
    box(x, .18, z, .065, .36, .065, '#5f3931')
    box(x, y - .1, z, .16, .07, .16, '#956531')
  }
  return { blocks, marble, gold }
}

export function buildShards() {
  const random = randomSequence(24)
  const blocks: Block[] = []
  for (let i = 0; i < 14; i++) {
    if (i === 0) continue // Leave the waterfall clear.
    const a = i * Math.PI * 2 / 14
    const x = Math.sin(a) * 5.3, y = -1.32 - random() * 1.9, z = Math.cos(a) * 4.66
    const size = .16 + random() * .38
    blocks.push([x, y, z, size, size, size, i % 3 ? '#aa8b7d' : '#dbbd96'])
    for (let j = 0; j < 5; j++) {
      blocks.push([x + (random() - .5) * size, y + (random() - .5) * size, z + (random() - .5) * size,
        size * .5, size * .57, size * .49, j % 2 ? '#846254' : '#ecceac'])
    }
  }
  return blocks
}
