import { useEffect } from 'react'

/** O item "Línguas" do menu leva direto para Universo › Línguas. */
export default function Atalho() {
  useEffect(() => {
    try { localStorage.setItem('cds:uni-aba', 'linguas') } catch { /* */ }
    location.replace('#universo')
  }, [])
  return null
}
