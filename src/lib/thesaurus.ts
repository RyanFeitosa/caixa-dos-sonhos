/**
 * Dicionário de sinônimos offline (português do Brasil) com flexão.
 * Cada verbete tem grupos: no sentido da palavra, mais fortes, literárias, coloquiais e raras.
 * Os sinônimos voltam já flexionados no mesmo tempo/pessoa (olhou → mirou, observou…).
 */
export type Pos = 'v' | 'a' | 's'
export interface Entry { lemma: string; pos: Pos; groups: [string[], string[], string[], string[], string[]] }
export const GROUP_LABELS = ['No sentido de', 'Mais fortes', 'Literárias', 'Coloquiais', 'Raras'] as const

const L = (s: string) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : [])
const E = (pos: Pos, lemma: string, a: string, b = '', c = '', d = '', e = ''): Entry => ({ lemma, pos, groups: [L(a), L(b), L(c), L(d), L(e)] })

export const ENTRIES: Entry[] = [
  // ---------- verbos ----------
  E('v', 'olhar', 'mirar, observar, examinar, fitar', 'encarar, cravar os olhos', 'contemplar, espreitar, perscrutar, admirar', 'espiar, reparar', 'relancear'),
  E('v', 'observar', 'olhar, examinar, notar, reparar', 'escrutinar', 'contemplar, perscrutar', 'espiar'),
  E('v', 'dizer', 'falar, declarar, afirmar, comentar', 'exclamar, bradar, vociferar', 'proferir, murmurar, sussurrar', 'soltar, mandar', 'redarguir'),
  E('v', 'falar', 'dizer, conversar, comentar, contar', 'discursar, bradar', 'proferir, pronunciar, expressar', 'papear, tagarelar', 'palrar'),
  E('v', 'andar', 'caminhar, seguir, avançar, passar', 'marchar, disparar', 'vagar, perambular, deambular', 'zanzar', 'palmilhar'),
  E('v', 'caminhar', 'andar, seguir, avançar', 'marchar', 'vagar, peregrinar, trilhar', 'zanzar', 'palmilhar'),
  E('v', 'correr', 'disparar, acelerar, apressar-se', 'galopar, voar', 'precipitar-se', 'dar no pé'),
  E('v', 'sorrir', 'rir', 'gargalhar', 'esboçar um sorriso, abrir um sorriso', 'dar um sorrisinho'),
  E('v', 'rir', 'sorrir, gargalhar', 'gargalhar', 'rir-se', 'morrer de rir', 'casquinar'),
  E('v', 'chorar', 'lacrimejar, soluçar, lamentar', 'prantear, debulhar-se em lágrimas', 'verter lágrimas, lastimar', 'abrir o berreiro', 'lacrimar'),
  E('v', 'gritar', 'berrar, exclamar, chamar', 'bradar, urrar, vociferar, rugir', 'clamar, bramir', 'esgoelar-se', 'ulular'),
  E('v', 'sussurrar', 'murmurar, cochichar, segredar', '', 'ciciar, murmurejar', 'falar baixinho', 'rumorejar'),
  E('v', 'murmurar', 'sussurrar, cochichar', '', 'ciciar', '', 'rumorejar'),
  E('v', 'pensar', 'refletir, imaginar, considerar, ponderar', '', 'meditar, cogitar, conjecturar', 'matutar, encucar', 'cismar'),
  E('v', 'sentir', 'perceber, notar, experimentar', 'padecer, sofrer', 'pressentir, vislumbrar'),
  E('v', 'ver', 'avistar, enxergar, notar, perceber', 'flagrar', 'vislumbrar, divisar, entrever', 'sacar', 'lobrigar'),
  E('v', 'pegar', 'segurar, apanhar, agarrar, tomar', 'arrancar, empunhar', 'recolher', 'catar', 'arrebatar'),
  E('v', 'segurar', 'agarrar, prender, sustentar, apertar', 'cerrar', 'empunhar, amparar', 'pegar'),
  E('v', 'abrir', 'destrancar, escancarar', 'arrombar', 'descerrar, franquear', '', 'entreabrir'),
  E('v', 'fechar', 'trancar, cerrar, encostar', 'bater', 'selar', '', 'ocluir'),
  E('v', 'voltar', 'retornar, regressar', '', 'tornar, retroceder'),
  E('v', 'entrar', 'adentrar, ingressar, passar', 'invadir, irromper', 'penetrar'),
  E('v', 'chegar', 'aproximar-se, alcançar, aparecer', 'irromper', 'acercar-se, achegar-se, despontar', 'pintar', 'abeirar-se'),
  E('v', 'parar', 'deter-se, estacar, interromper-se', 'travar', 'quedar-se, imobilizar-se', 'empacar', 'sustar'),
  E('v', 'esperar', 'aguardar', '', 'ansiar'),
  E('v', 'perguntar', 'indagar, questionar', 'interrogar', 'inquirir, sondar', '', 'perquirir'),
  E('v', 'responder', 'retrucar, replicar, rebater', '', 'tornar, redarguir', '', 'obtemperar'),
  E('v', 'tocar', 'roçar, encostar, tatear', 'apalpar', 'afagar, acariciar', '', 'tanger'),
  E('v', 'cair', 'despencar, tombar, desabar', 'desmoronar', 'ruir, prostrar-se', 'estatelar-se', 'baquear'),
  E('v', 'levantar', 'erguer, alçar, elevar', '', 'soerguer'),
  E('v', 'virar', 'girar, voltar-se, rodar', '', 'volver'),
  E('v', 'puxar', 'arrastar, atrair', 'arrancar'),
  E('v', 'empurrar', 'afastar, impelir', 'repelir'),
  E('v', 'mostrar', 'exibir, revelar, apresentar, indicar', 'ostentar', 'evidenciar, desvelar'),
  E('v', 'lembrar', 'recordar, rememorar', '', 'evocar, reviver', '', 'relembrar'),
  E('v', 'esquecer', 'deslembrar', '', 'olvidar'),
  E('v', 'tentar', 'procurar, buscar, experimentar', '', 'intentar, empenhar-se'),
  E('v', 'encontrar', 'achar, descobrir, deparar-se com', '', '', 'topar com'),
  E('v', 'procurar', 'buscar, caçar', 'vasculhar, revirar', 'rebuscar', 'catar', 'esquadrinhar'),
  E('v', 'deixar', 'largar, abandonar, soltar'),
  E('v', 'ficar', 'permanecer, continuar, manter-se', '', 'quedar-se'),
  E('v', 'suspirar', 'arfar, ofegar'),
  E('v', 'tremer', 'estremecer, tiritar, vibrar', 'chacoalhar'),
  E('v', 'abraçar', 'envolver, apertar, enlaçar'),
  E('v', 'matar', 'assassinar, eliminar, executar', 'trucidar, massacrar, chacinar', 'ceifar, imolar', 'apagar, despachar'),
  E('v', 'morrer', 'falecer, perecer, sucumbir', '', 'expirar, finar-se', 'bater as botas'),
  E('v', 'lutar', 'combater, batalhar, enfrentar', '', 'pelejar, guerrear', 'brigar'),
  E('v', 'atacar', 'investir, avançar, agredir', 'assaltar', 'arremeter'),
  E('v', 'fugir', 'escapar, correr', 'disparar', 'evadir-se', 'dar no pé, vazar'),
  E('v', 'brilhar', 'cintilar, faiscar, reluzir', 'resplandecer, fulgurar', 'rutilar, refulgir', '', 'coruscar'),
  E('v', 'começar', 'iniciar, principiar, passar a', '', 'encetar'),
  E('v', 'terminar', 'acabar, concluir, encerrar, finalizar', '', 'findar, ultimar'),
  E('v', 'querer', 'desejar, pretender, almejar', 'ansiar'),
  E('v', 'precisar', 'necessitar', '', 'carecer'),
  E('v', 'conseguir', 'obter, alcançar', '', 'lograr'),
  E('v', 'mexer', 'mover, agitar'),
  E('v', 'acordar', 'despertar'),
  E('v', 'dormir', 'adormecer, repousar', 'apagar', '', 'cochilar'),
  E('v', 'gostar', 'apreciar', 'adorar', 'estimar'),
  // ---------- adjetivos ----------
  E('a', 'bonito', 'belo, lindo, atraente', 'deslumbrante, estonteante', 'formoso, gracioso, encantador', '', 'venusto'),
  E('a', 'lindo', 'belo, bonito', 'deslumbrante', 'formoso'),
  E('a', 'grande', 'enorme, amplo, vasto', 'colossal, gigantesco, descomunal', 'imenso, vultoso', '', 'ingente'),
  E('a', 'pequeno', 'miúdo, diminuto, reduzido', 'minúsculo, ínfimo', 'exíguo', 'pequenino'),
  E('a', 'triste', 'abatido, desanimado, tristonho', 'arrasado, desolado, devastado', 'melancólico, sombrio, pesaroso', 'jururu, cabisbaixo', 'merencório'),
  E('a', 'feliz', 'contente, alegre, satisfeito', 'radiante, eufórico, exultante', 'jubiloso, venturoso', '', 'ledo'),
  E('a', 'escuro', 'sombrio, negro, obscuro', 'tenebroso', 'lúgubre, umbroso', '', 'caliginoso'),
  E('a', 'frio', 'gelado, gélido', 'glacial, congelante', 'frígido', '', 'álgido'),
  E('a', 'quente', 'morno, cálido, abafado', 'escaldante, ardente, abrasador', 'tórrido'),
  E('a', 'forte', 'robusto, vigoroso, resistente', 'possante, poderoso', 'hercúleo, intenso'),
  E('a', 'rápido', 'veloz, ágil, ligeiro', 'vertiginoso, fulminante', 'célere, lesto', '', 'lépido'),
  E('a', 'lento', 'vagaroso, demorado, lerdo', 'arrastado', 'moroso, pausado', '', 'tardo'),
  E('a', 'estranho', 'esquisito, curioso, incomum', 'bizarro, insólito', 'singular, peculiar', '', 'estrambótico'),
  E('a', 'antigo', 'velho, remoto, ancestral', 'milenar, arcaico', 'vetusto, primevo', '', 'provecto'),
  E('a', 'velho', 'idoso, antigo, gasto', 'decrépito', 'vetusto, encanecido'),
  E('a', 'cansado', 'exausto, esgotado, fatigado', 'extenuado', 'alquebrado, combalido', 'morto', 'lasso'),
  E('a', 'assustado', 'amedrontado, apavorado, receoso', 'aterrorizado, horrorizado', 'temeroso, sobressaltado', 'cabreiro', 'pávido'),
  E('a', 'furioso', 'irritado, zangado, bravo', 'possesso, enfurecido, colérico', 'irado, iracundo', '', 'sanhudo'),
  E('a', 'calmo', 'tranquilo, sereno, sossegado', '', 'plácido, quieto'),
  E('a', 'silencioso', 'quieto, calado, mudo', '', 'taciturno', '', 'silente'),
  E('a', 'terrível', 'horrível, pavoroso, assustador', 'atroz, monstruoso, medonho', 'funesto, nefasto'),
  E('a', 'perigoso', 'arriscado, ameaçador', 'letal, mortal', 'temerário, traiçoeiro'),
  // ---------- substantivos ----------
  E('s', 'rosto', 'face, cara, semblante', '', 'fisionomia, feição'),
  E('s', 'voz', 'tom, timbre, fala'),
  E('s', 'silêncio', 'quietude, calma, sossego', '', 'mutismo, quietação'),
  E('s', 'medo', 'temor, receio, pavor', 'terror, pânico, horror', 'apreensão'),
  E('s', 'raiva', 'ira, fúria, cólera, irritação', 'ódio', 'rancor', '', 'sanha'),
  E('s', 'dor', 'sofrimento, aflição, tormento', 'agonia, martírio', 'pesar, mágoa'),
  E('s', 'sombra', 'escuridão, penumbra, breu', 'treva', 'umbra'),
  E('s', 'luz', 'claridade, brilho, clarão', 'fulgor, esplendor', 'lume, luminosidade'),
  E('s', 'caminho', 'trilha, estrada, rota, via', '', 'senda, vereda'),
  E('s', 'porta', 'entrada, passagem', '', 'portal, umbral'),
  E('s', 'lágrima', 'choro', '', 'pranto'),
  E('s', 'coração', 'peito, alma', '', 'âmago'),
]

// ---------------- Flexão ----------------
export type Tense = 'inf' | 'pres1s' | 'pres3s' | 'pres3p' | 'pret1s' | 'pret3s' | 'pret3p' | 'imp3s' | 'imp3p' | 'mqp3s' | 'fut3s' | 'cond3s' | 'ger' | 'part'
// 3ª pessoa antes da 1ª: em formas iguais (disse), a narração em terceira pessoa é a mais comum
const TENSES: Tense[] = ['inf', 'pres3s', 'pres3p', 'pret3s', 'pret3p', 'imp3s', 'imp3p', 'mqp3s', 'fut3s', 'cond3s', 'ger', 'part', 'pres1s', 'pret1s']
const END: Record<'ar' | 'er' | 'ir', Record<Tense, string>> = {
  ar: { inf: 'ar', pres1s: 'o', pres3s: 'a', pres3p: 'am', pret1s: 'ei', pret3s: 'ou', pret3p: 'aram', imp3s: 'ava', imp3p: 'avam', mqp3s: 'ara', fut3s: 'ará', cond3s: 'aria', ger: 'ando', part: 'ado' },
  er: { inf: 'er', pres1s: 'o', pres3s: 'e', pres3p: 'em', pret1s: 'i', pret3s: 'eu', pret3p: 'eram', imp3s: 'ia', imp3p: 'iam', mqp3s: 'era', fut3s: 'erá', cond3s: 'eria', ger: 'endo', part: 'ido' },
  ir: { inf: 'ir', pres1s: 'o', pres3s: 'e', pres3p: 'em', pret1s: 'i', pret3s: 'iu', pret3p: 'iram', imp3s: 'ia', imp3p: 'iam', mqp3s: 'ira', fut3s: 'irá', cond3s: 'iria', ger: 'indo', part: 'ido' },
}
/** Verbos irregulares (só as formas que fogem da regra). */
const IRREG: Record<string, Partial<Record<Tense, string>>> = {
  dizer: { pres1s: 'digo', pres3s: 'diz', pret1s: 'disse', pret3s: 'disse', pret3p: 'disseram', mqp3s: 'dissera', fut3s: 'dirá', cond3s: 'diria', part: 'dito' },
  ver: { pres1s: 'vejo', pres3s: 'vê', pres3p: 'veem', pret1s: 'vi', pret3s: 'viu', pret3p: 'viram', imp3s: 'via', imp3p: 'viam', mqp3s: 'vira', ger: 'vendo', part: 'visto' },
  rir: { pres1s: 'rio', pres3s: 'ri', pres3p: 'riem', pret3s: 'riu', imp3s: 'ria', imp3p: 'riam' },
  sorrir: { pres1s: 'sorrio', pres3s: 'sorri', pres3p: 'sorriem', imp3s: 'sorria', imp3p: 'sorriam' },
  cair: { pres1s: 'caio', pres3s: 'cai', pres3p: 'caem', pret1s: 'caí', pret3s: 'caiu', pret3p: 'caíram', imp3s: 'caía', imp3p: 'caíam', mqp3s: 'caíra', ger: 'caindo', part: 'caído' },
  querer: { pres1s: 'quero', pres3s: 'quer', pret1s: 'quis', pret3s: 'quis', pret3p: 'quiseram', mqp3s: 'quisera' },
  fugir: { pres1s: 'fujo', pres3s: 'foge', pres3p: 'fogem' },
  sentir: { pres1s: 'sinto' },
  conseguir: { pres1s: 'consigo' },
  perseguir: { pres1s: 'persigo' },
  dormir: { pres1s: 'durmo' },
  abrir: { part: 'aberto' },
  entreabrir: { part: 'entreaberto' },
  reluzir: { pres3s: 'reluz' },
  obter: { pres1s: 'obtenho', pres3s: 'obtém', pres3p: 'obtêm', pret1s: 'obtive', pret3s: 'obteve', pret3p: 'obtiveram', imp3s: 'obtinha', imp3p: 'obtinham', mqp3s: 'obtivera', part: 'obtido' },
  ruir: { pres3s: 'rui', pret3s: 'ruiu', pret3p: 'ruíram', imp3s: 'ruía', imp3p: 'ruíam', ger: 'ruindo', part: 'ruído' },
  expirar: {},
  voar: { pres1s: 'voo' },
  passear: {},
  ler: { pres3s: 'lê', pres3p: 'leem' },
  dar: { pres1s: 'dou', pres3s: 'dá', pres3p: 'dão', pret1s: 'dei', pret3s: 'deu', pret3p: 'deram', mqp3s: 'dera', fut3s: 'dará', cond3s: 'daria' },
  pôr: { pres1s: 'ponho', pres3s: 'põe', pres3p: 'põem', pret3s: 'pôs', pret3p: 'puseram', imp3s: 'punha', imp3p: 'punham', ger: 'pondo', part: 'posto' },
}

function conjBase(inf: string, t: Tense): string {
  if (IRREG[inf]?.[t]) return IRREG[inf][t]!
  const kind = inf.slice(-2) as 'ar' | 'er' | 'ir'
  if (!END[kind]) return inf
  const stem = inf.slice(0, -2)
  if (kind === 'ar' && stem.endsWith('e') && ['pres1s', 'pres3s', 'pres3p'].includes(t)) return stem + 'i' + END.ar[t] // passear → passeia
  if (t === 'pret1s' && kind === 'ar') {
    if (stem.endsWith('c')) return stem.slice(0, -1) + 'quei'
    if (stem.endsWith('g')) return stem + 'uei'
    if (stem.endsWith('ç')) return stem.slice(0, -1) + 'cei'
  }
  if (t === 'pres1s' && kind !== 'ar') {
    if (stem.endsWith('c')) return stem.slice(0, -1) + 'ço' // conhecer → conheço
    if (stem.endsWith('g')) return stem.slice(0, -1) + 'jo' // reagir → reajo
    if (stem.endsWith('gu')) return stem.slice(0, -2) + 'go'
  }
  return stem + END[kind][t]
}

/** Conjuga também expressões ("cravar os olhos") e pronominais ("apressar-se"). */
export function conjugate(lemma: string, t: Tense): string {
  const [head, ...rest] = lemma.split(' ')
  const m = head.match(/^(.+?)-(se)$/)
  const verb = m ? m[1] : head
  let form = conjBase(verb, t)
  if (m) form = t === 'inf' ? `${verb}-se` : t === 'ger' ? `${form}-se` : `${form}-se`
  return [form, ...rest].join(' ')
}

type AForm = 'ms' | 'fs' | 'mp' | 'fp'
function inflectAdj(lemma: string, f: AForm): string {
  const pl = (w: string) => {
    if (/[aeiouáéíóúâêô]$/.test(w)) return w + 's'
    if (/ável$/.test(w)) return w.replace(/ável$/, 'áveis')
    if (/ível$/.test(w)) return w.replace(/ível$/, 'íveis')
    if (/al$/.test(w)) return w.replace(/al$/, 'ais')
    if (/il$/.test(w)) return w.replace(/il$/, 'is')
    if (/m$/.test(w)) return w.replace(/m$/, 'ns')
    if (/[rsz]$/.test(w)) return w + 'es'
    return w + 's'
  }
  let w = lemma
  if (f === 'fs' || f === 'fp') {
    if (w.endsWith('o')) w = w.slice(0, -1) + 'a'
    else if (w.endsWith('or')) w = w + 'a'
  }
  return f === 'mp' || f === 'fp' ? pl(w) : w
}
const inflectNoun = (lemma: string, plural: boolean) => (plural ? inflectAdj(lemma, 'mp') : lemma)

// ---------------- Índice: forma → verbete + flexão ----------------
export interface Hit { entry: Entry; form: string }
const strip = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')
let INDEX: Map<string, Hit[]> | null = null
function index() {
  if (INDEX) return INDEX
  INDEX = new Map()
  const add = (w: string, h: Hit) => { const k = w.toLowerCase(); const l = INDEX!.get(k) ?? []; if (!l.some((x) => x.entry === h.entry && x.form === h.form)) l.push(h); INDEX!.set(k, l) }
  for (const e of ENTRIES) {
    if (e.pos === 'v') for (const t of TENSES) add(conjugate(e.lemma, t).split(' ')[0].replace(/-se$/, ''), { entry: e, form: t })
    else if (e.pos === 'a') for (const f of ['ms', 'fs', 'mp', 'fp'] as AForm[]) add(inflectAdj(e.lemma, f), { entry: e, form: f })
    else { add(e.lemma, { entry: e, form: 's' }); add(inflectNoun(e.lemma, true), { entry: e, form: 'p' }) }
  }
  return INDEX
}

const CLITIC = /-(o|a|os|as|lo|la|los|las|lhe|lhes|se|me|te|nos|vos)$/i

/** Procura a palavra no dicionário. Devolve o verbete e a flexão em que ela aparece. */
export function lookup(word: string): Hit | null {
  const w = word.toLowerCase().replace(CLITIC, '')
  const hits = index().get(w)
  if (!hits?.length) return null
  // Preferir verbos quando ambíguo (olhar/olhar)
  return hits.find((h) => h.entry.pos === 'v') ?? hits[0]
}

/** Chave para contar repetições: mesma palavra em qualquer flexão conta junto. */
export function lemmaKey(word: string): string {
  const h = lookup(word)
  if (h) return `${h.entry.pos}:${h.entry.lemma}`
  return strip(word.toLowerCase().replace(CLITIC, ''))
}

function matchCase(src: string, out: string) {
  if (src.length > 1 && src === src.toUpperCase()) return out.toUpperCase()
  if (src[0] === src[0].toUpperCase()) return out[0].toUpperCase() + out.slice(1)
  return out
}

export interface Suggestion { label: string; words: string[] }

/** Sinônimos já flexionados como a palavra original, agrupados. */
export function synonyms(word: string): { hit: Hit; groups: Suggestion[] } | null {
  const hit = lookup(word)
  if (!hit) return null
  const clitic = word.match(CLITIC)?.[0] ?? ''
  const flex = (s: string) => {
    let out: string
    if (hit.entry.pos === 'v') out = conjugate(s, hit.form as Tense)
    else if (hit.entry.pos === 'a') out = inflectAdj(s, hit.form as AForm)
    else out = inflectNoun(s, hit.form === 'p')
    // não duplica pronome: "apressou-se" + clítico "-o" fica só "apressou-se"
    if (clitic && !/-se\b/.test(out)) { if (out.includes(' ')) return ''; out += clitic }
    return matchCase(word, out)
  }
  const groups = hit.entry.groups
    .map((g, i) => ({ label: i === 0 ? `${GROUP_LABELS[0]} “${hit.entry.lemma}”` : GROUP_LABELS[i], words: g.map(flex).filter((x) => x && x.toLowerCase() !== word.toLowerCase()) }))
    .filter((g) => g.words.length)
  return { hit, groups }
}

/** Descrição curta da flexão, mostrada no cartão (ex.: "verbo · passado, ele/ela"). */
export function describe(hit: Hit): string {
  if (hit.entry.pos === 'a') return `adjetivo · ${{ ms: 'masculino', fs: 'feminino', mp: 'masculino plural', fp: 'feminino plural' }[hit.form as AForm]}`
  if (hit.entry.pos === 's') return `substantivo · ${hit.form === 'p' ? 'plural' : 'singular'}`
  const T: Record<Tense, string> = {
    inf: 'infinitivo', pres1s: 'presente, eu', pres3s: 'presente, ele/ela', pres3p: 'presente, eles/elas', pret1s: 'passado, eu', pret3s: 'passado, ele/ela',
    pret3p: 'passado, eles/elas', imp3s: 'imperfeito, ele/ela', imp3p: 'imperfeito, eles/elas', mqp3s: 'mais-que-perfeito', fut3s: 'futuro', cond3s: 'condicional', ger: 'gerúndio', part: 'particípio',
  }
  return `verbo · ${T[hit.form as Tense]}`
}
