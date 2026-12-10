import { useEffect, useState } from 'react'

/** Rotas por hash simples (#manuscrito). Funciona offline, em qualquer hospedagem estática. */
export function useHash(): [string, (h: string) => void] {
  const read = () => decodeURIComponent(window.location.hash.replace(/^#/, ''))
  const [hash, setHash] = useState(read)
  useEffect(() => {
    const on = () => setHash(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const go = (h: string) => {
    if (h === read()) return
    window.location.hash = h
  }
  return [hash, go]
}
