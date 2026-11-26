// Coeficientes de Fourier de un tren de N pulsos escritos en forma simbólica (n queda como variable),
// con las mismas fórmulas que fourier.py / tren_n_pulsos.m:
//   a0 = (2/T) Σ Aₖ (tₖ − tₖ₋₁)
//   aₙ = (1/(nπ)) Σ Aₖ [sin(nω₀tₖ) − sin(nω₀tₖ₋₁)]
//   bₙ = −(1/(nπ)) Σ Aₖ [cos(nω₀tₖ) − cos(nω₀tₖ₋₁)]
// Como nω₀tₖ = (2tₖ/T)·nπ, cada ángulo se escribe como fracción de nπ. Para n entero se reduce módulo 2nπ:
// sin(0) = sin(nπ) = 0, cos(0) = 1, cos(nπ) = (−1)ⁿ, y se juntan los términos con el mismo ángulo.

type Fraction = { p: number; q: number }

const EPS = 1e-9
const MAX_DENOMINATOR = 1000

function gcd(a: number, b: number): number {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a || 1
}

// Fracción p/q exacta (hasta tolerancia) por fracciones continuas; null si no hay una con denominador chico.
function toFraction(x: number, maxDen = MAX_DENOMINATOR): Fraction | null {
  if (!Number.isFinite(x)) return null
  const sign = x < 0 ? -1 : 1
  let value = Math.abs(x)
  let [h0, h1, k0, k1] = [0, 1, 1, 0]
  for (let i = 0; i < 40; i++) {
    const a = Math.floor(value)
    ;[h0, h1] = [h1, a * h1 + h0]
    ;[k0, k1] = [k1, a * k1 + k0]
    if (k1 > maxDen) break
    if (Math.abs(h1 / k1 - Math.abs(x)) < EPS * Math.max(1, Math.abs(x))) {
      const g = gcd(h1, k1)
      return { p: (sign * h1) / g, q: k1 / g }
    }
    const rest = value - a
    if (rest < 1e-12) break
    value = 1 / rest
  }
  return null
}

function trimDecimal(x: number, digits = 4): string {
  const text = x.toFixed(digits).replace(/\.?0+$/, '')
  return text === '-0' ? '0' : text
}

// Número para mostrar: entero, fracción chica (\frac{3}{2}) o decimal.
export function numberLatex(x: number): string {
  if (Math.abs(x) < 1e-12) return '0'
  if (Math.abs(x - Math.round(x)) < EPS) return String(Math.round(x))
  const fraction = toFraction(x, 100)
  if (fraction) {
    const body = `\\frac{${Math.abs(fraction.p)}}{${fraction.q}}`
    return fraction.p < 0 ? `-${body}` : body
  }
  return trimDecimal(x)
}

// Igual que numberLatex pero entre paréntesis si es negativo, para usarlo como factor: (−1)(5−2).
function factorLatex(x: number): string {
  const text = numberLatex(x)
  return text.startsWith('-') ? `\\left(${text}\\right)` : text
}

// Ángulo θ·nπ (θ = 2t/T) en LaTeX: 0, nπ, 2nπ, \frac{4n\pi}{5}, -\frac{2n\pi}{3}… Si θ no es racional, decimal: 2.5133n.
function angleLatex(theta: number): string {
  const fraction = toFraction(theta)
  if (!fraction) return `${trimDecimal(theta * Math.PI)}n`
  const { p, q } = fraction
  if (p === 0) return '0'
  const sign = p < 0 ? '-' : ''
  const abs = Math.abs(p)
  if (q === 1) return `${sign}${abs === 1 ? '' : abs}n\\pi`
  return `${sign}\\frac{${abs === 1 ? '' : abs}n\\pi}{${q}}`
}

function trig(fn: 'sin' | 'cos', theta: number): string {
  const angle = angleLatex(theta)
  return angle === '0' ? `\\${fn} 0` : `\\${fn}\\left(${angle}\\right)`
}

// Reduce θ módulo 2 (un ángulo θ·nπ con n entero se repite cada 2nπ) y devuelve una clave estable.
function reduceTheta(theta: number): { theta: number; key: string } {
  let reduced = ((theta % 2) + 2) % 2
  if (Math.abs(reduced - 2) < EPS) reduced = 0
  const fraction = toFraction(reduced)
  if (fraction) return { theta: fraction.p / fraction.q, key: `${fraction.p}/${fraction.q}` }
  return { theta: reduced, key: reduced.toFixed(9) }
}

type Term = { coefficient: number; body: string }

// |c|/(nπ) sin fracciones anidadas: 3 → \frac{3}{n\pi}, 7/2 → \frac{7}{2n\pi}.
function overNPi(magnitude: number): string {
  const fraction = Math.abs(magnitude - Math.round(magnitude)) < EPS ? null : toFraction(magnitude, 100)
  if (fraction) return `\\frac{${fraction.p}}{${fraction.q}n\\pi}`
  return `\\frac{${numberLatex(magnitude)}}{n\\pi}`
}

// Escribe Σ cᵢ·bodyᵢ / (nπ). Si todos los |cᵢ| son iguales, saca ese factor: \frac{3}{n\pi}[1 - \cos(...)].
function formatOverNPi(terms: Term[]): string {
  const nonZero = terms.filter((term) => Math.abs(term.coefficient) > 1e-12)
  if (!nonZero.length) return '0'
  const magnitude = Math.abs(nonZero[0].coefficient)
  const shared = nonZero.every((term) => Math.abs(Math.abs(term.coefficient) - magnitude) < EPS * Math.max(1, magnitude))
  const allNegative = nonZero.every((term) => term.coefficient < 0)

  if (nonZero.length === 1) {
    const { coefficient, body } = nonZero[0]
    const sign = coefficient < 0 ? '-' : ''
    return `${sign}${overNPi(Math.abs(coefficient))}${body || ''}`
  }

  const factor = shared ? (allNegative ? -magnitude : magnitude) : 1
  const inner = nonZero
    .map((term, index) => {
      const value = term.coefficient / factor
      const abs = Math.abs(value)
      const sign = value < 0 ? '-' : index === 0 ? '' : '+'
      const showNumber = !term.body || Math.abs(abs - 1) > EPS
      return `${sign}${showNumber ? numberLatex(abs) : ''}${term.body}`
    })
    .join(' ')
  const prefix = factor < 0 ? '-' : ''
  return `${prefix}${overNPi(Math.abs(factor))}\\left[${inner}\\right]`
}

// Parte una lista de sumandos en renglones para que la sustitución no se salga de la pantalla.
function joinInRows(parts: string[], perRow: number): string {
  const rows: string[] = []
  for (let i = 0; i < parts.length; i += perRow) {
    const chunk = parts.slice(i, i + perRow).join(' + ')
    rows.push(i === 0 ? chunk : `+ ${chunk}`)
  }
  return rows.join(' \\\\ &\\qquad ')
}

export type SymbolicCoefficients = {
  T: string
  w0: string
  a0: { general: string; substituted: string; simplified: string }
  an: { general: string; substituted: string; simplified: string }
  bn: { general: string; substituted: string; simplified: string }
}

// matriz = [[0, t0], [A1, t1], …, [AN, tN]] (el mismo formato que se manda al API).
export function buildSymbolicCoefficients(matriz: number[][]): SymbolicCoefficients | null {
  if (matriz.length < 2) return null
  const times = matriz.map((row) => row[1])
  const amps = matriz.slice(1).map((row) => row[0])
  const T = times[times.length - 1] - times[0]
  if (!(T > 0)) return null
  const theta = times.map((t) => (2 * t) / T)
  const N = amps.length
  const perRow = 3

  // a0
  const a0Parts = amps.map((A, i) => `${factorLatex(A)}\\left(${numberLatex(times[i + 1])}-${factorLatex(times[i])}\\right)`)
  const products = amps.map((A, i) => A * (times[i + 1] - times[i]))
  const sum = products.reduce((acc, value) => acc + value, 0)
  const a0Value = (2 / T) * sum
  const productsLatex = products
    .map((value, index) => (index === 0 ? numberLatex(value) : value < 0 ? `- ${numberLatex(-value)}` : `+ ${numberLatex(value)}`))
    .join(' ')
  const a0Substituted =
    `a_0 &= \\frac{2}{${numberLatex(T)}}\\Big[${joinInRows(a0Parts, perRow)}\\Big]` +
    (N > 1 ? ` \\\\ &= \\frac{2}{${numberLatex(T)}}\\Big[${productsLatex}\\Big]` : '')

  // aₙ y bₙ comparten la acumulación por ángulo: +Aₖ en θₖ y −Aₖ en θₖ₋₁.
  const byAngle = new Map<string, { theta: number; coefficient: number }>()
  const add = (rawTheta: number, value: number) => {
    const { theta: reduced, key } = reduceTheta(rawTheta)
    const entry = byAngle.get(key) ?? { theta: reduced, coefficient: 0 }
    entry.coefficient += value
    byAngle.set(key, entry)
  }
  amps.forEach((A, i) => {
    add(theta[i + 1], A)
    add(theta[i], -A)
  })
  const angles = [...byAngle.values()].sort((x, y) => x.theta - y.theta)
  const isWhole = (value: number) => Math.abs(value) < EPS || Math.abs(value - 1) < EPS

  const anTerms: Term[] = angles
    .filter((angle) => !isWhole(angle.theta))
    .map((angle) => ({ coefficient: angle.coefficient, body: trig('sin', angle.theta) }))
  // bₙ lleva el signo menos de afuera; cos(0) = 1 y cos(nπ) = (−1)ⁿ.
  const bnTerms: Term[] = angles.map((angle) => {
    let body = trig('cos', angle.theta)
    if (Math.abs(angle.theta) < EPS) body = ''
    else if (Math.abs(angle.theta - 1) < EPS) body = '(-1)^{n}'
    return { coefficient: -angle.coefficient, body }
  })

  const anParts = amps.map((A, i) => `${factorLatex(A)}\\left(${trig('sin', theta[i + 1])}-${trig('sin', theta[i])}\\right)`)
  const bnParts = amps.map((A, i) => `${factorLatex(A)}\\left(${trig('cos', theta[i + 1])}-${trig('cos', theta[i])}\\right)`)

  return {
    T: numberLatex(T),
    w0: `\\frac{2\\pi}{${numberLatex(T)}}`,
    a0: {
      general: 'a_0=\\frac{2}{T}\\sum_{k=1}^{N}A_k\\left(t_k-t_{k-1}\\right)',
      substituted: `\\begin{aligned}${a0Substituted}\\end{aligned}`,
      simplified: `a_0=${numberLatex(a0Value)}`,
    },
    an: {
      general: 'a_n=\\frac{1}{\\pi}\\sum_{k=1}^{N}\\frac{A_k}{n}\\left[\\sin(n\\omega_0t_k)-\\sin(n\\omega_0t_{k-1})\\right]',
      substituted: `\\begin{aligned}a_n &= \\frac{1}{n\\pi}\\Big[${joinInRows(anParts, perRow)}\\Big]\\end{aligned}`,
      simplified: `a_n=${formatOverNPi(anTerms)}`,
    },
    bn: {
      general: 'b_n=-\\frac{1}{\\pi}\\sum_{k=1}^{N}\\frac{A_k}{n}\\left[\\cos(n\\omega_0t_k)-\\cos(n\\omega_0t_{k-1})\\right]',
      substituted: `\\begin{aligned}b_n &= -\\frac{1}{n\\pi}\\Big[${joinInRows(bnParts, perRow)}\\Big]\\end{aligned}`,
      simplified: `b_n=${formatOverNPi(bnTerms)}`,
    },
  }
}
