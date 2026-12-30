import { memo } from 'react'
import type { CenaId, Tema } from './temas'

/** Paisagem do tema principal, desenhada em SVG (leve, sem imagens para baixar, funciona offline). */
const CEU: Record<CenaId, [string, string, string]> = {
  castelo: ['#0d1f33', '#2b5870', '#d9b871'], espaco: ['#050817', '#16265c', '#3d6fae'], assombrado: ['#0d0508', '#3c0f17', '#a33a2c'],
  jardim: ['#33204d', '#a4547a', '#f6bd9c'], beco: ['#0c0d1e', '#2a2a57', '#7a72ac'], neon: ['#0b0420', '#4a1467', '#e0489f'],
  fabrica: ['#21150e', '#74492a', '#e2a865'], ruinas: ['#24120d', '#8a3d1c', '#f0a354'], templo: ['#27324a', '#96765a', '#f1d59c'],
  cidade: ['#0e2436', '#2f6a7a', '#f0c79a'],
}

/** Sequência pseudoaleatória fixa: a cena sai sempre igual. */
const rng = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647)

const estrelas = (n: number, ymax: number, seed = 7) => {
  const r = rng(seed)
  return Array.from({ length: n }, (_, i) => <circle key={i} cx={r() * 1200} cy={r() * ymax} r={0.6 + r() * 1.3} opacity={0.25 + r() * 0.6} fill="#fff" />)
}

const serra = (base: number, alt: number, passos: number, seed: number) => {
  const r = rng(seed)
  let d = `M0 520V${base}`
  for (let i = 1; i <= passos; i++) d += `L${(i - 0.5) * (1200 / passos)} ${base - alt * (0.35 + r() * 0.65)}L${i * (1200 / passos)} ${base - r() * alt * 0.25}`
  return d + 'V520z'
}

const colina = (y: number, a: number) => `M0 520V${y}C200 ${y - a} 380 ${y + a * 0.6} 600 ${y}S1000 ${y - a} 1200 ${y - a * 0.2}V520z`

/** Prédios em fila, com janelas acesas. */
function Predios({ y, min, max, larg, cor, luz, seed, quebrado }: { y: number; min: number; max: number; larg: number; cor: string; luz?: string; seed: number; quebrado?: boolean }) {
  const r = rng(seed)
  const out = []
  let win = ''
  let x = -10
  while (x < 1210) {
    const w = larg * (0.6 + r() * 0.8), h = min + r() * (max - min), t = y - h
    out.push(quebrado
      ? <path key={x} d={`M${x} 520V${t + r() * 40}l${w * 0.25} ${-r() * 30} ${w * 0.2} ${18 + r() * 26} ${w * 0.25} ${-20 - r() * 24} ${w * 0.3} ${r() * 46}V520z`} />
      : <path key={x} d={`M${x} 520V${t}h${w}V520z${r() > 0.7 ? `M${x + w / 2} ${t}v-${24 + r() * 26}h2v60z` : ''}`} />)
    for (let wy = t + 12; luz && wy < y + 20; wy += 15) for (let wx = x + 7; wx < x + w - 9; wx += 12) if (r() > 0.62) win += `M${wx.toFixed(0)} ${wy.toFixed(0)}h5v7h-5z`
    x += w + (quebrado ? 10 + r() * 26 : 2)
  }
  return <g fill={cor}>{out}{luz && <path d={win} fill={luz} opacity="0.75" />}</g>
}

const pinheiros = (y: number, n: number, seed: number, x0 = 0, x1 = 1200) => {
  const r = rng(seed)
  let d = ''
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), h = 34 + r() * 52, w = h * 0.2, b = y + r() * 34
    d += `M${x} ${b - h}l${w} ${h * 0.45}h${-w * 0.45}l${w * 0.9} ${h * 0.55}h${-w * 2.9}l${w * 0.9} ${-h * 0.55}h${-w * 0.45}z`
  }
  return d
}

const torre = (x: number, y: number, w: number, h: number) => `M${x} ${y}v${-h}h${-w * 0.14}l${w * 0.64} ${-w * 1.7} ${w * 0.64} ${w * 1.7}h${-w * 0.14}v${h}z`

function Motivo({ cena, cor }: { cena: CenaId; cor: string }) {
  switch (cena) {
    case 'castelo': return <>
      <circle cx="430" cy="120" r="58" fill="#fff3d2" opacity="0.9" />
      <path d={serra(400, 250, 7, 11)} fill="#2c5468" opacity="0.65" /><path d={serra(430, 170, 9, 23)} fill="#1d3f50" />
      <path d="M700 520c40-90 90-170 190-190s190 40 310 60v130z" fill="#132c36" />
      <path fill="#0d2029" d={torre(842, 350, 26, 110) + torre(880, 345, 38, 170) + torre(934, 345, 30, 215) + torre(980, 345, 42, 140) + torre(1036, 352, 26, 95) + 'M830 380v-62h12v10h12v-10h12v10h14v-10h14v10h14v-10h14v10h14v-10h14v10h14v-10h14v10h14v-10h14v10h14v-10h14v10h16v-10h16v62z'} />
      <path fill={cor} d="M893 240h6v12h-6zM945 190h6v12h-6zM945 230h6v12h-6zM998 262h6v12h-6zM852 290h5v10h-5zM1046 300h5v10h-5z" />
      <path fill="none" stroke="#0d2029" strokeWidth="3" strokeLinecap="round" d="M300 170q12-12 22 0q10-12 24-2M352 200q8-8 15 0q8-8 16-1" />
      <path d={colina(455, 34)} fill="#0b1b20" /><path d={pinheiros(480, 46, 5)} fill="#0b1b20" />
    </>
    case 'espaco': return <>
      {estrelas(150, 430)}
      <circle cx="880" cy="170" r="104" fill="#5f8fd0" /><path d="M880 66a104 104 0 0 1 0 208c60-50 60-158 0-208z" fill="#0d1840" opacity="0.6" />
      <path d="M776 170c60 26 150 26 208 0" stroke="#a7cbf2" strokeWidth="5" opacity="0.35" fill="none" />
      <ellipse cx="880" cy="172" rx="186" ry="30" fill="none" stroke={cor} strokeWidth="7" opacity="0.75" transform="rotate(-16 880 172)" strokeDasharray="420 230" strokeDashoffset="-20" />
      <circle cx="300" cy="96" r="22" fill="#c5d7ee" opacity="0.8" />
      <path d={serra(440, 110, 8, 31)} fill="#122254" /><path d={colina(462, 26)} fill="#0a1233" />
      <g fill="#0a1233" stroke={cor} strokeOpacity="0.55" strokeWidth="2"><path d="M180 470a74 74 0 0 1 148 0z" /><path d="M345 472a44 44 0 0 1 88 0z" /><path d="M118 474V380h12v94z" /></g>
      <path fill={cor} opacity="0.85" d="M205 448h10v7h-10zM230 448h10v7h-10zM255 448h10v7h-10zM280 448h10v7h-10zM370 455h8v6h-8zM392 455h8v6h-8zM121 372h6v6h-6z" />
    </>
    case 'assombrado': return <>
      <circle cx="800" cy="150" r="88" fill="#f0a38a" opacity="0.85" />
      <path d={serra(430, 120, 10, 17)} fill="#30101a" />
      <path d="M560 520c60-90 160-130 260-130s200 50 380 60v70z" fill="#1a080e" />
      <path fill="#12050a" d="M740 400V280l50-52 50 52v-70l34-58 34 58v78l40-34 44 44v102z" />
      <path fill={cor} d="M782 290h16v26h-16zM866 226h15v24h-15zM942 318h14v20h-14zM820 350h22v50h-22z" />
      <g stroke="#12050a" strokeLinecap="round" fill="none"><path strokeWidth="12" d="M250 520c6-90-6-130 8-210" /><path strokeWidth="6" d="M256 380c-40-20-60-60-96-66M256 350c30-40 66-40 90-90M258 312c-10-40-34-50-40-90M258 316c16-30 20-60 48-84" /><path strokeWidth="3" d="M196 334c-14-26-10-40-26-60M316 300c20 0 30-10 50-8M232 260c-18-8-22-24-40-28M286 252c14 0 24-10 34-6" /></g>
      <path d={colina(480, 22)} fill="#0c0306" /><path fill="#0c0306" d="M430 482v-34a13 13 0 0 1 26 0v34zM500 486v-24h-10v-7h10v-12h7v12h10v7h-10v24zM580 488v-28a12 12 0 0 1 24 0v28z" />
    </>
    case 'jardim': return <>
      <circle cx="640" cy="330" r="74" fill="#ffe6c4" opacity="0.9" />
      <path d={serra(400, 90, 7, 41)} fill="#8a4570" opacity="0.7" /><path d={colina(410, 34)} fill="#642f5a" />
      <path d="M0 440h1200v80H0z" fill="#4a2149" />
      <path d="M560 440c20 24 130 24 160 0z" fill="#ffd9b8" opacity="0.35" />
      <g fill="none" stroke="#2c1130" strokeWidth="9"><path d="M880 480V290c0-80 160-80 160 0v190" /><path strokeWidth="4" d="M900 480V296c0-56 120-56 120 0v184" /></g>
      {(() => { const r = rng(19); return Array.from({ length: 64 }, (_, i) => { const a = Math.PI * (1 + r()), k = r(); const x = k < 0.6 ? 960 + Math.cos(a) * 80 : (r() > 0.5 ? 880 : 1040) + r() * 14 - 7, y = k < 0.6 ? 292 + Math.sin(a) * 62 : 300 + r() * 170; return <circle key={i} cx={x} cy={y} r={5 + r() * 8} fill={['#f7a9bf', '#e4738f', '#54284c', '#fbd3d6'][i % 4]} /> }) })()}
      <path fill="#2c1130" d="M0 520V250c60-10 90 20 84 60 50 0 70 40 50 74 46 6 60 46 40 76 40 6 60 30 60 60z" />
      <path d={colina(490, 20)} fill="#2c1130" />
    </>
    case 'beco': return <>
      {estrelas(40, 200, 13)}
      <circle cx="560" cy="110" r="44" fill="#dcd8f4" opacity="0.8" />
      <Predios y={420} min={120} max={260} larg={90} cor="#24244c" luz="#8f87c8" seed={29} />
      <Predios y={450} min={90} max={190} larg={130} cor="#161631" luz={cor} seed={57} />
      <path d="M0 460h1200v60H0z" fill="#0c0c1d" />
      <path d="M886 250 800 470h190z" fill="#ffe9b0" opacity="0.2" />
      <g fill="#07070f"><path d="M882 520V236h8v284zM868 236l6-26h24l6 26z" /><circle cx="886" cy="206" r="5" /></g><path d="M874 234l4-20h16l4 20z" fill="#ffe9b0" />
      <path fill="#07070f" d="M318 520l6-92c-14-4-16-20-14-44 2-18 12-26 22-28-6-4-8-10-7-17h-13c0-5 6-7 12-7 1-14 6-20 17-20s16 6 17 20c6 0 12 2 12 7h-13c1 7-1 13-7 17 10 2 20 10 22 28 2 24 0 40-14 44l6 92z" />
      <path d="M0 440c300-24 500 26 760 4s300-10 440 0v26H0z" fill="#8f87c8" opacity="0.16" />
    </>
    case 'neon': return <>
      <circle cx="600" cy="300" r="130" fill="#ff8fc7" opacity="0.6" />
      <Predios y={430} min={130} max={330} larg={74} cor="#3a1159" luz="#ff9be3" seed={71} />
      <Predios y={470} min={80} max={280} larg={110} cor="#1a0830" luz="#58e6f5" seed={83} />
      <g strokeWidth="5" fill="none" strokeLinecap="round"><path stroke={cor} d="M268 250v120M284 250v120" /><path stroke="#58e6f5" d="M900 230h70v44h-70zM914 252h42" /><path stroke="#ffd34d" d="M1080 300v80" /></g>
      <path d="M0 470h1200v50H0z" fill="#0e0420" />
      <g strokeWidth="3" opacity="0.5"><path stroke={cor} d="M120 488h220M620 500h260" /><path stroke="#58e6f5" d="M400 494h150M930 486h170" /></g>
      <path d="M430 150h70l14 10-14 8h-70l-20-8zM700 96h48l10 7-10 6h-48l-14-6z" fill="#12061f" /><path d="M514 160h60M758 103h44" stroke="#ffd34d" strokeWidth="2.500" opacity="0.7" />
    </>
    case 'fabrica': return <>
      <circle cx="330" cy="210" r="66" fill="#ffe0a6" opacity="0.8" />
      <Predios y={430} min={50} max={150} larg={96} cor="#5a3720" luz="#f7c77c" seed={37} />
      <g fill="#3a2214"><path d="M760 520V230h44v290zM840 520V170h50v350zM930 520V270h40v250zM752 230h60v-14h-60zM832 170h66v-16h-66zM922 270h56v-12h-56z" /><path d="M690 520V380l60-40v40l60-40v40l60-40v40l60-40v40l60-40v180z" /></g>
      <g fill="#c79468" opacity="0.4"><circle cx="876" cy="126" r="24" /><circle cx="906" cy="96" r="32" /><circle cx="952" cy="70" r="40" /><circle cx="792" cy="190" r="18" /><circle cx="818" cy="168" r="24" /><circle cx="1016" cy="50" r="46" /></g>
      <g transform="translate(70 62)"><path d="M380 96c50-44 190-44 240 0-50 44-190 44-240 0z" fill="#3a2214" /><path d="M380 96h240M430 72c-10 14-10 34 0 48M500 63v66M570 72c10 14 10 34 0 48" stroke={cor} strokeWidth="2" fill="none" opacity="0.8" /><path d="M460 144h80l-10 20h-60zM470 128v16M530 128v16M374 80l-26-14v60l26-14z" fill="#3a2214" stroke="#3a2214" strokeWidth="3" /></g>
      <g fill="none" stroke="#241309"><circle cx="150" cy="500" r="92" strokeWidth="26" /><circle cx="150" cy="500" r="116" strokeWidth="22" strokeDasharray="24 24.500" /><path strokeWidth="14" d="M150 400v200M60 460l180 80M60 540l180-80" /><circle cx="300" cy="530" r="50" strokeWidth="18" /><circle cx="300" cy="530" r="66" strokeWidth="16" strokeDasharray="17 17.500" /></g>
      <path d="M720 440h30v18h-30zM780 440h30v18h-30zM840 440h30v18h-30zM900 440h30v18h-30z" fill="#ffc870" /><path d="M0 496h1200v24H0z" fill="#241309" />
    </>
    case 'ruinas': return <>
      <circle cx="820" cy="220" r="82" fill="#ffe2a8" opacity="0.9" />
      <Predios y={430} min={60} max={230} larg={78} cor="#7a3719" seed={43} quebrado />
      <Predios y={460} min={30} max={190} larg={120} cor="#451d10" seed={61} quebrado />
      <path d={colina(470, 24)} fill="#230e08" />
      <path d="M560 520l30-60h26l70 60z" fill="#4a2414" /><path d="M602 470v10M610 492v14" stroke={cor} strokeWidth="4" />
      <g stroke="#230e08" strokeWidth="6" fill="none"><path d="M180 500V300M140 324h80M150 350h60M980 500V330M944 352h72" /><path strokeWidth="2" d="M220 324c200 60 500 70 724 28M210 350c200 50 500 60 734 2" /></g>
      <path d="M420 486l12-24h44l14 14h22v12z" fill="#160704" /><circle cx="440" cy="488" r="8" fill="#160704" /><circle cx="498" cy="488" r="8" fill="#160704" />
    </>
    case 'templo': return <>
      <circle cx="360" cy="230" r="60" fill="#fff0c8" opacity="0.9" />
      <path d={serra(410, 130, 6, 53)} fill="#8d7568" opacity="0.7" /><path d={colina(430, 30)} fill="#5c4a3a" />
      <path d="M620 520c60-70 130-96 260-96s200 40 320 60v36z" fill="#40321f" />
      <g fill="#2a2013"><path d="M720 262 890 190l170 72zM728 262h324v18H728zM716 416h348v16H716zM704 432h372v16H704z" /><path d="M744 280h26v136h-26zM796 280h26v136h-26zM848 280h26v136h-26zM906 280h26v136h-26zM958 280h26v136h-26zM1010 280h26v136h-26z" /></g>
      <path d="M770 280h26v136h-26zM822 280h26v136h-26zM874 280h32v136h-32zM932 280h26v136h-26zM984 280h26v136h-26z" fill={cor} opacity="0.28" />
      <path d={colina(480, 24)} fill="#241a0e" />
      {[90, 170, 236, 500, 560].map((x, i) => <path key={x} fill="#241a0e" d={`M${x} ${490 - (i % 2) * 8}c-22-60-14-${130 + i * 12} 0-${170 + i * 10} 14 ${40 + i * 6} 22 ${100 + i * 8} 0 ${170 + i * 10}z`} />)}
    </>
    default: return <>
      <circle cx="840" cy="250" r="62" fill="#ffe7c4" opacity="0.9" />
      <Predios y={420} min={70} max={250} larg={80} cor="#2a5766" luz="#ffdca6" seed={91} />
      <Predios y={455} min={50} max={180} larg={120} cor="#143240" luz="#ffd08a" seed={103} />
      <path d="M0 455h1200v65H0z" fill="#0a1d27" />
      <g fill="#0a1d27">{[130, 260, 430, 590, 760, 930, 1090].map((x, i) => <path key={x} d={`M${x} 460v-26h6v26zM${x + 3} ${440 - (i % 3) * 5}a${20 + (i % 3) * 5} ${24 + (i % 2) * 6} 0 1 1 .1 0z`} />)}</g>
      <path d="M60 492h80M220 492h80M380 492h80M540 492h80M700 492h80M860 492h80M1020 492h80" stroke={cor} strokeWidth="4" opacity="0.6" />
    </>
  }
}

export const Cena = memo(function Cena({ tema }: { tema: Tema }) {
  const [a, b, c] = CEU[tema.cena]
  const id = `ceu-${tema.cena}`
  return (
    <svg className="nl-cena" viewBox="0 0 1200 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="0.55" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient></defs>
      <rect width="1200" height="520" fill={`url(#${id})`} />
      <Motivo cena={tema.cena} cor={tema.cor} />
    </svg>
  )
})
