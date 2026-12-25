/** Everything that needs no light of its own: screens, bulbs, soft glows, hearts that float up. One small program draws all of it. */
import * as THREE from 'three';

/** The last step for every colour in the room: how bright ones settle, then the curve that screens expect. They fade to a warm white, or clay in the sun would turn pink. */
export const SCREEN = /* glsl */ `
vec3 settle(vec3 c) {
  c *= 1.2; float low = min(c.r, min(c.g, c.b)); c -= low < .08 ? .4 * low - 2.5 * low * low : .016;
  float top = max(c.r, max(c.g, c.b)); if (top < .76) return c;
  float to = 1. - .0576 / (top - .52); c *= to / top; return mix(c, to * vec3(1., .88, .62), 1. - 1. / (.15 * (top - to) + 1.));
}
vec3 screen(vec3 c) { return mix(1.055 * pow(max(c, 0.), vec3(.41666)) - .055, c * 12.92, lessThan(c, vec3(.0031308))); }`;
/** Cheap randomness, and soft noise made of it. */
export const NOISE = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }`;

/** Shader code of our own, with nothing added to it. All materials with the same code share one program. */
export const raw = (
  vertex: string,
  fragment: string,
  uniforms: Record<string, THREE.IUniform>,
  more: THREE.ShaderMaterialParameters = {},
) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms, ...more });

/** Adds light without touching the see-through part of the page behind the room. */
export const ADD = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
} as const;

const VERTEX = /* glsl */ `
precision highp float;
in vec3 position; in vec2 uv; in vec4 color; in mat4 instanceMatrix;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec4 uHas; uniform float uCells, uTime;
out vec2 vUv; out vec4 vTint;
void main() {
  vUv = uv; vTint = uHas.y > 1.5 ? vec4(color.rgb * color.rgb, 1.) : uHas.y > .5 ? color : vec4(1.);
  if (uHas.w > .5) {
    // Always turned to you. Each one says: how wide and high, which way up, how strong. Then which picture, how much it twinkles, how far forward.
    vec4 a = instanceMatrix[0], b = instanceMatrix[1], p = viewMatrix * modelMatrix * vec4(instanceMatrix[3].xyz, 1.);
    float s = sin(a.z), c = cos(a.z); vec2 q = position.xy * a.xy;
    p.xyz += normalize(-p.xyz) * b.z; p.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c);
    vUv.x = (uv.x + b.x) / uCells; vTint.a = a.w * (1. - b.y + b.y * sin(uTime * 1.1 + float(gl_InstanceID) * 2.4));
    gl_Position = projectionMatrix * p;
  } else gl_Position = projectionMatrix * viewMatrix * modelMatrix * (uHas.z > .5 ? instanceMatrix * vec4(position, 1.) : vec4(position, 1.));
}`;
const FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vUv; in vec4 vTint; uniform sampler2D uMap; uniform vec4 uHas; uniform vec3 uColour; uniform float uAlpha, uKind, uTime, uSettle;
out vec4 ink;
${SCREEN}${NOISE}
void main() {
  vec4 c = vTint * vec4(uColour, uAlpha);
  if (uHas.x > .5) c *= texture(uMap, vUv);
  if (uKind > 1.5) { // Steam
    vec2 p = vUv; p.x += (noise(vec2(p.y * 2.4 - uTime * .4, 1.)) - .5) * .5 * p.y;
    float w = noise(vec2(p.x * 6., p.y * 2.6 - uTime * .6)) * noise(vec2(p.x * 3. + 7., p.y * 3.4 - uTime * .4));
    c.a *= smoothstep(.16, .62, w) * smoothstep(.5, .12, abs(p.x - .5)) * smoothstep(0., .16, p.y) * smoothstep(1., .35, p.y);
  } else if (uKind > .5) { // A soft round glow. It is light on top of a finished picture, so it skips the curve.
    float d = length(vUv - .5) * 2.; ink = vec4(c.rgb * c.a * exp(-d * d * 5.5) * (1. - smoothstep(.7, 1., d)), 1.); return;
  }
  ink = vec4(screen(uSettle > .5 ? settle(c.rgb) : c.rgb), c.a);
}`;

export interface FlatLook {
  map?: THREE.Texture;
  color?: THREE.ColorRepresentation;
  alpha?: number;
  /** Lets what is behind show through. */ glass?: boolean;
  /** Adds light on top. */ add?: boolean;
  /** Its own colours, point by point. 'model' for things from the model, which keeps square roots. */ own?: boolean | 'model';
  /** Drawn many times at once, or many times and always facing you. */ many?: boolean | 'facing';
  kind?: 'glow' | 'steam';
  /** Pictures side by side in the map. */ cells?: number;
  /** False keeps colours exactly as they are, for screens. */ settle?: boolean;
  side?: THREE.Side;
  /** Lies flat on something. */ lies?: boolean;
}
const NOTHING = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
NOTHING.needsUpdate = true;
export const clock = { value: 0 };

export class Flat extends THREE.RawShaderMaterial {
  constructor(l: FlatLook = {}) {
    super({
      glslVersion: THREE.GLSL3,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: l.side ?? THREE.FrontSide,
      uniforms: {
        uMap: { value: l.map ?? NOTHING },
        uHas: { value: new THREE.Vector4(+!!l.map, l.own === 'model' ? 2 : +!!l.own, +(l.many === true), +(l.many === 'facing')) },
        uColour: { value: new THREE.Color(l.color ?? '#fff') },
        uAlpha: { value: l.alpha ?? 1 },
        uKind: { value: l.kind === 'steam' ? 2 : l.kind ? 1 : 0 },
        uSettle: { value: +(l.settle ?? true) },
        uCells: { value: l.cells ?? 1 },
        uTime: clock,
      },
      ...(l.add ? ADD : l.glass ? { transparent: true, depthWrite: false } : {}),
      ...(l.lies ? { polygonOffset: true, polygonOffsetFactor: -2 } : {}),
    });
  }
  get color() {
    return this.uniforms.uColour!.value as THREE.Color;
  }
  get alpha() {
    return this.uniforms.uAlpha!.value as number;
  }
  set alpha(a: number) {
    this.uniforms.uAlpha!.value = a;
  }
}

/** Soft or printed things that always face you: halos, steam, hearts. All drawn at once. */
export class Facing extends THREE.InstancedMesh<THREE.PlaneGeometry, Flat> {
  constructor(most: number, look: FlatLook) {
    super(PLANE, new Flat({ ...look, many: 'facing' }), most);
    this.frustumCulled = false;
  }
  put(i: number, at: THREE.Vector3, wide: number, high = wide, { turn = 0, alpha = 1, cell = 0, twinkle = 0, forward = 0 } = {}) {
    this.instanceMatrix.array.set([wide, high, turn, alpha, cell, twinkle, forward, 0, 0, 0, 0, 0, at.x, at.y, at.z, 1], i * 16);
    this.instanceMatrix.needsUpdate = true;
  }
}
const PLANE = new THREE.PlaneGeometry();
