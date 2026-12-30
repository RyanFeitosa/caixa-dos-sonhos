import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { GH, GW } from './terrain'
import { heights, renderToCanvas, type Geo, type MapDraw } from './render'

/** O mapa em relevo: a grade vira altura e o desenho a pena vira a textura. */
function Terrain({ cells, geo, over, name }: { cells: Uint8Array; geo: Geo; over: Omit<MapDraw, 'cells'>; name: string }) {
  const geom = useMemo(() => {
    const g = new THREE.PlaneGeometry(16, 10, GW - 1, GH - 1)
    const h = heights(cells)
    const pos = g.attributes.position
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const v = j * GW + i
      pos.setZ(v, h[(j + 1) * (GW + 2) + i + 1] * 0.9)
    }
    pos.needsUpdate = true
    g.computeVertexNormals()
    return g
  }, [cells])
  const tex = useMemo(() => {
    const c = renderToCanvas(geo, { ...over, opts: { ...over.opts, moldura: false, titulo: false, escala: false, rosa: false } }, name, 2048)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [geo, over, name])
  useEffect(() => () => { geom.dispose(); tex.dispose() }, [geom, tex])
  return (
    <mesh geometry={geom} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
      <meshStandardMaterial map={tex} roughness={0.92} metalness={0} />
    </mesh>
  )
}

export default function Map3D(props: { cells: Uint8Array; geo: Geo; over: Omit<MapDraw, 'cells'>; name: string }) {
  return (
    <Canvas flat shadows dpr={[1, 2]} camera={{ position: [0, 9, 10], fov: 42 }}>
      <color attach="background" args={['#1b140f']} />
      <fog attach="fog" args={['#1b140f', 18, 34]} />
      <ambientLight intensity={0.5} />
      <hemisphereLight args={['#fff4dc', '#3a2a1a', 0.35]} />
      <directionalLight position={[-6, 9, 4]} intensity={1.15} castShadow shadow-mapSize={[2048, 2048]} />
      <Terrain {...props} />
      <OrbitControls enableDamping maxPolarAngle={Math.PI / 2.15} minDistance={4} maxDistance={22} />
    </Canvas>
  )
}
