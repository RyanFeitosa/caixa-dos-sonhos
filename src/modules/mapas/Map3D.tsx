import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { W } from './terrain'
import { symbolArt, symbolBox, type Geo, type MapDraw } from './render'
import { symbolSprite, type Sprite } from './sprites'
import { NX, NY, buildRelief, flames, nameTag, paintMap } from './terreno3d'

type Over = Omit<MapDraw, 'cells'>
const U = 16 / W // o mapa tem 16 × 10 unidades na cena
const NIGHT = '#141c36'

function textureOf(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Bloco do mar: lateral azul que escurece até a terra, como uma maquete cortada. */
function Block({ color }: { color: boolean }) {
  const geom = useMemo(() => {
    const g = new THREE.BoxGeometry(16, 0.5, 10)
    const top = new THREE.Color(color ? '#2a5f8c' : '#c9b88f'), low = new THREE.Color(color ? '#3b2a22' : '#6d5636')
    const y = g.attributes.position, col = new Float32Array(y.count * 3)
    for (let i = 0; i < y.count; i++) (y.getY(i) > 0 ? top : low).toArray(col, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [color])
  useEffect(() => () => geom.dispose(), [geom])
  return <mesh geometry={geom} position={[0, -0.256, 0]}><meshStandardMaterial vertexColors roughness={1} /></mesh>
}

/** Desenho em pé, sempre de frente para quem olha. */
function Standing({ art, x, y, w, h, base, color }: { art: Sprite; x: number; y: number; w: number; h: number; base: number; color: boolean }) {
  const tex = useMemo(() => textureOf(((color && art.color) || art.mips)[0]), [art, color])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <sprite position={[x * U - 8, base, y * U - 5]} scale={[w * U, h * U, 1]} center={[0.5, 0.05]}>
      <spriteMaterial map={tex} alphaTest={0.25} />
    </sprite>
  )
}

/** Nome flutuando sobre o relevo, sempre legível. */
function Tag({ item, x, y, base, k }: { item: Parameters<typeof nameTag>[0]; x: number; y: number; base: number; k: number }) {
  const { tex, w, h } = useMemo(() => { const t = nameTag(item); return { tex: textureOf(t.canvas), w: t.w, h: t.h } }, [item])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <sprite position={[x * U - 8, base, y * U - 5]} scale={[w * U * k, h * U * k, 1]} center={[0.5, 0]} renderOrder={2}>
      {/* nomes de reinos e mares nunca somem atrás de uma montanha */}
      <spriteMaterial map={tex} depthWrite={false} depthTest={!('label' in item)} />
    </sprite>
  )
}

/** O mapa em relevo: a grade vira altura e uma pintura própria vira a textura. */
function Terrain({ cells, geo, over }: { cells: Uint8Array; geo: Geo; over: Over }) {
  const rel = useMemo(() => buildRelief(cells), [cells])
  const geom = useMemo(() => {
    const g = new THREE.PlaneGeometry(16, 10, NX - 1, NY - 1)
    const pos = g.attributes.position
    for (let k = 0; k < rel.h.length; k++) pos.setZ(k, rel.h[k])
    g.computeVertexNormals()
    return g
  }, [rel])
  const tex = useMemo(() => textureOf(paintMap(cells, geo, over, rel)), [cells, geo, over, rel])
  useEffect(() => () => geom.dispose(), [geom])
  useEffect(() => () => tex.dispose(), [tex])
  const color = over.opts.cor !== false
  const tags = useMemo(() => [
    ...over.labels.map((l) => ({ id: l.id, item: { label: l }, x: l.x, y: l.y, base: rel.height(l.x, l.y) + 0.12, k: 1 })),
    ...over.symbols.filter((s) => s.name && s.kind !== 'trecho').map((s) => ({ id: s.id, item: { symbol: s }, x: s.x, y: s.y, base: rel.height(s.x, s.y) + symbolBox(s).h * 1.1 * U * 0.96, k: 1.45 })),
  ], [over.labels, over.symbols, rel])
  return (
    <>
      <mesh geometry={geom} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={tex} roughness={0.95} metalness={0} />
      </mesh>
      <Block color={color} />
      {over.symbols.filter((s) => s.kind !== 'trecho').map((s) => {
        const art = symbolSprite(symbolArt(s.kind)), k = (s.size ?? 1) * 1.1
        return <Standing key={s.id} art={art} x={s.x} y={s.y} w={art.w * k} h={art.h * k} base={rel.height(s.x, s.y)} color={color} />
      })}
      {tags.map(({ id, ...t }) => <Tag key={id} {...t} />)}
      {flames(geo).slice(0, 60).map((s, i) => <Standing key={i} art={s.s} x={s.x} y={s.y} w={s.s.w * s.k} h={s.s.h * s.k} base={rel.height(s.x, s.y)} color={color} />)}
    </>
  )
}

export default function Map3D(props: { cells: Uint8Array; geo: Geo; over: Over }) {
  return (
    // só redesenha quando a vista muda: parado, não gasta bateria
    <Canvas flat shadows="percentage" frameloop="demand" dpr={[1, 2]} camera={{ position: [2.2, 8.2, 9.8], fov: 42 }} style={{ background: `radial-gradient(circle at 50% 40%, #243256, ${NIGHT} 75%)` }}>
      <ambientLight intensity={0.75} />
      <hemisphereLight args={['#dfeaff', '#3a2f3a', 0.7]} />
      <directionalLight position={[-7, 8, 3]} intensity={2.1} color="#fff2dc" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.03} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={8} shadow-camera-bottom={-8} />
      <Terrain {...props} />
      <OrbitControls enableDamping maxPolarAngle={Math.PI / 2.1} minDistance={3} maxDistance={20} />
    </Canvas>
  )
}
