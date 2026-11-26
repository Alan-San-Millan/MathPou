import { useEffect, useMemo, useRef, useState } from 'react'
import p5 from 'p5'
import { Tex } from '../../shared/math/Tex'

import './examples.css'

// Cada ejemplo se grafica evaluando directamente su propia fórmula (serie truncada a N términos).
// Periodo fijo T = 2, así que ω₀ = π; en el tren de pulsos τ = T/4.
const PERIOD = 2
const W0 = (2 * Math.PI) / PERIOD
const TAU = PERIOD / 4
const MAX_TERMS = 50
const DEFAULT_TERMS = 50
const SAMPLES = 800

type Example = {
  id: string
  title: string
  tex: string
  note?: string
  // Valor de la serie en t con amplitud A y N términos de la sumatoria.
  evaluate: (t: number, A: number, N: number) => number
}

const EXAMPLES: Example[] = [
  {
    id: '1',
    title: '1. Onda Cuadrada',
    tex: 'f(t)=\\frac{4A}{\\pi}\\sum_{n=1}^{\\infty}\\frac{1}{2n-1}\\sin\\left((2n-1)\\omega_0t\\right)',
    evaluate: (t, A, N) => {
      let sum = 0
      for (let n = 1; n <= N; n++) sum += Math.sin((2 * n - 1) * W0 * t) / (2 * n - 1)
      return ((4 * A) / Math.PI) * sum
    },
  },
  {
    id: '2',
    title: '2. Tren de Pulsos Rectangulares',
    tex: 'f(t)=\\frac{A\\tau}{T}+\\frac{2A}{\\pi}\\sum_{n=1}^{\\infty}\\frac{1}{n}\\sin\\left(\\frac{n\\pi\\tau}{T}\\right)\\cos(n\\omega_0t)',
    note: 'Pulso de ancho τ = T/4 centrado en t = 0.',
    evaluate: (t, A, N) => {
      let sum = 0
      for (let n = 1; n <= N; n++) sum += (Math.sin((n * Math.PI * TAU) / PERIOD) / n) * Math.cos(n * W0 * t)
      return (A * TAU) / PERIOD + ((2 * A) / Math.PI) * sum
    },
  },
  {
    id: '3',
    title: '3. Onda Diente de Sierra',
    tex: 'f(t)=\\frac{A}{2}-\\frac{A}{\\pi}\\sum_{n=1}^{\\infty}\\frac{1}{n}\\sin(n\\omega_0t)',
    evaluate: (t, A, N) => {
      let sum = 0
      for (let n = 1; n <= N; n++) sum += Math.sin(n * W0 * t) / n
      return A / 2 - (A / Math.PI) * sum
    },
  },
  {
    id: '4',
    title: '4. Onda Triangular',
    tex: 'f(t)=\\frac{A}{2}-\\frac{4A}{\\pi^2}\\sum_{n=1}^{\\infty}\\frac{1}{(2n-1)^2}\\cos\\left((2n-1)\\omega_0t\\right)',
    evaluate: (t, A, N) => {
      let sum = 0
      for (let n = 1; n <= N; n++) sum += Math.cos((2 * n - 1) * W0 * t) / (2 * n - 1) ** 2
      return A / 2 - ((4 * A) / Math.PI ** 2) * sum
    },
  },
  {
    id: '5',
    title: '5. Seno Rectificado de Media Onda',
    tex: 'f(t)=\\frac{A}{\\pi}+\\frac{A}{2}\\sin(\\omega_0t)-\\frac{2A}{\\pi}\\sum_{n=1}^{\\infty}\\frac{1}{4n^2-1}\\cos(2n\\omega_0t)',
    note: 'Con N = 0 quedan solo los términos fuera de la sumatoria.',
    evaluate: (t, A, N) => {
      let sum = 0
      for (let n = 1; n <= N; n++) sum += Math.cos(2 * n * W0 * t) / (4 * n * n - 1)
      return A / Math.PI + (A / 2) * Math.sin(W0 * t) - ((2 * A) / Math.PI) * sum
    },
  },
  {
    id: '6',
    title: '6. Seno Rectificado de Onda Completa',
    tex: 'f(t)=\\frac{2A}{\\pi}-\\frac{4A}{\\pi}\\sum_{n=1}^{\\infty}\\frac{1}{4n^2-1}\\cos(n\\omega_0t)',
    evaluate: (t, A, N) => {
      let sum = 0
      for (let n = 1; n <= N; n++) sum += Math.cos(n * W0 * t) / (4 * n * n - 1)
      return (2 * A) / Math.PI - ((4 * A) / Math.PI) * sum
    },
  },
]

type Series = { time: number[]; signal: number[] }

function sample(example: Example, A: number, N: number): Series {
  const time: number[] = []
  const signal: number[] = []
  const end = 2 * PERIOD
  for (let i = 0; i <= SAMPLES; i++) {
    const t = (end * i) / SAMPLES
    time.push(t)
    signal.push(example.evaluate(t, A, N))
  }
  return { time, signal }
}

// Escala vertical fija por (ejemplo, A): se toma de la serie con el máximo de términos para que no salte al mover N.
function boundsFor(example: Example, A: number) {
  const { signal } = sample(example, A, MAX_TERMS)
  let minY = Math.min(0, ...signal)
  let maxY = Math.max(0, ...signal)
  if (Math.abs(maxY - minY) < 1e-9) {
    minY -= 1
    maxY += 1
  }
  const pad = (maxY - minY) * 0.12
  return { minY: minY - pad, maxY: maxY + pad }
}

function niceStep(range: number, maxTicks: number) {
  const raw = range / maxTicks
  const power = 10 ** Math.floor(Math.log10(raw))
  for (const factor of [1, 2, 5, 10]) if (factor * power >= raw) return factor * power
  return 10 * power
}

function ExamplePlot({ series, bounds }: { series: Series; bounds: { minY: number; maxY: number } }) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const dataRef = useRef({ series, bounds })
  const instanceRef = useRef<InstanceType<typeof p5> | null>(null)
  dataRef.current = { series, bounds }

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    const size = () => {
      const width = Math.max(240, Math.floor(host.clientWidth || 320))
      return { width, height: Math.max(190, Math.round(width * 0.62)) }
    }
    const sketch = (p: InstanceType<typeof p5>) => {
      p.setup = () => {
        const { width, height } = size()
        p.createCanvas(width, height).parent(host)
        p.noLoop()
      }
      p.windowResized = () => {
        const { width, height } = size()
        p.resizeCanvas(width, height)
      }
      p.draw = () => {
        const { series: data, bounds: { minY, maxY } } = dataRef.current
        p.background(255)
        const left = 46
        const right = p.width - 14
        const top = 14
        const bottom = p.height - 36
        const minX = 0
        const maxX = 2 * PERIOD
        const mapX = (v: number) => p.map(v, minX, maxX, left, right)
        const mapY = (v: number) => p.map(v, minY, maxY, bottom, top)

        p.textSize(11)
        const yStep = niceStep(maxY - minY, 5)
        for (let v = Math.ceil(minY / yStep) * yStep; v <= maxY; v += yStep) {
          const y = mapY(v)
          p.stroke(236)
          p.strokeWeight(1)
          p.line(left, y, right, y)
          p.noStroke()
          p.fill(60)
          p.textAlign(p.RIGHT, p.CENTER)
          p.text(String(Number(v.toFixed(2))), left - 6, y)
        }
        p.textAlign(p.CENTER, p.TOP)
        for (let v = 0; v <= maxX + 1e-9; v += PERIOD / 2) {
          const x = mapX(v)
          p.stroke('#0c2740')
          p.strokeWeight(1)
          p.line(x, bottom, x, bottom + 4)
          p.noStroke()
          p.fill(60)
          p.text(String(v), x, bottom + 7)
        }
        p.stroke('#0c2740')
        p.strokeWeight(1.5)
        p.line(left, mapY(0), right, mapY(0))
        p.line(left, top, left, bottom)
        p.noStroke()
        p.fill(60)
        p.textAlign(p.CENTER, p.BOTTOM)
        p.text('t', (left + right) / 2, p.height - 2)

        p.stroke('#0f766e')
        p.strokeWeight(2)
        p.noFill()
        p.beginShape()
        for (let i = 0; i < data.time.length; i++) p.vertex(mapX(data.time[i]), mapY(data.signal[i]))
        p.endShape()
      }
    }
    instanceRef.current = new p5(sketch, host)
    return () => {
      instanceRef.current?.remove()
      instanceRef.current = null
    }
  }, [])

  useEffect(() => {
    instanceRef.current?.redraw()
  }, [series, bounds])

  return <div className="example-plot-host" ref={hostRef} />
}

function ExampleCard({ example }: { example: Example }) {
  const [amplitude, setAmplitude] = useState('1')
  const [terms, setTerms] = useState(DEFAULT_TERMS)
  const A = Number.isFinite(Number(amplitude)) && amplitude.trim() !== '' ? Number(amplitude) : 1
  const series = useMemo(() => sample(example, A, terms), [example, A, terms])
  const bounds = useMemo(() => boundsFor(example, A), [example, A])

  return (
    <article className="card mp-lift">
      <div className="card-header">
        <span>{example.title}</span>
      </div>
      <div className="card-body">
        <div className="formula">
          <Tex tex={example.tex} block />
        </div>
        {example.note ? <p className="example-note">{example.note}</p> : null}
        <div className="example-controls">
          <label htmlFor={`amp-${example.id}`}>
            A =
            <input
              id={`amp-${example.id}`}
              type="number"
              step="0.1"
              value={amplitude}
              onChange={(e) => setAmplitude(e.target.value)}
            />
          </label>
          <label htmlFor={`terms-${example.id}`} className="example-terms">
            <span>
              Términos N = <strong>{terms}</strong>
            </span>
            <input
              id={`terms-${example.id}`}
              type="range"
              min={0}
              max={MAX_TERMS}
              step={1}
              value={terms}
              onChange={(e) => setTerms(Number(e.target.value))}
            />
          </label>
        </div>
        <div className="featured-image">
          <ExamplePlot series={series} bounds={bounds} />
        </div>
      </div>
    </article>
  )
}

export function ExamplesPage() {
  return (
    <div className="examples-page mp-enter">
      <div className="scroll-container">
        <header className="lab-page-header">
          <p className="mp-eyebrow">
            <i className="uil uil-books" aria-hidden="true" /> Galería
          </p>
          <h1>Ejemplos de series típicas</h1>
          <p className="examples-lede">
            Cada gráfica evalúa su propia fórmula sumando los primeros N términos (de 0 a {MAX_TERMS}). Cambia la
            amplitud A y mueve N para ver cómo la serie se acerca a la forma ideal. Periodo T = {PERIOD} (ω₀ = π).
          </p>
        </header>
        <div className="row mp-stagger">
          {EXAMPLES.map((example) => (
            <ExampleCard example={example} key={example.id} />
          ))}
        </div>
      </div>
    </div>
  )
}
