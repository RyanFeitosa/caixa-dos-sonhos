import type { ReactNode } from 'react'

/** Enfeites da prateleira, desenhados aqui mesmo em SVG. `w` e `h` em px na tábua. */
export interface Enfeite { id: string; label: string; w: number; h: number; arte: ReactNode }

const Ouro = ({ id }: { id: string }) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fbe6a6" /><stop offset=".45" stopColor="#d2a144" /><stop offset="1" stopColor="#7c5315" /></linearGradient>
)

export const ENFEITES: Enfeite[] = [
  { id: 'aparador', label: 'Aparador sol', w: 74, h: 96, arte: (
    <svg viewBox="0 0 74 96"><defs><Ouro id="ap" /></defs>
      <rect x="2" y="86" width="70" height="10" rx="2" fill="#4a2f1b" /><rect x="2" y="86" width="70" height="3" fill="#7a5232" />
      <path d="M4 86V6a80 80 0 0 1 64 80z" fill="url(#ap)" />
      <g stroke="#6d4710" strokeWidth="1.6" opacity=".75">{[12, 26, 40, 54, 68, 80].map((a) => <line key={a} x1={4 + 26 * Math.sin(a * Math.PI / 180)} y1={86 - 26 * Math.cos(a * Math.PI / 180)} x2={4 + 62 * Math.sin(a * Math.PI / 180)} y2={86 - 74 * Math.cos(a * Math.PI / 180)} />)}</g>
      <path d="M4 86V62a24 24 0 0 1 24 24z" fill="#fff0bd" stroke="#8a5f1c" strokeWidth="1.5" /><path d="M4 6a80 80 0 0 1 64 80" fill="none" stroke="#fff3c9" strokeWidth="1.5" opacity=".8" />
    </svg>) },
  { id: 'ampulheta', label: 'Ampulheta', w: 50, h: 92, arte: (
    <svg viewBox="0 0 50 92"><defs><Ouro id="am" /></defs>
      <rect x="4" y="2" width="42" height="7" rx="2.500" fill="url(#am)" /><rect x="4" y="85" width="42" height="7" rx="2.500" fill="url(#am)" />
      <path d="M12 9h26c0 20-9 28-10.500 37C29 55 38 64 38 85H12c0-21 9-30 10.500-39C21 37 12 29 12 9z" fill="#dff3f6" fillOpacity=".28" stroke="#f4fbfc" strokeOpacity=".7" />
      <path d="M15 24h20c-1.500 11-8 15-10 22-2-7-8.500-11-10-22z" fill="#e8b75c" /><path d="M14 85c0-10 6-15 11-18 5 3 11 8 11 18z" fill="#e8b75c" /><path d="M25 46v22" stroke="#e8b75c" strokeWidth="1.500" />
      <path d="M7 9v76M43 9v76" stroke="url(#am)" strokeWidth="3" />
    </svg>) },
  { id: 'vela', label: 'Vela acesa', w: 40, h: 104, arte: (
    <svg viewBox="0 0 40 104"><defs><Ouro id="ve" /><radialGradient id="vl"><stop offset="0" stopColor="#ffd98a" stopOpacity=".85" /><stop offset="1" stopColor="#ffb347" stopOpacity="0" /></radialGradient></defs>
      <g className="enf-chama"><circle cx="20" cy="18" r="19" fill="url(#vl)" /><path d="M20 4c5 7 6.500 10 6.500 15a6.500 6.500 0 0 1-13 0C13.500 14 17 11 20 4z" fill="#ffb84d" /><path d="M20 13c2.500 4 3 5.500 3 8a3 3 0 0 1-6 0c0-2.500 1.500-4 3-8z" fill="#fff6d6" /></g>
      <path d="M12 32c4-2 12-2 16 0v58H12z" fill="#f3e6c8" /><path d="M12 32c4-2 12-2 16 0v7c-2 5-4-1-6 5s-3-2-5 1-4-4-5-4z" fill="#fffaf0" /><path d="M23 34h5v56h-5z" fill="#c9b48b" opacity=".45" />
      <path d="M4 90h32l-4 9H8z" fill="url(#ve)" /><rect x="10" y="99" width="20" height="5" rx="2" fill="url(#ve)" />
    </svg>) },
  { id: 'tinteiro', label: 'Tinteiro e pena', w: 66, h: 112, arte: (
    <svg viewBox="0 0 66 112"><defs><Ouro id="ti" /><linearGradient id="tp" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#e9e2d0" /><stop offset="1" stopColor="#8fa6c8" /></linearGradient></defs>
      <path d="M26 78C30 46 40 20 62 2c1 24-8 48-32 74z" fill="url(#tp)" /><path d="M27 82C33 50 44 24 61 4" fill="none" stroke="#5b6b86" strokeWidth="1.300" /><path d="M36 52l10-3M41 40l11-4M46 29l10-5M33 60l8-2" stroke="#5b6b86" strokeWidth=".8" opacity=".6" />
      <path d="M8 84h36l6 22a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6z" fill="#17203a" /><path d="M8 84h12l-6 28H8a6 6 0 0 1-6-6z" fill="#3a4b78" /><rect x="14" y="74" width="24" height="10" rx="2" fill="url(#ti)" />
    </svg>) },
  { id: 'esfera', label: 'Esfera armilar', w: 82, h: 112, arte: (
    <svg viewBox="0 0 82 112"><defs><Ouro id="es" /></defs>
      <g fill="none" stroke="url(#es)"><circle cx="41" cy="40" r="36" strokeWidth="4" /><ellipse cx="41" cy="40" rx="36" ry="12" strokeWidth="3" transform="rotate(-23 41 40)" /><ellipse cx="41" cy="40" rx="13" ry="36" strokeWidth="2.500" transform="rotate(18 41 40)" /><path d="M20 8 62 72" strokeWidth="2" /></g>
      <circle cx="41" cy="40" r="10" fill="#2f6f8f" /><path d="M34 36c4-5 8 1 11-3 3 3 5 6 4 10-5 0-7 4-11 1-2-2-4-4-4-8z" fill="#7fc49a" />
      <path d="M36 76h10v18H36z" fill="url(#es)" /><path d="M20 104c0-7 9-10 21-10s21 3 21 10v8H20z" fill="#4a2f1b" /><path d="M20 104c0-7 9-10 21-10s21 3 21 10" fill="none" stroke="url(#es)" strokeWidth="2" />
    </svg>) },
  { id: 'gato', label: 'Gato tricolor', w: 78, h: 92, arte: (
    <svg viewBox="0 0 78 92">
      <path d="M58 86c16 2 20-12 12-20-4-4-9 0-6 4 4 5 0 10-8 9z" fill="#2c2623" />
      <path d="M18 92c-3-24 4-42 20-42s25 18 22 42z" fill="#fbf5ea" /><path d="M42 50c13 3 20 20 18 42H46c5-14 3-30-4-42z" fill="#d98236" /><path d="M20 72c4-3 9 1 8 8s-6 12-10 12c-1-7 0-14 2-20z" fill="#2c2623" />
      <path d="M14 14l3 20h40l4-20-13 9a26 26 0 0 0-21 0z" fill="#fbf5ea" /><ellipse cx="38" cy="37" rx="23" ry="19" fill="#fbf5ea" />
      <path d="M61 14 57 34c-8 0-14-6-15-14a26 26 0 0 1 6 3z" fill="#d98236" /><path d="M14 14l3 20c8 1 13-6 13-13l-3 2z" fill="#2c2623" />
      <path d="M26 37c2-3 6-3 8 0M43 37c2-3 6-3 8 0" stroke="#2c2623" strokeWidth="2" fill="none" strokeLinecap="round" /><path d="M36.500 43h4l-2 2.500z" fill="#d9707a" /><path d="M38.500 45.500c0 3-4 3.500-5 1.500M38.500 45.500c0 3 4 3.500 5 1.500" stroke="#2c2623" strokeWidth="1.300" fill="none" />
      <path d="M22 54c10 5 22 5 32 0" stroke="#a3283a" strokeWidth="4" fill="none" /><circle cx="38" cy="59" r="3.500" fill="#e2b34c" />
    </svg>) },
  { id: 'planta', label: 'Vaso de hera', w: 68, h: 96, arte: (
    <svg viewBox="0 0 68 96">
      <g fill="none" stroke="#3f6b3a" strokeWidth="2"><path d="M34 62C32 40 20 30 10 30M34 62c0-24 6-40 18-46M34 62c4-16 14-22 26-18M34 62c-4-20-6-36-2-54M34 62c-8-10-18-8-26 2" /></g>
      {[[10, 30, -20], [18, 34, 20], [52, 16, 30], [44, 27, -10], [60, 44, 20], [50, 45, -30], [32, 8, 0], [30, 24, 40], [33, 40, -40], [8, 64, -30], [18, 56, 10], [26, 47, 30], [41, 38, 10]].map(([x, y, r], i) => (
        <path key={i} d="M0-9c6 2 8 8 0 15C-8 0-6-7 0-9z" transform={`translate(${x} ${y}) rotate(${r}) scale(1.15)`} fill={['#4f8f4a', '#6fb25a', '#397541'][i % 3]} />))}
      <path d="M14 62h40l-5 30a5 5 0 0 1-5 4H24a5 5 0 0 1-5-4z" fill="#b4603c" /><path d="M14 62h14l-2 34h-2a5 5 0 0 1-5-4z" fill="#d98558" opacity=".8" /><rect x="11" y="58" width="46" height="8" rx="2.500" fill="#c8724a" />
    </svg>) },
  { id: 'cristal', label: 'Cristais', w: 62, h: 86, arte: (
    <svg viewBox="0 0 62 86">
      <path d="M30 4 42 18v58H20V18z" fill="#8f7bea" /><path d="M30 4v72H20V18z" fill="#cdbfff" /><path d="M30 4 42 18l-7 4z" fill="#efe9ff" />
      <path d="M14 34l9 9v34H6V42z" fill="#6f5bd0" /><path d="M14 34v43H6V42z" fill="#b3a2ff" /><path d="M48 28l9 9v40H40V38z" fill="#5a48b8" /><path d="M48 28v49h-8V38z" fill="#a08cf5" />
      <path d="M2 78c8-6 50-6 58 0l-4 8H6z" fill="#3c3140" /><path d="M2 78c8-6 50-6 58 0" fill="none" stroke="#6a5870" strokeWidth="2" />
    </svg>) },
]
export const enfeite = (id: string | null) => ENFEITES.find((e) => e.id === id)
