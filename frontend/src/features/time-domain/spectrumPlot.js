import p5 from 'p5'

export const AMPLITUDE_COLOR = '#111111'
export const PHASE_COLOR = '#d00000'

function plotSize(container) {
  const width = Math.max(280, Math.floor(container.clientWidth || 800))
  const height = Math.max(220, Math.round(width * 0.4))
  return { width, height }
}

// Paso "bonito" (1, 2, 5, 10, 20, 50…) para que las marcas del eje n no se encimen.
// minStep = 1 para el eje n (solo enteros); en el eje de amplitud puede ser decimal.
function niceStep(range, maxTicks, minStep = 0) {
  const raw = Math.max(minStep, range / maxTicks) || 1
  const power = 10 ** Math.floor(Math.log10(raw))
  for (const factor of [1, 2, 5, 10]) {
    if (factor * power >= raw) return factor * power
  }
  return 10 * power
}

function formatTick(value) {
  return String(Number(value.toFixed(3)))
}

const PHASE_TICKS = [
  { value: -Math.PI, label: '−π' },
  { value: -Math.PI / 2, label: '−π/2' },
  { value: 0, label: '0' },
  { value: Math.PI / 2, label: 'π/2' },
  { value: Math.PI, label: 'π' },
]

// Espectro discreto estilo stem() de MATLAB: una línea vertical punteada desde 0 hasta el valor y un punto.
// getData() → { n: number[], values: number[] } o null. kind: 'amplitude' | 'phase'.
export function attachSpectrumPlot(container, getData, kind) {
  const color = kind === 'phase' ? PHASE_COLOR : AMPLITUDE_COLOR
  const yLabel = kind === 'phase' ? 'Fase φₙ (rad)' : 'Amplitud Aₙ'

  const sketch = (p) => {
    p.setup = () => {
      const { width, height } = plotSize(container)
      p.createCanvas(width, height).parent(container)
      p.noLoop()
    }

    p.windowResized = () => {
      const { width, height } = plotSize(container)
      p.resizeCanvas(width, height)
    }

    p.draw = () => {
      p.background(255)
      const data = getData()
      if (!data || !data.n.length) {
        p.textSize(16)
        p.textAlign(p.CENTER, p.CENTER)
        p.fill(108, 117, 125)
        p.noStroke()
        p.text('El espectro se generará aquí después de ingresar los datos', p.width / 2, p.height / 2)
        return
      }

      const { n, values } = data
      const left = 70
      const right = p.width - 30
      const top = 25
      const bottom = p.height - 50

      const minN = n[0]
      const maxN = n[n.length - 1]
      // Medio armónico de aire a cada lado para que los extremos no queden pegados a los ejes.
      const minX = minN - 0.5
      const maxX = maxN + 0.5

      let minY
      let maxY
      let yTicks
      if (kind === 'phase') {
        minY = -Math.PI * 1.1
        maxY = Math.PI * 1.1
        yTicks = PHASE_TICKS
      } else {
        const peak = Math.max(...values, 0)
        minY = 0
        maxY = peak > 0 ? peak * 1.15 : 1
        const step = niceStep(maxY, 5)
        yTicks = []
        for (let v = 0; v <= maxY + 1e-12; v += step) yTicks.push({ value: v, label: formatTick(v) })
      }

      const mapX = (v) => p.map(v, minX, maxX, left, right)
      const mapY = (v) => p.map(v, minY, maxY, bottom, top)
      const zeroY = mapY(0)

      p.textSize(12)
      for (const tick of yTicks) {
        const y = mapY(tick.value)
        p.stroke(235)
        p.strokeWeight(1)
        p.line(left, y, right, y)
        p.stroke('#000')
        p.line(left - 5, y, left, y)
        p.noStroke()
        p.fill('#000')
        p.textAlign(p.RIGHT, p.CENTER)
        p.text(tick.label, left - 8, y)
      }

      const xStep = niceStep(maxN - minN + 1, Math.max(4, Math.floor((right - left) / 45)), 1)
      p.textAlign(p.CENTER, p.TOP)
      for (let v = Math.ceil(minN / xStep) * xStep; v <= maxN; v += xStep) {
        const x = mapX(v)
        p.stroke('#000')
        p.strokeWeight(1)
        p.line(x, bottom, x, bottom + 5)
        p.noStroke()
        p.fill('#000')
        p.text(String(v), x, bottom + 8)
      }

      p.stroke('#000')
      p.strokeWeight(2)
      p.line(left, bottom, right, bottom)
      p.line(left, top, left, bottom)
      if (kind === 'phase') {
        p.strokeWeight(1)
        p.line(left, zeroY, right, zeroY)
      }

      // Con muchos armónicos los puntos se encogen para que el espectro no se vuelva una mancha.
      const spacing = (right - left) / Math.max(1, maxN - minN + 1)
      const dot = Math.max(2, Math.min(8, spacing * 0.6))
      const ctx = p.drawingContext
      for (let i = 0; i < n.length; i++) {
        const x = mapX(n[i])
        const y = mapY(values[i])
        p.stroke(color)
        p.strokeWeight(spacing > 6 ? 2 : 1)
        ctx.setLineDash(spacing > 6 ? [3, 3] : [])
        p.line(x, zeroY, x, y)
        ctx.setLineDash([])
        p.noStroke()
        p.fill(color)
        p.circle(x, y, dot)
      }

      p.noStroke()
      p.fill('#000')
      p.textSize(14)
      p.textAlign(p.CENTER, p.CENTER)
      p.text('Armónico n', (left + right) / 2, p.height - 12)
      p.push()
      p.translate(16, (top + bottom) / 2)
      p.rotate(-p.HALF_PI)
      p.text(yLabel, 0, 0)
      p.pop()
    }
  }

  const instance = new p5(sketch, container)
  return {
    redraw: () => instance.redraw(),
    remove: () => instance.remove(),
  }
}
