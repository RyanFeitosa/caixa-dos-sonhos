import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Chapter } from '../../lib/db'
import type { Issue } from '../../lib/guardian'
import { repos } from '../../lib/repository'

export type PanelTab = 'mundo' | 'notas' | 'resumo' | 'guardiao'

function AutoText({ chapter, field, placeholder }: { chapter: Chapter; field: 'notes' | 'summary'; placeholder: string }) {
  const [v, setV] = useState(chapter[field] ?? '')
  const t = useRef<number | undefined>(undefined)
  useEffect(() => { setV(chapter[field] ?? '') }, [chapter.id]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <textarea className="textarea sp-text" value={v} placeholder={placeholder} rows={12}
      onChange={(e) => { const x = e.target.value; setV(x); window.clearTimeout(t.current); t.current = window.setTimeout(() => void repos.chapters.update(chapter.id, { [field]: x }, { silent: true }), 500) }} />
  )
}

function IssueCard({ i, chapterTitle, onSee, onDismiss }: { i: Issue; chapterTitle?: string; onSee: () => void; onDismiss: () => void }) {
  return (
    <li className="issue">
      <div className="spread"><b>{i.title}</b>{chapterTitle && <small className="faint ellipsis" style={{ maxWidth: 110 }}>{chapterTitle}</small>}</div>
      <small className="muted">{i.detail}</small>
      <blockquote className="serif">{i.snippet[0]}<mark>{i.snippet[1]}</mark>{i.snippet[2]}</blockquote>
      <div className="row" style={{ gap: 6 }}>
        <button className="wp-btn" onClick={onSee}>Ver no texto</button>
        <button className="wp-btn ghost" onClick={onDismiss}>É de propósito</button>
      </div>
    </li>
  )
}

/** Painel ao lado do capítulo: anotações, resumo e os Olhos do Guardião. */
export function SidePanel({ tab, setTab, chapter, chapters, issues, repeated, onSee, onDismiss, onShowWord, onClose, scanning, mundo }: {
  tab: PanelTab
  setTab: (t: PanelTab) => void
  chapter: Chapter
  chapters: Chapter[]
  issues: Issue[]
  repeated: { key: string; word: string; count: number }[]
  onSee: (i: Issue) => void
  onDismiss: (id: string) => void
  onShowWord: (key: string) => void
  onClose: () => void
  scanning: boolean
  /** Conteúdo da aba Mundo (fichas do Universo ao lado do texto). */
  mundo: ReactNode
}) {
  const here = issues.filter((i) => i.chapterId === chapter.id)
  const other = issues.filter((i) => i.chapterId !== chapter.id)
  const title = (id: string) => chapters.find((c) => c.id === id)?.title
  return (
    <aside className="ms-panel glass">
      <div className="spread">
        <div><b className="display" style={{ fontSize: 17 }}>{chapter.title}</b><small className="faint" style={{ display: 'block' }}>Ao lado do capítulo</small></div>
        <button className="iconbtn" onClick={onClose} aria-label="Fechar painel">›</button>
      </div>
      <div className="seg" style={{ margin: '12px 0' }}>
        <button className={tab === 'mundo' ? 'on' : ''} onClick={() => setTab('mundo')}>Mundo</button>
        <button className={tab === 'notas' ? 'on' : ''} onClick={() => setTab('notas')}>Notas</button>
        <button className={tab === 'resumo' ? 'on' : ''} onClick={() => setTab('resumo')}>Resumo</button>
        <button className={tab === 'guardiao' ? 'on' : ''} onClick={() => setTab('guardiao')}>Guardião{issues.length ? <i className="badge">{issues.length}</i> : null}</button>
      </div>
      {tab === 'mundo' && mundo}
      {tab === 'notas' && (
        <>
          <AutoText chapter={chapter} field="notes" placeholder="Lembretes para este capítulo: o que falta, o que mudar, ideias soltas…" />
          <small className="faint">Só você vê. Não entra na impressão.</small>
        </>
      )}
      {tab === 'resumo' && (
        <>
          <AutoText chapter={chapter} field="summary" placeholder="Em poucas linhas: o que acontece neste capítulo? Quem aparece? O que muda?" />
          <small className="faint">O resumo ajuda o Roteiro e o Assistente a entenderem a história.</small>
        </>
      )}
      {tab === 'guardiao' && (
        <div className="guard">
          <p className="faint wp-small" style={{ marginTop: 0 }}>Os Olhos do Guardião comparam o texto com as fichas do Universo. Nunca mudam nada sozinhos.{scanning ? ' Lendo…' : ''}</p>
          <small className="eyebrow">Neste capítulo</small>
          {here.length === 0 ? <p className="muted wp-small">Nenhuma contradição encontrada. ✓</p> : <ul className="plain issues">{here.map((i) => <IssueCard key={i.id} i={i} onSee={() => onSee(i)} onDismiss={() => onDismiss(i.id)} />)}</ul>}
          {other.length > 0 && (
            <>
              <small className="eyebrow" style={{ marginTop: 14, display: 'block' }}>Nos outros capítulos</small>
              <ul className="plain issues">{other.map((i) => <IssueCard key={i.id} i={i} chapterTitle={title(i.chapterId)} onSee={() => onSee(i)} onDismiss={() => onDismiss(i.id)} />)}</ul>
            </>
          )}
          <small className="eyebrow" style={{ marginTop: 16, display: 'block' }}>Palavras mais repetidas aqui</small>
          {repeated.length === 0 ? <p className="muted wp-small">Nada repetido demais.</p> : (
            <div className="wp-chips" style={{ marginTop: 8 }}>
              {repeated.map((r) => <button key={r.key} onClick={() => onShowWord(r.key)} title="Mostrar no texto">{r.word} <b>{r.count}×</b></button>)}
            </div>
          )}
        </div>
      )}
    </aside>
  )
}
