import { useEffect, useState } from 'react'
import { aiCoauthor, aiReview, DEFAULT_MODEL, getAIConfig, offlineSparks, type AIConfig, type Suggestion } from '../../lib/ai'
import { findIssues, fixParagraphNodes, type Issue } from '../../lib/review'
import { setSetting } from '../../lib/repository'
import { escapeHtml } from '../../lib/text'
import { Field, Pill, Sheet, Tabs } from '../../components/ui'
import type { EditorHandle } from './Editor'

export type AssistMode = 'revisao' | 'coautor'

interface Props {
  open: boolean
  onClose: () => void
  mode: AssistMode
  setMode: (m: AssistMode) => void
  editor: EditorHandle | null
  range: Range | null
  ownerId: string
  bookId: string
}

/** Parágrafos alcançados pela seleção (ou o do cursor; ou os 3 últimos do capítulo). */
function targetParagraphs(editor: EditorHandle | null, range: Range | null): HTMLParagraphElement[] {
  const root = editor?.el
  if (!root) return []
  const all = [...root.querySelectorAll('p')].filter((p) => (p.textContent ?? '').trim() && !p.classList.contains('quebra'))
  if (range) {
    const hit = all.filter((p) => range.intersectsNode(p))
    if (hit.length) return hit
  }
  return all.slice(-3)
}

export function Assistant({ open, onClose, mode, setMode, editor, range, ownerId, bookId }: Props) {
  const [cfg, setCfg] = useState<AIConfig>({ apiKey: '', model: DEFAULT_MODEL })
  const [showCfg, setShowCfg] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [targets, setTargets] = useState<HTMLParagraphElement[]>([])
  const [issues, setIssues] = useState<Issue[]>([])
  const [aiFixed, setAiFixed] = useState<string[] | null>(null)
  const [ask, setAsk] = useState('')
  const [ideas, setIdeas] = useState<Suggestion[]>([])

  useEffect(() => { getAIConfig(ownerId).then(setCfg) }, [ownerId])
  useEffect(() => {
    if (!open) return
    const t = targetParagraphs(editor, range)
    setTargets(t)
    setIssues(t.flatMap((p) => findIssues(p.textContent ?? '')))
    setAiFixed(null); setIdeas([]); setErr(null)
  }, [open, editor, range])

  const passage = targets.map((p) => p.textContent).join('\n\n')
  const hasAI = !!cfg.apiKey

  const applyLocal = () => {
    targets.forEach((p) => fixParagraphNodes(p))
    editor?.commit()
    setIssues(targets.flatMap((p) => findIssues(p.textContent ?? '')))
  }

  const runAIReview = async () => {
    setBusy(true); setErr(null)
    try { setAiFixed(await aiReview(cfg, targets.map((p) => p.textContent ?? ''))) }
    catch (e) { setErr(e instanceof Error ? e.message : 'Falha na revisão.') }
    finally { setBusy(false) }
  }

  const applyAI = () => {
    if (!aiFixed) return
    targets.forEach((p, i) => { if (aiFixed[i] && aiFixed[i] !== p.textContent) p.textContent = aiFixed[i] })
    editor?.commit()
    setAiFixed(null)
    onClose()
  }

  const runCoauthor = async () => {
    setBusy(true); setErr(null)
    try { setIdeas(hasAI ? await aiCoauthor(cfg, bookId, passage.slice(-3000), ask) : await offlineSparks(bookId)) }
    catch (e) { setErr(e instanceof Error ? e.message : 'Falha ao consultar a IA.') }
    finally { setBusy(false) }
  }

  const insertIdea = (s: Suggestion) => {
    const root = editor?.el
    if (!root) return
    const after = targets[targets.length - 1]
    const p = document.createElement('p')
    p.innerHTML = escapeHtml(s.texto)
    if (after?.parentNode === root) after.after(p)
    else root.appendChild(p)
    editor?.commit()
    p.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const saveCfg = async () => { await setSetting(ownerId, 'ai', cfg); setShowCfg(false) }

  return (
    <Sheet open={open} onClose={onClose} title="Assistente" actions={<Pill size="small" variant="ghost" onClick={() => setShowCfg((s) => !s)}>{hasAI ? 'IA conectada' : 'Configurar IA'}</Pill>}>
      <Tabs id="assist" value={mode} onChange={setMode} items={[{ id: 'revisao', label: 'Revisão' }, { id: 'coautor', label: 'Coautor' }]} />

      {showCfg && (
        <div className="panel glass" style={{ display: 'grid', gap: 12 }}>
          <p className="note">Sem chave, o assistente funciona offline com regras de revisão e faíscas criativas do seu Universo. Com uma chave da API da Anthropic, ele usa o Claude. A chave fica salva só neste aparelho.</p>
          <Field label="Chave da API (Anthropic)"><input className="input" type="password" value={cfg.apiKey} onChange={(e) => setCfg({ ...cfg, apiKey: e.target.value.trim() })} placeholder="sk-ant-…" /></Field>
          <Field label="Modelo"><input className="input" value={cfg.model} onChange={(e) => setCfg({ ...cfg, model: e.target.value.trim() })} /></Field>
          <div className="row"><Pill variant="gold" size="small" onClick={saveCfg}>Salvar</Pill>{cfg.apiKey && <Pill size="small" variant="ghost" onClick={() => setCfg({ ...cfg, apiKey: '' })}>Remover chave</Pill>}</div>
        </div>
      )}

      <div className="assist-src">
        <small className="faint">{range ? 'Trecho selecionado' : 'Últimos parágrafos do capítulo'} · {targets.length} parágrafo(s)</small>
        <p className="serif">{passage ? passage.slice(0, 420) + (passage.length > 420 ? '…' : '') : 'Escreva ou selecione um trecho primeiro.'}</p>
      </div>

      {mode === 'revisao' ? (
        <>
          <p className="muted" style={{ margin: 0 }}>Só ortografia, gramática e pontuação. Sua voz e seu estilo ficam intactos, e nada muda sem você aceitar.</p>
          {issues.length ? (
            <ul className="issues">
              {issues.slice(0, 40).map((i, k) => (
                <li key={k}><span className="tag">{i.kind}</span><s>{i.from.trim() || '␣'}</s> → <b>{i.to.trim() || '␣'}</b><small className="faint"> {i.why}</small></li>
              ))}
            </ul>
          ) : passage ? <p className="note">Nenhum problema encontrado pelas regras locais.</p> : null}
          <div className="row">
            {issues.length > 0 && <Pill variant="primary" onClick={applyLocal}>Aplicar {issues.length} correção(ões)</Pill>}
            {hasAI && <Pill onClick={runAIReview} disabled={busy || !passage}>{busy ? 'Revisando…' : 'Revisão profunda com IA'}</Pill>}
          </div>
          {aiFixed && (
            <div className="panel glass" style={{ display: 'grid', gap: 10 }}>
              <h3>Proposta da revisão</h3>
              {aiFixed.map((t, i) => <p key={i} className="serif" style={{ margin: 0, fontSize: 17 }}>{t}</p>)}
              <div className="row"><Pill variant="primary" onClick={applyAI}>Aceitar</Pill><Pill variant="ghost" onClick={() => setAiFixed(null)}>Descartar</Pill></div>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="muted" style={{ margin: 0 }}>Ideias para destravar a cena, a partir dos personagens, lugares e regras do seu Universo.</p>
          {hasAI && <Field label="O que você precisa? (opcional)"><input className="input" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="Aprofundar o diálogo entre Elyra e Kairós…" /></Field>}
          <Pill variant="primary" onClick={runCoauthor} disabled={busy}>{busy ? 'Pensando…' : hasAI ? 'Pedir sugestões' : 'Acender faíscas'}</Pill>
          {ideas.map((s, i) => (
            <div key={i} className="panel glass idea">
              <h3>{s.titulo}</h3>
              <p className="serif">{s.texto}</p>
              {hasAI && <Pill size="small" variant="ghost" onClick={() => insertIdea(s)}>Inserir depois do trecho</Pill>}
            </div>
          ))}
        </>
      )}
      {err && <p className="error">{err}</p>}
    </Sheet>
  )
}
