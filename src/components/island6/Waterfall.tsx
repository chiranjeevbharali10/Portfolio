import { useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, type ShaderMaterial } from 'three'
import { randomSequence } from './model'

// UV.y is distance downstream, continuous over the bends and the second ledge.
function stream() {
  const random = randomSequence(804)
  const positions: number[] = [], coords: number[] = [], indices: number[] = []
  const course = [
    [.068, 2.36, 0], [.068, 3.94, 1.58], [-.03, 4.07, 1.75],
    [-1.43, 4.07, 3.15], [-1.43, 4.49, 3.57], [-1.51, 4.56, 3.68], [-6.4, 4.56, 8.57],
  ]
  for (let i = 0; i < 22; i++) {
    const offset = random() * .028
    for (let j = 0; j < course.length; j++) {
      const [y, z, distance] = course[j]
      const start = positions.length / 3
      const width = j >= 4 ? .073 : .064
      for (const edge of [0, 1]) {
        const u = i - 11 + edge
        positions.push(u * width, y, z + (j < 2 ? 0 : .05 * Math.cos(u * .38)))
        coords.push(i, distance + offset)
      }
      if (j) indices.push(start - 2, start - 1, start, start, start - 1, start + 1)
    }
  }
  return { positions: new Float32Array(positions), coords: new Float32Array(coords), indices: new Uint16Array(indices) }
}

const vertex = `
  varying vec2 flow;
  void main() {
    flow = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`

const fragment = `
  varying vec2 flow;
  uniform float elapsed;
  uniform float night;
  void main() {
    float lane = flow.x;
    float d = flow.y;
    float seed = fract(sin(floor(lane + .5) * 42.9) * 314.21);
    float current = floor(d * 9.) / 9. - elapsed * (1.2 + seed * .85);
    float ripple = sin(current * 6. + seed * 31.) * .5 + .5;
    float crest = 1. - smoothstep(.04, .34, min(abs(d - 1.56), abs(d - 3.24)));
    float foam = max(crest * ripple, smoothstep(.94, 1., ripple) * .32);
    float border = smoothstep(7., 10.5, abs(lane - 10.5));
    vec3 color = mix(vec3(.005,.39,.52), vec3(.24,.94,.99), .5 * seed + .28 * ripple + .32 * border);
    color = mix(color, vec3(.94,1.,1.), min(1., foam + .43 * border + crest * .32));
    float glint = smoothstep(.91,1.,ripple)*pow(max(0.,sin(seed*31.+elapsed*3.)),8.);
    color += vec3(.88,.72,.53)*glint;
    color *= mix(vec3(1.), vec3(.12,.31,.45), night);
    color += vec3(.01,.075,.17)*night*(crest+glint);
    float alpha = 1. - smoothstep(4.05, 7.3 + seed, d);
    gl_FragColor = vec4(color, alpha * (.83 + .17 * foam));
  }`

export function Waterfall({ night }: { night: RefObject<number> }) {
  const data = useMemo(stream, [])
  const material = useRef<ShaderMaterial>(null)
  const uniforms = useMemo(() => ({ elapsed: { value: 0 }, night: { value: 0 } }), [])
  useFrame((_, delta) => {
    const live = material.current!.uniforms
    live.elapsed.value += Math.min(delta, .066)
    live.night.value = night.current
  })
  return (
    <mesh>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.positions, 3]} />
        <bufferAttribute attach="attributes-uv" args={[data.coords, 2]} />
        <bufferAttribute attach="index" args={[data.indices, 1]} />
      </bufferGeometry>
      <shaderMaterial ref={material} uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment}
        transparent side={DoubleSide} forceSinglePass depthWrite={false} />
    </mesh>
  )
}
