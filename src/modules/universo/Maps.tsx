import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { repos } from '../../lib/repository'
import { uid, type MapPin } from '../../lib/db'
import { Empty, Field, Pill, readImage } from '../../components/ui'
import { IconPin, IconTrash, IconUpload } from '../../components/icons'

/** Pergaminho em branco para quem quer começar o mapa do zero. */
function blankParchment(): string {
  const c = document.createElement('canvas')
  c.width = 1600; c.height = 1000
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(800, 500, 100, 800, 500, 900)
  grad.addColorStop(0, '#f4e7c8'); grad.addColorStop(1, '#c9a874')
  g.fillStyle = grad; g.fillRect(0, 0, 1600, 1000)
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(90,60,20,${Math.random() * 0.05})`; g.fillRect(Math.random() * 1600, Math.random() * 1000, 2, 2) }
  g.strokeStyle = 'rgba(90,60,20,.5)'; g.lineWidth = 3; g.strokeRect(30, 30, 1540, 940)
  // rosa dos ventos
  g.translate(1440, 840); g.fillStyle = 'rgba(110,30,30,.75)'
  for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -70); g.lineTo(12, 0); g.lineTo(-12, 0); g.fill() }
  return c.toDataURL('image/webp', 0.85)
}

export function Maps({ bookId, ownerId }: { bookId: string; ownerId: string }) {
  const maps = useLiveQuery(() => repos.maps.listByBook(bookId), [bookId])
  const places = useLiveQuery(() => repos.places.listByBook(bookId), [bookId]) ?? []
  const [sel, setSel] = useState<string | null>(null)
  const [pin, setPin] = useState<string | null>(null)
  const map = maps?.find((m) => m.id === sel) ?? maps?.[0]
  useEffect(() => { setPin(null) }, [sel])
  if (!maps) return null

  const create = async (image: string, name: string) => {
    const m = await repos.maps.create(ownerId, { bookId, name, image, pins: [] })
    setSel(m.id)
  }
  const upload = async (f?: File) => { if (f) await create(await readImage(f, 2200), f.name.replace(/\.[^.]+$/, '')) }
  const setPins = (pins: MapPin[]) => map && repos.maps.update(map.id, { pins }, { silent: true })

  const addPin = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!map || (e.target as HTMLElement).closest('.map-pin')) return
    const r = e.currentTarget.getBoundingClientRect()
    const p: MapPin = { id: uid(), x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, label: 'Novo marco', placeId: null }
    void setPins([...map.pins, p])
    setPin(p.id)
  }
  const cur = map?.pins.find((p) => p.id === pin)

  return (
    <>
      <div className="spread" style={{ marginBottom: 16 }}>
        <div className="row">{maps.map((m) => <button key={m.id} className={`chip ${m.id === map?.id ? 'on' : ''}`} onClick={() => setSel(m.id)}>{m.name}</button>)}</div>
        <div className="row">
          <label className="pill small"><IconUpload width={16} /> Enviar mapa<input type="file" accept="image/*" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = '' }} /></label>
          <Pill size="small" onClick={() => create(blankParchment(), 'Pergaminho')}>Pergaminho em branco</Pill>
        </div>
      </div>
      {!map ? <Empty title="Nenhum mapa ainda">Envie a imagem de um mapa desenhado (ou gerado) e marque os lugares da história.</Empty> : (
        <div className="maps">
          <div className="map-frame glass" onClick={addPin}>
            <img src={map.image} alt={map.name} draggable={false} />
            {map.pins.map((p) => (
              <button key={p.id} className={`map-pin ${p.id === pin ? 'on' : ''}`} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} onClick={() => setPin(p.id)}>
                <IconPin width={26} height={26} /><span>{p.label}</span>
              </button>
            ))}
          </div>
          <aside className="panel glass" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
            <Field label="Nome do mapa"><input key={map.id} className="input" defaultValue={map.name} onBlur={(e) => repos.maps.update(map.id, { name: e.target.value || 'Mapa' })} /></Field>
            {cur ? (
              <>
                <h3>Marco</h3>
                <Field label="Nome"><input key={cur.id} className="input" defaultValue={cur.label} onBlur={(e) => setPins(map.pins.map((p) => (p.id === cur.id ? { ...p, label: e.target.value } : p)))} /></Field>
                <Field label="Ligado ao local">
                  <select className="select" value={cur.placeId ?? ''} onChange={(e) => setPins(map.pins.map((p) => (p.id === cur.id ? { ...p, placeId: e.target.value || null, label: places.find((x) => x.id === e.target.value)?.name ?? p.label } : p)))}>
                    <option value="">Nenhum</option>
                    {places.map((pl) => <option key={pl.id} value={pl.id}>{pl.name}</option>)}
                  </select>
                </Field>
                {cur.placeId && <p className="muted serif" style={{ margin: 0 }}>{places.find((x) => x.id === cur.placeId)?.description}</p>}
                <Pill size="small" variant="danger" onClick={() => { void setPins(map.pins.filter((p) => p.id !== cur.id)); setPin(null) }}><IconTrash width={14} /> Remover marco</Pill>
              </>
            ) : <p className="note">Toque no mapa para marcar um lugar.</p>}
            <Pill size="small" variant="ghost" onClick={async () => { await repos.maps.remove(map.id); setSel(null) }}>Excluir mapa</Pill>
          </aside>
        </div>
      )}
    </>
  )
}
