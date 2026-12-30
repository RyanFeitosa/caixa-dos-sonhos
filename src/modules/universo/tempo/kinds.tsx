/** Tipos de acontecimento: cada um com seu emblema a traço. */
export const KINDS: { id: string; label: string; d: string }[] = [
  { id: 'marco', label: 'Marco', d: 'M12 4l2.3 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.8 2.7 1.1-5.4-4-3.7 5.4-.6z' },
  { id: 'guerra', label: 'Guerra', d: 'M5 4l11 12M19 4L8 16M14 18l4-4M6 14l4 4M16.5 16.5L20 20M7.5 16.5L4 20' },
  { id: 'morte', label: 'Morte', d: 'M12 4a7 7 0 0 0-4.5 12.3V19h9v-2.7A7 7 0 0 0 12 4zM9.2 11.5v.6M14.8 11.5v.6M12 14v1M10.5 19v-2M13.5 19v-2' },
  { id: 'nascimento', label: 'Nascimento', d: 'M12 20v-8M12 12c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2.500-5-6.500-5 0 3.500 3 5 6.500 5z' },
  { id: 'coroa', label: 'Coroação', d: 'M4.500 17.500L3.500 8l5 4L12 5.500l3.500 6.500 5-4-1 9.500zM5 20h14' },
  { id: 'magia', label: 'Magia', d: 'M12 3.500l1.900 5.600 5.600 1.900-5.600 1.900L12 18.500l-1.900-5.600L4.500 11l5.600-1.900zM18.500 17v3.500M16.800 18.700h3.500' },
  { id: 'cataclismo', label: 'Cataclismo', d: 'M12 3.500c.5 3.500 5.500 5.500 5.500 10.500a5.500 5.500 0 0 1-11 0c0-2 1-3.500 2-4.500.3 1.500 1 2.300 2 2.500C10 9 10.500 6 12 3.500z' },
  { id: 'celeste', label: 'Celeste', d: 'M18.500 14.500A7.500 7.500 0 1 1 10 4.500a6 6 0 0 0 8.500 10zM17 4v3M15.500 5.500h3' },
  { id: 'invento', label: 'Invenção', d: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM12 3.500v3M12 17.500v3M3.500 12h3M17.500 12h3M6 6l2.100 2.100M15.900 15.900L18 18M18 6l-2.100 2.100M8.100 15.900L6 18' },
  { id: 'viagem', label: 'Viagem', d: 'M4 15.500h16l-2.500 4h-11zM12 15.500V4M12 5c4 1.500 5.500 4 5.500 7.500H12M12 7.500c-3 .8-4.500 2.500-5 5H12' },
  { id: 'cidade', label: 'Fundação', d: 'M5 20V8.500h2.500v2h3v-2h3v2h3v-2H19V20zM10 20v-4a2 2 0 0 1 4 0v4M12 8V4l3 1.300-3 1.300' },
  { id: 'uniao', label: 'União', d: 'M9 8.500a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM15 8.500a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM10.500 5L12 3.500 13.500 5' },
  { id: 'profecia', label: 'Profecia', d: 'M3 12c2.500-4 5.500-6 9-6s6.500 2 9 6c-2.500 4-5.500 6-9 6s-6.500-2-9-6zM12 9.200a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600z' },
  { id: 'segredo', label: 'Segredo', d: 'M8 11.500a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 12.500L19.500 4M16 7.500l3 3' },
]
export const kindOf = (id?: string) => KINDS.find((k) => k.id === id) ?? KINDS[0]

/** Pigmentos de iluminura: legíveis sobre pergaminho e sobre fundo escuro. */
export const TINTS = ['#c08a2e', '#b8433f', '#3f8f63', '#3e78b8', '#8159b5', '#2f8f95', '#b55583', '#7d8590']

/** Estandarte com o emblema do acontecimento. */
export function Emblem({ kind, color, size = 38, count }: { kind?: string; color?: string; size?: number; count?: number }) {
  return (
    <svg className="lt-emblem" width={size} height={size * 1.12} viewBox="0 0 40 45" aria-hidden="true" style={{ color: color || TINTS[0] }}>
      <path d="M3 3h34v29L20 42 3 32z" fill="var(--lt-emblem)" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
      {count
        ? <text x="20" y="25" textAnchor="middle" fontSize={count > 99 ? 13 : 17} fontWeight="700" fill="currentColor">{count}</text>
        : <g transform="translate(8 6.500)" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round"><path d={kindOf(kind).d} /></g>}
    </svg>
  )
}
