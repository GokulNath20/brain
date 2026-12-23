import * as THREE from 'three';

/**
 * Every shader in one place. They all read the engine's two textures. To move to WebGPU, rewrite this
 * file in TSL: nothing else in the app contains GLSL.
 */
const shared = /* glsl */ `
  precision highp float;
  uniform highp sampler2D uNodes;
  uniform highp sampler2D uEdges;
  uniform float uTime, uDistance;
  vec4 nodeAt(float i) { return texelFetch(uNodes, ivec2(int(i), 0), 0); }
  vec4 nodeState(float i) { return texelFetch(uNodes, ivec2(int(i), 1), 0); }
  float edgeLevel(float i) { return texelFetch(uEdges, ivec2(int(i), 0), 0).x; }
  vec3 curve(vec3 a, vec3 b, vec3 o1, vec3 o2, float t) {
    float l = distance(a, b), u = 1.0 - t;
    vec3 c1 = mix(a, b, 0.3) + o1 * l, c2 = mix(a, b, 0.7) + o2 * l;
    return u*u*u*a + 3.0*u*u*t*c1 + 3.0*u*t*t*c2 + t*t*t*b;
  }
  // Things far behind the point the camera looks at fade into the dark.
  float haze(float depth) { return mix(1.0, 0.3, smoothstep(uDistance * 0.75, uDistance * 1.7, depth)); }
`;
// Bright pixels are capped because bloom works in half floats, where a huge value turns into infinity.
const output = 'gl_FragColor = clamp(gl_FragColor, 0.0, 24.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>';

export interface SharedUniforms {
  uNodes: { value: THREE.Texture };
  uEdges: { value: THREE.Texture };
  uTime: { value: number };
  uDistance: { value: number };
  uShell: { value: number };
  uPixel: { value: number };
  [key: string]: { value: unknown };
}

const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false } as const;

export function neuronMaterial(uniforms: SharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms, toneMapped: false,
    vertexShader: /* glsl */ `${shared}
      attribute float aNode; attribute vec3 aColor;
      varying vec3 vColor, vNormal2, vView, vObject; varying float vLevel, vHaze, vPhase;
      void main() {
        vec4 n = nodeAt(aNode); vec4 s = nodeState(aNode);
        vLevel = s.x; vPhase = s.y; vColor = aColor; vObject = position;
        float beat = 1.0 + 0.045 * sin(uTime * 1.6 + s.y) + 0.16 * smoothstep(1.0, 1.6, s.x);
        // A slightly lumpy cell body instead of a perfect ball.
        float lump = 1.0 + 0.09 * sin(position.x * 5.0 + s.y) * sin(position.y * 6.0 - s.y) * sin(position.z * 5.0);
        vec4 mv = modelViewMatrix * vec4(n.xyz + position * n.w * beat * lump, 1.0);
        vNormal2 = normalMatrix * position; vView = -mv.xyz; vHaze = haze(-mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; uniform float uTime;
      varying vec3 vColor, vNormal2, vView, vObject; varying float vLevel, vHaze, vPhase;
      void main() {
        float facing = clamp(dot(normalize(vNormal2), normalize(vView)), 0.0, 1.0);
        float rim = pow(1.0 - facing, 1.8), nucleus = pow(facing, 16.0), inner = pow(facing, 3.5);
        float grain = 0.5 + 0.5 * sin(vObject.x * 9.0 + sin(vObject.y * 7.0 + uTime * 0.6 + vPhase) * 2.0 + vObject.z * 8.0);
        float beat = 0.85 + 0.15 * sin(uTime * 1.6 + vPhase);
        vec3 c = vColor * (0.05 + 0.20 * grain * inner + rim * 1.7) + mix(vColor, vec3(1.0), 0.72) * nucleus * 1.9 * beat * smoothstep(0.02, 0.5, vLevel);
        gl_FragColor = vec4(c * (0.09 + vLevel * 1.08) * vHaze, 1.0);
        ${output}
      }`,
  });
}

export function haloMaterial(uniforms: SharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms, ...glow,
    vertexShader: /* glsl */ `${shared}
      attribute float aNode; attribute vec3 aColor;
      varying vec3 vColor; varying vec2 vUv2; varying float vLevel;
      void main() {
        vec4 n = nodeAt(aNode); float level = nodeState(aNode).x;
        vec4 mv = modelViewMatrix * vec4(n.xyz, 1.0);
        vUv2 = position.xy; vColor = aColor; vLevel = level * haze(-mv.z);
        mv.xy += position.xy * n.w * (4.6 + 2.2 * smoothstep(0.55, 1.6, level));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; varying vec3 vColor; varying vec2 vUv2; varying float vLevel;
      void main() {
        float d = length(vUv2); if (d > 1.0) discard;
        float a = pow(max(1.0 - d, 0.0), 2.6) * 0.42 * vLevel;
        gl_FragColor = vec4(vColor * a, a);
        ${output}
      }`,
  });
}

/** Draws a camera-facing ribbon. The strip's x is how far along it is, its y is which side. */
const ribbon = /* glsl */ `
  vec4 widen(vec3 here, vec3 next, float half_) {
    vec4 p = modelViewMatrix * vec4(here, 1.0); vec4 q = modelViewMatrix * vec4(next, 1.0);
    vec3 side = cross(q.xyz - p.xyz, p.xyz);
    side /= max(length(side), 1e-5); // never divide by zero: one invalid pixel would spread through the bloom
    p.xyz += side * position.y * max(half_, -p.z * 0.0011);
    return p;
  }`;

export function connectionMaterial(uniforms: SharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms, ...glow, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `${shared}${ribbon}
      attribute vec4 aEdge; attribute vec3 aBend1, aBend2, aFrom, aTo;
      varying vec3 vColor; varying float vT, vSide, vLevel, vSeed, vLength;
      void main() {
        float level = edgeLevel(aEdge.x); float t = position.x;
        vec4 a = nodeAt(aEdge.y), b = nodeAt(aEdge.z);
        vec3 here = curve(a.xyz, b.xyz, aBend1, aBend2, t), next = curve(a.xyz, b.xyz, aBend1, aBend2, t + 0.02);
        float ends = 1.0 + 1.6 * pow(abs(t * 2.0 - 1.0), 6.0);
        vec4 p = widen(here, next, (0.022 + 0.026 * smoothstep(0.4, 1.6, level)) * ends);
        vColor = mix(aFrom, aTo, smoothstep(0.15, 0.85, t)); vT = t; vSide = position.y; vSeed = aEdge.w;
        vLength = distance(a.xyz, b.xyz); vLevel = level * haze(-p.z);
        gl_Position = level < 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; uniform float uTime;
      varying vec3 vColor; varying float vT, vSide, vLevel, vSeed, vLength;
      void main() {
        float soft = exp(-vSide * vSide * 3.2);
        // An electrical signal with a bright head and a fading tail.
        float head = fract(uTime * (0.10 + 0.12 * fract(vSeed * 7.3)) * 6.0 / (vLength + 3.0) + vSeed) * 1.5 - 0.25;
        float behind = (head - vT) * vLength;
        float signal = behind > 0.0 ? exp(-behind * 1.7) : exp(behind * 9.0);
        float a = soft * vLevel * (0.42 + 1.25 * signal * smoothstep(0.05, 0.4, vLevel));
        vec3 c = mix(vColor, vec3(1.0), signal * 0.45);
        gl_FragColor = vec4(c * a, a);
        ${output}
      }`,
  });
}

export function dendriteMaterial(uniforms: SharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms, ...glow, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `${shared}${ribbon}
      attribute vec2 aNode; attribute vec3 aDir, aBend, aColor;
      varying vec3 vColor; varying float vT, vSide, vLevel;
      vec3 along(vec4 n, float t) {
        vec3 wave = 0.12 * t * vec3(sin(uTime * 0.7 + aNode.y + t * 4.0), cos(uTime * 0.6 + aNode.y * 2.0 + t * 3.0), sin(uTime * 0.5 + aNode.y * 3.0));
        return n.xyz + n.w * (aDir * (0.8 + t * (1.2 + length(aBend) * 3.4)) + (aBend + wave) * t * t * 2.0);
      }
      void main() {
        vec4 n = nodeAt(aNode.x); float level = nodeState(aNode.x).x; float t = position.x;
        vec4 p = widen(along(n, t), along(n, t + 0.05), n.w * 0.2 * pow(max(1.0 - t, 0.0), 1.3));
        vColor = aColor; vT = t; vSide = position.y; vLevel = level * haze(-p.z);
        gl_Position = n.w < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; varying vec3 vColor; varying float vT, vSide, vLevel;
      void main() {
        float a = exp(-vSide * vSide * 2.4) * pow(max(1.0 - vT, 0.0), 1.1) * 0.95 * vLevel;
        gl_FragColor = vec4(vColor * a, a);
        ${output}
      }`,
  });
}

export function signalMaterial(uniforms: SharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms, ...glow,
    vertexShader: /* glsl */ `${shared}
      uniform float uPixel;
      attribute vec4 aEdge; attribute vec3 aBend1, aBend2, aColor; attribute float aSpeed;
      varying vec3 vColor; varying float vLevel;
      void main() {
        float level = edgeLevel(aEdge.x);
        vec3 a = nodeAt(aEdge.y).xyz, b = nodeAt(aEdge.z).xyz;
        float t = fract(uTime * aSpeed / (distance(a, b) + 2.0) + aEdge.w);
        vec4 mv = modelViewMatrix * vec4(curve(a, b, aBend1, aBend2, t), 1.0);
        vColor = aColor; vLevel = level * haze(-mv.z) * smoothstep(0.0, 0.1, t) * smoothstep(1.0, 0.9, t);
        gl_Position = level < 0.05 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
        gl_PointSize = clamp(uPixel * (0.09 + 0.07 * level) / -mv.z, 1.5, 22.0);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; varying vec3 vColor; varying float vLevel;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
        float a = pow(max(1.0 - d, 0.0), 2.0) * min(vLevel * 1.3, 1.5);
        gl_FragColor = vec4(mix(vColor, vec3(1.0), 0.5) * a, a);
        ${output}
      }`,
  });
}

/** The cortex: thousands of points, brightest where the surface turns away, so the inside stays readable. */
export function shellMaterial(uniforms: SharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms, ...glow,
    vertexShader: /* glsl */ `${shared}
      uniform float uPixel, uShell;
      attribute vec3 aNormal, aColor; attribute float aWeight;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position * (1.0 + 0.004 * sin(uTime * 0.8 + position.z * 0.4)), 1.0);
        float facing = dot(normalize(normalMatrix * aNormal), normalize(-mv.xyz));
        float rim = pow(max(1.0 - abs(facing), 0.0), 2.5), front = facing > 0.0 ? 1.0 : 0.35;
        // A slow wave of activity rolling from the back of the brain to the front.
        float wave = pow(max(0.5 + 0.5 * sin(position.z * 0.42 - uTime * 0.55 + position.y * 0.18), 0.0), 10.0);
        vAlpha = uShell * aWeight * front * (0.44 + 1.45 * rim + 0.7 * wave) * haze(-mv.z);
        vColor = aColor;
        gl_Position = uShell < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
        gl_PointSize = clamp(uPixel * 0.075 / -mv.z, 1.2, 10.0);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
        float a = (1.0 - d * d) * vAlpha;
        gl_FragColor = vec4(vColor * a, a);
        ${output}
      }`,
  });
}

/** Faint floating specks that give the empty space some depth. */
export function dustMaterial(uniforms: SharedUniforms) {
  return new THREE.ShaderMaterial({
    uniforms, ...glow,
    vertexShader: /* glsl */ `
      uniform float uTime, uPixel; attribute float aSeed; varying float vA;
      void main() {
        vec3 p = position + vec3(sin(uTime * 0.05 + aSeed * 9.0), cos(uTime * 0.04 + aSeed * 7.0), sin(uTime * 0.03 + aSeed)) * 1.2;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = 0.10 + 0.22 * pow(max(0.5 + 0.5 * sin(uTime * 0.7 + aSeed * 40.0), 0.0), 4.0);
        gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uPixel * 0.05 / -mv.z, 1.0, 5.0);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
        gl_FragColor = vec4(vec3(0.45, 0.6, 1.0) * vA * (1.0 - d), 1.0);
        ${output}
      }`,
  });
}
