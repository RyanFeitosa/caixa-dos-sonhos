import type { Chapter, Character } from '../../lib/db'
import { nameForms, plainFromHtml, strip } from '../../lib/guardian'

/** Em quais capítulos cada personagem aparece (pelo nome e pelos apelidos) e quantas vezes. */
export interface Citation { perChapter: number[]; chapters: number; total: number; forms: string[] }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function chapterTexts(chapters: Chapter[]) {
  return [...chapters].sort((a, b) => a.order - b.order).map((c) => ({ id: c.id, title: c.title, text: plainFromHtml(c.content || '') }))
}

export function citations(chars: Character[], texts: { id: string; text: string }[]): Map<string, Citation> {
  const plain = texts.map((t) => strip(t.text))
  const out = new Map<string, Citation>()
  for (const c of chars) {
    const forms = nameForms(c)
    const parts = forms.map(strip).filter((f) => f.length >= 2).sort((a, b) => b.length - a.length).map(esc)
    const per = plain.map(() => 0)
    if (parts.length) {
      const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${parts.join('|')})(?![\\p{L}\\p{N}])`, 'gu')
      plain.forEach((t, i) => { per[i] = (t.match(re) ?? []).length })
    }
    out.set(c.id, { perChapter: per, chapters: per.filter((n) => n > 0).length, total: per.reduce((a, b) => a + b, 0), forms })
  }
  return out
}
