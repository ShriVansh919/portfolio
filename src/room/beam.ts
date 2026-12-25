/** Sunlight you can see: the beam from the window, and the dust that floats in it. */
import * as THREE from 'three';
import { calm, type Engine } from './engine';
import { ADD, raw } from './flat';
import type { Mood } from './mood';
import { SUNLIGHT, sunlight } from './surface';

/** Brightens what is dark behind it and leaves what is already bright, the way light in the air does. */
const SOFT = { ...ADD, blendSrc: THREE.OneMinusDstColorFactor } as const;
const BACK = { uBack: { value: new THREE.Matrix4() } },
  FLOOR = 0.02,
  MOTES = 90;

/** A box as wide as the window, following the sun to the floor. Looking through it, we add up the light on the way. */
const beam = () =>
  raw(
    /* glsl */ `precision highp float;
      in vec3 position; uniform mat4 uBack, viewMatrix, projectionMatrix; out vec3 vAt;
      void main() { vec4 w = uBack * vec4(position.xy + .5, .16 + (position.z + .5) * .55, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    /* glsl */ `precision highp float;
      in vec3 vAt; uniform vec3 cameraPosition; uniform float uPower; out vec4 ink; ${SUNLIGHT}
      void main() {
        vec3 eye = cameraPosition, d = vAt - eye, o = (uSunView * vec4(eye, 1.)).xyz, r = (uSunView * vec4(vAt, 1.)).xyz - o;
        // Where the line of sight enters and leaves the beam, the floor and the window
        vec3 a = (vec3(0., 0., .16) - o) / r, b = (vec3(1., 1., .71) - o) / r, lo = min(a, b), hi = max(a, b);
        float from = max(max(lo.x, lo.y), max(lo.z, 0.)), to = min(min(hi.x, hi.y), hi.z);
        if (d.y < 0.) to = min(to, (${FLOOR} - eye.y) / d.y);
        if (d.x < 0.) to = min(to, (-5.18 - eye.x) / d.x);
        if (to <= from) discard;
        float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), sum = 0.;
        for (int i = 0; i < uSteps; i++) {
          vec3 q = o + r * mix(from, to, (float(i) + jitter) / float(uSteps));
          sum += textureLod(uSunMap, vec3(q.xy, q.z - .0007), 0.) * leaves(q.xy, 4.) * exp(-6. * max(q.z - .2, 0.));
        }
        ink = vec4(uSunTint * (sum / float(uSteps)) * min((to - from) * length(d), 4.) * uPower, 1.);
      }`,
    { ...sunlight, ...BACK, uPower: { value: 0.14 }, uSteps: { value: 14 } },
    { ...SOFT, side: THREE.FrontSide },
  );

const dust = () =>
  raw(
    /* glsl */ `precision highp float;
      in vec3 position; uniform mat4 uBack, viewMatrix, projectionMatrix; uniform float uSize; out float vLit; ${SUNLIGHT}
      void main() {
        float t = uTime * .35; vec3 s = position, q = vec3(s.xy + vec2(sin(t * .31 + s.z * 40.), cos(t * .23 + s.x * 40.)) * .05, .2 + fract(s.z + t * .006) * .34);
        vec4 w = uBack * vec4(q, 1.); w.y += .1 * sin(t * .5 + s.x * 60.);
        vec3 p = (uSunView * vec4(w.xyz, 1.)).xyz; vec4 v = viewMatrix * w;
        vLit = outside(p) || w.y < .05 || w.x < -5.1 ? 0. : textureLod(uSunMap, p - vec3(0., 0., .001), 0.) * (.35 + .65 * pow(.5 + .5 * sin(uTime * (.5 + s.x) + s.y * 50.), 2.));
        gl_Position = projectionMatrix * v; gl_PointSize = clamp(uSize * (.6 + fract(s.x * 91.)) / -v.z, 1.2, 9.);
      }`,
    /* glsl */ `precision highp float; in float vLit; uniform vec3 uSunTint; uniform float uPower; out vec4 ink;
      void main() { float d = length(gl_PointCoord - .5) * 2.; ink = vec4(uSunTint * vLit * uPower * smoothstep(1., .1, d), 1.); }`,
    { ...sunlight, ...BACK, uPower: { value: 0.3 }, uSize: { value: 40 } },
    SOFT,
  );

export class Beam {
  shaft = new THREE.Mesh(new THREE.BoxGeometry(), beam());
  motes: THREE.Points<THREE.BufferGeometry, THREE.RawShaderMaterial>;
  constructor() {
    const seeds = new Float32Array(MOTES * 3).map(() => Math.random()),
      g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    this.motes = new THREE.Points(g, dust());
    this.shaft.frustumCulled = this.motes.frustumCulled = false;
    this.shaft.renderOrder = 6;
    this.motes.renderOrder = 7;
  }
  follow(e: Engine, mood: Mood) {
    e.scene.add(this.shaft, this.motes);
    const seen = new THREE.Matrix4(),
      now = mood.sun.shadow.matrix;
    e.each(() => {
      // The sun's own view is made while drawing, so this runs one picture behind. Nobody sees that.
      if (!seen.equals(now)) {
        seen.copy(now);
        this.ready = true;
        BACK.uBack.value.copy(now).invert();
        this.shaft.material.side = now.determinant() > 0 ? THREE.FrontSide : THREE.BackSide;
      }
      const on = mood.sun.intensity > 0.05;
      this.shaft.visible = this.motes.visible = on && this.ready;
      this.motes.material.uniforms.uSize!.value = e.h * e.sharp * 0.05;
      this.motes.material.uniforms.uPower!.value = calm ? 0.2 : 0.3;
    });
  }
  private ready = false;
}
