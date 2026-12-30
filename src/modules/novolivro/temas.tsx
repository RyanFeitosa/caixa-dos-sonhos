import type { ReactNode } from 'react'
import type { Book } from '../../lib/db'

/**
 * Temas (gêneros) que a autora escolhe ao começar um livro.
 * `book.themes` guarda os ids na ordem da escolha: o primeiro é o principal.
 * Um tema escrito por ela é guardado pelo próprio nome.
 */
export type CenaId = 'castelo' | 'espaco' | 'assombrado' | 'jardim' | 'beco' | 'neon' | 'fabrica' | 'ruinas' | 'templo' | 'cidade'

export interface Tema {
  id: string
  nome: string
  frase: string
  /** Como o tema entra na frase-resumo: "Uma história de fantasia, com toques de terror". */
  resumo: string
  cor: string
  fundo: string
  /** Couro sugerido para a capa. */
  couro: string
  fonte?: 'orbitron' | 'pirata' | 'maquina' | 'rye' | 'garamond'
  cena: CenaId
  icone: ReactNode
  titulos: string[]
}

export const TEMAS: Tema[] = [
  { id: 'fantasia', nome: 'Fantasia', frase: 'Magia antiga, reinos eternos', resumo: 'fantasia', cor: '#e9c46a', fundo: '#1c3328', couro: '#23402f', cena: 'castelo',
    icone: <><path d="M4 21V10h3v2h2.500v-2h5v2H17v-2h3v11z" /><path d="M10 21v-4a2 2 0 0 1 4 0v4M12 10V3l4 1.700-4 1.800" /></>,
    titulos: ['A Coroa de Orvalho', 'O Último Portão de Eldra', 'Sete Luas sobre Varn', 'A Guardiã das Brasas', 'O Reino que Dormia', 'Canção para um Dragão'] },
  { id: 'ficcao-cientifica', nome: 'Ficção científica', frase: 'Além da última estrela', resumo: 'ficção científica', cor: '#62cff4', fundo: '#15264a', couro: '#16294f', fonte: 'orbitron', cena: 'espaco',
    icone: <><circle cx="12" cy="13" r="4.500" /><path d="M8 15.500c-3 1.900-5 2.500-5.500 1.800-.6-1 3-4 8-6.700s9.500-4 10-3.100c.4.700-1.300 2.300-4 4" /><path d="M5 4v4M3 6h4" /></>,
    titulos: ['Órbita de Ninguém', 'O Sinal de Kepra', 'Depois da Última Estrela', 'Colônia Aurora', 'A Memória das Máquinas', 'Nove Minutos de Luz'] },
  { id: 'terror', nome: 'Terror', frase: 'Ele sabe o seu nome', resumo: 'terror', cor: '#f0604f', fundo: '#3d1519', couro: '#3f1216', fonte: 'pirata', cena: 'assombrado',
    icone: <><path d="M2 11c3-4.500 6.400-6.500 10-6.500S19 6.500 22 11c-3 4.500-6.400 6.500-10 6.500S5 15.500 2 11z" /><circle cx="12" cy="11" r="3" /><path d="M8 17v3M12 17.500V22M16 17v2" /></>,
    titulos: ['A Casa que Respira', 'Não Abra o Sótão', 'O Inquilino do Espelho', 'Treze Batidas', 'O Poço dos Nomes', 'Quando a Luz Falhar'] },
  { id: 'romance', nome: 'Romance', frase: 'Dois corações, um destino', resumo: 'romance', cor: '#f39ab5', fundo: '#43203a', couro: '#54243f', fonte: 'garamond', cena: 'jardim',
    icone: <><path d="M12 13c-3.500 0-5.500-2.300-5.500-5 0-1.500.5-3 .5-3l2.500 1.500L12 3l2.500 3.500L17 5s.5 1.500.5 3c0 2.700-2 5-5.500 5z" /><path d="M12 13v8M12 18c-2.500 0-4-1-4.500-3 2.500 0 4 1 4.500 3zM12 16.500c2 0 3.400-.8 4-2.500-2.200 0-3.500.8-4 2.500z" /></>,
    titulos: ['Cartas para Setembro', 'O Jardim entre Nós', 'Antes do Último Baile', 'Todas as Vezes que Era Você', 'Um Verão em Santa Clara', 'O Nome no Bilhete'] },
  { id: 'misterio', nome: 'Mistério', frase: 'Alguém está mentindo', resumo: 'mistério', cor: '#b7a6ee', fundo: '#26234a', couro: '#282450', fonte: 'maquina', cena: 'beco',
    icone: <><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 6 6M8.700 9a1.900 1.900 0 1 1 2.600 1.800c-.6.200-.8.600-.8 1.200M10.500 14v.1" /></>,
    titulos: ['O Quarto Sem Chave', 'Três Mentiras e um Corpo', 'O Relógio Parou às Seis', 'A Testemunha Muda', 'O Caso da Rua Doze', 'Ninguém Saiu da Sala'] },
  { id: 'cyberpunk', nome: 'Cyberpunk', frase: 'Muita máquina, pouca alma', resumo: 'cyberpunk', cor: '#f055d8', fundo: '#321345', couro: '#341148', fonte: 'orbitron', cena: 'neon',
    icone: <><rect x="6" y="6" width="12" height="12" rx="1" /><rect x="10" y="10" width="4" height="4" /><path d="M9 6V2.500M12 6V2.500M15 6V2.500M9 21.500V18M12 21.500V18M15 21.500V18M6 9H2.500M6 12H2.500M6 15H2.500M21.500 9H18M21.500 12H18M21.500 15H18" /></>,
    titulos: ['Chuva de Neon', 'Alma em Baixa Resolução', 'Distrito Zero', 'A Hacker e o Fantasma', 'Protocolo Lótus', 'Cidade Sem Senha'] },
  { id: 'steampunk', nome: 'Steampunk', frase: 'Latão, vapor e ambição', resumo: 'steampunk', cor: '#dd9a55', fundo: '#3a2816', couro: '#4a2f18', fonte: 'rye', cena: 'fabrica',
    icone: <><circle cx="12" cy="12" r="6.500" /><circle cx="12" cy="12" r="3.200" /><path d="M12 5.500V2.500M12 21.500v-3M5.500 12h-3M21.500 12h-3M7.400 7.400 5.300 5.300M18.700 18.700l-2.100-2.100M16.600 7.400l2.100-2.100M5.300 18.700l2.100-2.100" /></>,
    titulos: ['O Relojoeiro de Bronze', 'Vapor sobre Alvorada', 'A Máquina de Sonhar', 'Engrenagens do Céu', 'O Dirigível Perdido', 'Coração de Latão'] },
  { id: 'pos-apocaliptico', nome: 'Pós-apocalíptico', frase: 'Quem sobrevive faz as regras', resumo: 'pós-apocalipse', cor: '#f28b45', fundo: '#40200f', couro: '#4a2411', fonte: 'maquina', cena: 'ruinas',
    icone: <><path d="M2.500 21h19M4 21V11l3-2 2 3v9M9 21v-6h5v6M10.500 15V8l2.500 2 1-3v8M16 21v-8l4 2v6" /><circle cx="18.500" cy="6" r="2.500" /></>,
    titulos: ['Depois das Cinzas', 'A Última Semente', 'Estrada sem Mapa', 'O Inverno de Vidro', 'Os Que Ficaram', 'Dia Mil e Um'] },
  { id: 'historico', nome: 'Histórico', frase: 'O passado, reescrito', resumo: 'ficção histórica', cor: '#dcc08c', fundo: '#393019', couro: '#43351c', cena: 'templo',
    icone: <><path d="M3 8.500 12 3l9 5.500zM4 21h16M5 18.500h14M6.500 8.500v10M10.200 8.500v10M13.800 8.500v10M17.500 8.500v10" /></>,
    titulos: ['A Filha do Navegador', 'Cartas do Império', 'O Escriba de Alexandria', 'Porto das Caravelas', 'A Rainha Sem Retrato', 'O Outono de 1822'] },
  { id: 'contemporaneo', nome: 'Contemporâneo', frase: 'O nosso mundo, visto de perto', resumo: 'vida contemporânea', cor: '#84ddb7', fundo: '#173240', couro: '#1b3a48', fonte: 'garamond', cena: 'cidade',
    icone: <><path d="M2.500 21h19M4 21V9h6v12M10 21V3.500l8 2.500v15M6.300 12h1.400M6.300 15h1.400M6.300 18h1.400M13 9h2M13 12h2M13 15h2M13 18h2" /></>,
    titulos: ['Apartamento 304', 'O Que Cabe na Mala', 'Domingo Sem Sinal', 'As Irmãs do Terceiro Andar', 'Quase Tudo Bem', 'A Vida Depois das Onze'] },
]

const extra = (id: string, nome: string, frase: string, resumo: string, base: string, cor: string, fundo: string, icone: ReactNode, titulos: string[] = []): Tema => {
  const b = TEMAS.find((t) => t.id === base)!
  return { id, nome, frase, resumo, cor, fundo, couro: fundo, fonte: b.fonte, cena: b.cena, icone, titulos: titulos.length ? titulos : b.titulos }
}

/** Cartas que ficam na busca e entram na mesa quando escolhidas. */
export const TEMAS_EXTRAS: Tema[] = [
  extra('aventura', 'Aventura', 'O mapa termina aqui', 'aventura', 'fantasia', '#f0b45c', '#1d3a3a', <><circle cx="12" cy="12" r="9" /><path d="m15.500 8.500-2 5-5 2 2-5z" /></>, ['Além do Mapa', 'O Tesouro de Ituã', 'A Travessia do Vento', 'Sete Dias na Selva']),
  extra('contos-de-fadas', 'Contos de fadas', 'Era uma vez, de novo', 'contos de fadas', 'fantasia', '#f5b8d8', '#3a2350', <><path d="m4 20 10-10" /><path d="m16 3 1.300 3.700L21 8l-3.700 1.300L16 13l-1.300-3.700L11 8l3.700-1.300z" /></>, ['A Menina e o Bosque de Vidro', 'O Sapatinho Perdido', 'Era Outra Vez', 'A Fada que Esqueceu']),
  extra('mitologia', 'Mitologia', 'Os deuses ainda observam', 'mitologia', 'historico', '#f0d27a', '#2b2a4f', <><path d="M13 2 5 13.500h6L9.500 22 19 9.500h-6.500z" /></>, ['O Trono dos Esquecidos', 'Filha do Trovão', 'O Fio das Moiras', 'Quando os Deuses Partiram']),
  extra('sobrenatural', 'Sobrenatural', 'Nem tudo que morre vai embora', 'sobrenatural', 'terror', '#a5d8e6', '#1c2c42', <><path d="M5 21V11a7 7 0 0 1 14 0v10l-2.300-2-2.300 2-2.400-2-2.400 2-2.300-2z" /><path d="M9.500 11v1M14.500 11v1" /></>),
  extra('suspense', 'Suspense', 'Falta pouco para a meia-noite', 'suspense', 'misterio', '#ef8a7a', '#33202c', <><circle cx="12" cy="13" r="8" /><path d="M12 8.500V13l3 2M9.500 2.500h5" /></>),
  extra('policial', 'Policial', 'Toda cena deixa um rastro', 'romance policial', 'misterio', '#8fb7ee', '#1b2940', <><path d="M12 2.500 4.500 5.500v6c0 4.700 3.200 8.200 7.500 10 4.300-1.800 7.500-5.300 7.500-10v-6z" /><path d="m12 8 1.200 2.500 2.800.4-2 2 .5 2.800-2.500-1.400-2.500 1.400.5-2.800-2-2 2.800-.4z" /></>),
  extra('distopia', 'Distopia', 'A ordem tem um preço', 'distopia', 'cyberpunk', '#d9d1c0', '#33302f', <><path d="M4 21V9l4-3v15M8 21V11h8v10M16 21V6l4 3v12M2.500 21h19" /><circle cx="12" cy="5" r="2" /></>, ['O Número da Minha Casa', 'Silêncio Obrigatório', 'A Cidade Perfeita', 'Cidadã 0417']),
  extra('drama', 'Drama', 'O que não foi dito', 'drama', 'contemporaneo', '#e2a08a', '#3a2430', <><path d="M4 4c5 1.500 11 1.500 16 0v7c0 5-3.600 8.500-8 10-4.400-1.500-8-5-8-10z" /><path d="M8 10h2M14 10h2M8.500 16c2-2 5-2 7 0" /></>),
  extra('comedia', 'Comédia', 'Rir ainda é de graça', 'comédia', 'contemporaneo', '#f6cf57', '#3f3413', <><circle cx="12" cy="12" r="9" /><path d="M7.500 13.500c1 2.700 2.600 4 4.500 4s3.500-1.300 4.500-4zM9 9v.1M15 9v.1" /></>, ['Tudo Culpa do Gato', 'Manual do Desastre', 'Minha Tia e Outros Perigos', 'Deu Certo Errado']),
  extra('faroeste', 'Faroeste', 'Poeira, honra e pólvora', 'faroeste', 'pos-apocaliptico', '#e6a765', '#41230f', <><path d="M2.500 16c3 2.500 16 2.500 19 0M6 16.500C6.500 10 7.500 6 9.500 6c1.200 0 1.500 1 2.500 1s1.300-1 2.500-1c2 0 3 4 3.500 10.500" /></>, ['A Lei de Pedra Seca', 'O Último Trem do Oeste', 'Poeira e Prata']),
  extra('juvenil', 'Juvenil', 'Tudo pela primeira vez', 'literatura juvenil', 'romance', '#8ed6f0', '#1f3357', <><path d="M3 17c3-7 6-10 9-10s6 3 9 10" /><path d="M7 17c1.700-3.700 3.300-5.500 5-5.500s3.300 1.800 5 5.500" /></>),
  extra('infantil', 'Infantil', 'Para ler antes de dormir', 'literatura infantil', 'fantasia', '#ffd073', '#28406a', <><path d="M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500z" /><path d="M17 3v4M15 5h4" /></>, ['O Urso que Colecionava Nuvens', 'Lila e a Lua Pequena', 'Onde Moram os Vaga-lumes']),
  extra('ficcao-crista', 'Ficção cristã', 'Fé no meio da tempestade', 'ficção cristã', 'historico', '#f3dfa8', '#2a3550', <><path d="M12 2.500v19M6.500 8h11" /></>, ['A Lâmpada Acesa', 'O Caminho até Betel', 'Depois do Deserto', 'Promessa ao Amanhecer']),
  extra('poesia', 'Poesia', 'O que a prosa não alcança', 'poesia', 'romance', '#cdb8f2', '#352a4d', <><path d="M20 3c-7 1-12 6-14 13l-2 5" /><path d="M20 3c0 6-4 11-10 12" /></>, ['Caderno de Marés', 'Pequenas Tempestades', 'O Verso que Faltava']),
]

export const TODOS = [...TEMAS, ...TEMAS_EXTRAS]
export const MAX_TEMAS = 6

export const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** Resolve um id; se não for um tema conhecido, é um tema escrito pela autora. */
export function temaDe(id: string): Tema {
  const t = TODOS.find((x) => x.id === id)
  if (t) return t
  return {
    id, nome: id, frase: 'Um tema só seu', resumo: id.toLowerCase(), cor: '#d6b062', fundo: '#33241c', couro: '#24324a', cena: 'castelo',
    icone: <><path d="M20 3c-7 1-12 6-14 13l-2 5" /><path d="M20 3c0 6-4 11-10 12" /></>, titulos: TEMAS[0].titulos,
  }
}

/** Temas do livro. Livros antigos só têm o texto livre de gênero, que vira tema (conhecido ou próprio). */
export function temasDoLivro(b: Pick<Book, 'themes' | 'genre'>): string[] {
  if (b.themes?.length) return b.themes
  const partes = (b.genre ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  return [...new Set(partes.map((p) => TODOS.find((t) => semAcento(t.nome) === semAcento(p))?.id ?? p))].slice(0, MAX_TEMAS)
}

export const generoDe = (ids: string[]) => ids.map((i) => temaDe(i).nome).join(', ')

export function fraseResumo(ids: string[]): string {
  if (!ids.length) return 'Nenhum tema escolhido ainda.'
  const [p, ...r] = ids.map((i) => temaDe(i).resumo)
  const lista = r.length > 1 ? `${r.slice(0, -1).join(', ')} e ${r[r.length - 1]}` : r[0]
  return `Uma história de ${p}${lista ? `, com toques de ${lista}` : ''}.`
}

export function Icone({ tema, size = 24 }: { tema: Tema; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={size > 30 ? 1.1 : 1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{tema.icone}</svg>
}

/** Etiquetas dos temas; a primeira é o principal. */
export function Etiquetas({ ids, className = '' }: { ids: string[]; className?: string }) {
  return (
    <ul className={`plain nl-tags ${className}`} aria-label="Temas do livro">
      {ids.map((i, n) => {
        const t = temaDe(i)
        return <li key={i} className={n === 0 ? 'principal' : ''} style={{ ['--tc' as string]: t.cor }} title={n === 0 ? 'Tema principal' : undefined}><i />{t.nome}</li>
      })}
    </ul>
  )
}
