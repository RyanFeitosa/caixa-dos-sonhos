import emblemaRaw from '../assets/brand/emblema.svg?raw'
import textoRaw from '../assets/brand/texto.svg?raw'

/**
 * Logo oficial da Caixa dos Sonhos (arquivos em src/assets/brand).
 * O traço escuro do baú vira `currentColor`, então o logo acompanha o tema
 * (tinta escura no pergaminho, marfim na obsidiana). O dourado fica fixo.
 */
const paths = (raw: string) =>
  [...raw.matchAll(/<path[^>]*\/>/g)]
    .map((m) => m[0])
    .filter((p) => !/d=""/.test(p))
    .map((p) => p.replace(/fill="#161412"/gi, 'fill="currentColor"').replace(/fill="#A6761F"/gi, 'fill="var(--logo-gold, #A6761F)"'))
    .join('')

const EMBLEMA = paths(emblemaRaw)
const TEXTO = paths(textoRaw)

type Variant = 'emblema' | 'texto' | 'completo'
const VIEWBOX: Record<Variant, string> = {
  emblema: '236 36 784 804',
  texto: '129 846 988 326',
  completo: '129 36 988 1135',
}

export function Logo({ variant = 'emblema', size, className = '', title = 'Caixa dos Sonhos' }: { variant?: Variant; size?: number; className?: string; title?: string }) {
  const html = variant === 'emblema' ? EMBLEMA : variant === 'texto' ? TEXTO : EMBLEMA + TEXTO
  const [, , w, h] = VIEWBOX[variant].split(' ').map(Number)
  return (
    <svg
      className={`logo logo-${variant} ${className}`}
      viewBox={VIEWBOX[variant]}
      width={size ? (size * w) / h : undefined}
      height={size}
      role="img"
      aria-label={title}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
