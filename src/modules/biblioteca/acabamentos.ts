/** Encadernação do livro em destaque, guardada em settings (`<perfil>:encadernacao`, por livro). */
export type Acabamento = 'padrao' | 'brilho' | 'fosco' | 'linho' | 'couro' | 'holografico'
export interface Encadernacao { capa: 'dura' | 'comum'; acabamento: Acabamento }
export const ENC_PADRAO: Encadernacao = { capa: 'dura', acabamento: 'padrao' }

export const ACABAMENTOS: { id: Acabamento; label: string; bola: string }[] = [
  { id: 'padrao', label: 'Padrão', bola: 'radial-gradient(circle at 35% 30%, #f5efe2, #9c907c)' },
  { id: 'brilho', label: 'Brilho', bola: 'radial-gradient(circle at 32% 26%, #fff 0 14%, #8fb7e6 30%, #1f3f73)' },
  { id: 'fosco', label: 'Fosco', bola: '#8b8b90' },
  { id: 'linho', label: 'Linho', bola: 'repeating-linear-gradient(45deg, #d8cbb0 0 2px, #b7a684 2px 4px)' },
  { id: 'couro', label: 'Couro', bola: 'radial-gradient(circle at 35% 30%, #b06a3c, #4f2814)' },
  { id: 'holografico', label: 'Holográfico', bola: 'conic-gradient(#ff9ad5, #ffe58a, #8affc9, #7ac6ff, #c79bff, #ff9ad5)' },
]
