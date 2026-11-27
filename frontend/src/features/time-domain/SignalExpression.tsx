import { memo, useMemo, useState } from 'react'
import type { Reconstruction } from '../../shared/api/client'
import { Tex } from '../../shared/math/Tex'
import { buildSymbolicCoefficients, numberLatex } from './symbolicCoefficients'

const SHOWN_HARMONICS = 5

function fmt(value: number, digits = 4): string {
  if (Math.abs(value) < 0.5 * 10 ** -digits) return '0'
  return value.toFixed(digits).replace(/\.?0+$/, '')
}

function signed(value: number): { sign: string; abs: string } {
  return { sign: value < 0 ? '−' : '+', abs: fmt(Math.abs(value)) }
}

type Props = {
  matriz: number[][]
  T: number
  w0: number
  harmonics: number
  reconstruction: Reconstruction
}

// La librería de Excel solo se descarga cuando se pulsa el botón.
async function downloadCoefficients(T: number, w0: number, harmonics: number, rec: Reconstruction) {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const bold = (value: string) => ({ value, fontWeight: 'bold' as const })
  const data = [
    [bold('Periodo T'), T],
    [bold('ω₀ (rad/s)'), w0],
    [bold('a₀'), rec.a0],
    [bold('Armónicos (n)'), harmonics],
    [],
    [bold('n'), bold('aₙ'), bold('bₙ'), bold('Aₙ'), bold('φₙ (rad)')],
    ...rec.an.map((an, i) => [i + 1, an, rec.bn[i], rec.magnitudes[i], rec.phi[i]]),
  ]
  const columns = [{ width: 16 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }]
  await writeExcelFile(data, { columns }).toFile(`coeficientes_fourier_${harmonics}.xlsx`)
}

function SignalExpressionView({ matriz, T, w0, harmonics, reconstruction }: Props) {
  const [downloading, setDownloading] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [downloadError, setDownloadError] = useState('')

  async function handleDownload() {
    setDownloading(true)
    setDownloadError('')
    try {
      await downloadCoefficients(T, w0, harmonics, reconstruction)
    } catch {
      setDownloadError('No se pudo generar el archivo de Excel.')
    } finally {
      setDownloading(false)
    }
  }

  const symbolic = useMemo(() => buildSymbolicCoefficients(matriz), [matriz])
  const piecewise = useMemo(() => {
    const rows = matriz
      .slice(1)
      .map((row, index) => ({ amp: row[0], start: matriz[index][1], end: row[1] }))
      .filter((piece) => piece.end > piece.start)
      .map((piece) => `${numberLatex(piece.amp)}, & ${numberLatex(piece.start)} \\le t < ${numberLatex(piece.end)}`)
    return `f(t)=\\begin{cases}${rows.join(' \\\\ ')}\\end{cases}`
  }, [matriz])

  const { a0, an, bn, magnitudes, phi } = reconstruction
  const w0Text = fmt(w0)
  const terms: { n: number; kind: 'cos' | 'sin'; value: number }[] = []
  const shownHarmonics = showAll ? an.length : Math.min(SHOWN_HARMONICS, an.length)
  for (let i = 0; i < shownHarmonics; i++) {
    if (fmt(an[i]) !== '0') terms.push({ n: i + 1, kind: 'cos', value: an[i] })
    if (fmt(bn[i]) !== '0') terms.push({ n: i + 1, kind: 'sin', value: bn[i] })
  }
  const steps = symbolic
    ? [
        { id: 'a0', title: 'Componente a₀', step: symbolic.a0 },
        { id: 'an', title: 'Coeficiente aₙ', step: symbolic.an },
        { id: 'bn', title: 'Coeficiente bₙ', step: symbolic.bn },
      ]
    : []

  return (
    <div className="expression-section lab-section">
      <div className="section-title">
        <span className="mp-icon-chip mp-icon-chip--primary" aria-hidden="true">
          <i className="uil uil-sigma" />
        </span>
        <span>Expresión matemática de la señal generada</span>
      </div>

      <h4 className="plot-title">Señal ideal (por tramos)</h4>
      <div className="math-block math-tex">
        <Tex tex={piecewise} block />
      </div>
      <p className="section-help">
        Con periodo <i>T</i> = {fmt(T)}: <i>f</i>(<i>t</i> + <i>T</i>) = <i>f</i>(<i>t</i>).
      </p>

      <h4 className="plot-title">Reconstrucción con {harmonics} armónicos</h4>
      <div className={`math-block math-series${showAll ? ' math-series--all' : ''}`}>
        <span className="math-lhs">
          <i>f</i>
          <sub>{harmonics}</sub>(<i>t</i>) =
        </span>
        <span>
          {fmt(a0 / 2)}
          {terms.map((term) => {
            const { sign, abs } = signed(term.value)
            return (
              <span className="math-term" key={`${term.kind}${term.n}`}>
                {' '}
                {sign} {abs} {term.kind}({term.n === 1 ? '' : `${term.n}·`}
                {w0Text}
                <i>t</i>)
              </span>
            )
          })}
          {!showAll && an.length > SHOWN_HARMONICS ? <span> + …</span> : null}
        </span>
      </div>
      <p className="section-help">
        <i>ω</i>
        <sub>0</sub> = 2π/<i>T</i> = {w0Text} rad/s · <i>a</i>
        <sub>0</sub> = {fmt(a0)} · Se muestran los términos distintos de cero de{' '}
        {showAll ? `los ${an.length}` : `los primeros ${shownHarmonics}`} armónicos.
      </p>
      {an.length > SHOWN_HARMONICS ? (
        <div className="button-container expression-actions">
          <button type="button" className="btn btn-clear mp-press" onClick={() => setShowAll((value) => !value)}>
            <i className={`uil ${showAll ? 'uil-angle-up' : 'uil-angle-down'}`} aria-hidden="true" />{' '}
            {showAll ? `Mostrar solo los primeros ${SHOWN_HARMONICS}` : `Mostrar los ${an.length} armónicos`}
          </button>
        </div>
      ) : null}

      {symbolic ? (
        <>
          <h4 className="plot-title">Coeficientes de la serie de Fourier</h4>
          <p className="section-help">
            Se sustituyen tus amplitudes A<sub>k</sub> y tiempos t<sub>k</sub> en las fórmulas de N pulsos, dejando el
            armónico n como variable. Como nω₀t<sub>k</sub> = (2t<sub>k</sub>/T)·nπ, para n entero se usa sin 0 =
            sin 2nπ = 0, cos 0 = cos 2nπ = 1 y cos nπ = (−1)<sup>n</sup>.
          </p>
          <div className="math-block math-tex">
            <Tex tex={`T=${symbolic.T},\\qquad \\omega_0=\\frac{2\\pi}{T}=${symbolic.w0}`} block />
          </div>
          {steps.map(({ id, title, step }) => (
            <div className="coefficient-step" key={id}>
              <h5 className="coefficient-title">{title}</h5>
              <div className="math-block math-tex">
                <Tex tex={step.general} block />
                <Tex tex={step.substituted} block />
                <Tex tex={`\\boxed{${step.simplified}}`} block />
              </div>
            </div>
          ))}
          <p className="section-help">
            La serie se reconstruye como <i>f</i>(<i>t</i>) = a<sub>0</sub>/2 + Σ [a<sub>n</sub> cos(nω₀t) + b
            <sub>n</sub> sin(nω₀t)] con n = 1, 2, 3, …; las gráficas de arriba usan los primeros {harmonics}.
          </p>
        </>
      ) : null}

      <details className="coefficients">
        <summary>Ver coeficientes de los {an.length} armónicos</summary>
        <div className="button-container coefficients-actions">
          <button type="button" className="btn btn-generate mp-press" onClick={handleDownload} disabled={downloading}>
            <i className="uil uil-file-download" aria-hidden="true" />{' '}
            {downloading ? 'Generando…' : 'Descargar tabla en Excel (.xlsx)'}
          </button>
        </div>
        {downloadError ? <p className="error-message">{downloadError}</p> : null}
        <div className="table-scroll coefficients-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>n</th>
                <th>
                  a<sub>n</sub>
                </th>
                <th>
                  b<sub>n</sub>
                </th>
                <th>
                  A<sub>n</sub>
                </th>
                <th>
                  φ<sub>n</sub> (rad)
                </th>
              </tr>
            </thead>
            <tbody>
              {an.map((value, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>{fmt(value, 6)}</td>
                  <td>{fmt(bn[i], 6)}</td>
                  <td>{fmt(magnitudes[i], 6)}</td>
                  <td>{fmt(phi[i], 6)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

// Memo: el slider de armónicos re-renderiza la página y la tabla puede tener 3000 filas.
export const SignalExpression = memo(SignalExpressionView)
