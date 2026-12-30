import Dexie, { type Table } from 'dexie'

/**
 * Banco local (IndexedDB via Dexie). Tudo é salvo primeiro aqui: o app funciona 100% offline.
 *
 * Todo registro de conteúdo herda `Base`: id global (UUID), dono, timestamps e exclusão lógica.
 * Isso permite que a futura sincronização em nuvem faça merge por `updatedAt` sem reescrever o banco.
 */
export interface Base {
  id: string
  ownerId: string
  createdAt: number
  updatedAt: number
  deletedAt?: number | null
}

export interface Profile {
  id: string
  name: string
  email?: string
  mode: 'local' | 'conta'
  passHash: string
  salt: string
  iterations: number
  createdAt: number
  lastLoginAt?: number
  /** Dados da autora (aparecem na orelha, folha de rosto e exportações). */
  penName?: string
  bio?: string
  photo?: string | null
  site?: string
  social?: string
  city?: string
}

export interface LayoutSettings {
  trim: 'a5' | '14x21' | '16x23' | 'pocket'
  font: string
  fontSize: number
  leading: number
  indent: number
  marginTop: number
  marginBottom: number
  marginInner: number
  marginOuter: number
  header: 'none' | 'title-chapter' | 'author-title'
  pageNumbers: 'bottom-center' | 'bottom-outer' | 'top-outer' | 'none'
  dropCap: boolean
  chapterOrnament: boolean
  paragraphSpacing: number
  /** Evita que a primeira ou a última linha de um parágrafo fique sozinha na página. */
  keepLines?: boolean
}

export interface Book extends Base {
  title: string
  subtitle?: string
  author: string
  /** Gênero em texto (derivado de `themes` quando houver). */
  genre?: string
  /** Temas escolhidos, em ordem: o primeiro é o principal. Ver modules/novolivro/temas.tsx. */
  themes?: string[]
  synopsis?: string
  coverColor: string
  accentColor: string
  /** Arte da capa (data URL). Sem ela, o app desenha uma capa de couro com douração. */
  coverImage?: string | null
  /** Frase de destaque do livro, mostrada na Biblioteca. */
  tagline?: string
  series?: string
  wordGoal: number
  dailyGoal: number
  layout?: Partial<LayoutSettings>
  /** Blocos extras de anotação ao lado do capítulo: o nome vale para o livro todo, o texto é de cada capítulo. */
  noteBlocks?: { id: string; name: string }[]
}

export interface Chapter extends Base {
  bookId: string
  title: string
  order: number
  content: string // HTML restrito a <p> com classes literárias
  wordCount: number
  trackId?: string | null
  /** Anotações e resumo do capítulo (painel lateral do Manuscrito). */
  notes?: string
  summary?: string
  /** Texto dos blocos extras de anotação (id do bloco em Book.noteBlocks → texto). */
  blocks?: Record<string, string>
  subtitle?: string
  status?: ChapterStatus
  /** Ilustração de página inteira, impressa à esquerda da abertura do capítulo. */
  plate?: string | null
}
export type ChapterStatus = 'rascunho' | 'revisao' | 'pronto'

export interface Character extends Base {
  bookId: string
  name: string
  role?: string
  portrait?: string | null
  bio?: string
  traumas?: string
  desires?: string
  fears?: string
  lore?: string
  color?: string
  gx?: number
  gy?: number
  /** Apelidos e outras formas do nome (o Guardião reconhece todas no texto). */
  aliases?: string[]
  /** Identidade e aparência: idade, espécie, olhos, cabelo, pele… (usadas para achar contradições). */
  attrs?: Record<string, string>
  /** Subdivisão / grupo (Casa, ordem, povo…), usado para agrupar a enciclopédia. */
  group?: string
  /** Frase marcante da personagem. */
  quote?: string
  /** Outras imagens da personagem (o retrato principal fica em `portrait`). */
  gallery?: string[]
  physical?: string
  personality?: string
  arc?: string
  notes?: string
  /** Ordem manual na enciclopédia. */
  order?: number
}

/** Quadro livre de relações: cards de personagem, imagem e texto, e a legenda de cores das ligações. */
export interface BoardCard {
  id: string
  type: 'char' | 'img' | 'text'
  x: number
  y: number
  w?: number
  charId?: string
  image?: string
  text?: string
  title?: string
  color?: string
}
export interface LegendKind { name: string; color: string; dashed?: boolean }
export interface Board extends Base {
  bookId: string
  cards: BoardCard[]
  legend: LegendKind[]
}

/** Quadro de enredo (Enredo › Quadro): acontecimentos, fichas, imagens e textos ligados por fios. */
export interface PlotCard {
  id: string
  type: 'card' | 'ficha' | 'img' | 'text'
  x: number
  y: number
  title?: string
  text?: string
  color?: string
  image?: string
  ref?: { table: 'characters' | 'places' | 'entries'; id: string }
  /** Acontecimento da linha do tempo criado pelo "+ Quando". */
  eventId?: string | null
}
export interface PlotLink { id: string; from: string; to: string; kind: string; note?: string }
export interface Plot extends Base {
  bookId: string
  name: string
  order: number
  cards: PlotCard[]
  links: PlotLink[]
  legend: LegendKind[]
}

/** Quadro branco de ideias (Universo › Quadro branco): notas adesivas, texto, formas, fichas, imagens, traços e linhas. */
export type WbRefTable = 'characters' | 'places' | 'entries' | 'timeline' | 'rules' | 'maps' | 'languages'
export type WbShape = 'retangulo' | 'arredondado' | 'elipse' | 'triangulo' | 'losango'
/** Ponta de linha: presa a um item (id) ou solta no quadro (x, y). */
export interface WbEnd { id?: string; x: number; y: number }
export interface WbItem {
  id: string
  type: 'nota' | 'texto' | 'forma' | 'ficha' | 'imagem' | 'traco' | 'linha'
  x: number
  y: number
  w: number
  h: number
  text?: string
  /** Cor do papel (nota) ou da tinta; 'tinta' acompanha o tema. */
  color?: string
  filled?: boolean
  size?: number
  shape?: WbShape
  ref?: { table: WbRefTable; id: string }
  image?: string
  /** Traço à mão livre: pontos 0..1 dentro da caixa do item. */
  pts?: [number, number][]
  a?: WbEnd
  b?: WbEnd
  arrow?: 'fim' | 'ambos' | 'nenhuma'
  dashed?: boolean
  curved?: boolean
}
export interface Whiteboard extends Base {
  bookId: string
  name: string
  items: WbItem[]
}

/** Capa aberta do livro (Diagramação › Capa). */
export type CoverSlot = 'inteira' | 'orelhaEsq' | 'contracapa' | 'lombada' | 'capa' | 'orelhaDir'
export interface CoverImage { src: string; w: number; h: number; zoom: number; x: number; y: number }
export interface Cover extends Base {
  bookId: string
  paper: string
  pagesOverride?: number | null
  flaps: boolean
  flapW: number
  bleed: number
  mode: 'inteira' | 'partes'
  images: Partial<Record<CoverSlot, CoverImage>>
  bg: string
  ink: string
  titlePos: 'alto' | 'centro' | 'baixo'
  titleSize: number
  series?: string
  backTitle?: string
  flapRight?: string
  barcode: boolean
  /** Acabamento mostrado na capa em 3D. */
  finish?: string
}

/** Idioma inventado (aba Línguas do Universo). */
export interface Language extends Base {
  bookId: string
  name: string
  style: string
  seed: number
  num: number
  speakers?: string
  consonants: string[]
  vowels: string[]
  /** Glifos desenhados à mão: fonema → traços (pontos 0..1). */
  drawn?: Record<string, number[][][]>
  /** Palavras fixadas pela autora: português → palavra na língua. */
  lexicon?: Record<string, string>
}

/** Árvores de conteúdo (Universo › Árvores): tecnológicas, mágicas, genealógicas ou livres. */
export type TreeKind = 'tecnologica' | 'magica' | 'genealogica' | 'livre'
export interface TreeRef { type: 'char' | 'place' | 'rule'; id: string }
export interface TreeNode {
  id: string
  /** Item de cima. Nulo = raiz. */
  parentId: string | null
  title: string
  text?: string
  /** Época, custo, nascimento e morte… conforme o tipo da árvore. */
  tag?: string
  image?: string | null
  color?: string
  /** Ficha ligada: nome, imagem e descrição passam a vir dela. */
  ref?: TreeRef | null
  collapsed?: boolean
  /** Genealógica: este item é o par (cônjuge) de outro. */
  mateOf?: string | null
  /** Genealógica: com qual par do item de cima esta filha ou filho nasceu. */
  coParent?: string | null
  /** Pré-requisitos extras, além do item de cima (linhas tracejadas). */
  also?: string[]
}
export interface ContentTree extends Base {
  bookId: string
  name: string
  kind: TreeKind
  dir: 'v' | 'h'
  view: 'cartoes' | 'blocos' | 'lista'
  /** A ordem do array é a ordem entre irmãos. */
  nodes: TreeNode[]
}

export interface Relation extends Base {
  bookId: string
  fromId: string
  toId: string
  kind: string
  note?: string
}

export interface Place extends Base {
  bookId: string
  name: string
  kind?: string
  description?: string
  image?: string | null
  /** Outros nomes do lugar (o Manuscrito reconhece todos no texto). */
  aliases?: string[]
}

/** Ficha do mundo que não é personagem nem local: objeto, criatura, povo, divindade, linhagem… */
export interface Entry extends Base {
  bookId: string
  name: string
  kind: string
  description?: string
  image?: string | null
  aliases?: string[]
}

export interface TimelineEvent extends Base {
  bookId: string
  title: string
  /** Data por extenso, como aparece na tela ("Ano 312 da Era das Cinzas"). */
  when: string
  order: number
  description?: string
  /** Linha do tempo a que pertence. Vazio = a primeira linha do livro. */
  lineId?: string | null
  /** Data no calendário da história. Sem `start`, o acontecimento fica em "Sem data". */
  start?: StoryDate | null
  end?: StoryDate | null
  icon?: string
  color?: string
  charIds?: string[]
  placeIds?: string[]
  chapterId?: string | null
}

/** Data na história: só o ano é obrigatório (pode ser negativo). */
export interface StoryDate { y: number; m?: number; d?: number }

export interface Era {
  id: string
  name: string
  color: string
  start: number
  /** Último ano da era. Vazio = ainda em curso. */
  end?: number | null
  description?: string
}

/** Uma linha do tempo do livro (a do mundo, a de uma guerra, a de uma família…), dividida em eras. */
export interface TimelineLine extends Base {
  bookId: string
  name: string
  order: number
  eras: Era[]
}

export interface MapPin {
  id: string
  x: number
  y: number
  label: string
  placeId?: string | null
}

/** Marca do mapa interativo. Pontos em fração da largura e da altura do mapa (0..1). */
export type MapMarkKind = 'ponto' | 'texto' | 'linha' | 'area' | 'circulo'
export interface MapMark {
  id: string
  kind: MapMarkKind
  pts: [number, number][]
  /** Raio do círculo, em fração da largura do mapa. */
  r?: number
  icon?: string
  color: string
  title: string
  note?: string
  /** Ficha ou outro mapa que a marca abre. */
  link?: { type: 'place' | 'char' | 'map'; id: string } | null
  dashed?: boolean
  size?: number
  /** Mostrar o nome ao lado do marcador. */
  label?: boolean
}

export interface WorldMap extends Base {
  bookId: string
  name: string
  image: string
  pins: MapPin[]
  /** Marcas do mapa interativo (os `pins` antigos são lidos como marcadores enquanto não houver marcas). */
  marks?: MapMark[]
}

export interface WorldRule extends Base {
  bookId: string
  category: 'epoca' | 'social' | 'politica' | 'magia'
  title: string
  description?: string
}

export interface Scene extends Base {
  bookId: string
  title: string
  summary?: string
  column: string
  order: number
  x: number
  y: number
  color?: string
  chapterId?: string | null
}

export interface Arc extends Base {
  bookId: string
  name: string
  color: string
  progress: number
  note?: string
}

export interface Track extends Base {
  name: string
  kind: 'arquivo' | 'spotify'
  blob?: Blob
  url?: string
  chapterId?: string | null
}

export interface Setting {
  key: string // `${ownerId}:${nome}`
  value: unknown
}

/** Fila de alterações para a sincronização futura (outbox). */
export interface Change {
  seq?: number
  ownerId: string
  table: string
  recordId: string
  op: 'create' | 'update' | 'delete'
  at: number
  synced: 0 | 1
}

/** Histórico legível exibido no painel de Progresso. */
export interface Activity {
  seq?: number
  ownerId: string
  bookId?: string
  table: string
  label: string
  op: 'create' | 'update' | 'delete'
  at: number
}

export interface DailyStat {
  id: string // `${ownerId}:${bookId}:${yyyy-mm-dd}`
  ownerId: string
  bookId: string
  date: string
  words: number
}

class CaixaDB extends Dexie {
  profiles!: Table<Profile, string>
  books!: Table<Book, string>
  chapters!: Table<Chapter, string>
  characters!: Table<Character, string>
  relations!: Table<Relation, string>
  places!: Table<Place, string>
  timeline!: Table<TimelineEvent, string>
  maps!: Table<WorldMap, string>
  rules!: Table<WorldRule, string>
  scenes!: Table<Scene, string>
  arcs!: Table<Arc, string>
  tracks!: Table<Track, string>
  settings!: Table<Setting, string>
  changes!: Table<Change, number>
  activity!: Table<Activity, number>
  stats!: Table<DailyStat, string>
  boards!: Table<Board, string>
  languages!: Table<Language, string>
  covers!: Table<Cover, string>
  entries!: Table<Entry, string>
  timelines!: Table<TimelineLine, string>
  trees!: Table<ContentTree, string>
  whiteboards!: Table<Whiteboard, string>
  plots!: Table<Plot, string>

  constructor() {
    super('caixa-dos-sonhos')
    this.version(1).stores({
      profiles: 'id, email',
      books: 'id, ownerId, updatedAt',
      chapters: 'id, bookId, ownerId, order',
      characters: 'id, bookId, ownerId',
      relations: 'id, bookId, ownerId',
      places: 'id, bookId, ownerId',
      timeline: 'id, bookId, ownerId, order',
      maps: 'id, bookId, ownerId',
      rules: 'id, bookId, ownerId',
      scenes: 'id, bookId, ownerId',
      arcs: 'id, bookId, ownerId',
      tracks: 'id, ownerId',
      settings: 'key',
      changes: '++seq, ownerId, synced, [ownerId+synced]',
      activity: '++seq, ownerId, bookId, at',
      stats: 'id, [ownerId+bookId], date',
    })
    this.version(2).stores({ boards: 'id, bookId, ownerId', languages: 'id, bookId, ownerId' })
    this.version(3).stores({ covers: 'id, bookId, ownerId' })
    this.version(6).stores({ entries: 'id, bookId, ownerId' })
    this.version(7).stores({ timelines: 'id, bookId, ownerId' })
    this.version(8).stores({ trees: 'id, bookId, ownerId' })
    this.version(9).stores({ whiteboards: 'id, bookId, ownerId' })
    this.version(12).stores({ plots: 'id, bookId, ownerId' })
  }
}

export const db = new CaixaDB()

export type SyncedTable =
  | 'books' | 'chapters' | 'characters' | 'relations' | 'places' | 'timeline'
  | 'maps' | 'rules' | 'scenes' | 'arcs' | 'tracks' | 'boards' | 'languages' | 'covers' | 'entries' | 'timelines' | 'trees' | 'whiteboards' | 'plots'

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2)

export const today = (d = new Date()): string => {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
