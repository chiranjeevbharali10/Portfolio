import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { randomSequence } from './model'

type Props = { night: RefObject<number>, compact: boolean }
export type Handoff = RefObject<{ fade: number, center: number, shrink: number }>

export function Reflections({ night, compact }: Props) {
  const scene = useThree(state => state.scene)
  useEffect(() => {
    let disposed = false
    const texture = new HDRLoader().load('/hdri/studio_256.hdr', map => {
      if (disposed) return
      map.mapping = THREE.EquirectangularReflectionMapping
      scene.environment = map
    })
    return () => {
      disposed = true
      scene.environment = null
      texture.dispose()
    }
  }, [scene])
  useFrame(() => {
    scene.environmentIntensity = (compact ? .043 : .052) * (1 - .9 * night.current)
  })
  return null
}

const shaftVertex = `
  varying vec2 coord;
  void main() {
    coord = uv;
    vec3 p = position;
    p.x += (1.-uv.y)*1.65;
    p.z -= (1.-uv.y)*.8;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
  }`
const shaftFragment = `
  varying vec2 coord;
  uniform float brightness;
  void main() {
    float x = abs(coord.x-.5);
    float strength = (1.-smoothstep(.01,.5,x))*sin(coord.y*3.14159);
    gl_FragColor = vec4(1.,.87,.55,brightness*strength);
  }`

const flowGreen = new THREE.Color('#35fe5d')
const glowVertex = `
  varying vec2 coord;
  void main() {
    coord = uv - .5;
    vec4 center = modelViewMatrix * vec4(0.,0.,0.,1.);
    float scale = length(modelMatrix[0].xyz);
    center.xy += position.xy * scale;
    center.z += .45 * scale;
    gl_Position = projectionMatrix * center;
  }`
const glowFragment = `
  varying vec2 coord;
  uniform float strength;
  uniform float green;
  void main() {
    float falloff = pow(max(0.,1.-length(coord)*2.),3.);
    gl_FragColor = vec4(mix(vec3(1.,.57,.08),vec3(.21,1.,.36),green),strength*falloff);
  }`

export function JourneyCrystal({ night, handoff }: { night: RefObject<number>, handoff: Handoff }) {
  const crystal = useRef<THREE.Group>(null)
  const fire = useRef<THREE.PointLight>(null)
  const veil = useRef<THREE.ShaderMaterial>(null)
  const halo = useRef<THREE.ShaderMaterial>(null)
  const shell = useRef<THREE.MeshStandardMaterial>(null)
  const core = useRef<THREE.MeshBasicMaterial>(null)
  const edges = useRef<THREE.MeshBasicMaterial>(null)
  const fadeUniforms = useMemo(() => ({ amount: { value: 0 } }), [])
  const glowUniforms = useMemo(() => ({ strength: { value: 0 }, green: { value: 0 } }), [])
  const time = useRef(0)

  useFrame(({ camera, size }, dt) => {
    time.current += Math.min(dt, .06)
    const t = time.current
    const { fade, center, shrink } = handoff.current
    const gem = crystal.current!
    gem.position.set(0, 2.43 + .105 * Math.sin(t*1.2), .14)
    gem.rotation.y = t*.65
    let scale = 1
    if (center > 0) {
      // Interpolate in screen space to account for the off-axis camera and its idle drift.
      camera.updateMatrixWorld()
      gem.position.applyMatrix4(camera.matrixWorldInverse)
      const pixelHeight = .84 * size.height * camera.projectionMatrix.elements[5] / -gem.position.z
      gem.position.applyMatrix4(camera.projectionMatrix)
      gem.position.x *= 1 - center
      gem.position.y *= 1 - center
      gem.position.unproject(camera)
      scale = THREE.MathUtils.lerp(1, 56 / pixelHeight, center)
    }
    gem.scale.setScalar(scale * (1 - .78 * shrink))
    const pulse = .95 + .045 * Math.sin(t*5.2) + .036 * Math.sin(t*9.9)
    fire.current!.intensity = (.38 + night.current*6.4) * pulse
    fire.current!.position.copy(gem.position)
    fire.current!.position.y -= .11
    fire.current!.position.z += .25
    veil.current!.visible = fade > 0 && fade < 1
    veil.current!.uniforms.amount.value = fade
    halo.current!.uniforms.strength.value = (.09 + .58 * night.current) * pulse
    halo.current!.uniforms.green.value = shrink
    shell.current!.color.setHex(0xffac14).lerp(flowGreen, shrink)
    shell.current!.emissive.setHex(0xf87500).lerp(flowGreen, shrink)
    core.current!.color.setHex(0xfff9a2).lerp(flowGreen, shrink)
    edges.current!.color.setHex(0xffdd6a).lerp(flowGreen, shrink)
  })

  return <>
    <pointLight ref={fire} color="#ffb22e" distance={6} />
    {/* Composite black after the landscape and before the crystal, preserving scene depth. */}
    <mesh frustumCulled={false} renderOrder={1}>
      <planeGeometry args={[2,2]} />
      <shaderMaterial ref={veil} uniforms={fadeUniforms} transparent depthWrite={false} depthTest={false}
        vertexShader="void main(){ gl_Position = vec4(position.xy, 0., 1.); }"
        fragmentShader="uniform float amount; void main(){ gl_FragColor = vec4(0., 0., 0., amount); }" />
    </mesh>
    <group ref={crystal} renderOrder={2}>
      <mesh renderOrder={3}>
        <planeGeometry args={[2.75,3.65]} />
        <shaderMaterial ref={halo} uniforms={glowUniforms} transparent depthWrite={false}
          blending={THREE.AdditiveBlending} vertexShader={glowVertex} fragmentShader={glowFragment} />
      </mesh>
      <mesh scale={[.21,.59,.21]}>
        <octahedronGeometry />
        <meshBasicMaterial ref={core} transparent />
      </mesh>
      <mesh scale={[.44,.84,.44]} renderOrder={1}>
        <octahedronGeometry />
        <meshBasicMaterial ref={edges} transparent wireframe />
      </mesh>
      <mesh scale={[.43,.83,.43]} renderOrder={2}>
        <octahedronGeometry />
        <meshStandardMaterial ref={shell} metalness={.72} roughness={.15} emissiveIntensity={.32}
          transparent opacity={.68} depthWrite={false} />
      </mesh>
    </group>
  </>
}

export function Sanctuary({ night, compact }: Props) {
  const dust = useRef<THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>(null)
  const shafts = useRef<THREE.ShaderMaterial>(null)
  const time = useRef(0)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const rays = useMemo(() => ({ brightness: { value: .17 } }), [])
  const particles = useMemo(() => {
    const rng = randomSequence(61)
    return Array.from({ length: compact ? 32 : 86 }, () => [rng()*8-4, rng()*3.7, rng()*6-2.4, rng()*18])
  }, [compact])
  useFrame(({ camera }, dt) => {
    time.current += Math.min(dt, .06)
    const t = time.current, n = night.current
    shafts.current!.uniforms.brightness.value = (1-n)*.17
    particles.forEach(([x,y,z,phase], i) => {
      const flicker = (.5+.5*Math.sin(t*2.1+phase)) ** 3
      dummy.position.set(x+.32*Math.sin(phase+t*.56), .2+y*(1-.51*n)+.2*Math.cos(phase+t), z)
      dummy.quaternion.copy(camera.quaternion)
      dummy.scale.setScalar((.014+.052*flicker)*(1+n*.61))
      dummy.updateMatrix()
      dust.current!.setMatrixAt(i,dummy.matrix)
    })
    dust.current!.instanceMatrix.needsUpdate = true
    dust.current!.material.opacity = .68+.32*n
  })
  return <>
    <mesh position={[-1,2.4,.89]}>
      <planeGeometry args={[1.34,2.76]} />
      <shaderMaterial ref={shafts} uniforms={rays} vertexShader={shaftVertex} fragmentShader={shaftFragment}
        side={THREE.DoubleSide} transparent depthWrite={false} blending={THREE.AdditiveBlending} forceSinglePass />
    </mesh>
    <instancedMesh ref={dust} args={[undefined,undefined,particles.length]} frustumCulled={false}>
      <planeGeometry />
      <meshBasicMaterial color="#ffdc65" transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </instancedMesh>
  </>
}
