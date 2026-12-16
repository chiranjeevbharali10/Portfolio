import type { RefObject } from 'react'
import type * as THREE from 'three'

// World-space detail keeps the veins at a consistent scale across instanced blocks.
function surface(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = 'varying vec3 islandPos;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nislandPos = (instanceMatrix * vec4(position, 1.)).xyz;')
  shader.fragmentShader = 'varying vec3 islandPos;\n' + shader.fragmentShader
}

export function marbleFinish(shader: THREE.WebGLProgramParametersWithUniforms) {
  surface(shader)
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    vec3 p = islandPos;
    float swirl = dot(p, vec3(9., 6., 4.)) + 1.5*sin(p.y*8. + p.z*3.) + .38*sin(p.x*19.+p.y*15.);
    float vein = 1. - smoothstep(.01,.19,abs(sin(swirl + .13*sin(p.z*43.))));
    diffuseColor.rgb *= 1. - vein * vec3(.095,.11,.13);
    float foot = length(vec2(abs(p.x)-1.5, mod(p.z+.75+.635, 1.27)-.635));
    diffuseColor.rgb *= 1. - .46*(1.-smoothstep(.26,.66,foot))*(1.-smoothstep(.0,.34,abs(p.y-1.01)));
  `)
}

// Small pools of light are cheaper than six additional shadow-casting lights.
export function gardenFinish(night: RefObject<number>) {
  return (shader: THREE.WebGLProgramParametersWithUniforms) => {
    surface(shader)
    shader.uniforms.nightAmount = { get value() { return night.current } }
    shader.fragmentShader = 'uniform float nightAmount;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 p = islandPos;
      vec2 lawn = vec2(abs(p.x),p.z);
      float lamp = min(distance(lawn,vec2(2.,2.6)), min(distance(lawn,vec2(3.8,.9)),distance(lawn,vec2(2.4,-2.6))));
      float base = min(length(max(abs(p.xz-vec2(0.,-.75))-vec2(1.94,1.6),0.)),
                       length(max(abs(p.xz-vec2(0.,1.7))-vec2(1.06,.72),0.)));
      float root = min(distance(p.xz,vec2(-3.28,-.15)),distance(p.xz,vec2(3.49,-1.47)));
      float ground = 1. - smoothstep(.03,.42,abs(p.y));
      outgoingLight *= 1. - .64*ground*(1.-smoothstep(0.,.65,min(base,root)));
      outgoingLight += vec3(.36,.17,.016)*nightAmount*ground*pow(max(0.,1.-lamp),3.);
      float haze = smoothstep(1.3,5.35,-p.y);
      outgoingLight = mix(outgoingLight, mix(vec3(.86,.35,.47),vec3(.012,.021,.072),nightAmount),haze*.39);
      #include <opaque_fragment>
    `)
  }
}
