import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Book } from '../../lib/db'
import type { Encadernacao } from './acabamentos'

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
        sulco(ctx, fw, fh, true)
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
      sulco(ctx, fw, fh, true)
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
      sulco(ctx, fw, fh, false)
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

/** Sulco da dobra perto da lombada e brilho leve na borda, por cima da arte. */
function sulco(ctx: CanvasRenderingContext2D, w: number, h: number, esquerda: boolean) {
  const x = esquerda ? 0 : w
  const g = ctx.createLinearGradient(x, 0, esquerda ? 70 : w - 70, 0)
  g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.3, 'rgba(255,255,255,.12)'); g.addColorStop(0.5, 'rgba(0,0,0,.38)'); g.addColorStop(0.62, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

/** Relevo do acabamento: grão do couro ou trama do linho. */
function relevo(tipo: Encadernacao['acabamento']) {
  if (tipo !== 'couro' && tipo !== 'linho') return null
  const t = canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, 256, 256)
    if (tipo === 'linho') {
      for (let i = 0; i < 256; i += 4) {
        ctx.fillStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.35})`; ctx.fillRect(i, 0, 2, 256)
        ctx.fillStyle = `rgba(0,0,0,${0.15 + Math.random() * 0.35})`; ctx.fillRect(0, i, 256, 2)
      }
    } else {
      for (let i = 0; i < 900; i++) {
        ctx.strokeStyle = `rgba(0,0,0,${0.2 + Math.random() * 0.3})`
        ctx.beginPath(); ctx.arc(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 7, Math.random() * 6, Math.random() * 6 + 2); ctx.stroke()
      }
    }
  })
  t.colorSpace = THREE.NoColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(3, 4.5)
  return t
}

const PROPRIEDADES: Record<Encadernacao['acabamento'], THREE.MeshPhysicalMaterialParameters> = {
  padrao: { roughness: 0.48 },
  brilho: { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 },
  fosco: { roughness: 0.95, envMapIntensity: 0.4 },
  linho: { roughness: 0.9, bumpScale: 1.6 },
  couro: { roughness: 0.62, bumpScale: 2.2, clearcoat: 0.18, clearcoatRoughness: 0.5 },
  holografico: { roughness: 0.2, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [120, 620] },
}

/** Luz de estúdio gerada na hora, para a capa ter reflexos sem baixar nada. */
function Estudio() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl)
    const sala = new RoomEnvironment()
    const env = pm.fromScene(sala, 0.05)
    scene.environment = env.texture
    scene.environmentIntensity = 0.42
    return () => { scene.environment = null; env.dispose(); sala.dispose(); pm.dispose() }
  }, [gl, scene])
  return null
}

function BookMesh({ book, depth, ready, art, enc }: { book: Book; depth: number; ready: boolean; art: HTMLImageElement | null; enc: Encadernacao }) {
  const tex = useBookTextures(book, depth, ready, art)
  const invalidate = useThree((s) => s.invalidate)
  const dura = enc.capa === 'dura'
  const b = dura ? 0.034 : 0.01 // espessura da capa
  const recuo = dura ? 0.05 : 0 // quanto o miolo fica para dentro
  const mats = useMemo(() => {
    const bump = relevo(enc.acabamento)
    const pele = (map: THREE.Texture | null) => new THREE.MeshPhysicalMaterial({ ...PROPRIEDADES[enc.acabamento], ...(map ? { map } : { color: book.coverColor }), ...(bump ? { bumpMap: bump } : {}) })
    const borda = pele(null)
    const folhas = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map, roughness: 0.95, envMapIntensity: 0.5 })
    const lado = folhas(tex.pages), topo = folhas(tex.pagesTop)
    return { bump, frente: [borda, borda, borda, borda, pele(tex.front), borda], verso: [borda, borda, borda, borda, borda, pele(tex.back)], lombada: pele(tex.spine), miolo: [lado, lado, topo, topo, lado, lado] }
  }, [tex, enc.acabamento, book.coverColor])
  useEffect(() => { invalidate(); return () => { mats.bump?.dispose(); for (const m of [...mats.frente, ...mats.verso, ...mats.miolo, mats.lombada]) m.dispose() } }, [mats, invalidate])
  useEffect(() => () => { for (const t of Object.values(tex)) t.dispose() }, [tex])
  const lomb = dura ? 0.07 : 0.012 // barriga da lombada
  return (
    <group>
      <mesh material={mats.frente} position={[0, 0, depth / 2 - b / 2]}><boxGeometry args={[W, H, b]} /></mesh>
      <mesh material={mats.verso} position={[0, 0, -depth / 2 + b / 2]}><boxGeometry args={[W, H, b]} /></mesh>
      <mesh material={mats.miolo} position={[-recuo / 2, 0, 0]}><boxGeometry args={[W - recuo, H - recuo * 1.7, depth - b * 2]} /></mesh>
      {/* meia-cana: a lombada arredondada, achatada em x */}
      <mesh material={mats.lombada} position={[-W / 2 + 0.002, 0, 0]} scale={[lomb / (depth / 2), 1, 1]}>
        <cylinderGeometry args={[depth / 2, depth / 2, H, 28, 1, true, Math.PI, Math.PI]} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} material={mats.frente[0]} position={[-W / 2 + 0.002, (H / 2) * s, 0]} rotation={[-Math.PI / 2 * s, 0, 0]} scale={[lomb / (depth / 2), 1, 1]}>
          <circleGeometry args={[depth / 2, 24, Math.PI / 2, Math.PI]} />
        </mesh>
      ))}
    </group>
  )
}

/** Ao trocar de livro, ele chega girando e assenta de três quartos. */
function Chegada({ id, children }: { id: string; children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  const t = useRef(0)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => { t.current = 0; invalidate() }, [id, invalidate])
  useFrame((_, dt) => {
    if (!g.current || t.current >= 1) return
    t.current = Math.min(1, t.current + Math.min(dt, 0.05) / 1.1)
    const e = 1 - (1 - t.current) ** 4
    g.current.rotation.y = (1 - e) * -Math.PI * 1.15
    g.current.position.y = (1 - e) * -0.18
    invalidate()
  })
  return <group ref={g}>{children}</group>
}

/** Livro 3D girável 360°: capa, lombada, contracapa e corte das páginas. */
export default function Book3D({ book, pages, enc }: { book: Book; pages: number; enc: Encadernacao }) {
  const depth = Math.min(0.7, Math.max(0.16, pages * 0.0016))
  const [ready, setReady] = useState(false)
  const [art, setArt] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    if (!book.coverImage) { setArt(null); return }
    let vale = true
    const img = new Image()
    img.onload = () => { if (vale) setArt(img) }
    img.src = book.coverImage
    return () => { vale = false }
  }, [book.coverImage])
  // Gira sozinho por alguns segundos e depois só renderiza quando a autora mexe (economiza GPU/bateria).
  const calmo = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const [spinning, setSpinning] = useState(!calmo)
  useEffect(() => {
    if (calmo) return
    setSpinning(true)
    const t = setTimeout(() => setSpinning(false), 9000)
    return () => clearTimeout(t)
  }, [book.id, calmo])
  useEffect(() => {
    // espera as fontes para desenhar o título com Cinzel
    Promise.all([
      document.fonts.load('600 72px Cinzel'), document.fonts.load('italic 40px "Cormorant Garamond"'), document.fonts.load('34px "Cormorant Garamond"'),
    ]).finally(() => setReady(true))
  }, [])
  const corpo = <BookMesh book={book} depth={depth} ready={ready} art={art} enc={enc} />
  return (
    <Canvas frameloop={spinning ? 'always' : 'demand'} onPointerDown={() => setSpinning(false)} camera={{ position: [-1.85, 0.6, 4.05], fov: 36 }} dpr={[1, 1.75]} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}>
      <Estudio />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 4, 5]} intensity={1.5} color="#ffe9c8" />
      <directionalLight position={[-4, 2, 2]} intensity={0.7} color="#bcd0ff" />
      {calmo ? corpo : <Chegada id={book.id}>{corpo}</Chegada>}
      <ContactShadows position={[0, -1.1, 0]} opacity={0.6} scale={3.4} blur={1.8} far={2} frames={1} resolution={256} />
      <OrbitControls enablePan={false} enableZoom={false} autoRotate={spinning} autoRotateSpeed={1.4} enableDamping={false} />
    </Canvas>
  )
}
