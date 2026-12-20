import { makeLettering } from './lettering'
import { createWaves } from './waves'

type Surface = HTMLCanvasElement | OffscreenCanvas

function surface(width: number, height: number) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

// Rasterize the alphabet once, supersampled, then keep only the inked pixels.
// This avoids thousands of individual text and font operations on every frame.
function makeGlyphs(width: number, height: number, stride: number, forLettering = false) {
  const chars = forLettering ? 'ox+-' : ".,':;+-=~*ixoO08@%#"
  const scale = 4
  const w = width * scale, h = height * scale
  const sheet = surface(w * chars.length, h)
  const ctx = sheet.getContext('2d', { willReadFrequently: true })!
  ctx.font = `${w * 1.46}px Consolas, Menlo, "DejaVu Sans Mono", monospace`
  ctx.textAlign = 'center'
  ctx.lineWidth = forLettering ? w / 8 : w / 24
  ctx.lineJoin = 'round'
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i], x = w * (i + .5)
    const m = ctx.measureText(ch)
    const centered = forLettering || ".,'-~+=*".includes(ch)
    const y = centered ? (h + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 : h * .85
    ctx.strokeText(ch, x, y, w * .88)
    ctx.fillText(ch, x, y, w * .88)
  }
  const pixels = ctx.getImageData(0, 0, sheet.width, h).data
  const glyphs = []
  for (let i = 0; i < chars.length; i++) {
    const offsets = [], alpha = []
    let coverage = 0
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let ink = 0
        for (let sy = 0; sy < scale; sy++) {
          const start = (y * scale + sy) * sheet.width + i * w + x * scale
          for (let sx = 0; sx < scale; sx++) ink += pixels[(start + sx) * 4 + 3]
        }
        if (!ink) continue
        const opacity = (ink / (scale * scale * 255)) ** .7
        coverage += opacity
        offsets.push((y * stride + x) * 4)
        alpha.push(opacity)
      }
    }
    glyphs[chars.charCodeAt(i)] = { offsets, alpha, coverage: coverage / (width * height) }
  }
  return glyphs
}

export type ShoreView = { width: number, height: number, dpr: number, reduced: boolean }

function makePainter(canvas: Surface, { width, height, dpr }: ShoreView) {
  // Keep characters on whole device pixels. Bound both the number of wave
  // samples (~21k) and the backing buffer (3.2 MP) on large/retina displays.
  const area = width * height
  const scale = Math.min(dpr, Math.sqrt(3_200_000 / area))
  const pitch = Math.max(4, Math.min(6, width / 128), Math.sqrt(area / (21_000 * 1.5)))
  const cellWidth = Math.max(4, Math.round(pitch * scale))
  const cellHeight = Math.round(cellWidth * 1.5)
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const cols = Math.max(1, Math.floor(canvas.width / cellWidth))
  const rows = Math.max(1, Math.floor(canvas.height / cellHeight))
  const left = Math.floor((canvas.width - cols * cellWidth) / 2)
  const top = Math.floor((canvas.height - rows * cellHeight) / 2)
  const ctx = canvas.getContext('2d', { alpha: false })!
  const waves = createWaves(cols, rows)
  const grid = new Uint8ClampedArray(cols * rows * 4)
  const glyphs = makeGlyphs(cellWidth, cellHeight, canvas.width)
  const dot = Math.max(2, Math.round(scale * Math.max(2.7, Math.min(5, width / 140, height / 100))))
  const small = makeGlyphs(dot, dot, canvas.width, true)
  const lettering = makeLettering(cols, rows, cellWidth, cellHeight, dot)
  const paper = ctx.createImageData(canvas.width, canvas.height)
  const black = new Uint32Array(paper.data.buffer)
  const midX = canvas.width / 2, midY = canvas.height / 2

  function stamp(glyph: typeof glyphs[number], x: number, y: number, r: number, g: number, b: number) {
    const { offsets, alpha } = glyph
    const start = (y * canvas.width + x) * 4
    for (let j = 0; j < offsets.length; j++) {
      const k = start + offsets[j]
      paper.data[k] = r * alpha[j]
      paper.data[k + 1] = g * alpha[j]
      paper.data[k + 2] = b * alpha[j]
    }
  }

  // The foam's glow is much softer than the type, so blur it at grid resolution.
  const light = surface(cols, rows).getContext('2d', { alpha: false })!
  const halo = surface(cols, rows).getContext('2d', { alpha: false })!
  const glow = light.createImageData(cols, rows)
  glow.data.fill(255)
  ctx.globalCompositeOperation = 'screen'
  halo.globalCompositeOperation = 'copy'
  halo.filter = 'blur(1.4px)'

  return (time: number) => {
    waves(time, grid)
    black.fill(0xff000000)
    const beat = (time - .3) / 3.5
    const word = lettering[Math.floor(beat) % lettering.length]
    const age = beat % 1
    const reveal = Math.min(1, age * 9, (1 - age) * 9)
    for (let i = 0; i < grid.length; i += 4) {
      const glyph = glyphs[grid[i]]
      if (!glyph) {
        glow.data[i] = glow.data[i + 1] = glow.data[i + 2] = 0
        continue
      }
      const x = left + ((i / 4) % cols) * cellWidth
      const y = top + Math.floor(i / 4 / cols) * cellHeight
      const ink = 1 - word.shade[i / 4] * reveal
      const r = grid[i + 1] * ink, g = grid[i + 2] * ink, b = grid[i + 3] * ink
      stamp(glyph, x, y, r, g, b)
      const { coverage } = glyph
      const strength = coverage * (.42 + .75 * coverage)
      glow.data[i] = r * strength
      glow.data[i + 1] = g * strength
      glow.data[i + 2] = b * strength
    }
    for (const { x, y, phase } of word.dots) {
      const flicker = Math.sin(phase + time * 1.6)
      const glyph = small[(flicker > .45 ? 'x' : flicker < -.94 ? '+' : 'o').charCodeAt(0)]
      const intensity = Math.min(1, Math.max(0, reveal * 2 - .5 + flicker * .5))
      const blue = .5 + .5 * Math.sin(x * .13 - time)
      const px = Math.round(midX + x * dot), py = Math.round(midY + y * dot)
      stamp(glyph, px, py,
        (255 - 83 * blue) * intensity, (246 + 9 * blue) * intensity, (208 + 47 * blue) * intensity)
      const k = (Math.floor((py - top) / cellHeight) * cols + Math.floor((px - left) / cellWidth)) * 4
      glow.data[k] += 15 * intensity
      glow.data[k + 1] += 23 * intensity
      glow.data[k + 2] += 24 * intensity
    }
    const cursor = reveal * (.5 + .5 * Math.sin(time * Math.PI * 2))
    for (let j = 1; j <= 3; j++) {
      stamp(small['-'.charCodeAt(0)], Math.round(midX + (word.width / 2 + j) * dot),
        Math.round(midY + (6 - word.height / 2) * dot), 118 * cursor, 222 * cursor, 235 * cursor)
    }
    ctx.putImageData(paper, 0, 0)
    light.putImageData(glow, 0, 0)
    halo.drawImage(light.canvas, 0, 0)
    ctx.drawImage(halo.canvas, left, top, cols * cellWidth, rows * cellHeight)
  }
}

export function createShore(canvas: Surface) {
  let frame = 0, last = 0, time = .8
  let view: ShoreView | null = null
  let paint: ReturnType<typeof makePainter>

  function animate(now: number) {
    frame = requestAnimationFrame(animate)
    if (last && now - last < 1000 / 60 - 1) return
    if (last) time += (now - last) / 1000
    last = now
    paint(time)
  }

  return (next: ShoreView | null) => {
    cancelAnimationFrame(frame)
    last = 0
    if (!next) return
    if (next.width !== view?.width || next.height !== view.height || next.dpr !== view.dpr) {
      paint = makePainter(canvas, next)
    }
    view = next
    if (next.reduced) paint(.8)
    else frame = requestAnimationFrame(animate)
  }
}
