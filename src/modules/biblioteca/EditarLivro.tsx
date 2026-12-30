import { useState } from 'react'
import { useWorkspace } from '../../auth/session'
import type { Book } from '../../lib/db'
import { repos } from '../../lib/repository'
import { usePrefs } from '../../lib/prefs'
import { Field, Pill, Sheet, readImage, useToast } from '../../components/ui'
import { Cover } from '../../components/Cover'
import { IconImage } from '../../components/icons'
import { TrocarTemas } from '../novolivro/NovoLivro'
import { Etiquetas, generoDe, temasDoLivro } from '../novolivro/temas'

/** Folha "Capa e dados do livro". */
export function EditarLivro({ edit, setEdit }: { edit: Book | null; setEdit: (b: Book | null) => void }) {
  const { books, setBookId } = useWorkspace()
  const { prefs } = usePrefs()
  const toast = useToast()
  const [trocando, setTrocando] = useState(false)

  const save = async () => {
    if (!edit) return
    const { id, title, subtitle, author, genre, themes, synopsis, coverColor, accentColor, wordGoal, dailyGoal, coverImage, tagline, series } = edit
    await repos.books.update(id, { title: title.trim() || 'Sem título', subtitle, author, genre, themes, synopsis, coverColor, accentColor, wordGoal: Number(wordGoal) || 1, dailyGoal: Number(dailyGoal) || 1, coverImage: coverImage ?? null, tagline, series })
    setEdit(null)
    toast('Livro atualizado.')
  }

  const remove = async () => {
    if (!edit) return
    if (books.length <= 1) return toast('Você precisa manter pelo menos um livro.')
    if (prefs.confirmarExcluir && !window.confirm(`Excluir “${edit.title}”? Capítulos e fichas continuam no backup, mas o livro some da estante.`)) return
    await repos.books.remove(edit.id)
    setBookId(books.find((b) => b.id !== edit.id)!.id)
    setEdit(null)
  }

  return (
    <>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Capa e dados do livro">
        {edit && (
          <>
            <div className="cover-edit">
              <Cover book={edit} />
              <div style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
                <label className="pill small"><IconImage width={16} /> {edit.coverImage ? 'Trocar arte da capa' : 'Enviar arte da capa'}
                  <input type="file" accept="image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) setEdit({ ...edit, coverImage: await readImage(file, 1400) }) }} />
                </label>
                {edit.coverImage && <Pill size="small" variant="ghost" onClick={() => setEdit({ ...edit, coverImage: null })}>Usar capa de couro</Pill>}
                <small className="faint">Proporção ideal 2:3 (ex.: 1600 × 2400 px). A capa aberta com lombada e orelhas fica na Diagramação.</small>
              </div>
            </div>
            <Field label="Título"><input className="input" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
            <div className="grid-2">
              <Field label="Subtítulo"><input className="input" value={edit.subtitle ?? ''} onChange={(e) => setEdit({ ...edit, subtitle: e.target.value })} /></Field>
              <Field label="Série / saga"><input className="input" value={edit.series ?? ''} onChange={(e) => setEdit({ ...edit, series: e.target.value })} placeholder="Ex.: Crônicas dos 7 · Livro I" /></Field>
              <Field label="Autora / autor"><input className="input" value={edit.author} onChange={(e) => setEdit({ ...edit, author: e.target.value })} /></Field>
            </div>
            <div className="field">
              <span>Temas (o primeiro é o principal)</span>
              <div className="nl-temas-campo">
                {temasDoLivro(edit).length > 0 && <Etiquetas ids={temasDoLivro(edit)} />}
                <Pill type="button" size="small" onClick={() => setTrocando(true)}>{temasDoLivro(edit).length ? 'Trocar temas' : 'Escolher temas'}</Pill>
              </div>
            </div>
            <Field label="Frase do livro (aparece na Biblioteca)"><input className="input" value={edit.tagline ?? ''} onChange={(e) => setEdit({ ...edit, tagline: e.target.value })} placeholder="Sete destinos. Uma só coroa." /></Field>
            <Field label="Sinopse (aparece na contracapa)"><textarea className="textarea" rows={5} value={edit.synopsis ?? ''} onChange={(e) => setEdit({ ...edit, synopsis: e.target.value })} /></Field>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <label className="row"><input type="color" value={edit.coverColor} onChange={(e) => setEdit({ ...edit, coverColor: e.target.value })} /> <span className="muted">Couro</span></label>
              <label className="row"><input type="color" value={edit.accentColor} onChange={(e) => setEdit({ ...edit, accentColor: e.target.value })} /> <span className="muted">Douração</span></label>
              {['#5a1a1f', '#24324a', '#2f3b2a', '#3b2a4a', '#1c1a18', '#7a5a2a'].map((c) => (
                <button key={c} className="swatch-btn" style={{ background: c }} onClick={() => setEdit({ ...edit, coverColor: c })} aria-label={`Cor ${c}`} />
              ))}
            </div>
            <div className="grid-2">
              <Field label="Meta do livro (palavras)"><input className="input" type="number" min={1} value={edit.wordGoal} onChange={(e) => setEdit({ ...edit, wordGoal: Number(e.target.value) })} /></Field>
              <Field label="Meta diária (palavras)"><input className="input" type="number" min={1} value={edit.dailyGoal} onChange={(e) => setEdit({ ...edit, dailyGoal: Number(e.target.value) })} /></Field>
            </div>
            <div className="spread">
              <Pill variant="primary" onClick={save}>Salvar</Pill>
              <Pill variant="danger" size="small" onClick={remove}>Excluir livro</Pill>
            </div>
          </>
        )}
      </Sheet>
      {edit && trocando && <TrocarTemas inicial={temasDoLivro(edit)} onClose={() => setTrocando(false)} onSave={(themes) => { setEdit({ ...edit, themes, genre: generoDe(themes) }); setTrocando(false) }} />}
    </>
  )
}
