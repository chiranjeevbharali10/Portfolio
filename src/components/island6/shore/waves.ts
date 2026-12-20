// Browser version of waves.py. s runs along the shore, d points inland.
// Each cell stores an ASCII character code followed by its red, green and blue ink.
import { randomSequence } from '../model'

const { abs, cos, exp, floor, max, min, sin } = Math
const period = 14
const frequency = 2 * Math.PI / period
const swells = [
  { start: -.84, span: 3.02, retreat: 3.42, height: 19, speed: 16 },
  { start: 5.62, span: 3.13, retreat: 4.15, height: 64, speed: 19 },
]

const cycle = (t: number) => t - floor(t / period) * period
const clamp = (x: number) => min(1, max(0, x))
const smooth = (x: number) => x * x * (3 - 2 * x)
const step = (a: number, b: number, x: number) => smooth(clamp((x - a) / (b - a)))
const bell = (x: number) => exp(-x * x)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const pick = (text: string, value: number) =>
  text.charCodeAt(min(text.length - 1, floor(max(0, value) * text.length)))

const random = randomSequence(218493)
const field = Float32Array.from({ length: 256 * 256 }, () => 2 * random() - 1)

function noise(x: number, y: number) {
  const i = floor(x), j = floor(y)
  const a = smooth(x - i), b = smooth(y - j)
  const x0 = i & 255, x1 = (i + 1) & 255
  const y0 = (j & 255) * 256, y1 = ((j + 1) & 255) * 256
  return mix(mix(field[y0 + x0], field[y0 + x1], a), mix(field[y1 + x0], field[y1 + x1], a), b)
}

// Nearby cells share samples of the moving waterline, including the two
// lines of white water that build offshore before each wave breaks.
function profile(s: number) {
  return {
    s,
    bevel: 3.8 * sin(.083 * s + .6) + 2.7 * sin(.141 * s - 1.7) + 2.3 * noise(s / 14, 4.1),
    phase: .0049 * s + .16 * sin(s * .056 + 1.7) + .033 * sin(s * .3),
    coarse: noise(s / 6, 2.3),
    arrival: 5.68 + .0077 * abs(s + 13) + .062 * sin(s * .19),
    edge: 0, rush: 0, energy: 0, flash: 0, high: 0, low: 0,
    center: 0, rising: 0, wake: 0, bright: 0,
  }
}

type Profile = ReturnType<typeof profile>

function arc(s: number, theta: number) {
  return 2.5 * sin(.23 * s + 2 * theta) + 1.2 * sin(.59 * s - 4 * theta)
}

function updateShore(line: Profile, time: number, w: number) {
  const { s, phase, bevel, coarse, arrival } = line
  const t = time + phase
  const theta = frequency * t
  let reach = -17, rush = 0, glimmer = 0
  line.rising = line.wake = 0
  for (let j = 0; j < swells.length; j++) {
    const { start, span, retreat, height, speed } = swells[j]
    const age = cycle(t - start)
    const u = (age > 10 ? age - period : age) / span
    const v = (u - 1) * span / retreat
    const flow = step(-.25, .22, u)
    const up = 1 - max(0, 1 - u) ** 1.72
    reach = max(reach, -17 + height * flow * (up - step(0, 1.1, v)))
    rush = max(rush, flow * step(.23, -.12, v))

    const a = age > 6 ? age - period : age
    glimmer += step(-.34, .03, a - abs(s + 16) * .008) * step(2.44, .77, a)
    if (a > -5 && a < .76) {
      line.center = -17 + speed * a + bevel * .75 + 2.3 * sin(s * .15 - 3 * w + j) + 1.5 * coarse
      line.rising = step(-4.2, -1, a) * step(.76, -.04, a)
      line.wake = step(.08, -.2, a) * step(-5, -.5, a)
      line.bright = step(-1.15, -.84, a - abs(s + 16) * .007)
    }
  }

  const lip = noise(s * .83, 3 * sin(theta) + s * .09 + reach * .14)
  line.edge = reach + bevel + arc(s, theta) + 1.5 * lip + 1.6 * coarse
  line.rush = rush
  line.flash = step(-.08, .17, time - arrival) * step(2.37, .32, time - arrival)
  line.energy = (.26 + .74 * rush) * (.7 + .6 * glimmer) + .59 * line.flash
  const high = cycle(t - 7.29), low = cycle(t - 1.12)
  line.high = step(.2, 1.19, high) * step(8.4, 1, high)
  line.low = step(.05, .84, low) * step(5.6, 1, low)
}

function makeCell(index: number, line: Profile, d: number, rng: () => number) {
  const { s, bevel } = line
  const grain = rng(), glint = rng(), lit = rng(), frag = rng()
  const ripples = noise(.064 * s, .28 * d + .85 * sin(s * .093))
  const dune = noise(.046 * s, .075 * d) + .41 * ripples + .2 * noise(s * .15, d * .58)
  const fringe = step(80, 31, d + 4 * dune + 7 * grain) * step(114, 80, abs(s))
  const shine = .39 + .42 * grain + .18 * dune + .13 * lit
  const sand = grain > .93 ? pick('+:o*', lit) : pick(" ...'.,.:;+x", .08 + .65 * glint + .13 * dune)
  return {
    index, line, d, grain, glint, lit, frag,
    sand: rng() > fringe ? 32 : sand,
    light: fringe * shine * (.91 + .23 * bell((d - 19) / 23)),
    warmth: clamp(grain * .85 + .25 * dune),
    high: step(52, 41, d - bevel), low: step(7, -1, d - bevel),
    advect: step(-52, -7, d) * .74 + .12,
    shallow: step(-40, 8, d - bevel),
    offshore: step(122, 88, abs(s)),
  }
}

type Cell = ReturnType<typeof makeCell>

function paint(grid: Uint8ClampedArray, i: number, code: number, r: number, g: number, b: number) {
  grid[i] = code
  grid[i + 1] = r
  grid[i + 2] = g
  grid[i + 3] = b
}

function beach(grid: Uint8ClampedArray, cell: Cell, distance: number, w: number) {
  const { index, line, sand, d, warmth, grain } = cell
  if (sand === 32) return
  const wet = max(line.high * cell.high, line.low * cell.low, .8 * step(13, 0, distance))
  const gain = cell.light * (1 - .53 * wet)
  if (gain < .115) return
  const reflection = wet * (.6 + .37 * sin(line.s * .13 - d * .33 + 4 * w)) * step(29, 2, distance)
  paint(grid, index, sand,
    mix(129 + 126 * warmth, 189, wet * .49) * gain * 1.42 + (44 + 67 * grain) * reflection,
    mix(62 + 122 * warmth, 104, wet * .49) * gain * 1.42 + (95 + 131 * grain) * reflection,
    mix(34 + 56 * warmth, 61, wet * .49) * gain * 1.42 + (138 + 92 * grain) * reflection)
}

function sea(grid: Uint8ClampedArray, cell: Cell, z: number, w: number) {
  const { index, line, d, grain, glint, lit, frag } = cell
  const { s, coarse, edge, rush, energy, flash } = line

  // Warp the noise field with the incoming tide so that patterns travel with the water.
  const q = s + .85 * sin(.47 * d - 4 * w) + 1.93 * sin(d * .21 + 2 * w + s * .16)
  const v = d - cell.advect * edge + .065 * d * sin(s * .069 + 2 * w)
  const dx = noise(q * .124 + 1.12 * cos(2 * w), v * .103 + 1.07 * sin(2 * w))
  const dy = noise(q * .084 - 1.7 * sin(w), v * .137 + 1.2 * cos(w))
  const p = q + dx * 4, r = v + dy * 3.6
  const eddy = noise(.25 * p + sin(w), r * .27 - cos(2 * w))

  // Spray reaches past the leading edge. The receding tide leaves a thin bubbly film.
  if (z < 0) {
    const spray = step(0, -1, z) * step(-3.4 - 10 * energy, -.6, z) * (.14 + .38 * energy) * (.9 + .63 * eddy)
    if (frag < spray) {
      const intensity = step(-.01, .09, spray - frag)
      paint(grid, index, pick('.:+*o', grain),
        (37 + 194 * grain) * intensity, (141 + 114 * grain) * intensity, (187 + 66 * grain) * intensity)
      return
    }
    const film = step(.05, 1.8, -z) * step(13, 2, -z) * step(.5, .03, rush)
    const fleck = film * step(.8, 1, grain) * step(-.39, .69, dy + .35 * eddy)
    if (fleck > .18) {
      paint(grid, index, pick('.:o+', lit), 61 + 106 * fleck, 127 + 109 * fleck, 158 + 97 * fleck)
    } else {
      beach(grid, cell, -z, w)
    }
    return
  }

  const offshore = step(-84, -26, d + 7 * dx) * cell.offshore
  if (offshore < .07) return
  const fines = noise(p * .59 + cos(3 * w), r * .54 + sin(2 * w))
  const lace = abs(eddy + .24 * fines + .37 * dx)
  const net = step(.27, .015, lace)
  const swell = d + .9 * sin(s * .51 - 3 * w) + 2.4 * sin(.094 * s + 3 * w) + 1.08 * coarse
  const satin = noise(s / 8 + .64 * sin(3 * w), swell * .55 + 3 * cos(2 * w))
  const streak = sin(.81 * swell - 16 * w + 2.4 * satin)
  const ray = bell((s + 11 + 13 * sin(.068 * d + 2 * w)) / 23)
  const wave = step(.39, 1, streak) * step(.04, .86, satin + .53 * glint)
  const glints = step(.31, .96, cos(.36 * swell - 8 * w + dy + dx * .83)) * step(-.56, .76, dx + .43 * eddy)
  const water = (.16 + .26 * cell.shallow + .31 * (dy + .55) + .095 * fines
    + wave * (.59 + .48 * ray) + glints * (.49 + .38 * ray)) * (.89 + .21 * sin(.22 * swell - 6 * w + 1.1 * dx))

  const dz = line.center - d + eddy * 1.7 + fines * .7
  const trail = line.wake * (.45 * bell((dz + 3) / 7) + .31 * bell((dz + 19) / 3.7))
  const lip = line.rising * bell(dz / (1.8 + 3.2 * line.bright)) * (.39 + 1.12 * line.bright)
  const band = bell((z - 1.2) / 2.35)
  const bubbly = step(-.5, 2, z) * bell((z - 5) / (7 + 9 * rush + 5 * dy))
  const veil = bell((z - 11 - 4 * dx - 2 * dy) / (13 + 6 * rush))
  const pocket = step(.18, .73, lace - .28 * fines)
  const tidepool = step(-.72, .34, dy + .43 * dx + .13 * eddy)
  const cord = bell((z - 17 - 7 * dx - 3 * eddy) / (2 + 1.6 * dy))
  let white = band * (.71 + .43 * energy + .22 * grain) + bubbly * (.34 + .6 * energy) * (1 - .88 * pocket)
  white += veil * (.35 + .42 * energy) * (1.08 * net + .48 * eddy + .44 * dy)
  white += cord * tidepool * (.29 + .45 * rush) + lip + .22 * step(.86, 1.5, water)
  white *= min(1.44, max(.12, .76 + .52 * eddy + .33 * fines + .42 * net + .34 * glint))
  white = max(0, white + flash * bell((z - 6) / 11) * (.59 * net + .18 + .25 * eddy))
  const blue = (water + .86 * trail + bell((z - 5) / 19) * (.35 + .21 * energy) + lip * .31) * (1 - .57 * pocket * veil)
  const power = min(1.17, .78 * blue + white) * offshore
  if (power < .083) return

  let mark = pick("  .'.-~=:+ix", .03 + .56 * blue + .23 * lit)
  if (white > .87 && frag < .51) mark = pick('oO8@%#*', glint)
  else if (white > .21) mark = pick(' .:~+oxO08@', .07 + white * .61 + .24 * lit + .11 * fines)
  else if (white < .11 && streak > .37 && blue > .48) mark = pick('-=~', frag)
  const turquoise = step(.09, 1.2, .16 + .21 * dy + blue * .74)
  const teal = step(.1, .66, white + .29 * tidepool)
  const light = step(.14, .92, flash) * bell((z - 12) / 26) * .52
  const foam = step(.36, 1.04, white)
  paint(grid, index, mark,
    mix(mix(mix(20 - 6 * turquoise, 29, teal), 117, light), 240, foam) * power,
    mix(mix(mix(35 + 112 * turquoise, 231, teal), 236, light), 253, foam) * power,
    mix(mix(mix(102 + 115 * turquoise, 224, teal), 255, light), 255, foam) * power)
}

// A drop starts on the advancing lip. Its position and velocity at that moment
// repeat exactly each cycle, so only the ballistic part changes during playback.
function sprayDrops() {
  const rng = randomSequence(4973)
  return swells.flatMap(({ start, height, span }) => Array.from({ length: 940 }, () => {
    const s = rng() * 186 - 93
    const { bevel, coarse, phase } = profile(s)
    const emit = .24 + 1.96 * rng() ** 1.36
    const u = (emit + phase) / span
    const run = -17 + height * step(-.25, .22, u) * (1 - (1 - u) ** 1.72)
    const head = run + bevel + arc(s, (start + emit + phase) * frequency) + 1.6 * coarse
    const speed = height * 1.72 * (1 - u) ** .72 / span
    return {
      s, head, start: start + emit, life: .23 + .4 * rng(),
      kick: .8 * speed + 6 + 26 * rng(), cross: 22 * rng() - 11, spark: rng(),
    }
  }))
}

export function createWaves(cols: number, rows: number) {
  const rng = randomSequence(218493)
  // Keep the diagonal in view on landscape screens, without stretching the type.
  const aspect = cols / (rows * 1.5)
  const slope = min(.795 / .607, .98 / aspect)
  const along = 1 / Math.hypot(1, slope), across = along * slope
  const width = 220 * along, height = min(240, max(95, width / aspect))
  const shore = Array.from({ length: 244 * 8 + 1 }, (_, i) => profile(i / 8 - 122))
  const cells: Cell[] = []
  for (let row = 0; row < rows; row++) {
    const y = ((row + .5) / rows - .5) * height
    for (let col = 0; col < cols; col++) {
      const x = ((col + .5) / cols - .5) * width
      const s = along * x - across * y, d = across * x + along * y
      if (abs(s) > 122 || abs(d) > 91) continue
      cells.push(makeCell((row * cols + col) * 4, shore[Math.round((s + 122) * 8)], d, rng))
    }
  }
  const drops = sprayDrops()

  return (time: number, grid: Uint8ClampedArray) => {
    const t = cycle(time), w = t * frequency
    grid.fill(0)
    for (const line of shore) updateShore(line, t, w)
    for (const cell of cells) {
      const z = cell.line.edge - cell.d
      if (z < -max(13, 3.4 + 10 * cell.line.energy)) beach(grid, cell, -z, w)
      else sea(grid, cell, z, w)
    }
    for (const drop of drops) {
      const age = cycle(t - drop.start)
      if (age >= drop.life) continue
      const stretch = age / drop.life
      const d = drop.head + age * drop.kick * (1 - .36 * stretch)
      const s = drop.s + age * drop.cross
      const x = along * s + across * d
      const y = -across * s + along * d - 27 * age * (drop.life - age)
      const col = floor((x / width + .5) * cols), row = floor((y / height + .5) * rows)
      if (col < 0 || col >= cols || row < 0 || row >= rows) continue
      const i = (row * cols + col) * 4
      const gain = step(0, .14, stretch) * step(1, .46, stretch)
      const k = drop.spark
      if ((245 + 10 * k) * gain > max(33, grid[i + 2])) {
        paint(grid, i, pick('..:+*o', k), (121 + 124 * k) * gain, (219 + 36 * k) * gain, (245 + 10 * k) * gain)
      }
    }
  }
}
