import { useState, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { buildIsland, buildShards, crystals, lanterns, randomSequence, type Block } from './model'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { gardenFinish, marbleFinish } from './finishes'
import { JourneyCrystal, Reflections, Sanctuary, type Handoff } from './Sanctuary'
import { Waterfall } from './Waterfall'
import { dressGarden, outcrop } from './gardens'

const { smoothstep, lerp, damp, degToRad } = THREE.MathUtils

// One draw call per material, regardless of the number of stones, leaves or tiles.
function Blocks({ blocks, fixed = false, rounded = false, billboard = false, children }: {
  blocks: Block[], fixed?: boolean, rounded?: boolean, billboard?: boolean, children?: ReactNode,
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const bevel = useMemo(() => rounded ? new RoundedBoxGeometry(1, 1, 1, 1, .045) : null, [rounded])
  useEffect(() => () => bevel?.dispose(), [bevel])
  useLayoutEffect(() => {
    const mesh = ref.current!
    const transform = new THREE.Object3D()
    const tint = new THREE.Color()
    if (fixed) {
      // Shade the base of each block to suggest contact between adjacent voxels.
      const positions = mesh.geometry.getAttribute('position')
      const colors = new THREE.BufferAttribute(new Float32Array(positions.count * 3), 3)
      for (let i = 0; i < positions.count; i++) {
        if (positions.getY(i) > 0) colors.setXYZ(i, 1, 1, 1)
        else colors.setXYZ(i, .64, .62, .68)
      }
      mesh.geometry.setAttribute('color', colors)
    }
    blocks.forEach(([x, y, z, w, h, d, color, roll], i) => {
      transform.position.set(x, y, z)
      transform.scale.set(w, h, d)
      transform.rotation.z = roll ?? 0
      transform.updateMatrix()
      mesh.setMatrixAt(i, transform.matrix)
      mesh.setColorAt(i, tint.set(color))
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [blocks, fixed])

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, blocks.length]} castShadow={fixed} receiveShadow={fixed}>
      {billboard ? <planeGeometry /> : bevel ? <primitive object={bevel} attach="geometry" /> : <boxGeometry />}
      {children ?? <meshLambertMaterial vertexColors={fixed} />}
    </instancedMesh>
  )
}

// Camera-facing quads give small lights soft halos without a full-screen bloom pass.
const glows: Block[] = [
  ...lanterns.map(([x, y, z]): Block => [x, y, z, 1.1, 1.1, 1, '#ffcc35']),
  ...lanterns.map(([x, , z]): Block => [x, .08, z, 1.9, .45, 1, '#ac7e0a']),
  ...crystals.map(([x, y, z]): Block => [x, y, z + .05, 1.12, 1.12, 1, '#ff9270']),
  [0, 1.23, .64, 3.3, 2.6, 1, '#ffac19'],
  // Unused billboard depth marks glints on the cornice and stair inlays.
  [-2.17, 4.05, 1.12, 1.45, 1.45, 2, '#fff2b5'],
  [2.17, 3.81, 1.12, 1.2, 1.2, 2, '#ffde7b'],
  [.71, .761, 1.47, .86, .86, 2, '#fff3a3'],
  [-.74, .431, 1.98, .78, .78, 2, '#ffdf90'],
]
const glowVertex = `
  varying vec2 coord;
  varying vec3 tint;
  varying float glint;
  void main(){
    vec4 center = modelViewMatrix * instanceMatrix[3];
    center.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
    center.z += .14;
    coord = uv - .5;
    tint = instanceColor;
    glint = -1.;
    if (instanceMatrix[2].z > 1.5) {
      vec3 eye = normalize(cameraPosition - instanceMatrix[3].xyz);
      vec3 halfDir = normalize(eye + normalize(vec3(-7.,10.,6.)));
      vec3 bevel = normalize(vec3(.09*instanceMatrix[3].x,.73,1.));
      glint = pow(max(0.,dot(halfDir,bevel)),36.);
    }
    gl_Position = projectionMatrix * center;
  }`
const glowFragment = `
  uniform float intensity;
  varying float glint;
  varying vec2 coord;
  varying vec3 tint;
  void main(){
    float falloff = max(0., 1. - length(coord)*2.);
    gl_FragColor = vec4(tint, intensity * pow(falloff, 3.3));
    if (glint >= 0.) {
      float streak = exp(-65.*min(abs(coord.x),abs(coord.y)));
      gl_FragColor.a = glint*(1.-intensity)*falloff*falloff*(.64+streak);
    }
    #include <colorspace_fragment>
  }`

function Illumination({ night, compact, trim, handoff }: {
  night: RefObject<number>, compact: boolean, trim: Block[], handoff: Handoff,
}) {
  const sky = useRef<THREE.HemisphereLight>(null)
  const sun = useRef<THREE.DirectionalLight>(null)
  const rim = useRef<THREE.DirectionalLight>(null)
  const fixtures = useRef<THREE.Group>(null)
  const gold = useRef<THREE.MeshBasicMaterial>(null)
  const pink = useRef<THREE.MeshBasicMaterial>(null)
  const halos = useRef<THREE.ShaderMaterial>(null)
  const gilding = useRef<THREE.MeshStandardMaterial>(null)
  const uniforms = useMemo(() => ({ intensity: { value: 0 } }), [])
  const elapsed = useRef(0)
  const jewels = useMemo(() => crystals.flatMap(([x, y, z]): Block[] => [
    [x, y, z, .082, .255, .105, '#fff7fc'], [x, y, z, .18, .1, .102, '#ffd2ec'],
  ]), [])
  const flames = useMemo(() => lanterns.map(([x, y, z]): Block => [x, y, z, .085, .174, .085, '#fff7b1', .19]), [])
  useFrame((_, dt) => {
    elapsed.current += Math.min(.06, dt)
    const t = elapsed.current
    const n = night.current
    const pulse = .95 + .045 * Math.sin(t * 5.2) + .036 * Math.sin(t * 9.9)
    const dusk = 4*n*(1-n)
    sun.current!.color.setRGB(1, .9 - .46*dusk, .7 - .5*dusk)
    rim.current!.color.setRGB(.45 + .55*dusk, .6 - .22*dusk, 1 - .74*dusk)
    sky.current!.intensity = lerp(.56, .07, n)
    sun.current!.intensity = lerp(2.16, .026, n)
    rim.current!.intensity = lerp(.74, .32, n)
    fixtures.current!.visible = handoff.current.fade < 1
    gold.current!.color.setScalar(.81 + n * pulse)
    pink.current!.color.setScalar(.39 + 1.15 * n)
    halos.current!.uniforms.intensity.value = (.09 + .64*n) * pulse * (compact ? .76 : 1)
    gilding.current!.emissiveIntensity = .014 + n * .34
  })

  return (
    <>
      <hemisphereLight ref={sky} color="#d9e7ff" groundColor="#c78aa2" />
      <directionalLight ref={sun} position={[-7, 10, 6]} color="#fff3d9" castShadow
        shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7}
        shadow-camera-near={.5} shadow-camera-far={30}
        shadow-mapSize-width={1024} shadow-mapSize-height={1024}
        shadow-bias={-.00032} shadow-normalBias={.018} shadow-radius={2}
        shadow-autoUpdate={false} shadow-needsUpdate />
      <directionalLight ref={rim} position={[2, 5, -6]} color="#b3ccff" />
      <group ref={fixtures}>
        <Blocks key={String(compact)} blocks={trim} fixed rounded={!compact}>
          <meshStandardMaterial ref={gilding} metalness={.83} roughness={compact ? .33 : .21}
            emissive="#ff920e" vertexColors envMapIntensity={1.7} />
        </Blocks>
        <Blocks blocks={jewels}><meshBasicMaterial ref={pink} /></Blocks>
        <Blocks blocks={flames}><meshBasicMaterial ref={gold} /></Blocks>
        <Blocks blocks={glows} billboard>
          <shaderMaterial ref={halos} vertexShader={glowVertex} fragmentShader={glowFragment} uniforms={uniforms}
            transparent blending={THREE.AdditiveBlending} depthWrite={false} />
        </Blocks>
      </group>
    </>
  )
}

function Drift({ mobile, night }: { mobile: boolean, night: RefObject<number> }) {
  const petals = useRef<THREE.InstancedMesh>(null)
  const mist = useRef<THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>>(null)
  const stoneGroup = useRef<THREE.Group>(null)
  const shards = useMemo(buildShards, [])
  const time = useRef(0)
  const transform = useMemo(() => new THREE.Object3D(), [])
  const particles = useMemo(() => {
    const random = randomSequence(290)
    return Array.from({ length: mobile ? 28 : 62 }, () => [random(), random(), random(), random()])
  }, [mobile])

  useFrame((_, dt) => {
    time.current += Math.min(dt, .06)
    const t = time.current
    stoneGroup.current!.position.y = Math.sin(t * .93) * .145
    stoneGroup.current!.rotation.y = Math.sin(t * .32) * .048
    particles.forEach(([a, b, c, d], i) => {
      const life = (a + t * (.096 + c * .07)) % 1
      const sway = Math.sin(t * .95 + a * 24)
      const side = b > .5 ? 1 : -1
      const size = .078 * Math.sin(life * Math.PI)
      transform.position.set(side * 3.35 + sway * .49 - life * 1.71, 2.45 - life * 3.6, c * 3.4 - 2.25 + life * 2.3)
      transform.rotation.set(d * 15 + t, a * 41 + t * 2, sway)
      transform.scale.set(size, size * .38, size * .74)
      transform.updateMatrix()
      petals.current!.setMatrixAt(i, transform.matrix)

      const spray = (d + t * .66) % 1
      const drop = (.02 + a * .045) * (1 - spray)
      transform.position.set((b - .5) * (1.52 + spray), -1.43 + spray * (.6 + c) - spray ** 2 * 2, 4.1 + spray * .71)
      transform.scale.setScalar(drop)
      transform.updateMatrix()
      mist.current!.setMatrixAt(i, transform.matrix)
    })
    petals.current!.instanceMatrix.needsUpdate = true
    mist.current!.instanceMatrix.needsUpdate = true
    mist.current!.material.opacity = .74 - night.current * .61
  })
  return (
    <>
      <group ref={stoneGroup}><Blocks blocks={shards} /></group>
      <instancedMesh ref={petals} args={[undefined, undefined, particles.length]} frustumCulled={false}>
        <boxGeometry />
        <meshLambertMaterial color="#ff91b5" />
      </instancedMesh>
      <instancedMesh ref={mist} args={[undefined, undefined, particles.length]} frustumCulled={false}>
        <boxGeometry />
        <meshBasicMaterial color="#c6fcff" transparent depthWrite={false} />
      </instancedMesh>
    </>
  )
}

// Azimuth sampled from the reference orbit, with a slow approach and departure.
const orbit = new THREE.CatmullRomCurve3([
  34, 37, 43, 56, 80, 129, 187, 257, 358, 382, 387,
].map((angle, i) => new THREE.Vector3(i, angle, 0)), false, 'catmullrom')

type JourneyProps = { progress: RefObject<number>, handoff: Handoff, active: boolean, onReady: () => void }

// Place the smaller islands at different depths along the view rays so the
// foreground can pass in front of them without obscuring the portfolio copy.
const islets = [
  { kind: 'ruin', x: .443, y: .209, depth: 45, scale: .038 },
  { kind: 'grove', x: .938, y: .283, depth: 52, scale: .024 },
  { kind: 'spire', x: .373, y: .78, depth: 55, scale: .021 },
] as const

function OuterIsland({ index, night, progress }: {
  index: number, night: RefObject<number>, progress: RefObject<number>
}) {
  const spec = islets[index]
  const blocks = useMemo(() => outcrop(spec.kind), [spec])
  const group = useRef<THREE.Group>(null)
  const material = useRef<THREE.MeshLambertMaterial>(null)
  const time = useRef(0)
  useFrame(({ camera, size }, delta) => {
    time.current += Math.min(delta,.06)
    const t = time.current
    const p = progress.current
    const view = group.current!
    const portrait = size.width <= size.height
    view.visible = !portrait || index !== 2
    const drift = Math.sin(p*5 + index*.7) * .043
    const x = portrait ? (index ? .91 : .1) : spec.x - drift - (index === 0 ? .13*p : 0)
    const y = (portrait ? .42 + index*.026 : spec.y) + .013*Math.sin(t*.45+index)
    view.position.set(x*2-1, 1-y*2, 0).applyMatrix4(camera.projectionMatrixInverse)
    view.position.multiplyScalar(-spec.depth/view.position.z)
    view.scale.setScalar(spec.scale * spec.depth * 2 / camera.projectionMatrix.elements[5] * (portrait ? .61 : 1))
    view.position.applyQuaternion(camera.quaternion).add(camera.position)
    view.rotation.y = p*4.8 + .97 + index
    const fade = 1-night.current
    material.current!.emissive.setRGB(.696*fade+.005, .279*fade+.008, .413*fade+.032)
    material.current!.emissiveIntensity = .27+index*.04
    material.current!.color.setScalar((.07+.31*fade)*(1-index*.15))
  })
  return (
    <group ref={group}>
      <Blocks blocks={blocks}><meshLambertMaterial ref={material} emissive="#d990ab" /></Blocks>
    </group>
  )
}

function World({ progress, handoff, onReady }: Omit<JourneyProps, 'active'>) {
  const { camera, size, setDpr } = useThree()
  const landscape = useRef<THREE.Group>(null)
  const island = useMemo(() => {
    const model = buildIsland()
    dressGarden(model.blocks, model.marble, model.gold)
    return model
  }, [])
  const night = useRef(0)
  const [slow, setSlow] = useState(false)
  const compact = size.width < 768 || slow
  const garden = useMemo(() => gardenFinish(night), [])
  const portrait = size.width <= size.height
  const time = useRef(0)
  const mouse = useRef({ x: 0, y: 0 })
  const pointer = useMemo(() => new THREE.Vector2(), [])
  const aim = useMemo(() => new THREE.Vector3(), [])
  const frameStats = useRef({ sum: 0, count: 0 })
  useEffect(() => {
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') {
        mouse.current.x = (event.clientX / window.innerWidth - .5) * 2
        mouse.current.y = (event.clientY / window.innerHeight - .5) * 2
      }
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

  useFrame(({ viewport }, dt) => {
    if (time.current === 0) onReady()
    time.current += Math.min(.066, dt)
    const t = time.current
    const p = progress.current
    landscape.current!.visible = handoff.current.fade < 1
    const swing = smoothstep(p, .33, .67)
    const finish = smoothstep(p, .73, 1)
    night.current = smoothstep(p, .42, .72)
    pointer.x = damp(pointer.x, mouse.current.x, 4, dt)
    pointer.y = damp(pointer.y, mouse.current.y, 4, dt)
    const theta = degToRad(orbit.getPoint(p, aim).y + pointer.x * 2.4)
    const tilt = degToRad(14 - 3.7 * swing + pointer.y * 1.6)
    const distance = 33
    const r = distance * Math.cos(tilt)
    camera.position.set(Math.sin(theta) * r, Math.sin(tilt) * distance, Math.cos(theta) * r)
    camera.lookAt(0, 0, 0)
    // Shift the camera in its local image plane. This keeps the orbit centred on the
    // model even while the composition moves across an ultrawide or portrait screen.
    const { width, height } = size
    const scale = portrait
      ? Math.min(width / 12.3, height / 21.5) * (1 - finish * .28)
      : Math.min(width / 23, height / 14.2) * (1 - finish * .15)
    const x = portrait ? .5 : .717 - .264 * swing + .059 * finish
    const y = portrait ? .66 - .16 * swing - .045 * finish : .6 - .031 * swing - .035 * finish
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = THREE.MathUtils.radToDeg(2*Math.atan(height / (2*scale*distance)))
      camera.setViewOffset(width, height, (.5-x)*width, (.5-y)*height - Math.sin(t*.85)*scale*.075, width, height)
    }

    const stats = frameStats.current
    if (dt > .25) { stats.sum = stats.count = 0 }
    else if (t > .8) {
      stats.sum += dt
      stats.count++
      if (stats.sum > 1.6) {
        const fps = stats.count / stats.sum
        if (fps < 35 && viewport.dpr <= 1) setSlow(true)
        const cap = Math.min(window.devicePixelRatio, compact ? 1.3 : 1.5)
        const next = THREE.MathUtils.clamp(viewport.dpr + (fps < 43 ? -.25 : fps > 56 ? .125 : 0), .75, cap)
        if (viewport.dpr !== next) setDpr(next)
        stats.sum = stats.count = 0
      }
    }
  }, -1)

  return (
    <>
      <Reflections night={night} compact={compact} />
      <Illumination night={night} compact={compact} trim={island.gold} handoff={handoff} />
      <JourneyCrystal night={night} handoff={handoff} />
      <group ref={landscape}>
        {islets.map(({ kind }, i) => <OuterIsland key={kind} index={i} night={night} progress={progress} />)}
        <Sanctuary night={night} compact={compact} />
        <Blocks blocks={island.blocks} fixed>
          <meshLambertMaterial vertexColors onBeforeCompile={garden} />
        </Blocks>
        <Blocks blocks={island.marble} fixed rounded>
          <meshStandardMaterial vertexColors roughness={compact ? .38 : .26} metalness={.045} onBeforeCompile={marbleFinish} />
        </Blocks>
        <Drift mobile={compact} night={night} />
        <Waterfall night={night} />
      </group>
    </>
  )
}

export function IslandScene({ active, ...world }: JourneyProps) {
  return (
    <Canvas flat camera={{ position: [0, 8, 24], near: .1, far: 60 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      dpr={[1, 1.5]} shadows="percentage" frameloop={active ? 'always' : 'never'}>
      <World {...world} />
    </Canvas>
  )
}
