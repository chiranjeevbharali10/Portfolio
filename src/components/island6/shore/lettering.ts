export const roles = ['coder', 'designer', 'engineer', 'creator']

// Lowercase strokes on a five-column grid. The five middle rows carry the
// x-height, with room for ascenders above and the tail of 'g' below.
const strokes: Record<string, string[]> = {
  a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####'],
  c: ['.....', '.....', '.###.', '#...#', '#....', '#...#', '.###.'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.'],
  g: ['.....', '.....', '.####', '#...#', '#...#', '#...#', '.####', '....#', '.###.'],
  i: ['..#..', '.....', '.##..', '..#..', '..#..', '..#..', '.###.'],
  n: ['.....', '.....', '#.##.', '##..#', '#...#', '#...#', '#...#'],
  o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  r: ['.....', '.....', '#.##.', '##..#', '#....', '#....', '#....'],
  s: ['.....', '.....', '.####', '#....', '.###.', '....#', '####.'],
  t: ['.....', '..#..', '#####', '..#..', '..#..', '..#..', '...##'],
}

// Measure the distance to the strokes once per resize. This lets the water
// remain visible between letters without competing with their small details.
export function makeLettering(cols: number, rows: number, cellWidth: number, cellHeight: number, size: number) {
  return roles.map(word => {
    const dots: { x: number, y: number, phase: number }[] = []
    const shade = new Float32Array(cols * rows)
    const width = word.length * 6 - 1
    const height = word.includes('g') ? 9 : 7

    function addDot(x: number, y: number) {
      const centerX = (x + .5) * size / cellWidth + cols / 2
      const centerY = (y + .5) * size / cellHeight + rows / 2
      const radius = 8 * size
      const bottom = Math.min(rows, centerY + radius / cellHeight)
      const right = Math.min(cols, centerX + radius / cellWidth)
      for (let row = Math.max(0, Math.floor(centerY - radius / cellHeight)); row < bottom; row++) {
        for (let col = Math.max(0, Math.floor(centerX - radius / cellWidth)); col < right; col++) {
          const dx = (col + .5 - centerX) * cellWidth / radius
          const dy = (row + .5 - centerY) * cellHeight / radius
          const i = row * cols + col
          shade[i] = Math.max(shade[i], .97 * Math.max(0, 1 - dx * dx - dy * dy) ** 2)
        }
      }
      dots.push({ x, y, phase: 1.9 * x + 7.3 * y })
    }

    for (let n = 0; n < word.length; n++) {
      const lines = strokes[word[n]]
      for (let y = 0; y < lines.length; y++) {
        for (let x = 0; x < 5; x++) {
          if (lines[y][x] === '#') addDot(n * 6 + x - width / 2, y - height / 2)
        }
      }
    }
    return { shade, dots, width, height }
  })
}
