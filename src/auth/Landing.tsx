import { motion, useInView } from 'framer-motion'
import { useRef } from 'react'
import { IconMoon, IconSun, IconVault, IconCloud, IconQuill, IconGlass } from '../components/icons'
import { Pill, TiltCard } from '../components/ui'
import { Logo } from '../components/Logo'
import { useSession } from './session'

const rise = {
  hidden: { opacity: 0, y: 30, filter: 'blur(8px)' },
  show: (i: number) => ({ opacity: 1, y: 0, filter: 'blur(0px)', transition: { delay: 0.25 + i * 0.18, duration: 1.1, ease: [0.22, 1, 0.36, 1] as const } }),
}

function NodePreview() {
  const nodes = [[30, 40], [110, 30], [70, 100], [150, 95], [190, 45]]
  const links = [[0, 1], [0, 2], [1, 4], [2, 3], [3, 4], [1, 3]]
  return (
    <svg viewBox="0 0 220 140" width="88%" height="80%">
      {links.map(([a, b], i) => (
        <motion.line key={i} x1={nodes[a][0]} y1={nodes[a][1]} x2={nodes[b][0]} y2={nodes[b][1]} stroke="var(--gold)" strokeWidth="1.2"
          initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} transition={{ delay: i * 0.15, duration: 0.8 }} />
      ))}
      {nodes.map(([x, y], i) => (
        <circle key={i} className="bob" style={{ animationDuration: `${3 + i * 0.4}s` }} cx={x} cy={y} r={i === 0 ? 11 : 8} fill={i === 0 ? 'var(--crimson)' : 'var(--paper)'} stroke="var(--gold)" />
      ))}
    </svg>
  )
}

const PILLARS = [
  { t: 'O Livro 3D', d: 'Gire sua obra em 360°: capa, lombada e contracapa, com o progresso de cada livro na estante.', p: <div style={{ perspective: 600 }}><div className="mini-book"><div className="f">O Destino<br />dos 7</div><div className="b" /><div className="s" /><div className="p" /></div></div> },
  { t: 'Worldbuilding vivo', d: 'Personagens, reinos, mapas, eras e regras de magia ligados entre si num diagrama que respira.', p: <NodePreview /> },
  { t: 'Escrita sem distrações', d: 'Uma página que se formata sozinha: recuos, travessões, quebras de cena e capítulos.', p: <div className="mini-page"><i className="t" /><i /><i style={{ width: '92%' }} /><i /><i style={{ width: '70%' }} /><i style={{ width: '84%', marginLeft: '8%' }} /><i className="caret" /></div> },
  { t: 'Trilha sonora dinâmica', d: 'Cada cena com sua música. O player flutua com você e troca de faixa quando a cena muda.', p: <div className="eq">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 0.13}s`, animationDuration: `${0.8 + (i % 3) * 0.3}s` }} />)}</div> },
]

export function Landing({ onEnter }: { onEnter: () => void }) {
  const { theme, toggleTheme } = useSession()
  const pillarsRef = useRef<HTMLDivElement>(null)
  const pillarsLive = useInView(pillarsRef)
  return (
    <div className="landing">
      <motion.nav className="topnav glass" initial={{ y: -40, opacity: 0, x: '-50%' }} animate={{ y: 0, opacity: 1, x: '-50%' }} transition={{ delay: 0.2, duration: 0.8 }}>
        <div className="brand"><Logo size={30} /><Logo variant="texto" size={22} className="brand-text" /></div>
        <a className="navlink" href="#recursos" onClick={(e) => { e.preventDefault(); document.getElementById('recursos')?.scrollIntoView({ behavior: 'smooth' }) }}>Recursos</a>
        <a className="navlink" href="#sobre" onClick={(e) => { e.preventDefault(); document.getElementById('sobre')?.scrollIntoView({ behavior: 'smooth' }) }}>Sobre</a>
        <Pill size="small" variant="ghost" className="icon" onClick={toggleTheme} aria-label="Trocar tema" title="Trocar tema (Obsidiana, Pergaminho, Vidro)">
          {theme === 'escuro' ? <IconMoon width={18} /> : theme === 'claro' ? <IconSun width={18} /> : <IconGlass width={18} />}
        </Pill>
        <Pill size="small" variant="primary" onClick={onEnter}>Entrar</Pill>
      </motion.nav>

      <section className="hero">
        <div>
          <motion.div className="hero-emblem" initial={{ opacity: 0, y: 20, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}>
            <Logo size={150} />
          </motion.div>
          <motion.h1 className="display" variants={rise} initial="hidden" animate="show" custom={0}>
            Onde mundos<br />ganham <em>alma.</em>
          </motion.h1>
          <motion.p className="lead" variants={rise} initial="hidden" animate="show" custom={1}>
            Um ateliê suspenso entre as nuvens para escrever, sonhar e dar forma ao seu universo, sem nada entre você e a história.
          </motion.p>
          <motion.div className="cta" variants={rise} initial="hidden" animate="show" custom={2}>
            <Pill variant="primary" magnetic onClick={onEnter}>Abrir minha Caixa</Pill>
            <Pill magnetic onClick={() => document.getElementById('recursos')?.scrollIntoView({ behavior: 'smooth' })}>Conhecer os recursos</Pill>
          </motion.div>
          <motion.div className="scroll-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }}>
            <i />
          </motion.div>
        </div>
      </section>

      <section className="section" id="recursos">
        <motion.h2 className="display" initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.8 }}>Quatro pilares, um só universo</motion.h2>
        <p className="sub">Tudo o que um livro precisa para nascer: da primeira faísca ao arquivo pronto para a gráfica.</p>
        <div className={`pillars ${pillarsLive ? 'live' : ''}`} ref={pillarsRef}>
          {PILLARS.map((p, i) => (
            <motion.div key={p.t} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ delay: i * 0.12, duration: 0.8 }}>
              <TiltCard className="pillar">
                <div className="preview">{p.p}</div>
                <h3>{p.t}</h3>
                <p>{p.d}</p>
              </TiltCard>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="section" id="sobre">
        <div className="about">
          <div>
            <h2 className="display">Seu mundo é só seu</h2>
            <p className="sub" style={{ marginBottom: 24 }}>
              A Caixa dos Sonhos foi feita para quem escreve fantasia, romance e epopeias: um lugar bonito, calmo e privado,
              que funciona sem internet no computador e no celular.
            </p>
            <Pill variant="primary" magnetic onClick={onEnter}>Começar a escrever</Pill>
          </div>
          <TiltCard className="panel">
            <ul>
              <li><IconVault /><div><b>Protegida por senha</b><span className="muted">Ninguém abre a sua Caixa sem a sua senha, nem neste aparelho.</span></div></li>
              <li><IconQuill /><div><b>100% offline</b><span className="muted">Tudo é salvo no aparelho, na hora, enquanto você escreve.</span></div></li>
              <li><IconCloud /><div><b>Pronta para a nuvem</b><span className="muted">Backup e sincronização entre aparelhos chegam nas próximas etapas.</span></div></li>
            </ul>
          </TiltCard>
        </div>
      </section>
      <footer className="footer"><Logo variant="completo" size={120} /><p>Feita com carinho para quem escreve mundos</p></footer>
    </div>
  )
}
