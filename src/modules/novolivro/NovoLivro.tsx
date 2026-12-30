import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useSession, useWorkspace } from '../../auth/session'
import { IconImage, IconX } from '../../components/icons'
import { Cover } from '../../components/Cover'
import { Pill, readImage } from '../../components/ui'
import type { Book } from '../../lib/db'
import { repos } from '../../lib/repository'
import { Cena } from './Cena'
import { EscolherTemas, IconDado } from './EscolherTemas'
import { Etiquetas, generoDe, temaDe } from './temas'
import '../../styles/novolivro.css'

/** Abre o assistente de novo livro de qualquer módulo. */
export const NovoLivroCtx = createContext<() => void>(() => {})
export const useNovoLivro = () => useContext(NovoLivroCtx)

interface JanelaProps { titulo: string; onClose: () => void; children: ReactNode }

/** Com a Caixa bloqueada a janela some (ela travaria a tela de senha); o que foi escolhido continua guardado em quem a abriu. */
function Janela(p: JanelaProps) {
  const { locked } = useSession()
  return locked ? null : <Dialogo {...p} />
}

function Dialogo({ titulo, onClose, children }: JanelaProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    const antes = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => { document.documentElement.style.overflow = antes; d?.close() }
  }, [])
  return (
    <dialog ref={ref} className="nl" aria-label={titulo} onCancel={(e) => { if (e.target !== e.currentTarget) return; e.preventDefault(); onClose() }}>
      <button type="button" className="iconbtn nl-fechar" onClick={onClose} aria-label="Fechar"><IconX width={20} /></button>
      {children}
    </dialog>
  )
}

/** Troca os temas de um livro que já existe. */
export function TrocarTemas({ inicial, onClose, onSave }: { inicial: string[]; onClose: () => void; onSave: (ids: string[]) => void }) {
  const [temas, setTemas] = useState(inicial)
  return (
    <Janela titulo="Temas do livro" onClose={onClose}>
      <div className="nl-passo">
        <h2 className="display" tabIndex={-1} autoFocus>Quais são os temas deste livro?</h2>
        <EscolherTemas value={temas} onChange={setTemas} />
        <Pill variant="primary" type="button" disabled={!temas.length} onClick={() => onSave(temas)}>{temas.length ? 'Usar estes temas' : 'Escolha pelo menos um tema'}</Pill>
      </div>
    </Janela>
  )
}

/** Começar um livro: 1) escolher os temas, 2) dar nome e capa. Nada é gravado antes do último botão. */
export function NovoLivro({ onClose, onCreated }: { onClose: () => void; onCreated: (b: Book, chapterId: string) => void }) {
  const { ownerId, profile } = useWorkspace()
  const [passo, setPasso] = useState<'temas' | 'nome'>('temas')
  const [temas, setTemas] = useState<string[]>([])
  const [nome, setNome] = useState('')
  const [arte, setArte] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const autor = profile.penName || profile.name

  const principal = temaDe(temas[0] ?? 'fantasia')
  const dados = {
    title: nome.trim(), author: autor, genre: generoDe(temas), themes: temas, synopsis: '',
    coverColor: principal.couro, accentColor: principal.cor, coverImage: arte, wordGoal: 80000, dailyGoal: 500,
  }

  const sortearNome = () => {
    const op = temas.flatMap((t) => temaDe(t).titulos).filter((t) => t !== nome)
    setNome(op[Math.floor(Math.random() * op.length)])
  }
  const enviarArte = async (f?: File) => {
    if (!f) return
    setErro('')
    try { setArte(await readImage(f, 1400)) } catch { setErro('Não consegui abrir essa imagem. Tente um arquivo JPG ou PNG.') }
  }
  const criar = async (e: FormEvent) => {
    e.preventDefault()
    if (!dados.title || salvando) return
    setSalvando(true)
    setErro('')
    try {
      const b = await repos.books.create(ownerId, dados)
      const c = await repos.chapters.create(ownerId, { bookId: b.id, title: 'Capítulo 1', order: 1, content: '', wordCount: 0 })
      onCreated(b, c.id)
    } catch {
      setSalvando(false)
      setErro('Não consegui salvar o livro neste aparelho. Verifique o espaço livre e tente de novo.')
    }
  }

  return (
    <Janela titulo="Começar um livro" onClose={onClose}>
      {passo === 'temas' ? (
        <div className="nl-passo">
          <h2 className="display" tabIndex={-1} autoFocus>Que história você vai contar?</h2>
          <p className="nl-sub">Escolha quantos temas quiser, até seis. Você pode trocar depois.</p>
          <EscolherTemas value={temas} onChange={setTemas} />
          <Pill variant="primary" type="button" disabled={!temas.length} onClick={() => setPasso('nome')}>{temas.length ? 'Dar nome ao livro' : 'Escolha pelo menos um tema'}</Pill>
        </div>
      ) : (
        <form className="nl-nome" onSubmit={criar}>
          <div className="nl-banner">
            {arte ? <img className="nl-cena" src={arte} alt="" /> : <Cena tema={principal} />}
            <div className="nl-banner-texto">
              <Etiquetas ids={temas} />
              <div className="nl-titulo">
                <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={90} placeholder="Nome do livro" aria-label="Nome do livro" autoFocus autoComplete="off" />
                <button type="button" className="iconbtn nl-dado" onClick={sortearNome} aria-label="Sugerir um nome" title="Sugerir um nome"><IconDado /></button>
              </div>
              <p className="serif">escrito por <b>{autor}</b></p>
            </div>
          </div>
          <div className="nl-capa">
            <Cover book={{ ...dados, title: dados.title || 'Nome do livro' } as Book} />
            <div>
              <h3 className="serif">Capa do livro</h3>
              <p className="muted">{arte ? 'Sua imagem será a capa. Dá para trocar quando quiser.' : 'Couro e douração nas cores do tema principal. Se já tiver uma arte, envie agora ou depois.'}</p>
              <div className="row">
                <label className="pill small nl-arquivo"><IconImage width={16} /> {arte ? 'Trocar imagem' : 'Enviar imagem'}
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void enviarArte(f) }} />
                </label>
                {arte && <Pill type="button" size="small" variant="ghost" onClick={() => setArte(null)}>Usar capa de couro</Pill>}
              </div>
            </div>
          </div>
          {erro && <p className="error nl-erro" role="alert">{erro}</p>}
          <div className="nl-acoes">
            <Pill type="button" variant="ghost" onClick={() => setPasso('temas')}>Voltar aos temas</Pill>
            <Pill type="submit" variant="primary" disabled={!dados.title || salvando}>Escrever a abertura</Pill>
          </div>
        </form>
      )}
    </Janela>
  )
}
