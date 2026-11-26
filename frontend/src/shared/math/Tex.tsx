import katex from 'katex'
import 'katex/dist/katex.min.css'
import { useMemo } from 'react'

type Props = { tex: string; block?: boolean; className?: string }

// Fórmula LaTeX renderizada con KaTeX. throwOnError: false para que una fórmula mal armada se vea en rojo
// en lugar de tumbar la página.
export function Tex({ tex, block = false, className }: Props) {
  const html = useMemo(
    () => katex.renderToString(tex, { displayMode: block, throwOnError: false, strict: 'ignore' }),
    [tex, block],
  )
  const Tag = block ? 'div' : 'span'
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />
}
