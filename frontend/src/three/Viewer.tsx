import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Grid } from '@react-three/drei'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Part, V3 } from './models'

function Item({ p, selected, onSelect, offset, showcase }: { p: Part; selected: boolean; onSelect: (id: string) => void; offset: V3; showcase?: boolean }) {
  const [hover, setHover] = useState(false)
  const mat = (
    <meshStandardMaterial color={p.color} metalness={showcase ? 0.35 : 0.25} roughness={showcase ? 0.38 : 0.55} transparent={p.opacity !== undefined} opacity={p.opacity ?? 1}
      emissive={selected ? '#22d3ee' : hover ? '#1d4ed8' : '#000000'} emissiveIntensity={selected ? 0.9 : 0.5} />
  )
  const events = { onClick: (e: any) => { e.stopPropagation(); onSelect(p.id) }, onPointerOver: (e: any) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' },
    onPointerOut: () => { setHover(false); document.body.style.cursor = 'auto' } }
  const pos: V3 = [p.pos[0] + offset[0], p.pos[1] + offset[1], p.pos[2] + offset[2]]
  if (p.shape === 'line' && p.to) {
    const a = new THREE.Vector3(...pos), b = new THREE.Vector3(p.to[0] + offset[0], p.to[1] + offset[1], p.to[2] + offset[2])
    const len = a.distanceTo(b); const mid = a.clone().add(b).multiplyScalar(0.5)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
    return <mesh position={mid} quaternion={q} castShadow={!!showcase} {...events}><cylinderGeometry args={[p.size[0], p.size[0], len, 8]} />{mat}</mesh>
  }
  return (
    <mesh position={pos} castShadow={!!showcase && p.opacity === undefined} receiveShadow={!!showcase} {...events}>
      {p.shape === 'cyl' ? <cylinderGeometry args={[p.size[0], p.size[0], p.size[1], 24]} /> : <boxGeometry args={p.size} />}
      {mat}
    </mesh>
  )
}

function Spin({ children, on }: { children: React.ReactNode; on: boolean }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (on && ref.current) ref.current.rotation.y += dt * 0.15 })
  return <group ref={ref}>{children}</group>
}

export default function Viewer({ parts, selected, onSelect, hidden, explode = 0, autoRotate = false, height = 520, camera = [28, 18, 28], showcase = false }:
  { parts: Part[]; selected?: string | null; onSelect?: (id: string | null) => void; hidden?: Set<string>; explode?: number; autoRotate?: boolean; height?: number | string; camera?: V3; showcase?: boolean }) {
  // Showcase mode: orbit auto-rotation pauses while the user interacts and resumes shortly after; respects reduced-motion.
  const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [paused, setPaused] = useState(false)
  const resume = useRef<number>()
  const visible = useMemo(() => parts.filter((p) => !hidden?.has(p.group)), [parts, hidden])
  const center = useMemo(() => {
    const c: V3 = [0, 0, 0]; parts.forEach((p) => { c[0] += p.pos[0]; c[1] += p.pos[1]; c[2] += p.pos[2] }); return c.map((v) => v / Math.max(parts.length, 1)) as V3
  }, [parts])
  const offset = (p: Part): V3 => explode === 0 ? [0, 0, 0] : [(p.pos[0] - center[0]) * explode * 0.5, (p.pos[1] - center[1]) * explode * 0.9, (p.pos[2] - center[2]) * explode * 0.5]
  return (
    <div style={{ height }} className="w-full overflow-hidden rounded-xl border border-white/10 bg-navy-900/60">
      <Canvas shadows={showcase} camera={{ position: camera, fov: 45 }} dpr={[1, 1.5]} gl={{ antialias: true, powerPreference: 'default' }} onPointerMissed={() => onSelect?.(null)}>
        <color attach="background" args={['#070d1c']} />
        {showcase ? (<>
          <fog attach="fog" args={['#070d1c', 45, 110]} />
          <hemisphereLight args={['#9db8ff', '#0a1224', 0.55]} />
          <directionalLight position={[18, 30, 12]} intensity={1.5} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-camera-near={1} shadow-camera-far={90}
            shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={30} shadow-camera-bottom={-30} />
          <pointLight position={[-14, 10, 12]} intensity={420} distance={60} color="#3b82f6" />
          <pointLight position={[14, 6, -14]} intensity={300} distance={50} color="#22d3ee" />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.62, 0]} receiveShadow><circleGeometry args={[60, 64]} /><meshStandardMaterial color="#0b1630" roughness={0.9} metalness={0.1} /></mesh>
        </>) : (<>
          <ambientLight intensity={0.7} /><directionalLight position={[15, 25, 10]} intensity={1.3} /><directionalLight position={[-12, 8, -10]} intensity={0.4} color="#60a5fa" />
        </>)}
        <Spin on={autoRotate && !selected && !showcase}>
          {visible.map((p) => <Item key={p.id} p={p} selected={selected === p.id} onSelect={(id) => onSelect?.(id)} offset={offset(p)} showcase={showcase} />)}
        </Spin>
        <Grid position={[0, showcase ? -0.61 : -0.62, 0]} args={[120, 120]} cellColor="#16315a" sectionColor="#1e4b8f" fadeDistance={80} infiniteGrid />
        <OrbitControls makeDefault enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI * 0.495}
          {...(showcase ? { enablePan: false, minDistance: 14, maxDistance: 70, zoomSpeed: 0.7, rotateSpeed: 0.6, autoRotate: autoRotate && !reduced && !paused && !selected, autoRotateSpeed: 0.7,
            onStart: () => { window.clearTimeout(resume.current); setPaused(true) }, onEnd: () => { resume.current = window.setTimeout(() => setPaused(false), 2500) } } : {})} />
      </Canvas>
    </div>
  )
}
