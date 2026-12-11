import { Canvas } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Book } from '../../lib/db'

const W = 1.4
const H = 2.1
const PX = 700 / W // pixels por unidade

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = []
  for (const para of text.split(/\n+/)) {
    let line = ''
    for (const w of para.split(/\s+/)) {
      const t = line ? `${line} ${w}` : w
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w } else line = t
    }
    if (line) out.push(line)
  }
  return out
}

function frame(ctx: CanvasRenderingContext2D, w: number, h: number, accent: string) {
  ctx.strokeStyle = accent
  ctx.lineWidth = 4
  ctx.strokeRect(34, 34, w - 68, h - 68)
  ctx.lineWidth = 1.5
  ctx.strokeRect(48, 48, w - 96, h - 96)
  // cantos ornamentais
  ctx.fillStyle = accent
  for (const [x, y] of [[48, 48], [w - 48, 48], [48, h - 48], [w - 48, h - 48]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-9, -9, 18, 18); ctx.restore()
  }
}

function leather(ctx: CanvasRenderingContext2D, w: number, h: number, color: string) {
  const g = ctx.createLinearGradient(0, 0, w, h)
  const c = new THREE.Color(color)
  const light = c.clone().offsetHSL(0, 0, 0.08).getStyle()
  const dark = c.clone().offsetHSL(0, 0, -0.1).getStyle()
  g.addColorStop(0, light); g.addColorStop(0.55, color); g.addColorStop(1, dark)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  // textura de couro
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2)
  }
}

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function useBookTextures(book: Book, depth: number, ready: boolean, art: HTMLImageElement | null) {
  return useMemo(() => {
    const fw = 700, fh = 1050
    const accent = book.accentColor || '#d6b062'
    const front = canvasTex(fw, fh, (ctx) => {
      if (art) {
        // arte da capa enviada pela autora, recortada para preencher (object-fit: cover)
        const r = Math.max(fw / art.width, fh / art.height)
        const w = art.width * r, h = art.height * r
        ctx.drawImage(art, (fw - w) / 2, (fh - h) / 2, w, h)
        return
      }
      leather(ctx, fw, fh, book.coverColor)
      frame(ctx, fw, fh, accent)
      ctx.fillStyle = accent
      ctx.textAlign = 'center'
      ctx.font = '500 34px Cinzel, serif'
      ctx.fillText('❦', fw / 2, 250)
      ctx.font = '600 72px Cinzel, serif'
      const lines = wrap(ctx, book.title.toUpperCase(), fw - 160)
      lines.forEach((l, i) => ctx.fillText(l, fw / 2, 380 + i * 86))
      ctx.font = 'italic 40px "Cormorant Garamond", serif'
      if (book.subtitle) ctx.fillText(book.subtitle, fw / 2, 400 + lines.length * 86)
      ctx.font = '500 30px Cinzel, serif'
      ctx.fillText((book.author || '').toUpperCase(), fw / 2, fh - 120)
    })
    const back = canvasTex(fw, fh, (ctx) => {
      leather(ctx, fw, fh, book.coverColor)
      frame(ctx, fw, fh, accent)
      ctx.fillStyle = 'rgba(250,240,220,.92)'
      ctx.font = '34px "Cormorant Garamond", serif'
      ctx.textAlign = 'left'
      const text = book.synopsis?.trim() || 'Sinopse ainda não escrita.'
      wrap(ctx, text, fw - 200).slice(0, 18).forEach((l, i) => ctx.fillText(l, 100, 200 + i * 44))
      ctx.fillStyle = accent
      ctx.textAlign = 'center'
      ctx.font = '500 26px Cinzel, serif'
      ctx.fillText('CAIXA DOS SONHOS', fw / 2, fh - 110)
    })
    const sw = Math.max(60, Math.round(depth * PX)), sh = 1050
    const spine = canvasTex(sw, sh, (ctx) => {
      leather(ctx, sw, sh, book.coverColor)
      ctx.fillStyle = accent
      for (const y of [70, 90, sh - 90, sh - 70]) ctx.fillRect(10, y, sw - 20, 3)
      ctx.save()
      ctx.translate(sw / 2, sh / 2)
      ctx.rotate(Math.PI / 2)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `600 ${Math.min(44, sw * 0.42)}px Cinzel, serif`
      ctx.fillText(book.title.toUpperCase(), 0, 0, sh - 260)
      ctx.restore()
    })
    const pages = canvasTex(256, 1024, (ctx) => {
      ctx.fillStyle = '#efe3c8'
      ctx.fillRect(0, 0, 256, 1024)
      for (let x = 0; x < 256; x += 2) { ctx.fillStyle = `rgba(120,90,50,${0.05 + Math.random() * 0.08})`; ctx.fillRect(x, 0, 1, 1024) }
    })
    const pagesTop = pages.clone()
    pagesTop.center.set(0.5, 0.5)
    pagesTop.rotation = Math.PI / 2
    return { front, back, spine, pages, pagesTop }
  }, [book.title, book.subtitle, book.author, book.synopsis, book.coverColor, book.accentColor, depth, ready, art])
}

function BookMesh({ book, depth, ready, art }: { book: Book; depth: number; ready: boolean; art: HTMLImageElement | null }) {
  const tex = useBookTextures(book, depth, ready, art)
  const group = useRef<THREE.Group>(null)
  const mats = useMemo(() => [
    new THREE.MeshStandardMaterial({ map: tex.pages, roughness: 0.9 }), // +x: corte das páginas
    new THREE.MeshStandardMaterial({ map: tex.spine, roughness: 0.55, metalness: 0.05 }), // -x: lombada
    new THREE.MeshStandardMaterial({ map: tex.pagesTop, roughness: 0.9 }), // +y
    new THREE.MeshStandardMaterial({ map: tex.pagesTop, roughness: 0.9 }), // -y
    new THREE.MeshStandardMaterial({ map: tex.front, roughness: 0.5, metalness: 0.08 }), // +z: capa
    new THREE.MeshStandardMaterial({ map: tex.back, roughness: 0.5, metalness: 0.08 }), // -z: contracapa
  ], [tex])
  useEffect(() => () => mats.forEach((m) => { m.map?.dispose(); m.dispose() }), [mats])
  return (
    <group ref={group}>
      <mesh material={mats}>
        <boxGeometry args={[W, H, depth]} />
      </mesh>
    </group>
  )
}

/** Livro 3D girável 360°: capa, lombada, contracapa e corte das páginas. */
export default function Book3D({ book, pages }: { book: Book; pages: number }) {
  const depth = Math.min(0.7, Math.max(0.16, pages * 0.0016))
  const [ready, setReady] = useState(false)
  const [art, setArt] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    if (!book.coverImage) { setArt(null); return }
    const img = new Image()
    img.onload = () => setArt(img)
    img.src = book.coverImage
  }, [book.coverImage])
  // Gira sozinho por alguns segundos e depois só renderiza quando a autora mexe (economiza GPU/bateria).
  const [spinning, setSpinning] = useState(true)
  useEffect(() => { const t = setTimeout(() => setSpinning(false), 9000); return () => clearTimeout(t) }, [book.id])
  useEffect(() => {
    // espera as fontes para desenhar o título com Cinzel
    Promise.all([
      document.fonts.load('600 72px Cinzel'), document.fonts.load('italic 40px "Cormorant Garamond"'), document.fonts.load('34px "Cormorant Garamond"'),
    ]).finally(() => setReady(true))
  }, [])
  return (
    <Canvas frameloop={spinning ? 'always' : 'demand'} onPointerDown={() => setSpinning(false)} camera={{ position: [1.6, 0.6, 3.6], fov: 38 }} dpr={[1, 1.5]} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}>
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} color="#ffe2b0" />
      <directionalLight position={[-4, 2, -3]} intensity={0.6} color="#9fb6ff" />
      <pointLight position={[0, -2, 3]} intensity={0.4} color="#ff9a6a" />
      <BookMesh book={book} depth={depth} ready={ready} art={art} />
      <ContactShadows position={[0, -1.25, 0]} opacity={0.45} scale={6} blur={2.6} far={2} frames={1} resolution={256} />
      <OrbitControls enablePan={false} minDistance={2.4} maxDistance={6} autoRotate={spinning} autoRotateSpeed={1.2} enableDamping={false} />
    </Canvas>
  )
}
