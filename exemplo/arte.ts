/** Ilustrações do livro de exemplo, desenhadas em SVG e gravadas como WebP (nada vem de fora). */
export async function raster(svg: string, w: number, h: number, q = 0.84): Promise<string> {
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()
  const c = document.createElement('canvas'); c.width = w; c.height = h
  c.getContext('2d')!.drawImage(img, 0, 0, w, h)
  return c.toDataURL('image/webp', q)
}
const svg = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`

export interface Rosto { fundo: [string, string]; pele: string; sombra: string; cabelo: string; olhos: string; roupa: string; detalhe: string; estilo: 'cachos' | 'curto' | 'velho' | 'coroa' | 'preso' | 'barba'; extra?: 'argola' | 'cicatriz' | 'sardas' }
export function retrato(r: Rosto): Promise<string> {
  const { pele, sombra, cabelo, olhos, roupa, detalhe } = r
  const tras: Record<Rosto['estilo'], string> = {
    cachos: [[120, 190, 46], [105, 250, 48], [118, 312, 44], [150, 140, 50], [200, 112, 54], [250, 140, 50], [280, 190, 46], [295, 250, 48], [282, 312, 44], [140, 350, 34], [262, 350, 34]].map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${cabelo}"/>`).join(''),
    curto: `<path d="M124 240C108 130 160 92 206 94c58 2 88 52 70 146z" fill="${cabelo}"/>`,
    velho: `<path d="M126 250c-22-40-8-90 16-112 10 30 6 70-2 112zM274 250c22-40 8-90-16-112-10 30-6 70 2 112z" fill="${cabelo}"/>`,
    coroa: `<path d="M112 380C96 250 104 110 200 104s104 146 88 276z" fill="${cabelo}"/>`,
    preso: `<circle cx="200" cy="92" r="38" fill="${cabelo}"/><path d="M122 235c-10-90 36-128 78-128s88 38 78 128z" fill="${cabelo}"/>`,
    barba: `<path d="M122 236c-16-96 34-140 80-138 52 2 90 46 76 138z" fill="${cabelo}"/>`,
  }
  const frente: Record<Rosto['estilo'], string> = {
    cachos: [[152, 160, 27], [184, 140, 28], [220, 142, 28], [250, 164, 25]].map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${cabelo}"/>`).join(''),
    curto: `<path d="M134 214c2-60 40-84 76-80 34 4 56 32 58 76-22-14-34-34-40-46-22 24-58 38-94 50z" fill="${cabelo}"/>`,
    velho: `<path d="M142 282c10 90 34 118 58 118s48-28 58-118c-18 24-36 20-58 20s-40 4-58-20z" fill="${cabelo}"/><path d="M168 278c18-14 46-14 64 0-20 8-44 8-64 0z" fill="${sombra}" opacity=".35"/>`,
    coroa: `<path d="M136 220c0-58 34-84 64-84s64 26 64 84c-18-40-40-52-64-52s-46 12-64 52z" fill="${cabelo}"/><path d="M138 142l8-58 28 32 26-44 26 44 28-32 8 58c-40-14-84-14-124 0z" fill="${detalhe}" stroke="#6d4b12" stroke-width="3"/><circle cx="200" cy="114" r="7" fill="#9b1c24"/>`,
    preso: `<path d="M134 214c4-56 34-80 66-80s62 24 66 80c-24-20-36-42-66-42s-42 22-66 42z" fill="${cabelo}"/>`,
    barba: `<path d="M134 210c4-54 36-78 68-78s60 24 64 78c-30-8-46-26-60-40-18 20-44 34-72 40z" fill="${cabelo}"/><path d="M140 262c8 60 32 82 60 82s52-22 60-82c-14 16-34 20-60 20s-46-4-60-20z" fill="${cabelo}" opacity=".82"/>`,
  }
  const extra = r.extra === 'argola' ? `<circle cx="272" cy="262" r="9" fill="none" stroke="#dfe3ea" stroke-width="4"/>` : r.extra === 'cicatriz' ? `<path d="M226 206l18 52" stroke="${sombra}" stroke-width="4" stroke-linecap="round"/>` : r.extra === 'sardas' ? [[160, 254], [168, 262], [178, 254], [222, 254], [232, 262], [240, 254]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.200" fill="${sombra}"/>`).join('') : ''
  return raster(svg(400, 480, `
    <defs><radialGradient id="f" cx=".5" cy=".38" r=".8"><stop offset="0" stop-color="${r.fundo[0]}"/><stop offset="1" stop-color="${r.fundo[1]}"/></radialGradient>
    <linearGradient id="p" x1="0" x2="1"><stop offset=".45" stop-color="${pele}"/><stop offset="1" stop-color="${sombra}"/></linearGradient></defs>
    <rect width="400" height="480" fill="url(#f)"/><circle cx="200" cy="215" r="150" fill="none" stroke="${detalhe}" stroke-opacity=".5" stroke-width="3"/><circle cx="200" cy="215" r="162" fill="none" stroke="${detalhe}" stroke-opacity=".25" stroke-width="1.500"/>
    ${tras[r.estilo]}
    <path d="M168 300h64v80h-64z" fill="${sombra}"/>
    <path d="M36 480c6-84 70-108 132-116 18 22 46 22 64 0 62 8 126 32 132 116z" fill="${roupa}"/><path d="M168 364c18 24 46 24 64 0l14 6c-24 40-68 40-92 0z" fill="${detalhe}"/><path d="M200 392v88" stroke="${detalhe}" stroke-width="4"/>
    <path d="M136 200c0-50 30-72 64-72s64 22 64 72c0 64-28 126-64 126s-64-62-64-126z" fill="url(#p)"/>
    ${frente[r.estilo]}
    <path d="M156 210q16-10 32 0M212 210q16-10 32 0" stroke="${cabelo}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M156 230q16-14 32 0q-16 11-32 0zM212 230q16-14 32 0q-16 11-32 0z" fill="#fbf6ea"/><circle cx="172" cy="229" r="7" fill="${olhos}"/><circle cx="228" cy="229" r="7" fill="${olhos}"/><circle cx="172" cy="229" r="3" fill="#120c08"/><circle cx="228" cy="229" r="3" fill="#120c08"/>
    <path d="M200 232c-3 14-9 22-6 26 4 4 10 3 13 1" stroke="${sombra}" stroke-width="3.500" fill="none" stroke-linecap="round"/>
    <path d="M182 284q18 9 36 0" stroke="${r.estilo === 'velho' ? '#7a4a3a' : '#7c2f2a'}" stroke-width="5" fill="none" stroke-linecap="round"/>${extra}`), 400, 480)
}

const morro = (y: number, a: number, cor: string, s: number) => {
  let d = `M0 480V${y}`
  for (let x = 0; x <= 720; x += 40) d += `L${x} ${y - Math.abs(Math.sin(x * 0.011 * s + s)) * a - Math.abs(Math.sin(x * 0.037 + s)) * a * 0.3}`
  return `<path d="${d}V480z" fill="${cor}"/>`
}
const pinheiro = (x: number, y: number, h: number, c: string) => `<path d="M${x} ${y - h}l${h * 0.24} ${h * 0.4}h-${h * 0.1}l${h * 0.18} ${h * 0.35}h-${h * 0.64}l${h * 0.18}-${h * 0.35}h-${h * 0.1}zM${x - 3} ${y - h * 0.26}h6v${h * 0.26}h-6z" fill="${c}"/>`
export type Cenario = 'cidadela' | 'porto' | 'floresta' | 'pantano' | 'ruinas' | 'vulcao' | 'gelo' | 'rio'
export function paisagem(k: Cenario): Promise<string> {
  const ceu: Record<Cenario, [string, string]> = { cidadela: ['#2b3350', '#d99a5b'], porto: ['#7fa5ab', '#f1d6a4'], floresta: ['#2c4a45', '#a9bd92'], pantano: ['#4a5540', '#c9c186'], ruinas: ['#5a3a4c', '#eeb27a'], vulcao: ['#2a1a22', '#c2492c'], gelo: ['#7d9cba', '#eef3f4'], rio: ['#6d8fae', '#f3dcb0'] }
  const torre = (x: number, y: number, w: number, h: number, c: string) => `<path d="M${x} ${y}v-${h}h${w}v${h}zM${x - 5} ${y - h}l${w / 2 + 5}-${w * 1.1} ${w / 2 + 5} ${w * 1.1}z" fill="${c}"/><rect x="${x + w / 2 - 3}" y="${y - h + 16}" width="6" height="12" fill="#ffd27a"/>`
  const cena: Record<Cenario, string> = {
    cidadela: morro(330, 90, '#3b3f5c', 1) + torre(300, 330, 60, 170, '#1f2135') + torre(250, 340, 40, 100, '#262840') + torre(372, 340, 44, 120, '#262840') + torre(430, 350, 30, 70, '#2c2f49') + morro(390, 50, '#191a2a', 2.3) + `<circle cx="330" cy="150" r="34" fill="#ffcf70" opacity=".35"/><circle cx="330" cy="150" r="9" fill="#fff0c2"/>`,
    porto: `<path d="M0 300h720v180H0z" fill="#3f7078"/><path d="M0 330q90-14 180 0t180 0 180 0 180 0M0 380q90-14 180 0t180 0 180 0 180 0" stroke="#8fb9b6" stroke-width="4" fill="none"/>` + torre(80, 312, 34, 90, '#5b4334') + torre(126, 312, 50, 60, '#6c5140') + torre(188, 312, 28, 120, '#4d382c') + `<path d="M400 330h170l-30 44H430z" fill="#4b2e1e"/><path d="M480 326V170M486 180c60 20 76 80 72 130h-72zM472 196c-40 24-54 70-56 114h56z" fill="#f2e3c4" stroke="#4b2e1e" stroke-width="5"/>`,
    floresta: morro(280, 70, '#5e7f6c', 1.4) + Array.from({ length: 26 }, (_, i) => pinheiro(i * 29, 370 + (i % 3) * 14, 130 + (i * 37) % 90, i % 2 ? '#27483d' : '#34594a')).join('') + Array.from({ length: 12 }, (_, i) => pinheiro(i * 66 + 10, 480, 190 + (i * 53) % 80, '#142b25')).join(''),
    pantano: morro(290, 40, '#69704c', 1.1) + `<path d="M0 330h720v150H0z" fill="#55604a"/><ellipse cx="220" cy="380" rx="170" ry="22" fill="#a7a873"/><ellipse cx="520" cy="430" rx="190" ry="24" fill="#93966a"/>` + Array.from({ length: 44 }, (_, i) => { const x = (i * 83) % 720, y = 480 - (i % 5) * 26, h = 80 + (i * 29) % 80; return `<path d="M${x} ${y}q4-${h / 2} ${i % 2 ? 6 : -6}-${h}" stroke="#2f3a28" stroke-width="3" fill="none"/><rect x="${x + (i % 2 ? 2 : -10)}" y="${y - h - 14}" width="8" height="28" rx="4" fill="#5a3b22"/>` }).join(''),
    ruinas: morro(340, 40, '#7a4f52', 1.7) + [90, 170, 250, 420, 500, 580].map((x, i) => `<path d="M${x} 400v-${[190, 120, 210, 160, 220, 90][i]}h34v${[190, 120, 210, 160, 220, 90][i]}zM${x - 8} 400h50v14h-50z" fill="#3d2733"/>`).join('') + `<path d="M84 205h210v20H84z" fill="#3d2733"/><path d="M0 410h720v70H0z" fill="#2a1a24"/><circle cx="360" cy="380" r="50" fill="#ffb347" opacity=".35"/><circle cx="360" cy="380" r="14" fill="#fff0c0"/>`,
    vulcao: `<path d="M120 480L300 150q60 26 120 0l190 330z" fill="#3a1f24"/><path d="M300 150q60 26 120 0l-22 60 10 80-34-40-16 120-18-140-24 40z" fill="#ff7b2e"/><g fill="#5a3a3e" opacity=".85"><circle cx="350" cy="110" r="42"/><circle cx="400" cy="76" r="54"/><circle cx="470" cy="50" r="46"/></g>` + morro(440, 34, '#1a0f14', 2),
    gelo: morro(260, 150, '#b8cddb', 1.2) + morro(340, 110, '#dfe9ef', 1.9) + `<path d="M0 400h720v80H0z" fill="#f7fafb"/>` + [130, 240, 540, 610].map((x, i) => pinheiro(x, 420 + i * 8, 90, '#58748a')).join(''),
    rio: morro(280, 90, '#6f8a7c', 1.3) + `<path d="M0 320h720v160H0z" fill="#5b7a52"/><path d="M400 318c-90 30 60 50-40 86-60 24-160 36-190 76h330c-10-46 70-60 60-100-8-30-110-30-120-62z" fill="#7fb0c4"/>` + [60, 110, 600, 660].map((x) => pinheiro(x, 420, 120, '#2e4a34')).join(''),
  }
  return raster(svg(720, 480, `<defs><linearGradient id="c" x2="0" y2="1"><stop stop-color="${ceu[k][0]}"/><stop offset=".72" stop-color="${ceu[k][1]}"/></linearGradient></defs><rect width="720" height="480" fill="url(#c)"/>${cena[k]}`), 720, 480)
}

/** Emblemas das fichas de objetos, criaturas, povos… */
export function emblema(id: string): Promise<string> {
  const chama = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0-80c18 40 52 56 52 100a52 52 0 0 1-104 0c0-24 12-36 24-52 4 16 12 24 20 24 8-28-4-52 8-72z" fill="#ff8a3a"/><path d="M4-20c8 20 24 28 24 48a28 28 0 0 1-56 0c0-14 8-20 14-28 4 8 8 12 12 10 4-12 0-20 6-30z" fill="#ffe9a8"/></g>`
  const D: Record<string, [string, string, string]> = {
    brasa: ['#7a2a22', '#1c0d14', `<circle cx="360" cy="240" r="150" fill="#ff8a3a" opacity=".22"/><circle cx="360" cy="240" r="105" fill="#ff8a3a" opacity=".3"/>${chama(360, 250, 1.3)}`],
    lanterna: ['#3c4668', '#12142a', `<circle cx="360" cy="260" r="150" fill="#ffcf70" opacity=".2"/><path d="M325 95a35 35 0 0 1 70 0" fill="none" stroke="#c98f4a" stroke-width="10"/><path d="M290 150l70-55 70 55zM285 380h150v26H285z" fill="#c98f4a"/><path d="M300 150h120l14 230H286z" fill="#ffe2a0" opacity=".28" stroke="#c98f4a" stroke-width="8"/>${chama(360, 300, 0.8)}`],
    corvo: ['#8b9298', '#33383f', `<path d="M210 300c40-90 120-120 190-100 20-44 78-46 92 0l54 20-54 14c-6 90-90 136-180 120l-130 60 50-70z" fill="#22252c"/><path d="M280 290c50-10 110 0 140 40-60 20-130 14-190-4z" fill="#3d424c"/><circle cx="462" cy="204" r="7" fill="#ffd27a"/><g fill="#5a6068">${Array.from({ length: 22 }, (_, i) => `<circle cx="${150 + (i * 97) % 430}" cy="${330 + (i * 41) % 120}" r="${2 + (i % 4)}"/>`).join('')}</g>`],
    povosal: ['#8fc0c0', '#2c5f6b', `<path d="M210 320h300l-50 66H260z" fill="#4b2e1e"/><path d="M356 316V90M364 100c90 30 120 120 110 204H364zM348 130c-70 30-96 100-98 174h98z" fill="#f6ead0" stroke="#4b2e1e" stroke-width="7"/><path d="M130 400q58-22 116 0t116 0 116 0 116 0" stroke="#d9efec" stroke-width="8" fill="none"/>`],
    ordem: ['#5d4582', '#1d1630', `<path d="M250 90h220v170c0 80-60 120-110 146-50-26-110-66-110-146z" fill="#2a1f45" stroke="#e2b45c" stroke-width="10"/>${chama(360, 230, 1)}<path d="M290 350l140 0" stroke="#e2b45c" stroke-width="5"/>`],
    canto: ['#a34a2c', '#241018', `<g fill="none" stroke="#ffcf70" stroke-linecap="round">${[60, 100, 140, 180].map((r, i) => `<path d="M${360 - r} 250a${r} ${r} 0 0 1 ${r * 2} 0" stroke-width="${9 - i * 1.6}" opacity="${1 - i * 0.2}"/>`).join('')}</g>${chama(360, 310, 1)}`],
    casavenn: ['#7a3040', '#251019', `<path d="M330 400V210h60v190zM318 210h84l-14-26h-56zM336 184v-50h48v50zM330 134l30-44 30 44z" fill="#e2b45c"/><g fill="#e2b45c"><path d="M290 370c-70-20-100-80-96-150 50 20 90 70 96 150zM430 370c70-20 100-80 96-150-50 20-90 70-96 150z" opacity=".75"/></g><circle cx="360" cy="160" r="10" fill="#fff3c4"/>`],
    ashae: ['#e2b45c', '#8a4a2a', `<g stroke="#fff1c9" stroke-width="7" stroke-linecap="round">${Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8, r = i % 2 ? 165 : 190; return `<path d="M${360 + Math.cos(a) * 130} ${240 + Math.sin(a) * 130}L${360 + Math.cos(a) * r} ${240 + Math.sin(a) * r}"/>` }).join('')}</g><path d="M290 220c0-60 30-90 70-90s70 30 70 90c0 70-34 124-70 124s-70-54-70-124z" fill="#fff1c9"/><path d="M270 330c-20-130 0-220 90-220s110 90 90 220c-4-90-20-160-90-160s-86 70-90 160z" fill="#6a2f28"/>`],
  }
  const [a, b, d] = D[id]
  return raster(svg(720, 480, `<defs><radialGradient id="e" r=".75"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs><rect width="720" height="480" fill="url(#e)"/>${d}`), 720, 480)
}

/** Capa: a torre, a brasa no vidro e o mar de montanhas. Sem letras (a Diagramação escreve o título). */
export const capa = (titulo: boolean) => raster(svg(800, 1200, `
  <defs><linearGradient id="n" x2="0" y2="1"><stop stop-color="#10142b"/><stop offset=".55" stop-color="#4a2a45"/><stop offset=".8" stop-color="#c8683a"/></linearGradient><radialGradient id="g"><stop stop-color="#fff3c4"/><stop offset=".25" stop-color="#ffb347" stop-opacity=".9"/><stop offset="1" stop-color="#ff7b2e" stop-opacity="0"/></radialGradient></defs>
  <rect width="800" height="1200" fill="url(#n)"/>${Array.from({ length: 90 }, (_, i) => `<circle cx="${(i * 197) % 800}" cy="${(i * 131) % 560}" r="${1 + (i % 3) * 0.7}" fill="#f7e6bd" opacity="${0.35 + (i % 5) * 0.12}"/>`).join('')}
  <path d="M0 860l110-150 90 90 130-190 120 170 90-90 120 150 140-120v480H0z" fill="#3a2140"/><path d="M0 980l160-120 130 90 150-140 160 130 200-110v370H0z" fill="#241530"/>
  <path d="M345 1200l22-520h66l22 520z" fill="#0f0a18"/><path d="M340 680h120l-14-34H354z" fill="#0f0a18"/><path d="M356 646l12-110h64l12 110z" fill="#ffcf70" opacity=".28" stroke="#0f0a18" stroke-width="8"/><path d="M350 540l50-70 50 70z" fill="#0f0a18"/>
  <circle cx="400" cy="600" r="260" fill="url(#g)" opacity=".75"/><path d="M400 556c10 26 26 34 26 56a26 26 0 0 1-52 0c0-12 6-18 12-26 2 8 6 12 10 12 4-14-2-26 4-42z" fill="#fff3c4"/>
  <path d="M0 1120l200-60 200 50 220-70 180 60v100H0z" fill="#0c0814"/><rect x="26" y="26" width="748" height="1148" fill="none" stroke="#d9b264" stroke-width="3"/><rect x="38" y="38" width="724" height="1124" fill="none" stroke="#d9b264" stroke-width="1"/>
  ${titulo ? `<g text-anchor="middle" fill="#f3dca4" font-family="Cinzel, Georgia, serif"><text x="400" y="180" font-size="40" letter-spacing="8">A GUARDIÃ</text><text x="400" y="222" font-size="22" letter-spacing="6">DAS</text><text x="400" y="312" font-size="92" letter-spacing="6">BRASAS</text><text x="400" y="1090" font-size="26" letter-spacing="7">HELENA PRADO</text></g>` : ''}`), 800, 1200, 0.88)
