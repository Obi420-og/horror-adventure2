// HD-2D presentation layer (WebGL). Purely visual: it reads the frame the
// Canvas2D renderer has drawn plus a light list, and never touches simulation
// state, physics or hitboxes.
//
// Pass 1 (low resolution): light accumulation. Point lights and torch cones
//   with real-time shadows, ray-marched through a tile occlusion texture.
// Pass 2 (full resolution): composite. Painterly HD ground textures (blended
//   organically between tile types, with animated water), the sprite layer on
//   top, lit by pass 1 with luminance-derived normal shading, then volumetric
//   fog, rain, bloom haze, colour grading, chromatic aberration at low sanity,
//   vignette, grain and flashes.
// Falls back (returns null) when WebGL is unavailable; the renderer then keeps
// its classic Canvas2D lighting.

export const MAX_LIGHTS = 32

export interface GlLight {
  x: number
  y: number
  r: number
  /** 0..1.5 */
  s: number
  color: [number, number, number]
  /** Torch cone: facing direction and cos(half angle). */
  cone?: { dx: number; dy: number; cos: number }
  shadows: boolean
}

export interface GlFrame {
  W: number
  H: number
  ox: number
  oy: number
  zoom: number
  time: number
  ambient: number
  ambientColor: [number, number, number]
  lights: GlLight[]
  sanity: number
  scare: number
  fog: number
  rain: number
  blood: number
  cold: number
  hidden: number
  hurt: number
  /** Screen position of the main light (for normal shading), in canvas px. */
  key: [number, number]
}

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

const HEAD = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`

const LIGHT_FRAG = `${HEAD}
uniform vec2 uScreen;
uniform vec2 uLightRes;
uniform vec2 uOffset;
uniform float uZoom;
uniform sampler2D uTiles;
uniform vec2 uMap;
uniform vec4 uLP[${MAX_LIGHTS}];
uniform vec4 uLC[${MAX_LIGHTS}];
uniform vec4 uLD[${MAX_LIGHTS}];
uniform int uN;
uniform float uAmbient;
uniform vec3 uAmbCol;
uniform float uSteps;

float occ(vec2 wp) {
  vec2 t = floor(wp / 16.0);
  if (t.x < 0.0 || t.y < 0.0 || t.x >= uMap.x || t.y >= uMap.y) return 1.0;
  return texture2D(uTiles, (t + 0.5) / uMap).g;
}

float shadow(vec2 p, vec2 l) {
  vec2 tp = floor(p / 16.0);
  vec2 tl = floor(l / 16.0);
  bool inside = occ(p) > 0.5;
  for (int k = 1; k < 28; k++) {
    if (float(k) >= uSteps) break;
    vec2 q = mix(p, l, float(k) / uSteps);
    vec2 tq = floor(q / 16.0);
    if (inside) {
      if (tq == tp) continue;
      inside = false;
    }
    if (tq == tl) continue;
    if (occ(q) > 0.5) return 0.0;
  }
  return 1.0;
}

void main() {
  vec2 sp = vec2(gl_FragCoord.x, uLightRes.y - gl_FragCoord.y) * (uScreen / uLightRes);
  vec2 wp = (sp - uOffset) / uZoom;
  vec3 acc = uAmbCol * uAmbient;
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uN) break;
    vec4 L = uLP[i];
    vec2 d = wp - L.xy;
    float dist = length(d);
    if (dist > L.z) continue;
    float a = 1.0 - dist / L.z;
    a = a * a * (3.0 - 2.0 * a) * L.w;
    vec4 D = uLD[i];
    if (uLC[i].a > 0.5) {
      float c = dot(d / max(dist, 0.001), D.xy);
      a *= smoothstep(D.z - 0.04, D.z + 0.1, c) + step(dist, 6.0);
    }
    if (a < 0.004) continue;
    if (D.w > 0.5) a *= shadow(wp, L.xy);
    acc += uLC[i].rgb * a;
  }
  gl_FragColor = vec4(acc, 1.0);
}`

const COMP_FRAG = `${HEAD}
varying vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uLight;
uniform sampler2D uTiles;
uniform sampler2D uAtlas;
uniform float uHasAtlas;
uniform vec2 uScreen;
uniform vec2 uOffset;
uniform vec2 uMap;
uniform float uZoom;
uniform float uTime;
uniform float uSanity;
uniform float uScare;
uniform float uFog;
uniform float uRain;
uniform float uBlood;
uniform float uCold;
uniform float uHidden;
uniform float uHurt;
uniform vec2 uKey;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(17.0, 9.0);
    a *= 0.5;
  }
  return v;
}

vec4 tileAt(vec2 t) {
  if (t.x < 0.0 || t.y < 0.0 || t.x >= uMap.x || t.y >= uMap.y) return vec4(0.0);
  return texture2D(uTiles, (t + 0.5) / uMap);
}

vec3 atlas(float idx, vec2 wp) {
  vec2 cell = vec2(mod(idx, 4.0), floor(idx / 4.0));
  vec2 uv = wp / 96.0;
  if (idx > 6.5) {
    // Water: slow swell distortion.
    uv += vec2(sin(wp.y * 0.09 + uTime * 0.9), cos(wp.x * 0.08 + uTime * 0.7)) * 0.025;
  }
  vec2 m = 1.0 - abs(mod(uv, 2.0) - 1.0);
  m = clamp(m, 0.004, 0.996);
  return texture2D(uAtlas, (cell + m) / vec2(4.0, 2.0)).rgb;
}

vec3 ground(vec2 wp, out float isWater) {
  vec2 tc = wp / 16.0 - 0.5;
  vec2 b = floor(tc);
  vec2 f = fract(tc);
  float n = noise(wp * 0.11) - 0.5;
  f = clamp(f + n * 0.55, 0.0, 1.0);
  f = smoothstep(0.25, 0.75, f);
  float c = tileAt(floor(wp / 16.0)).b * 255.0 - 1.0;
  float i00 = tileAt(b).b * 255.0 - 1.0;
  float i10 = tileAt(b + vec2(1.0, 0.0)).b * 255.0 - 1.0;
  float i01 = tileAt(b + vec2(0.0, 1.0)).b * 255.0 - 1.0;
  float i11 = tileAt(b + vec2(1.0, 1.0)).b * 255.0 - 1.0;
  if (i00 < 0.0) i00 = c;
  if (i10 < 0.0) i10 = c;
  if (i01 < 0.0) i01 = c;
  if (i11 < 0.0) i11 = c;
  vec3 g = mix(mix(atlas(i00, wp), atlas(i10, wp), f.x), mix(atlas(i01, wp), atlas(i11, wp), f.x), f.y);
  isWater = step(6.5, c);
  return g;
}

void main() {
  vec2 sp = vUv * uScreen;
  vec2 wp = (sp - uOffset) / uZoom;
  // Sprite layer (premultiplied). Chromatic split when the mind slips.
  float ca = max(0.0, 0.4 - uSanity) * 0.012 + uScare * 0.006;
  vec4 sc = texture2D(uScene, vUv);
  if (ca > 0.0) {
    sc.r = texture2D(uScene, vUv + vec2(ca, 0.0)).r;
    sc.b = texture2D(uScene, vUv - vec2(ca, 0.0)).b;
  }
  float isWater = 0.0;
  vec3 g = vec3(0.012, 0.014, 0.016);
  if (uHasAtlas > 0.5 && sc.a < 0.999) g = ground(wp, isWater);
  vec3 alb = sc.rgb + g * (1.0 - sc.a);

  vec2 lu = vec2(vUv.x, 1.0 - vUv.y);
  vec3 L = texture2D(uLight, lu).rgb;

  // Pseudo normal from luminance: things pop toward the main light.
  vec2 px = 1.5 / uScreen;
  float lx = dot(texture2D(uScene, vUv + vec2(px.x, 0.0)).rgb - texture2D(uScene, vUv - vec2(px.x, 0.0)).rgb, vec3(0.33));
  float ly = dot(texture2D(uScene, vUv + vec2(0.0, px.y)).rgb - texture2D(uScene, vUv - vec2(0.0, px.y)).rgb, vec3(0.33));
  vec2 toKey = normalize(uKey - sp + 0.001);
  float relief = 1.0 + clamp(dot(vec2(lx, ly), toKey) * 2.2, -0.35, 0.35);

  vec3 col = alb * L * 1.18 * relief;

  // Water: sheen where light falls on it, ripples in the rain.
  if (isWater > 0.5 && sc.a < 0.5) {
    float spark = pow(noise(wp * 0.6 + vec2(uTime * 1.3, -uTime)), 6.0);
    float ripple = uRain * pow(max(0.0, sin(length(fract(wp / 24.0 + vec2(hash(floor(wp / 24.0)))) - 0.5) * 40.0 - uTime * 8.0)), 8.0);
    col += L * (spark * 1.4 + ripple * 0.5) * vec3(0.7, 0.85, 1.0);
  }
  // Wet ground glints in the rain.
  col += uRain * L * pow(noise(wp * 0.9 + uTime * 0.2), 10.0) * 0.6 * (1.0 - sc.a);

  // Bloom haze around bright lights.
  vec3 halo = (texture2D(uLight, lu + vec2(0.012, 0.0)).rgb + texture2D(uLight, lu - vec2(0.012, 0.0)).rgb + texture2D(uLight, lu + vec2(0.0, 0.016)).rgb + texture2D(uLight, lu - vec2(0.0, 0.016)).rgb) * 0.25;
  col += max(halo - 0.55, 0.0) * 0.12;

  // Volumetric fog: drifting fbm lit by the light it passes through.
  float fn = fbm(wp * 0.011 + vec2(uTime * 0.025, uTime * 0.012));
  float fd = clamp(uFog * (0.35 + fn * 1.1), 0.0, 0.88);
  vec3 fogCol = vec3(0.045, 0.05, 0.058) + L * vec3(0.32, 0.31, 0.3);
  col = mix(col, fogCol, fd);

  // Rain streaks (screen space).
  if (uRain > 0.0) {
    vec2 r = vec2(sp.x * 0.25 + sp.y * 0.06, sp.y * 0.0055 + uTime * 4.5);
    float column = floor(r.x);
    float drop = fract(r.y + hash(vec2(column, 3.0)) * 50.0);
    float streak = smoothstep(0.93, 0.985, drop) * step(1.0 - uRain * 0.3, hash(vec2(column, floor(r.y + hash(vec2(column, 7.0)) * 50.0))));
    col += streak * vec3(0.22, 0.25, 0.3) * (0.35 + dot(L, vec3(0.3)));
    col *= 1.0 - uRain * 0.12;
  }

  // Grade: cold shadows, warm highlights (Signalis / Darkwood palette).
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(lum), 0.18);
  col += vec3(-0.004, 0.003, 0.012) * (1.0 - lum) + vec3(0.03, 0.012, -0.01) * lum;
  col = mix(col, col * vec3(1.15, 0.55, 0.5), uBlood * 0.6);
  col = mix(col, col * vec3(0.85, 0.95, 1.2), uCold * 0.5);
  col += vec3(0.25, 0.0, 0.0) * uHurt * (0.6 + 0.4 * sin(uTime * 5.0));

  // Vignette: tightens with low sanity, jumpscares and hiding.
  vec2 q = vUv - 0.5;
  float vr = length(q * vec2(uScreen.x / uScreen.y, 1.0));
  float tight = 0.62 - (1.0 - uSanity) * 0.2 - uScare * 0.18 - uHidden * 0.22;
  float vig = smoothstep(tight + 0.45, tight - 0.05, vr);
  vec3 vigTint = mix(vec3(0.0), vec3(0.16, 0.0, 0.04), clamp((0.4 - uSanity) * 2.5, 0.0, 1.0) + uScare);
  col = mix(vigTint, col, vig);

  // Film grain.
  float gr = hash(sp + fract(uTime * 13.7) * 100.0) - 0.5;
  col += gr * (0.035 + (1.0 - uSanity) * 0.05);

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader error')
  return s
}

function program(gl: WebGLRenderingContext, frag: string) {
  const p = gl.createProgram()!
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT))
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, frag))
  gl.bindAttribLocation(p, 0, 'aPos')
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link error')
  const u = new Map<string, WebGLUniformLocation | null>()
  return { p, u: (name: string) => (u.has(name) ? u.get(name)! : (u.set(name, gl.getUniformLocation(p, name)), u.get(name)!)) }
}

export class GlPost {
  readonly canvas: HTMLCanvasElement
  private gl: WebGLRenderingContext
  private lightProg: ReturnType<typeof program>
  private compProg: ReturnType<typeof program>
  private sceneTex: WebGLTexture
  private tilesTex: WebGLTexture
  private atlasTex: WebGLTexture
  private lightTex: WebGLTexture
  private fbo: WebGLFramebuffer
  private lightW = 0
  private lightH = 0
  private hasAtlas = false
  private mapW = 1
  private mapH = 1
  /** Light buffer scale (1/n of the screen); raised automatically if frames get slow. */
  lightDiv = 3
  shadowSteps = 24
  private lp = new Float32Array(MAX_LIGHTS * 4)
  private lc = new Float32Array(MAX_LIGHTS * 4)
  private ld = new Float32Array(MAX_LIGHTS * 4)

  static create(): GlPost | null {
    try {
      const c = document.createElement('canvas')
      const gl = c.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' })
      if (!gl) return null
      return new GlPost(c, gl)
    } catch (err) {
      console.warn('[hollow] WebGL renderer unavailable, using classic lighting.', err)
      return null
    }
  }

  private constructor(canvas: HTMLCanvasElement, gl: WebGLRenderingContext) {
    this.canvas = canvas
    this.gl = gl
    this.lightProg = program(gl, LIGHT_FRAG)
    this.compProg = program(gl, COMP_FRAG)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const tex = (filter: number) => {
      const t = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]))
      return t
    }
    this.sceneTex = tex(gl.NEAREST)
    this.tilesTex = tex(gl.NEAREST)
    this.atlasTex = tex(gl.LINEAR)
    this.lightTex = tex(gl.LINEAR)
    this.fbo = gl.createFramebuffer()!
  }

  dispose() {
    this.canvas.remove()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  get lost() {
    return this.gl.isContextLost()
  }

  resize(W: number, H: number) {
    this.canvas.width = W
    this.canvas.height = H
    this.allocLight(W, H)
  }

  private allocLight(W: number, H: number) {
    const gl = this.gl
    this.lightW = Math.max(1, Math.ceil(W / this.lightDiv))
    this.lightH = Math.max(1, Math.ceil(H / this.lightDiv))
    gl.bindTexture(gl.TEXTURE_2D, this.lightTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.lightW, this.lightH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.lightTex, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  /** Lower the cost when frames run long (called by the renderer's frame governor). */
  degrade() {
    if (this.lightDiv < 5) {
      this.lightDiv++
      this.allocLight(this.canvas.width, this.canvas.height)
    } else if (this.shadowSteps > 12) this.shadowSteps -= 6
  }

  /** Tile data for the whole map: R type, G occluder, B HD ground index + 1. */
  setTiles(data: Uint8Array, w: number, h: number) {
    const gl = this.gl
    this.mapW = w
    this.mapH = h
    gl.bindTexture(gl.TEXTURE_2D, this.tilesTex)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
  }

  setAtlas(img: TexImageSource) {
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, this.atlasTex)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
    this.hasAtlas = true
  }

  get atlasReady() {
    return this.hasAtlas
  }

  render(scene: HTMLCanvasElement, f: GlFrame) {
    const gl = this.gl
    if (gl.isContextLost()) return
    // Upload the sprite layer.
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene)

    // Pass 1: lights.
    const n = Math.min(MAX_LIGHTS, f.lights.length)
    for (let i = 0; i < n; i++) {
      const l = f.lights[i]
      this.lp.set([l.x, l.y, l.r, l.s], i * 4)
      this.lc.set([l.color[0], l.color[1], l.color[2], l.cone ? 1 : 0], i * 4)
      this.ld.set([l.cone?.dx ?? 0, l.cone?.dy ?? 0, l.cone?.cos ?? 0, l.shadows ? 1 : 0], i * 4)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo)
    gl.viewport(0, 0, this.lightW, this.lightH)
    const L = this.lightProg
    gl.useProgram(L.p)
    gl.uniform2f(L.u('uScreen'), f.W, f.H)
    gl.uniform2f(L.u('uLightRes'), this.lightW, this.lightH)
    gl.uniform2f(L.u('uOffset'), f.ox, f.oy)
    gl.uniform1f(L.u('uZoom'), f.zoom)
    gl.uniform2f(L.u('uMap'), this.mapW, this.mapH)
    gl.uniform4fv(L.u('uLP'), this.lp)
    gl.uniform4fv(L.u('uLC'), this.lc)
    gl.uniform4fv(L.u('uLD'), this.ld)
    gl.uniform1i(L.u('uN'), n)
    gl.uniform1f(L.u('uAmbient'), f.ambient)
    gl.uniform3f(L.u('uAmbCol'), f.ambientColor[0], f.ambientColor[1], f.ambientColor[2])
    gl.uniform1f(L.u('uSteps'), this.shadowSteps)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.tilesTex)
    gl.uniform1i(L.u('uTiles'), 0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    // Pass 2: composite.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, f.W, f.H)
    const C = this.compProg
    gl.useProgram(C.p)
    const bind = (unit: number, t: WebGLTexture, name: string) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.uniform1i(C.u(name), unit)
    }
    bind(0, this.sceneTex, 'uScene')
    bind(1, this.lightTex, 'uLight')
    bind(2, this.tilesTex, 'uTiles')
    bind(3, this.atlasTex, 'uAtlas')
    gl.uniform1f(C.u('uHasAtlas'), this.hasAtlas ? 1 : 0)
    gl.uniform2f(C.u('uScreen'), f.W, f.H)
    gl.uniform2f(C.u('uOffset'), f.ox, f.oy)
    gl.uniform2f(C.u('uMap'), this.mapW, this.mapH)
    gl.uniform1f(C.u('uZoom'), f.zoom)
    gl.uniform1f(C.u('uTime'), f.time)
    gl.uniform1f(C.u('uSanity'), f.sanity)
    gl.uniform1f(C.u('uScare'), f.scare)
    gl.uniform1f(C.u('uFog'), f.fog)
    gl.uniform1f(C.u('uRain'), f.rain)
    gl.uniform1f(C.u('uBlood'), f.blood)
    gl.uniform1f(C.u('uCold'), f.cold)
    gl.uniform1f(C.u('uHidden'), f.hidden)
    gl.uniform1f(C.u('uHurt'), f.hurt)
    gl.uniform2f(C.u('uKey'), f.key[0], f.key[1])
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.activeTexture(gl.TEXTURE0)
  }
}
