import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  IconBoard, IconCloud, IconDatabase, IconFocus, IconGear, IconGlass, IconLayout, IconLibrary, IconMoon, IconMusic,
  IconPin, IconQuill, IconShelf, IconShield, IconSpark, IconSun, IconTower, IconUniverse, IconUser, IconVault, IconLink, IconScroll, IconImage,
} from '../components/icons'
import { Logo } from '../components/Logo'
import { TEM_EXEMPLO } from '../lib/exemplo'
import { usePrefs, type Accent } from '../lib/prefs'
import { useSession, type Theme } from './session'
import { Night, useReveal } from './landing/Night'
import { CoverDemo, FocusDemo, GuardianDemo, MapDemo, PlotDemo, ShelfDemo, UniverseDemo } from './landing/demos'
import '../styles/landing.css'

const GENRES = ['fantasia', 'romance', 'epopeias', 'contos de fadas', 'mistério', 'poesia', 'ficção científica']

const SPINES: { id: Accent; label: string; a: string; b: string }[] = [
  { id: 'ouro', label: 'Ouro', a: '#f3d488', b: '#b8862c' },
  { id: 'carmesim', label: 'Carmesim', a: '#ef8f84', b: '#9e2630' },
  { id: 'esmeralda', label: 'Esmeralda', a: '#8fe3bb', b: '#1f7a55' },
  { id: 'safira', label: 'Safira', a: '#a9c8ff', b: '#2f56b0' },
  { id: 'ametista', label: 'Ametista', a: '#d7c0ff', b: '#6a3fb5' },
  { id: 'rosa', label: 'Rosa-aurora', a: '#f8c1d5', b: '#b14072' },
]
const THEME_OPTS: { id: Theme; label: string; icon: ReactNode }[] = [
  { id: 'escuro', label: 'Noite', icon: <IconMoon width={16} /> },
  { id: 'claro', label: 'Pergaminho', icon: <IconSun width={16} /> },
  { id: 'glass', label: 'Vidro', icon: <IconGlass width={16} /> },
]

const TOOLS: { t: string; to: string; icon: ReactNode; soon?: boolean }[] = [
  { t: 'Manuscrito', to: 'foco', icon: <IconQuill width={17} /> },
  { t: 'Modo foco', to: 'foco', icon: <IconFocus width={17} /> },
  { t: 'Olhos do Guardião', to: 'guardiao', icon: <IconSpark width={17} /> },
  { t: 'Sinônimos', to: 'guardiao', icon: <IconScroll width={17} /> },
  { t: 'Contradições', to: 'guardiao', icon: <IconShield width={17} /> },
  { t: 'Biblioteca', to: 'biblioteca', icon: <IconLibrary width={17} /> },
  { t: 'Minha estante', to: 'biblioteca', icon: <IconShelf width={17} /> },
  { t: 'Universo', to: 'universo', icon: <IconUniverse width={17} /> },
  { t: 'Fichas', to: 'universo', icon: <IconUser width={17} /> },
  { t: 'Roteiro', to: 'roteiro', icon: <IconBoard width={17} /> },
  { t: 'Relações', to: 'roteiro', icon: <IconLink width={17} /> },
  { t: 'Diagramação', to: 'diagramacao', icon: <IconLayout width={17} /> },
  { t: 'Capa aberta', to: 'diagramacao', icon: <IconImage width={17} /> },
  { t: 'Mapas', to: 'mapas', icon: <IconPin width={17} /> },
  { t: 'Linhas do tempo', to: 'universo', icon: <IconScroll width={17} /> },
  { t: 'Árvores', to: 'universo', icon: <IconUniverse width={17} /> },
  { t: 'Quadro branco', to: 'universo', icon: <IconBoard width={17} /> },
  { t: 'Línguas', to: 'universo', icon: <IconTower width={17} /> },
  { t: 'Sala de música', to: 'cofre', icon: <IconMusic width={17} /> },
  { t: 'Cofre com senha', to: 'cofre', icon: <IconVault width={17} /> },
  { t: 'Backup', to: 'cofre', icon: <IconDatabase width={17} /> },
  { t: 'Configurações', to: 'cofre', icon: <IconGear width={17} /> },
]

const NAV = [
  { id: 'cores', l: 'Cores' },
  { id: 'foco', l: 'Manuscrito' },
  { id: 'guardiao', l: 'Guardião' },
  { id: 'universo', l: 'Universo' },
  { id: 'diagramacao', l: 'Diagramação' },
]

const go = (id: string) => document.getElementById(`lp-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

/** Texto com *palavras* douradas que aparecem uma a uma. */
function Reveal({ text, className = '' }: { text: string; className?: string }) {
  let i = 0
  return (
    <p className={`lp-words ${className}`} data-rv>
      {text.split(/(\*[^*]+\*)/).filter(Boolean).flatMap((chunk, ci) => {
        const gold = chunk.startsWith('*')
        return chunk.replace(/\*/g, '').split(/(\s+)/).map((w, wi) =>
          /^\s+$/.test(w) ? w : <span key={`${ci}-${wi}`} className={gold ? 'g' : ''} style={{ transitionDelay: `${(i++) * 45}ms` }}>{w}</span>,
        )
      })}
    </p>
  )
}

function Feature({ id, kicker, title, children, demo, flip = false, soon = false }: {
  id: string; kicker: string; title: string; children: ReactNode; demo: ReactNode; flip?: boolean; soon?: boolean
}) {
  return (
    <section className={`lp-feat ${flip ? 'flip' : ''}`} id={`lp-${id}`}>
      <div className="lp-feat-text" data-rv>
        <p className="lp-kick">{kicker}{soon && <span className="lp-soon">em breve</span>}</p>
        <h2 className="lp-h2" dangerouslySetInnerHTML={{ __html: title.replace(/\*([^*]+)\*/g, '<em>$1</em>') }} />
        <div className="lp-p">{children}</div>
      </div>
      <div className="lp-feat-demo" data-rv>{demo}</div>
    </section>
  )
}

export function Landing({ onEnter }: { onEnter: () => void }) {
  const { theme, setTheme, openExample } = useSession()
  const [abrindo, setAbrindo] = useState(false)
  const [erro, setErro] = useState('')
  const verExemplo = async () => {
    setAbrindo(true); setErro('')
    try { await openExample() } catch { setErro('Não deu para abrir o livro de exemplo. Tente de novo.'); setAbrindo(false) }
  }
  const { prefs, set } = usePrefs()
  const rootRef = useRef<HTMLDivElement>(null)
  const [genre, setGenre] = useState(0)
  const [solid, setSolid] = useState(false)
  useReveal(rootRef)

  useEffect(() => {
    const t = window.setInterval(() => setGenre((g) => (g + 1) % GENRES.length), 2400)
    const onScroll = () => setSolid(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.clearInterval(t); window.removeEventListener('scroll', onScroll) }
  }, [])

  const spine = SPINES.find((s) => s.id === prefs.accent) ?? SPINES[0]
  const themeLabel = THEME_OPTS.find((t) => t.id === theme)?.label ?? 'Noite'

  return (
    <div className="landing lp" ref={rootRef}>
      <Night />

      <header className={`lp-top ${solid ? 'solid' : ''}`}>
        <button type="button" className="lp-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Voltar ao topo">
          <Logo size={28} /><Logo variant="texto" size={20} className="brand-text" />
        </button>
        <nav className="lp-nav">
          {NAV.map((n) => <a key={n.id} href={`#lp-${n.id}`} onClick={(e) => { e.preventDefault(); go(n.id) }}>{n.l}</a>)}
        </nav>
        <button type="button" className="lp-btn small" onClick={onEnter}>Entrar</button>
      </header>

      {/* ---------- Abertura ---------- */}
      <section className="lp-hero" id="lp-topo">
        <div className="lp-emblem"><Logo size={128} /></div>
        <p className="lp-kicker">Ateliê de escrita e criação de mundos</p>
        <p className="lp-kicker small">No computador e no celular · funciona sem internet</p>
        <h1 className="lp-word" aria-label="Caixa dos Sonhos">
          <span className="sm">Caixa dos</span>
          <span className="lg">Sonhos</span>
        </h1>
        <p className="lp-genres">
          <span>Um lugar para escrever</span>
          <b key={genre} className="lp-genre">{GENRES[genre]}</b>
        </p>
        <div className="lp-cta">
          {TEM_EXEMPLO && <button type="button" className="lp-btn solid big" onClick={verExemplo} disabled={abrindo}>{abrindo ? 'Abrindo o livro…' : 'Abrir o livro de exemplo'}</button>}
          <button type="button" className={`lp-btn big ${TEM_EXEMPLO ? '' : 'solid'}`} onClick={onEnter}>Abrir minha Caixa</button>
          {!TEM_EXEMPLO && <button type="button" className="lp-btn big" onClick={() => go('ferramentas')}>Ver por dentro</button>}
        </div>
        {erro && <p role="alert">{erro}</p>}
        <div className="lp-scroll"><i /></div>
      </section>

      {/* ---------- Cores ---------- */}
      <section className="lp-sec center" id="lp-cores">
        <p className="lp-kick" data-rv>Antes de entrar</p>
        <h2 className="lp-h2" data-rv>Escolha a cor <em>da sua história</em></h2>
        <p className="lp-p narrow" data-rv>A Caixa se veste com o clima do que você escreve. Toque num livro: esta página muda inteira, e o app também.</p>
        <div className="lp-spines" data-rv role="radiogroup" aria-label="Cor de destaque">
          {SPINES.map((s) => (
            <button
              key={s.id} type="button" role="radio" aria-checked={prefs.accent === s.id}
              className={`lp-spine ${prefs.accent === s.id ? 'on' : ''}`}
              style={{ ['--a' as string]: s.a, ['--b' as string]: s.b }}
              onClick={() => set('accent', s.id)}
            >
              <span className="lbl">{s.label}</span>
            </button>
          ))}
          <i className="lp-plank" />
        </div>
        <div className="lp-themes" data-rv role="radiogroup" aria-label="Tema">
          {THEME_OPTS.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={theme === t.id} className={theme === t.id ? 'on' : ''} onClick={() => setTheme(t.id)}>
              {t.icon}{t.label}
            </button>
          ))}
        </div>
        <p className="lp-now" data-rv>Você está lendo em <b>{spine.label}</b> · {themeLabel}</p>
      </section>

      {/* ---------- Manifesto ---------- */}
      <section className="lp-sec center lp-manifesto">
        <Reveal text="Lá fora, o mundo anda barulhento demais." />
        <Reveal text="Aqui dentro existe um lugar *seguro*." />
        <Reveal text="Um ateliê com *tempo*, *silêncio* e *liberdade* para dar vida a mundos inteiros." />
        <Reveal className="it" text="E cada página fica guardada só para você." />
      </section>

      {/* ---------- Ferramentas ---------- */}
      <section className="lp-sec" id="lp-ferramentas">
        <p className="lp-kick" data-rv>Ferramentas da Caixa</p>
        <h2 className="lp-h2 wide" data-rv>A Caixa guarda <em>{TOOLS.length} ferramentas</em>. Tudo o que um livro precisa, num lugar só:</h2>
        <div className="lp-tools" data-rv>
          {TOOLS.map((t, i) => (
            <button key={t.t} type="button" className={`lp-tool ${t.soon ? 'soon' : ''}`} style={{ transitionDelay: `${i * 30}ms` }} onClick={() => go(t.to)}>
              {t.icon}{t.t}{t.soon && <small>em breve</small>}
            </button>
          ))}
        </div>
        <div className="center" data-rv><button type="button" className="lp-btn" onClick={() => go('foco')}>Ver o programa por dentro ↓</button></div>
      </section>

      <Feature id="foco" kicker="Manuscrito · Modo foco" title="Escreva na página *de verdade*." demo={<FocusDemo />}>
        <p>O que você vê enquanto escreve é o que vai para a gráfica: o mesmo tamanho de página, a mesma fonte, as mesmas quebras. Travessões, capitulares e quebras de cena se arrumam sozinhos.</p>
        <p>No modo foco, todo o resto se desfoca e só o parágrafo em que você está fica aceso.</p>
      </Feature>

      <Feature id="guardiao" flip kicker="Olhos do Guardião" title="Repetiu? *O Guardião avisa.*" demo={<GuardianDemo />}>
        <p>Usou “olhou” três vezes no mesmo parágrafo? Toque na palavra e escolha um sinônimo já no tempo certo do verbo.</p>
        <p>Os olhos de Elyra eram vermelhos na ficha e ficaram azuis no capítulo 3? O Guardião mostra o trecho e pergunta se foi de propósito. Ele nunca muda nada sozinho.</p>
      </Feature>

      <Feature id="biblioteca" kicker="Biblioteca" title="A estante de *tudo o que você escreveu*." demo={<ShelfDemo />}>
        <p>A Caixa não abre numa página em branco. Abre na sua obra: o livro em destaque, o progresso, a meta do dia, uma faísca de inspiração e a estante que você monta do seu jeito.</p>
        <p>Passe o mouse e o livro sai da prateleira mostrando a capa.</p>
      </Feature>

      <Feature id="universo" flip kicker="Universo" title="A enciclopédia *do seu mundo*." demo={<UniverseDemo />}>
        <p>Cada personagem, reino, criatura ou divindade ganha uma página com retrato, apelidos e atributos. Chega de procurar em três cadernos a cor dos olhos de alguém.</p>
        <p>Escreveu o nome no texto? Um clique e a ficha abre, sem sair da escrita. E na aba Línguas o seu povo ganha alfabeto, sons e tradutor.</p>
      </Feature>

      <Feature id="roteiro" kicker="Roteiro · Relações" title="A história *vista de cima*." demo={<PlotDemo />}>
        <p>Cada cena vira um cartão num quadro. Puxe um fio de um cartão a outro e enxergue a teia: quem ama quem, quem trai quem, o que causou o quê.</p>
        <p>Os furos aparecem antes do capítulo trinta, não depois.</p>
      </Feature>

      <Feature id="mapas" flip kicker="Universo · Cartografia" title="Desenhe o mundo *onde tudo acontece*." demo={<MapDemo />}>
        <p>O mapa começa no mar. Com o pincel de terra você desenha o continente; depois vêm montanhas, florestas, gelo, vulcões e água para abrir lagos, tudo no traço clássico de pena sobre pergaminho.</p>
        <p>Cada cidade marcada se liga à sua página no Universo. E quando o mapa estiver pronto, gire e veja o seu mundo em 3D.</p>
      </Feature>

      <Feature id="diagramacao" kicker="Diagramação" title="Escreveu? *O livro sai pronto.*" demo={<CoverDemo />}>
        <p>A Diagramação monta o miolo com margens, fontes, capitulares e ornamentos, e gera o PDF para a gráfica e o EPUB para leitores digitais.</p>
        <p>A capa aberta (orelha, contracapa, lombada, capa e orelha) tem as medidas calculadas pelo número de páginas e um molde para baixar.</p>
      </Feature>

      {/* ---------- Cofre ---------- */}
      <section className="lp-sec" id="lp-cofre">
        <p className="lp-kick center" data-rv>O cofre</p>
        <h2 className="lp-h2 center" data-rv>Seu mundo é <em>só seu</em>.</h2>
        <div className="lp-vault">
          {[
            { i: <IconVault />, t: 'Protegida por senha', d: 'Ninguém abre a sua Caixa sem a senha, e ela se tranca sozinha quando fica parada.' },
            { i: <IconQuill />, t: 'Funciona sem internet', d: 'Tudo é salvo no aparelho na hora, enquanto você escreve. Sem nuvem obrigatória.' },
            { i: <IconDatabase />, t: 'Backup num arquivo', d: 'Nas Configurações, guarde uma cópia de tudo num arquivo e restaure quando quiser.' },
            { i: <IconCloud />, t: 'Sincronização a caminho', d: 'Computador e celular conversando pelo Wi-Fi de casa chegam nas próximas etapas.' },
          ].map((c, k) => (
            <div key={c.t} className="lp-vcard" data-rv style={{ transitionDelay: `${k * 80}ms` }}>
              <span className="ico">{c.i}</span><b>{c.t}</b><p>{c.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Chamada final ---------- */}
      <section className="lp-sec center lp-final">
        <div data-rv><Logo size={96} /></div>
        <h2 className="lp-h2" data-rv>A próxima página <em>é sua</em>.</h2>
        <div className="lp-cta" data-rv>
          <button type="button" className="lp-btn solid big" onClick={onEnter}>Abrir minha Caixa</button>
        </div>
      </section>

      <footer className="lp-foot">
        <Logo variant="completo" size={110} />
        <p>Feita com carinho para quem escreve mundos.</p>
      </footer>
    </div>
  )
}
