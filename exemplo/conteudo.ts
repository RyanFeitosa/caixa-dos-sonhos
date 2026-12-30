/// <reference types="vite/client" />
/**
 * Monta o livro de exemplo direto no banco do app (roda no navegador, chamado por gerar.mjs) e devolve o arquivo
 * que a prévia online importa. Preenche todas as ferramentas, como se alguém já escrevesse aqui há duas semanas.
 */
import { db, today, type Base, type Chapter, type SyncedTable, type TreeNode, type WbItem } from '../src/lib/db'
import { exportBackup } from '../src/lib/backup'
import { countWords } from '../src/lib/repository'
import { sanitize } from '../src/lib/text'
import { generoDe } from '../src/modules/novolivro/temas'
import { DEFAULT_LAYOUT } from '../src/modules/diagramacao/paginate'
import { DEFAULT_COVER } from '../src/modules/diagramacao/Capa'
import { GH, GW, T, encodeCells, generate, paint } from '../src/modules/mapas/terrain'
import { buildGeo, renderToCanvas, type MapDraw } from '../src/modules/mapas/render'
import { loadSprites } from '../src/modules/mapas/sprites'
import { inventoryFor } from '../src/modules/universo/lingua/engine'
import { capa, emblema, paisagem, retrato, type Cenario, type Rosto } from './arte'
import { CAPITULOS, OUTROS } from './texto'

const DONO = 'exemplo'
const LIVRO = 'ex-brasas'
const DIA = 86_400_000
const agora = Date.now()
const ha = (dias: number, horas = 0) => agora - dias * DIA - horas * 3_600_000

async function put<X extends object>(t: SyncedTable, id: string, dias: number, rec: X, mexido = dias) {
  await db.table(t).put({ ...rec, id, ownerId: DONO, createdAt: ha(dias), updatedAt: ha(mexido, 1), deletedAt: null } as X & Base)
}
const html = (t: string) => sanitize(t.split('\n').map((l) => `<p>${l}</p>`).join(''))

export async function montar(sons: { nome: string; b64: string; cap: string }[]) {
  await loadSprites()

  // ---------- Livros ----------
  const temas = ['fantasia', 'aventura', 'misterio']
  await put('books', LIVRO, 24, {
    title: 'A Guardiã das Brasas', subtitle: 'Crônicas de Varnath, livro 1', series: 'Crônicas de Varnath', author: 'Helena Prado', themes: temas, genre: generoDe(temas),
    tagline: 'Toda chama lembra a mão que a acendeu.',
    synopsis: 'Há seis anos Ventoalto vive no escuro. Só resta uma brasa acesa em toda Varnath, e Ilara Venn a mantém viva dizendo uma verdade por noite. Quando o irmão desaparece deixando meio mapa e uma frase impossível, ela precisa escolher entre a chama e a família, e descobrir por que uma cidade inteira se deitou sobre o fogo.',
    coverColor: '#3a2140', accentColor: '#e2b45c', coverImage: await capa(true), wordGoal: 6000, dailyGoal: 110, layout: { ...DEFAULT_LAYOUT, keepLines: true },
    noteBlocks: [{ id: 'nb-verdade', name: 'Verdade da noite' }, { id: 'nb-sentidos', name: 'Cheiros e sons' }],
  }, 0)
  await put('books', 'ex-setembro', 60, { title: 'Cartas para Setembro', subtitle: '', author: 'Helena Prado', themes: ['romance', 'contemporaneo'], genre: generoDe(['romance', 'contemporaneo']), tagline: 'Algumas cartas só chegam quando a gente para de esperar.', synopsis: 'Clara escreve toda semana para um homem que não responde.', coverColor: '#54243f', accentColor: '#f0bfa8', wordGoal: 20000, dailyGoal: 200 }, 19)
  await put('books', 'ex-quarto', 90, { title: 'O Quarto Sem Chave', subtitle: '', author: 'Helena Prado', themes: ['misterio', 'policial'], genre: generoDe(['misterio', 'policial']), tagline: 'Um hotel, uma maçaneta, nenhuma porta.', synopsis: '', coverColor: '#282450', accentColor: '#b7a6ee', wordGoal: 45000, dailyGoal: 300 }, 33)

  // ---------- Capítulos ----------
  let total = 0
  const diasCap = [22, 18, 13, 8, 4, 1]
  // subtítulo, situação, blocos de anotação e ilustração de cada capítulo
  const extras: Partial<Chapter>[] = [
    { subtitle: 'Ventoalto, no degelo', status: 'pronto', blocks: { 'nb-verdade': 'Tenho medo de ser a última.', 'nb-sentidos': 'Fuligem, lã molhada, vento na escada.' } },
    { subtitle: 'Onde tudo se vende', status: 'pronto', blocks: { 'nb-verdade': 'Ela não sabe se quer achar o irmão ou brigar com ele.', 'nb-sentidos': 'Peixe, corda, sal queimado.' } },
    { status: 'revisao', blocks: { 'nb-verdade': 'Chorou de raiva no enterro, não de tristeza.', 'nb-sentidos': 'Asas. Folha seca. Nenhum canto.' }, plate: await paisagem('floresta') },
    { status: 'revisao', blocks: { 'nb-verdade': 'Desta vez quem confessa é Tomé.' } },
    { subtitle: 'A cidade deitada', status: 'rascunho', blocks: { 'nb-sentidos': 'Voltar o sal queimado do capítulo 2.' }, plate: await paisagem('ruinas') },
    { status: 'rascunho' },
  ]
  for (const [i, c] of CAPITULOS.entries()) {
    const content = html(c.text), wordCount = countWords(content)
    total += wordCount
    await put('chapters', c.id, diasCap[i], { bookId: LIVRO, title: c.title, order: i + 1, content, wordCount, summary: c.summary, notes: c.notes, trackId: null, ...extras[i] }, Math.max(0, diasCap[i] - 1))
  }
  for (const o of OUTROS) for (const [i, c] of o.caps.entries()) {
    const content = html(c.text)
    await put('chapters', `ex-${o.livro}-${i + 1}`, 60 - i * 9, { bookId: `ex-${o.livro}`, title: c.title, order: i + 1, content, wordCount: countWords(content), summary: '', notes: '' })
  }

  // ---------- Personagens ----------
  const pers: [string, Rosto, Record<string, unknown>][] = [
    ['ilara', { fundo: ['#c9793f', '#3a1d2c'], pele: '#7a4a30', sombra: '#5a3220', cabelo: '#17100f', olhos: '#d8952a', roupa: '#5a1f2c', detalhe: '#e2b45c', estilo: 'cachos' }, {
      name: 'Ilara Venn', role: 'Protagonista', group: 'Casa Venn', color: '#b8433f', aliases: ['moça do inverno'], quote: 'Tenho medo de ser a última.',
      attrs: { especie: 'Humana', pronome: 'ela', idade: '19 anos', origem: 'Ventoalto', ocupacao: 'Guardiã da última lanterna', olhos: 'âmbar', cabelo: 'negro, cacheado', pele: 'negra', altura: '1,68 m', marcas: 'queimadura pequena no polegar direito' },
      physical: 'Anda como quem conta degraus. Tem sempre fuligem em algum lugar do rosto e nunca percebe.', personality: 'Teimosa, observadora, péssima mentirosa. Faz piada quando está com medo.',
      bio: 'Criada na torre de Ventoalto depois da morte dos pais, aprendeu com Mestre Bento a cuidar das lanternas. Seis anos atrás, quando as outras se apagaram, ficou com a última.',
      desires: 'Reacender as ruas de Ventoalto. Trazer o irmão para casa.', fears: 'Ser a última. Esquecer.', traumas: 'O enterro de Mestre Bento, que ela organizou sozinha aos doze anos.',
      arc: 'De quem guarda a chama por dever a quem aceita apagar uma parte de si para que os outros tenham luz.', lore: 'A lanterna só cresce quando ela diz uma verdade.', notes: 'Cuidado: a ficha diz olhos âmbar, no capítulo 3 escrevi verdes.' }],
    ['dario', { fundo: ['#7c8f5a', '#1e2b2a'], pele: '#7d4d33', sombra: '#5b3422', cabelo: '#1c1412', olhos: '#6b4a22', roupa: '#3b4a3a', detalhe: '#c9a35a', estilo: 'barba' }, {
      name: 'Dário Venn', role: 'O irmão desaparecido', group: 'Casa Venn', color: '#3f8f63', aliases: [], quote: 'Ormund não caiu.',
      attrs: { especie: 'Humano', pronome: 'ele', idade: '24 anos', origem: 'Ventoalto', ocupacao: 'Entalhador', olhos: 'castanhos', cabelo: 'negro, curto', pele: 'negra', altura: '1,80 m', marcas: 'a voz falha na segunda palavra' },
      bio: 'Entalhava brinquedos até encontrar um mapa de Ormund dentro de um cavalo de madeira.', personality: 'Carinhoso e sigiloso. Decide pelos outros para poupá-los.', desires: 'Que a irmã nunca precise descer aquela escada.', arc: 'Aprende a pedir ajuda.' }],
    ['tome', { fundo: ['#6fa5ab', '#1f3b46'], pele: '#c08a5e', sombra: '#955f3c', cabelo: '#5a3218', olhos: '#4a6b4c', roupa: '#2f5561', detalhe: '#e6d3a3', estilo: 'curto', extra: 'argola' }, {
      name: 'Tomé Arrais', role: 'Contrabandista', group: 'Povo do Sal', color: '#2f8f95', aliases: [], quote: 'Meu barco sobe qualquer rio, desde que o rio não faça perguntas.',
      attrs: { especie: 'Humano', pronome: 'ele', idade: '27 anos', origem: 'Porto Salino', ocupacao: 'Barqueiro da Teimosa', olhos: 'verdes', cabelo: 'castanho', pele: 'morena', altura: '1,75 m', marcas: 'argola de prata na orelha' },
      bio: 'Nasceu num barco e desconfia de qualquer chão que não balance.', personality: 'Falante, generoso, foge de promessa. Cumpre todas.', desires: 'Quitar a Teimosa.', fears: 'Ficar em terra.', arc: 'De cobrar por tudo a dar o que não tem preço.' }],
    ['bento', { fundo: ['#b69a6a', '#3c2d25'], pele: '#d9a882', sombra: '#ad7a58', cabelo: '#efeae0', olhos: '#5c7486', roupa: '#4a3a5a', detalhe: '#c9a35a', estilo: 'velho' }, {
      name: 'Mestre Bento Calder', role: 'Mentor', group: 'Ordem das Brasas', color: '#8159b5', aliases: ['Bento', 'Mestre Bento'], quote: 'O fogo tem memória.',
      attrs: { especie: 'Humano', pronome: 'ele', idade: '71 anos', origem: 'Lodaval', ocupacao: 'Guardião aposentado (e falecido, em teoria)', olhos: 'azuis', cabelo: 'branco', pele: 'clara', marcas: 'poupa o joelho esquerdo' },
      bio: 'Último mestre da Ordem. Fingiu a própria morte para vigiar Ormund de perto.', personality: 'Humor seco, culpa antiga.', traumas: 'Sabe que teve uma filha porque está escrito no diário.', arc: 'Contar a verdade antes que ela precise ser arrancada.' }],
    ['isaura', { fundo: ['#8a3f4c', '#1f1426'], pele: '#e3b795', sombra: '#b98565', cabelo: '#7a2f1c', olhos: '#3f6b5c', roupa: '#2c2450', detalhe: '#e2b45c', estilo: 'coroa' }, {
      name: 'Isaura de Ventoalto', role: 'Rainha', group: 'Coroa de Ventoalto', color: '#c08a2e', aliases: ['a rainha'], quote: 'Um reino no escuro obedece. Um reino com frio, não.',
      attrs: { especie: 'Humana', pronome: 'ela', idade: '48 anos', origem: 'Ventoalto', ocupacao: 'Rainha', olhos: 'verdes', cabelo: 'ruivo', pele: 'clara', altura: '1,72 m' },
      bio: 'Herdou um reino sem óleo e sem inverno que acabasse. Leu os diários de Ormund e escolheu não contar a ninguém.', personality: 'Gentil em público, exata em particular.', desires: 'Acender as ruas, custe o que custar.' }],
    ['cassia', { fundo: ['#7d8590', '#23262f'], pele: '#a8704a', sombra: '#7c4d30', cabelo: '#2b2522', olhos: '#8b929c', roupa: '#59616e', detalhe: '#c3c9d2', estilo: 'preso', extra: 'cicatriz' }, {
      name: 'Cássia Thorn', role: 'General', group: 'Coroa de Ventoalto', color: '#7d8590', aliases: ['a general'], quote: 'Eu não corro.',
      attrs: { especie: 'Humana', pronome: 'ela', idade: '45 anos', origem: 'Geleira de Nívea', ocupacao: 'General da coroa', olhos: 'cinzentos', cabelo: 'preto, preso', pele: 'morena', altura: '1,82 m', marcas: 'cicatriz no rosto, do lado esquerdo' },
      bio: 'Vinte anos de guerra e nenhuma derrota de que fale.', personality: 'Paciente. Obedece até o dia em que não obedece.', arc: 'Escolher entre a ordem e o que viu na sala redonda.' }],
    ['liora', { fundo: ['#d7a9b6', '#4a2a45'], pele: '#7f5036', sombra: '#5c3522', cabelo: '#221614', olhos: '#d8952a', roupa: '#7a3b52', detalhe: '#f0d9a6', estilo: 'cachos', extra: 'sardas' }, {
      name: 'Liora Venn', role: 'Mãe de Ilara e Dário (falecida)', group: 'Casa Venn', color: '#b55583', aliases: [], attrs: { pronome: 'ela', olhos: 'âmbar', cabelo: 'negro, cacheado', pele: 'negra' }, bio: 'Também foi guardiã. Morreu no inverno de 303.', notes: 'Ainda não aparece pelo nome no texto. Capítulo 7?' }],
  ]
  for (const [i, [id, rosto, d]] of pers.entries()) await put('characters', id, 23 - i * 2, { bookId: LIVRO, portrait: await retrato(rosto), gallery: [], order: i + 1, ...d }, Math.max(0, 9 - i))

  // ---------- Locais ----------
  const locais: [string, string, string, Cenario, string, string[]][] = [
    ['ventoalto', 'Ventoalto', 'Cidadela, capital do norte', 'cidadela', 'Construída em volta da torre das lanternas. Desde o ano 306, ninguém acende as ruas.', []],
    ['porto', 'Porto Salino', 'Cidade portuária', 'porto', 'Onde o Rio Lume encontra o mar. Tudo se vende, inclusive o silêncio.', []],
    ['umbrais', 'Floresta de Umbrais', 'Floresta', 'floresta', 'Os corvos-de-cinza moram aqui e repetem a última frase de quem teve medo.', ['Umbrais']],
    ['lodaval', 'Pântano de Lodaval', 'Pântano', 'pantano', 'Se ouvir chamarem seu nome, conte até sete antes de responder.', ['Lodaval']],
    ['ormund', 'Ruínas de Ormund', 'Cidade perdida', 'ruinas', 'A cidade não caiu: deitou-se sobre a Brasa Primeira para que ela dormisse.', ['Ormund']],
    ['caldera', 'Monte Caldera', 'Vulcão', 'vulcao', 'Adormecido desde o ano 12. Se a Brasa Primeira acordar, ele acorda junto.', ['a Caldera', 'Caldera']],
    ['nivea', 'Geleira de Nívea', 'Terras geladas', 'gelo', 'Terra natal de Cássia Thorn. O gelo aqui guarda vozes antigas.', ['Nívea']],
    ['lume', 'Rio Lume', 'Rio', 'rio', 'Raso e largo, corre morno nos anos em que o fogo está inquieto.', []],
  ]
  for (const [i, [id, name, kind, cena, description, aliases]] of locais.entries()) await put('places', id, 21 - i, { bookId: LIVRO, name, kind, description, aliases, image: await paisagem(cena) })

  // ---------- Objetos, criaturas e o resto ----------
  const fichas: [string, string, string, string, string[]][] = [
    ['brasa', 'Brasa Primeira', 'Objeto', 'A chama de onde vieram todas as outras. Do tamanho de um coração, flutua sem vidro nem corrente.', []],
    ['lanterna', 'Lanterna de Ormund', 'Objeto', 'Vidro soprado e bronze. Esfria quando alguém mente perto dela.', ['última lanterna', 'a lanterna']],
    ['corvo', 'Corvo-de-cinza', 'Criatura', 'Não tem canto próprio: repete a última coisa que ouviu de alguém com medo.', ['corvos-de-cinza', 'corvo-de-cinza']],
    ['povosal', 'Povo do Sal', 'Povo', 'Navegadores que dão nome aos barcos antes de dar nome aos filhos.', []],
    ['ordem', 'Ordem das Brasas', 'Organização', 'Guardiões das lanternas de Varnath. Restam dois membros, e um deles está oficialmente morto.', []],
    ['canto', 'Canto do Fogo', 'Magia', 'Canta-se sem voz, só com a respiração. Toda chama cobra uma lembrança do tamanho dela.', []],
    ['casavenn', 'Casa Venn', 'Linhagem', 'Quatro gerações de guardiãs na torre de Ventoalto.', []],
    ['ashae', 'Ashae', 'Divindade', 'A que soprou a primeira brasa. Os templos dizem que ela esqueceu o próprio rosto como pagamento.', []],
  ]
  for (const [i, [id, name, kind, description, aliases]] of fichas.entries()) await put('entries', id, 17 - i, { bookId: LIVRO, name, kind, description, aliases, image: await emblema(id) })

  // ---------- Relações ----------
  const lig: [string, string, string, string][] = [
    ['ilara', 'dario', 'Família', 'irmãos'], ['liora', 'ilara', 'Família', 'mãe'], ['bento', 'ilara', 'Mentoria', 'ensinou o Canto'], ['tome', 'ilara', 'Amor', 'ainda não sabem'],
    ['tome', 'dario', 'Segredo', 'levou-o a Ormund'], ['isaura', 'cassia', 'Lealdade', 'vinte anos'], ['cassia', 'ilara', 'Inimizade', 'persegue'], ['bento', 'isaura', 'Segredo', 'ela sabe que ele vive'],
  ]
  for (const [i, [fromId, toId, kind, note]] of lig.entries()) await put('relations', `rel${i}`, 15 - i, { bookId: LIVRO, fromId, toId, kind, note })
  const pos: Record<string, [number, number]> = { ilara: [640, 330], dario: [260, 330], liora: [450, 0], bento: [1040, 20], tome: [420, 720], cassia: [1040, 480], isaura: [1420, 250] }
  await put('boards', 'quadro', 15, {
    bookId: LIVRO,
    cards: [
      ...Object.entries(pos).map(([id, [x, y]]) => ({ id, type: 'char', charId: id, x, y })),
      { id: 'q-img', type: 'img', x: -60, y: 20, image: await paisagem('ruinas'), text: 'Onde tudo se encontra', color: '#e08a3c' },
      { id: 'q-txt', type: 'text', x: 780, y: 800, title: 'Pergunta do livro', text: 'O que você daria para que os outros tivessem luz?', color: '#d6b062' },
    ],
    legend: [{ name: 'Amor', color: '#e0566a' }, { name: 'Inimizade', color: '#b3242f' }, { name: 'Lealdade', color: '#5fb48a' }, { name: 'Família', color: '#d6b062' }, { name: 'Rivalidade romântica', color: '#e08a3c' }, { name: 'Mentoria', color: '#7fa2e0' }, { name: 'Segredo', color: '#a184d6', dashed: true }],
  }, 2)

  // ---------- Regras ----------
  const regras: [string, string, string, string][] = [
    ['r-inverno', 'epoca', 'Invernos longos', 'Desde 306 o inverno dura sete meses. Roupas de lã dupla, comida salgada, noites sem rua.'],
    ['r-oleo', 'epoca', 'Sem pólvora, com vidro', 'O vidro soprado é a grande técnica da época. Armas são de aço e corda.'],
    ['r-guardia', 'social', 'O ofício passa de mãe para filha', 'Quando não há filha, a Ordem escolhe. Ninguém se oferece.'],
    ['r-sal', 'social', 'Barco tem nome antes de gente', 'Entre o Povo do Sal, a criança só recebe nome depois da primeira travessia.'],
    ['r-coroa', 'politica', 'A chama pertence à coroa', 'Lei de 290, assinada pela avó de Isaura. Nunca tinha sido usada.'],
    ['r-memoria', 'magia', 'Toda chama cobra', 'Fogo pequeno, lembrança pequena. Fogo grande, lembrança grande. O fogo não aceita metades.'],
    ['r-verdade', 'magia', 'A lanterna só aceita verdades', 'Uma mentira por perto esfria o vidro. Silêncio não conta como mentira.'],
  ]
  for (const [i, [id, category, title, description]] of regras.entries()) await put('rules', id, 20 - i, { bookId: LIVRO, category, title, description })

  // ---------- Linhas do tempo ----------
  await put('timelines', 'lt-mundo', 16, { bookId: LIVRO, name: 'História de Varnath', order: 0, eras: [
    { id: 'e1', name: 'Era do Sopro', color: '#c08a2e', start: 0, end: 118, description: 'Ashae acende a primeira brasa e as cidades nascem em volta do fogo.' },
    { id: 'e2', name: 'Era das Mil Lanternas', color: '#3e78b8', start: 119, end: 305, description: 'Cada rua de Varnath tem uma chama e uma guardiã.' },
    { id: 'e3', name: 'O Longo Inverno', color: '#8159b5', start: 306, end: null, description: 'As lanternas se apagam, uma a uma.' }] }, 3)
  await put('timelines', 'lt-ilara', 12, { bookId: LIVRO, name: 'A viagem de Ilara', order: 1, eras: [{ id: 'v1', name: 'Subindo o Lume', color: '#2f8f95', start: 312, end: 312 }] }, 1)
  type Ev = { l: string; t: string; y: number; m?: number; d?: number; fim?: { y: number; m?: number; d?: number }; k: string; c: string; txt: string; ps?: string[]; ls?: string[]; cap?: string }
  const evs: Ev[] = [
    { l: 'lt-mundo', t: 'Ashae sopra a primeira brasa', y: 1, k: 'magia', c: '#c08a2e', txt: 'O preço foi o próprio rosto.' },
    { l: 'lt-mundo', t: 'Erupção da Caldera', y: 12, k: 'cataclismo', c: '#b8433f', txt: 'Três cidades cobertas em uma noite.', ls: ['caldera'] },
    { l: 'lt-mundo', t: 'Ormund se deita sobre o fogo', y: 13, k: 'segredo', c: '#8159b5', txt: 'Os livros dizem que caiu. Os livros foram pagos para dizer isso.', ls: ['ormund'] },
    { l: 'lt-mundo', t: 'Fundação de Ventoalto', y: 64, k: 'cidade', c: '#3e78b8', txt: 'A torre veio antes das casas.', ls: ['ventoalto'] },
    { l: 'lt-mundo', t: 'Nasce a Ordem das Brasas', y: 119, k: 'marco', c: '#c08a2e', txt: 'Mil lanternas, mil guardiões.' },
    { l: 'lt-mundo', t: 'Guerra do Sal', y: 204, fim: { y: 211 }, k: 'guerra', c: '#b8433f', txt: 'Sete anos por causa de um imposto sobre velas.', ls: ['porto'] },
    { l: 'lt-mundo', t: 'Lei da Chama', y: 290, k: 'coroa', c: '#c08a2e', txt: 'Toda chama passa a pertencer à coroa.' },
    { l: 'lt-mundo', t: 'As lanternas se apagam', y: 306, k: 'celeste', c: '#7d8590', txt: 'Só a de Ventoalto resiste.', ls: ['ventoalto'], ps: ['ilara'] },
    { l: 'lt-mundo', t: 'Isaura lê os diários de Ormund', y: 311, k: 'segredo', c: '#8159b5', txt: 'E não conta a ninguém.', ps: ['isaura'] },
    { l: 'lt-ilara', t: 'Dário desaparece', y: 312, m: 3, d: 2, k: 'viagem', c: '#3f8f63', txt: 'Deixa meio mapa no travesseiro.', ps: ['dario', 'ilara'], ls: ['ventoalto'], cap: 'cap1' },
    { l: 'lt-ilara', t: 'Encontro com Tomé', y: 312, m: 3, d: 9, k: 'uniao', c: '#2f8f95', txt: 'O preço dobra.', ps: ['tome', 'ilara'], ls: ['porto'], cap: 'cap2' },
    { l: 'lt-ilara', t: 'Os corvos falam', y: 312, m: 3, d: 17, k: 'profecia', c: '#8159b5', txt: 'Bento volta dos mortos, com o joelho ruim.', ps: ['ilara', 'bento'], ls: ['umbrais'], cap: 'cap3' },
    { l: 'lt-ilara', t: 'Travessia do pântano', y: 312, m: 3, d: 21, fim: { y: 312, m: 3, d: 24 }, k: 'viagem', c: '#3f8f63', txt: 'Contar até sete.', ps: ['ilara', 'tome', 'bento'], ls: ['lodaval'], cap: 'cap4' },
    { l: 'lt-ilara', t: 'A sala redonda', y: 312, m: 4, d: 1, k: 'magia', c: '#b8433f', txt: 'Ilara encontra Dário e a Brasa Primeira.', ps: ['ilara', 'dario', 'cassia'], ls: ['ormund'], cap: 'cap5' },
  ]
  for (const [i, e] of evs.entries()) await put('timeline', `ev${i}`, 16 - i, {
    bookId: LIVRO, title: e.t, order: i + 1, description: e.txt, lineId: e.l, icon: e.k, color: e.c, start: { y: e.y, m: e.m, d: e.d }, end: e.fim ?? null,
    when: e.m ? `Dia ${e.d} do mês ${e.m}, ano ${e.y}` : e.fim ? `Anos ${e.y} a ${e.fim.y}` : `Ano ${e.y}`, charIds: e.ps ?? [], placeIds: e.ls ?? [], chapterId: e.cap ?? null,
  })

  // ---------- Árvores ----------
  const no = (id: string, parentId: string | null, title: string, tag = '', text = '', x: Partial<TreeNode> = {}): TreeNode => ({ id, parentId, title, tag, text, ...x })
  await put('trees', 'arv-familia', 14, { bookId: LIVRO, name: 'Casa Venn', kind: 'genealogica', dir: 'v', view: 'cartoes', nodes: [
    no('f1', null, 'Oriane Venn', '228 – 291', 'A primeira guardiã da família.', { color: '#8a6a2f' }), no('f2', null, 'Teodoro Sá', '225 – 280', '', { mateOf: 'f1', color: '#54606e' }),
    no('f3', 'f1', 'Liora Venn', '268 – 303', '', { ref: { type: 'char', id: 'liora' }, coParent: 'f2' }), no('f4', null, 'Martim Reis', '265 – 303', 'Ferreiro da torre.', { mateOf: 'f3', color: '#a3562a' }),
    no('f5', 'f1', 'Abel Venn', '271 –', 'Foi embora com o Povo do Sal e nunca escreveu.', { coParent: 'f2', color: '#2f4f8a' }),
    no('f6', 'f3', 'Dário Venn', '288 –', '', { ref: { type: 'char', id: 'dario' }, coParent: 'f4' }), no('f7', 'f3', 'Ilara Venn', '293 –', '', { ref: { type: 'char', id: 'ilara' }, coParent: 'f4' }),
  ] }, 6)
  await put('trees', 'arv-magia', 13, { bookId: LIVRO, name: 'O Canto do Fogo', kind: 'magica', dir: 'v', view: 'cartoes', nodes: [
    no('m0', null, 'Brasa Primeira', 'O rosto de Ashae', 'A fonte de toda chama.', { color: '#9b1c24' }),
    no('m1', 'm0', 'Acender', 'Uma lembrança pequena', 'O gosto de uma fruta, o nome de uma rua.', { color: '#a3562a' }), no('m2', 'm0', 'Escutar', 'Uma verdade por noite', 'A chama reconhece mentiras.', { color: '#8a6a2f' }), no('m3', 'm0', 'Adormecer', 'Uma lembrança grande', 'Faz o fogo dormir por séculos.', { color: '#6a4296' }),
    no('m4', 'm1', 'Fogo que anda', 'O caminho de casa', 'A chama segue quem canta.', { color: '#a3562a' }), no('m5', 'm2', 'Vidro frio', '', '', { ref: { type: 'rule', id: 'r-verdade' }, color: '#8a6a2f' }), no('m6', 'm3', 'Deitar a cidade', 'Todos os nomes', 'Só foi feito uma vez, em Ormund.', { color: '#6a4296', also: ['m1'] }),
  ] }, 5)
  await put('trees', 'arv-tec', 11, { bookId: LIVRO, name: 'Do vidro à lanterna', kind: 'tecnologica', dir: 'h', view: 'blocos', nodes: [
    no('t0', null, 'Forno de barro', 'Ano 20', '', { color: '#8a6a2f' }), no('t1', 't0', 'Vidro soprado', 'Ano 71', '', { color: '#2f4f8a' }), no('t2', 't0', 'Bronze de sino', 'Ano 88', '', { color: '#a3562a' }),
    no('t3', 't1', 'Lanterna de guarda', 'Ano 119', '', { color: '#2f6b4f', also: ['t2'] }), no('t4', 't1', 'Lente de farol', 'Ano 160', '', { color: '#2f4f8a' }), no('t5', 't3', 'Rede das mil lanternas', 'Ano 184', '', { color: '#2f6b4f' }), no('t6', 't2', 'Chave de verdade', 'Ano 201', '', { color: '#a3562a' }),
  ] })
  await put('trees', 'arv-coroa', 9, { bookId: LIVRO, name: 'Coroa de Ventoalto', kind: 'livre', dir: 'v', view: 'lista', nodes: [
    no('c0', null, 'Isaura', 'Rainha', '', { ref: { type: 'char', id: 'isaura' } }), no('c1', 'c0', 'Cássia', 'General', '', { ref: { type: 'char', id: 'cassia' } }), no('c2', 'c0', 'Conselho do Óleo', 'Nove cadeiras, cinco vazias'), no('c3', 'c1', 'Velas Cinzentas', 'Frota do rio'), no('c4', 'c1', 'Guarda da Torre', 'Doze soldados'),
  ] })

  // ---------- Enredo: quadros de cards e fios ----------
  const evDe = (t: string) => `ev${evs.findIndex((e) => e.t === t)}`
  const legenda = [{ name: 'Causa', color: '#d6a545' }, { name: 'Consequência', color: '#6f9ae0' }, { name: 'Conflito', color: '#dc5360' }, { name: 'Revelação', color: '#a17bd8' }, { name: 'Ao mesmo tempo', color: '#58b08a', dashed: true }]
  const liga = (id: string, from: string, to: string, kind = 'Causa', note = '') => ({ id, from, to, kind, note })
  await put('plots', 'enredo-principal', 12, { bookId: LIVRO, name: 'Enredo principal', order: 1, legend: legenda, cards: [
    { id: 'e1', type: 'ficha', x: 0, y: 0, ref: { table: 'characters', id: 'ilara' }, text: 'Guarda a última lanterna. Não quer descer da torre.' },
    { id: 'e2', type: 'card', x: 330, y: 40, title: 'Dário desaparece', text: 'Deixa meio mapa no travesseiro e a frase “Ormund não caiu”.', color: '#dc5360', eventId: evDe('Dário desaparece') },
    { id: 'e3', type: 'card', x: 690, y: 40, title: 'Encontro com Tomé', text: 'Ele cobra o dobro. Ela paga com uma verdade.', color: '#58b08a', eventId: evDe('Encontro com Tomé') },
    { id: 'e4', type: 'ficha', x: 1050, y: -20, ref: { table: 'characters', id: 'tome' }, text: 'Promete só levar até o pântano.' },
    { id: 'e5', type: 'card', x: 690, y: 300, title: 'Os corvos falam', text: 'Bento volta dos mortos, com o joelho ruim.', color: '#a17bd8', eventId: evDe('Os corvos falam') },
    { id: 'e6', type: 'card', x: 330, y: 330, title: 'Travessia do pântano', text: 'Contar até sete. Tomé fica, mesmo sem ser pago.', color: '#6f9ae0', eventId: evDe('Travessia do pântano') },
    { id: 'e7', type: 'card', x: 330, y: 590, title: 'A sala redonda', text: 'Dário está vivo, ao lado da Brasa Primeira. A cidade se deitou sobre o fogo de propósito.', color: '#dc5360', eventId: evDe('A sala redonda') },
    { id: 'e8', type: 'card', x: 720, y: 610, title: 'O preço', text: 'Acender tudo custa uma lembrança grande. Qual?', color: '#d6a545' },
    { id: 'e9', type: 'ficha', x: 1070, y: 380, ref: { table: 'characters', id: 'isaura' }, text: 'Leu os diários e não contou a ninguém.' },
    { id: 'e10', type: 'text', x: 0, y: 420, text: 'Lembrar: a chama só cresce com verdade. Nenhuma cena de luz sem confissão.' },
  ], links: [
    liga('f1', 'e1', 'e2', 'Conflito'), liga('f2', 'e2', 'e3', 'Causa', 'precisa de um barco'), liga('f3', 'e4', 'e3', 'Conflito'), liga('f4', 'e3', 'e5'), liga('f5', 'e5', 'e6', 'Consequência'), liga('f6', 'e6', 'e7'), liga('f7', 'e7', 'e8', 'Revelação', 'a cidade escolheu'), liga('f8', 'e9', 'e8', 'Ao mesmo tempo'),
  ] }, 1)
  await put('plots', 'enredo-coroa', 6, { bookId: LIVRO, name: 'O segredo da coroa', order: 2, legend: legenda, cards: [
    { id: 'c1', type: 'card', x: 0, y: 0, title: 'Lei da Chama', text: 'Toda chama passa a pertencer à coroa.', color: '#d6a545', eventId: evDe('Lei da Chama') },
    { id: 'c2', type: 'card', x: 340, y: 0, title: 'As lanternas se apagam', text: 'Só a de Ventoalto resiste.', color: '#9a8c78', eventId: evDe('As lanternas se apagam') },
    { id: 'c3', type: 'card', x: 680, y: 0, title: 'Isaura lê os diários', text: 'Descobre o que há debaixo de Ormund.', color: '#a17bd8', eventId: evDe('Isaura lê os diários de Ormund') },
    { id: 'c4', type: 'ficha', x: 700, y: 230, ref: { table: 'characters', id: 'cassia' }, text: 'Recebe a ordem de impedir Ilara.' },
  ], links: [liga('g1', 'c1', 'c2'), liga('g2', 'c2', 'c3', 'Consequência'), liga('g3', 'c3', 'c4', 'Conflito')] }, 3)

  // ---------- Quadros brancos ----------
  const nota = (id: string, x: number, y: number, text: string, color: string, h = 160): WbItem => ({ id, type: 'nota', x, y, w: 190, h, text, color, size: 17 })
  const fio = (id: string, a: string, b: string, text = '', extra: Partial<WbItem> = {}): WbItem => ({ id, type: 'linha', x: 0, y: 0, w: 0, h: 0, a: { id: a, x: 0, y: 0 }, b: { id: b, x: 0, y: 0 }, arrow: 'fim', color: 'tinta', text, ...extra })
  const onda = Array.from({ length: 40 }, (_, i): [number, number] => [i / 39, 0.5 + Math.sin(i * 0.65) * 0.42])
  await put('whiteboards', 'wb-final', 10, { bookId: LIVRO, name: 'Como termina?', items: [
    { id: 'w0', type: 'texto', x: 330, y: -150, w: 560, h: 50, text: 'O que Ilara esquece?', size: 34, color: 'tinta' },
    { id: 'w1', type: 'forma', shape: 'elipse', x: 460, y: 20, w: 260, h: 140, text: 'Uma lembrança grande', filled: true, color: '#b8433f', size: 19 },
    nota('w2', 60, 230, 'A MÃE\nJá perdeu uma vez. Dói menos ou dói de novo?', '#f5b5bd'), nota('w3', 320, 290, 'O IRMÃO\nEle fica vivo e vira um estranho.', '#f6d98a'), nota('w4', 660, 290, 'A TORRE\nEla esquece quem foi, mas não quem ama.', '#aed2f3'),
    { id: 'w5', type: 'forma', shape: 'losango', x: 930, y: 210, w: 250, h: 190, text: 'E se ela puder escrever antes?', color: '#8159b5', size: 17, dashed: true },
    { id: 'w6', type: 'forma', shape: 'arredondado', x: 440, y: 560, w: 320, h: 110, text: 'O livro É o caderno', filled: true, color: '#3f8f63', size: 22 },
    { id: 'w7', type: 'ficha', x: -190, y: 0, w: 190, h: 230, ref: { table: 'characters', id: 'ilara' } }, { id: 'w8', type: 'ficha', x: -190, y: 300, w: 190, h: 200, ref: { table: 'entries', id: 'canto' } },
    { id: 'w9', type: 'imagem', x: 930, y: -130, w: 270, h: 180, image: await paisagem('ruinas') }, { id: 'w10', type: 'traco', x: 340, y: -95, w: 420, h: 22, pts: onda, color: '#b8433f', size: 4 },
    nota('w11', 860, 560, 'Testar com a leitora beta antes de decidir!', '#bfe0b0', 130),
    fio('l1', 'w1', 'w2'), fio('l2', 'w1', 'w3'), fio('l3', 'w1', 'w4'), fio('l4', 'w4', 'w5', 'ideia da madrugada', { dashed: true, curved: true }), fio('l5', 'w3', 'w6', 'favorita', { color: '#3f8f63' }), fio('l6', 'w5', 'w6', '', { curved: true }), fio('l7', 'w7', 'w1', 'paga o preço'),
  ] }, 1)
  await put('whiteboards', 'wb-pesquisa', 7, { bookId: LIVRO, name: 'Pesquisa: vidro e fogo', items: [
    nota('p1', 0, 0, 'Vidro soprado: o vidreiro gira a cana o tempo todo, senão a peça cai.', '#aed2f3'), nota('p2', 240, 20, 'Brasa coberta de cinza dura a noite inteira.', '#f7c08e'), nota('p3', 120, 230, 'Cheiro de sal queimado = pão de ló do porto?', '#f6d98a'), fio('p4', 'p1', 'p3'), fio('p5', 'p2', 'p3'),
  ] })

  // ---------- Mapas ----------
  const g = new Uint8Array(GW * GH)
  const tra = (t: T, r: number, ...pts: [number, number][]) => { for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1] ?? pts[i]; const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8)); for (let k = 0; k <= n; k++) paint(g, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, r, t) } }
  tra(T.TERRA, 210, [480, 360], [760, 330], [1050, 420], [980, 620], [640, 640], [470, 520]); tra(T.TERRA, 120, [1180, 300], [1290, 420], [1230, 640]); tra(T.TERRA, 90, [330, 250], [300, 420]); tra(T.TERRA, 60, [250, 800], [330, 830]); tra(T.TERRA, 42, [1420, 800], [1450, 780]); tra(T.TERRA, 38, [190, 610])
  tra(T.AGUA, 46, [560, 860], [600, 790]); tra(T.AGUA, 40, [1130, 170], [1090, 230])
  tra(T.GELO, 80, [470, 200], [640, 170], [820, 170]); tra(T.MONTANHA, 44, [420, 330], [560, 330], [700, 300], [830, 330]); tra(T.COLINAS, 40, [330, 440], [420, 470]); tra(T.FLORESTA, 74, [690, 500], [800, 540], [760, 610]); tra(T.FLORESTA, 34, [300, 280], [330, 330])
  tra(T.PANTANO, 62, [960, 560], [1030, 640]); tra(T.VULCAO, 46, [1240, 380], [1290, 430]); tra(T.FOGO, 44, [1200, 520], [1260, 570]); tra(T.DESERTO, 56, [1060, 760], [930, 760]); tra(T.FLORESTA, 26, [260, 805])
  tra(T.RIO, 13, [700, 350], [650, 420], [590, 470], [560, 560], [540, 640], [570, 740], [590, 800]); tra(T.RIO, 9, [900, 480], [860, 440], [800, 420], [650, 425]); tra(T.RIO, 26, [900, 400])
  const cells = encodeCells(g)
  const draw: MapDraw = { v: 1, cells, opts: { moldura: true, rosa: true, escala: true, titulo: true },
    labels: [
      { id: 'lb1', x: 1010, y: 335, text: 'Varnath', style: 'reino', size: 44, rot: -6 }, { id: 'lb2', x: 740, y: 680, text: 'Floresta de Umbrais', style: 'regiao', size: 19, rot: 0, placeId: 'umbrais' }, { id: 'lb3', x: 1010, y: 705, text: 'Lodaval', style: 'regiao', size: 19, rot: 0, placeId: 'lodaval' },
      { id: 'lb4', x: 640, y: 100, text: 'Geleira de Nívea', style: 'regiao', size: 21, rot: 0, placeId: 'nivea' }, { id: 'lb5', x: 300, y: 690, text: 'Mar de Sal', style: 'mar', size: 28, rot: -8 }, { id: 'lb6', x: 505, y: 600, text: 'Rio Lume', style: 'mar', size: 17, rot: 78, placeId: 'lume' }, { id: 'lb7', x: 1290, y: 300, text: 'Monte Caldera', style: 'regiao', size: 19, rot: 0, placeId: 'caldera' }, { id: 'lb8', x: 1440, y: 900, text: 'Mar sem Volta', style: 'mar', size: 22, rot: 0 }],
    symbols: [{ id: 'sy1', x: 560, y: 420, kind: 'capital', name: 'Ventoalto', placeId: 'ventoalto' }, { id: 'sy2', x: 665, y: 780, kind: 'porto', name: 'Porto Salino', placeId: 'porto' }, { id: 'sy3', x: 1130, y: 610, kind: 'ruina', name: 'Ormund', placeId: 'ormund' }, { id: 'sy4', x: 310, y: 390, kind: 'torre', name: 'Farol Velho' }, { id: 'sy5', x: 400, y: 880, kind: 'navio', name: 'Teimosa' }, { id: 'sy6', x: 1350, y: 170, kind: 'monstro', name: '' }, { id: 'sy7', x: 860, y: 250, kind: 'castelo', name: 'Forte Thorn' }, { id: 'sy8', x: 1485, y: 545, kind: 'kraken', name: '' }, { id: 'sy9', x: 1080, y: 455, kind: 'cidade', name: 'Vidraria', size: 0.8 }],
    paths: [{ id: 'pa1', kind: 'estrada', pts: [[570, 440], [610, 560], [640, 680], [665, 765]] }, { id: 'pa2', kind: 'estrada', pts: [[680, 770], [840, 660], [960, 610], [1115, 612]] }, { id: 'pa3', kind: 'fronteira', pts: [[900, 250], [930, 380], [900, 480], [960, 520]] }] }
  const mini = (d: MapDraw, c: Uint8Array, name: string) => renderToCanvas(buildGeo(c), d, name, 900).toDataURL('image/webp', 0.8)
  await put('maps', 'mapa', 14, { bookId: LIVRO, name: 'Varnath', image: mini(draw, g, 'Varnath'), pins: [], draw, marks: [
    { id: 'mk1', kind: 'ponto', pts: [[0.35, 0.42]], icon: 'castelo', color: '#a3262c', title: 'A torre da última lanterna', note: 'Capítulo 1. Duzentos e três degraus.', link: { type: 'place', id: 'ventoalto' }, label: true },
    { id: 'mk2', kind: 'ponto', pts: [[0.416, 0.78]], icon: 'porto', color: '#2f6f73', title: 'Onde Tomé espera', note: 'Capítulo 2. A Teimosa parte com a maré da tarde.', link: { type: 'char', id: 'tome' }, label: true },
    { id: 'mk3', kind: 'ponto', pts: [[0.706, 0.61]], icon: 'bau', color: '#b08a2e', title: 'Brasa Primeira', note: 'Capítulo 5. Debaixo da cidade deitada.', link: { type: 'place', id: 'ormund' }, label: true },
    { id: 'mk4', kind: 'linha', pts: [[0.35, 0.43], [0.4, 0.6], [0.416, 0.77], [0.48, 0.58], [0.61, 0.6], [0.7, 0.61]], color: '#a3262c', title: 'Caminho de Ilara', note: 'Doze dias de viagem.', dashed: true },
    { id: 'mk5', kind: 'area', pts: [[0.4, 0.46], [0.52, 0.45], [0.56, 0.58], [0.5, 0.68], [0.4, 0.62]], color: '#4d6b35', title: 'Onde os corvos falam', note: 'Não olhe para trás.', link: { type: 'place', id: 'umbrais' } },
    { id: 'mk6', kind: 'circulo', pts: [[0.79, 0.41]], r: 0.075, color: '#b8641e', title: 'Se a Caldera acordar', note: 'Tudo neste círculo some em uma noite.', link: { type: 'place', id: 'caldera' } },
    { id: 'mk7', kind: 'texto', pts: [[0.86, 0.72]], color: '#6a3d86', title: 'Ninguém voltou daqui', size: 18 },
    { id: 'mk8', kind: 'ponto', pts: [[0.18, 0.81]], icon: 'navio', color: '#2f4f8f', title: 'Ilhas do Sal', note: 'Abre o mapa das ilhas.', link: { type: 'map', id: 'mapa2' }, label: true },
  ] }, 1)
  const g2 = generate(77)
  const draw2: MapDraw = { v: 1, cells: encodeCells(g2), labels: [{ id: 'i1', x: 800, y: 480, text: 'Ilhas do Sal', style: 'reino', size: 34, rot: 0 }], symbols: [], paths: [], opts: { moldura: true, rosa: true, escala: false, titulo: true } }
  await put('maps', 'mapa2', 6, { bookId: LIVRO, name: 'Ilhas do Sal', image: mini(draw2, g2, 'Ilhas do Sal'), pins: [], draw: draw2, marks: [] })

  // ---------- Línguas ----------
  const seed = 4127
  await put('languages', 'ormundi', 12, { bookId: LIVRO, name: 'Ormundi', style: 'ritual', seed, num: 4127, speakers: 'Falada em Ormund; hoje, só no Canto do Fogo', ...inventoryFor('ritual', seed),
    drawn: { a: [[[0.1, 0.9], [0.5, 0.1], [0.9, 0.9]], [[0.3, 0.6], [0.7, 0.6]]], m: [[[0.1, 0.9], [0.2, 0.2], [0.5, 0.6], [0.8, 0.2], [0.9, 0.9]]] }, lexicon: { fogo: 'asha', luz: 'ashen', verdade: "ve'ra", brasa: 'ashae', dormir: 'morun' } })
  await put('languages', 'salino', 8, { bookId: LIVRO, name: 'Salino', style: 'insular', seed: 911, num: 1911, speakers: 'Povo do Sal', ...inventoryFor('insular', 911), drawn: {}, lexicon: { mar: 'lahoa', barco: 'tepi' } })

  // ---------- Roteiro e arcos ----------
  const cenas: [string, string, string, string, string | null][] = [
    ['A verdade da noite', 'Ilara alimenta a brasa com um medo que não contou a ninguém.', 'prontas', '#efe0bd', 'cap1'], ['Meio mapa', 'A cama vazia. "Ormund não caiu."', 'prontas', '#f3d3c4', 'cap1'], ['O preço dobrou', 'Tomé descobre o que ela carrega.', 'prontas', '#d6dcec', 'cap2'],
    ['O enterro da caixa pesada', 'Bento reaparece. Abraço e soco.', 'revisao', '#d9e3c8', 'cap3'], ['Contar até sete', 'Vozes no pântano. Tomé confessa.', 'revisao', '#ead4ec', 'cap4'], ['A sala redonda', 'Irmãos, brasa e general no mesmo lugar.', 'escrevendo', '#f3d3c4', 'cap5'], ['O caderno azul', 'Dário ajuda Ilara a escrever o que ela vai perder.', 'escrevendo', '#efe0bd', 'cap6'],
    ['Cássia desobedece', 'A general rasga a carta. Ou finge que rasga?', 'planejadas', '#d6dcec', null], ['As ruas acesas', 'Ventoalto, primavera. Uma moça pergunta o nome da torre.', 'planejadas', '#f6efd9', null], ['E se Rufo voltar?', 'O capitão que esqueceu os nomes pode ser a chave.', 'ideias', '#d9e3c8', null], ['Cena só com corvos', 'Um capítulo curto narrado por frases repetidas.', 'ideias', '#ead4ec', null],
  ]
  const cont: Record<string, number> = {}
  for (const [i, [title, summary, column, color, chapterId]] of cenas.entries()) { cont[column] = (cont[column] ?? -1) + 1; await put('scenes', `cena${i}`, 19 - i, { bookId: LIVRO, title, summary, column, order: cont[column], x: 40 + (i % 4) * 250, y: 40 + Math.floor(i / 4) * 190 + (i % 2) * 24, color, chapterId }, Math.max(0, 10 - i)) }
  for (const [i, [name, color, progress, note]] of ([['Ilara: guardar ou acender', '#c4343e', 72, ''], ['Ilara e Tomé', '#d6b062', 45, ''], ['O segredo de Ormund', '#8aa0d6', 80, ''], ['A lealdade de Cássia', '#6aa58a', 35, '']] as const).entries()) await put('arcs', `arco${i}`, 18 - i, { bookId: LIVRO, name, color, progress, note })

  // ---------- Capa aberta ----------
  await put('covers', 'capa', 9, { bookId: LIVRO, ...DEFAULT_COVER, mode: 'partes', pagesOverride: 184, bg: '#2a1836', ink: '#f3dca4', series: 'Crônicas de Varnath · 1', backTitle: 'Só resta uma brasa', titlePos: 'alto', titleSize: 13, finish: 'brilho',
    flapRight: 'Helena Prado escreve de madrugada, com um gato no colo e três cadernos abertos.\n\nA Guardiã das Brasas é seu primeiro romance de fantasia.',
    images: { capa: { src: await capa(false), w: 800, h: 1200, zoom: 1, x: 50, y: 50 } } }, 2)

  // ---------- Músicas ----------
  for (const [i, s] of sons.entries()) await put('tracks', `som${i}`, 12 - i, { name: s.nome, kind: 'arquivo', blob: new Blob([Uint8Array.from(atob(s.b64), (c) => c.charCodeAt(0))], { type: 'audio/mpeg' }), chapterId: s.cap })

  // ---------- Dias de escrita ----------
  const pesos = [0, 5, 7, 4, 0, 8, 9, 6, 10, 0, 7, 11, 9, 6], soma = pesos.reduce((a, b) => a + b, 0)
  const escrito = Math.round(total * 0.72)
  for (const [i, p] of pesos.entries()) if (p) { const date = today(new Date(ha(13 - i))); await db.stats.put({ id: `${DONO}:${LIVRO}:${date}`, ownerId: DONO, bookId: LIVRO, date, words: Math.round((escrito * p) / soma) }) }

  // ---------- Histórico ----------
  const hist: [number, string, string, 'create' | 'update' | 'delete'][] = [
    [22, 'books', 'Livro: A Guardiã das Brasas', 'create'], [21.8, 'chapters', 'Capítulo: A última lanterna', 'create'], [20, 'characters', 'Personagem: Ilara Venn', 'create'], [18, 'chapters', 'Capítulo: Porto Salino', 'create'], [16, 'timelines', 'Linha do tempo: História de Varnath', 'create'], [14, 'maps', 'Mapa: Varnath', 'create'], [13, 'chapters', 'Capítulo: O que a floresta guarda', 'create'], [12, 'languages', 'Língua: Ormundi', 'create'],
    [11, 'trees', 'Árvore: Casa Venn', 'update'], [10, 'whiteboards', 'Quadro branco: Como termina?', 'create'], [9, 'covers', 'Capa: sem título', 'update'], [8, 'chapters', 'Capítulo: Lodaval', 'create'], [6, 'entries', 'Ficha: Corvo-de-cinza', 'update'], [4, 'chapters', 'Capítulo: Ormund não caiu', 'create'], [3, 'scenes', 'Cena do roteiro: A sala redonda', 'update'], [2.5, 'plots', 'Quadro de enredo: Enredo principal', 'update'], [2, 'characters', 'Personagem: Cássia Thorn', 'update'], [1.2, 'whiteboards', 'Quadro branco: Como termina?', 'update'], [1, 'chapters', 'Capítulo: Uma lembrança grande', 'create'], [0.3, 'maps', 'Mapa: Varnath', 'update'], [0.1, 'chapters', 'Capítulo: Uma lembrança grande', 'update'],
  ]
  const atividade = hist.map(([d, table, label, op]) => ({ ownerId: DONO, bookId: LIVRO, table, label, op, at: ha(d) }))

  const base = JSON.parse(await (await exportBackup(DONO, 'Helena Prado')).text())
  return JSON.stringify({
    ...base, atividade, livro: LIVRO,
    ajustes: {
      estante: {
        madeira: 'nogueira', textura: 'veio', filete: 'ouro', fundo: 'madeira', andares: 2, fora: [], frente: LIVRO,
        itens: [{ k: 'enfeite:vela:0', a: 0 }, { k: `livro:${LIVRO}`, a: 0 }, { k: 'livro:ex-setembro', a: 0 }, { k: 'enfeite:ampulheta:0', a: 0 }, { k: 'enfeite:aparador:0', a: 1 }, { k: 'livro:ex-quarto', a: 1 }, { k: 'enfeite:gato:0', a: 1 }],
      },
      encadernacao: { [LIVRO]: { capa: 'dura', acabamento: 'couro' }, 'ex-setembro': { capa: 'comum', acabamento: 'linho' }, 'ex-quarto': { capa: 'dura', acabamento: 'fosco' } },
      [`citacoes:${LIVRO}`]: { cited: ['Capitão Rufo'], ignored: [] } },
    perfil: { name: 'Helena Prado', penName: 'Helena Prado', city: 'Paraty', bio: 'Escreve de madrugada, com um gato no colo e três cadernos abertos.' },
  })
}
