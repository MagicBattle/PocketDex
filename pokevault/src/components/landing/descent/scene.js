import * as THREE from 'three'
import {
  ATLAS_COLS,
  ATLAS_ROWS,
  ATLAS_URLS,
  CARD_H,
  CARD_W,
  FLOOR_DROP,
  WORLD_TRAVEL,
  buildPopulation,
  clamp01,
  lerp,
} from './dive'

/* ===========================================================================
   The descent.

   Imperative and React free. One instanced mesh carries every card in the
   dive; the camera only ever moves on Y. Scroll never reaches this file raw:
   the host scrubs a single progress value and the loop eases toward it, so a
   flung scrollbar becomes a dive rather than a jump cut.
   =========================================================================== */

/* The source scans are 245 by 342, so there is nothing to gain above that. An
   8 by 8 grid of these is a 1664 by 2328 texture, which is the price of every
   card in the dive being a different card. */
const TILE_W = 208
const TILE_H = 291

/**
 * Reads a CSS custom property through the browser and returns linear RGB.
 *
 * The shader and the page must never disagree about what the accent is, so the
 * colours are taken from the same tokens the rest of the site uses rather than
 * being written out a second time as numbers in here.
 */
/** The raw computed colour string for a token, for canvas 2d work. */
function cssToken(varName) {
  const probe = document.createElement('span')
  probe.style.cssText = `color: var(${varName}); position:absolute; opacity:0; pointer-events:none`
  document.body.appendChild(probe)
  const value = getComputedStyle(probe).color
  probe.remove()
  return value
}

function tokenColor(varName) {
  const probe = document.createElement('span')
  probe.style.cssText = `color: var(${varName}); position:absolute; opacity:0; pointer-events:none`
  document.body.appendChild(probe)
  const parsed = getComputedStyle(probe).color.match(/[\d.]+/g)
  probe.remove()
  const c = new THREE.Color()
  if (parsed && parsed.length >= 3) {
    c.setRGB(+parsed[0] / 255, +parsed[1] / 255, +parsed[2] / 255, THREE.SRGBColorSpace)
  }
  return c
}

/* ------------------------------------------------------------ the atlas */

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

/**
 * Nine real scans in one texture, so every card in the dive is one draw call.
 * Each tile is painted with a card shaped fallback first: the image CDN does
 * fail sometimes, and a missing scan has to still read as a card.
 */
async function buildAtlas(urls, fallbackFrom, fallbackTo) {
  const canvas = document.createElement('canvas')
  canvas.width = ATLAS_COLS * TILE_W
  canvas.height = ATLAS_ROWS * TILE_H
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  for (let i = 0; i < ATLAS_COLS * ATLAS_ROWS; i++) {
    const x = (i % ATLAS_COLS) * TILE_W
    const y = Math.floor(i / ATLAS_COLS) * TILE_H
    const grad = ctx.createLinearGradient(x, y, x + TILE_W, y + TILE_H)
    grad.addColorStop(0, fallbackFrom)
    grad.addColorStop(1, fallbackTo)
    ctx.fillStyle = grad
    ctx.fillRect(x, y, TILE_W, TILE_H)
  }

  await Promise.all(
    urls.slice(0, ATLAS_COLS * ATLAS_ROWS).map((url, i) =>
      loadImage(url)
        .then((img) => {
          ctx.drawImage(img, (i % ATLAS_COLS) * TILE_W, Math.floor(i / ATLAS_COLS) * TILE_H, TILE_W, TILE_H)
        })
        .catch(() => {
          // The fallback tile is already painted.
        })
    )
  )

  return canvas
}

/* ------------------------------------------------------------ shaders */

const CARD_VERT = /* glsl */ `
attribute vec4 aUv;
attribute vec4 aFlags;
attribute float aSeed;

uniform float uTime;

varying vec2 vUv;
varying float vFoil;
varying float vEmissive;
varying float vDim;
varying float vFog;
varying vec3 vNormalW;
varying vec3 vViewW;

mat3 rotateY(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
}

void main() {
  vUv = aUv.xy + (uv * aUv.zw);
  vFoil = aFlags.x;
  vEmissive = aFlags.y;
  vDim = aFlags.z;

  float phase = aSeed * 6.2831853;

  // The one card that turns. Everything else only drifts.
  mat3 spin = rotateY(aFlags.w * uTime * 0.32);
  vec3 local = spin * position;

  vec4 instanced = instanceMatrix * vec4(local, 1.0);

  // The current. Slow, out of phase per card, and never large enough to make
  // the schools look like they are being blown around.
  float drift = 1.0 - aFlags.w;
  instanced.x += sin(uTime * 0.21 + phase) * 0.22 * drift;
  instanced.y += sin(uTime * 0.17 + phase * 1.7) * 0.14 * drift;
  instanced.z += cos(uTime * 0.13 + phase) * 0.1 * drift;

  vec4 world = modelMatrix * instanced;
  vec4 view = viewMatrix * world;

  vNormalW = normalize(mat3(modelMatrix) * (spin * mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0)));
  vViewW = normalize(cameraPosition - world.xyz);
  vFog = -view.z;

  gl_Position = projectionMatrix * view;
}
`

const CARD_FRAG = /* glsl */ `
precision highp float;

uniform sampler2D uAtlas;
uniform vec3 uAccent;
uniform vec3 uHolo;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uLight;

varying vec2 vUv;
varying float vFoil;
varying float vEmissive;
varying float vDim;
varying float vFog;
varying vec3 vNormalW;
varying vec3 vViewW;

void main() {
  vec4 tex = texture2D(uAtlas, vUv);
  vec3 art = tex.rgb;

  // The shallows are cheap and they should look it: desaturated and dimmed
  // rather than tinted, because a tint would be a second colour.
  float lum = dot(art, vec3(0.299, 0.587, 0.114));
  art = mix(art, vec3(lum), vDim * 0.55) * (1.0 - vDim * 0.42);

  // The foil. Cyan and magenta are the two tilts of one surface, so the sheen
  // walks between them with the angle you are holding the card at. This is the
  // only place on the page magenta is allowed to appear.
  float facing = clamp(abs(dot(normalize(vNormalW), normalize(vViewW))), 0.0, 1.0);
  float grazing = 1.0 - facing;
  float shift = smoothstep(0.04, 0.72, grazing);
  vec3 foil = mix(uAccent, uHolo, shift);
  art += foil * vFoil * (0.07 + 0.44 * shift);

  // Emissive cards are the only light in the water.
  art += uAccent * vEmissive * 0.14 * uLight;

  // Depth eats everything, which is what makes the abyss the abyss.
  float fogAmount = 1.0 - exp(-uFogDensity * uFogDensity * vFog * vFog);
  art = mix(art, uFogColor, clamp(fogAmount, 0.0, 1.0));

  gl_FragColor = vec4(art, 1.0);
}
`

const GLOW_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 instanced = instanceMatrix * vec4(position, 1.0);
  vec4 world = modelMatrix * instanced;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const GLOW_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uAccent;
uniform float uLight;
varying vec2 vUv;
void main() {
  // A soft additive disc standing in for a bloom pass. One extra draw call
  // instead of a full screen postprocessing chain.
  float d = length(vUv - 0.5) * 2.0;
  float a = pow(max(0.0, 1.0 - d), 4.0) * 0.8;
  gl_FragColor = vec4(uAccent * a * uLight, a);
}
`

const DUST_VERT = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uSpan;
uniform float uSize;
varying float vAlpha;

void main() {
  vec3 p = position;

  // Particulate rises, and wraps rather than being respawned, so the cloud is
  // one buffer that never needs touching again.
  p.y = mod(p.y + uTime * 0.85 + aSeed * uSpan, uSpan) - uSpan;
  p.x += sin(uTime * 0.3 + aSeed * 20.0) * 0.35;

  vec4 view = viewMatrix * modelMatrix * vec4(p, 1.0);
  float dist = -view.z;
  vAlpha = smoothstep(70.0, 6.0, dist) * 0.5;
  gl_PointSize = uSize / max(1.0, dist);
  gl_Position = projectionMatrix * view;
}
`

const DUST_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uAccent;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = (1.0 - d) * vAlpha;
  gl_FragColor = vec4(mix(vec3(0.55, 0.62, 0.64), uAccent, 0.35) * a, a);
}
`

/* -------------------------------------------------------------------------- */

/**
 * @returns a handle, or null if WebGL is unavailable, in which case the host
 *          keeps its poster up.
 */
export function createDescent(canvas, opts = {}) {
  const budget = opts.budget ?? 120

  let renderer
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'low-power',
    })
  } catch {
    return null
  }
  if (!renderer.getContext()) return null

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const accent = tokenColor('--color-accent')
  const holo = tokenColor('--color-holo')
  const ground = tokenColor('--color-bg')

  const scene = new THREE.Scene()
  scene.background = ground

  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400)
  camera.position.set(0, 0, 0)

  /* --- the cards ------------------------------------------------------- */

  const population = buildPopulation(budget)
  const count = population.length

  const geometry = new THREE.InstancedBufferGeometry()
  const plane = new THREE.PlaneGeometry(CARD_W, CARD_H)
  geometry.index = plane.index
  geometry.attributes.position = plane.attributes.position
  geometry.attributes.uv = plane.attributes.uv
  geometry.instanceCount = count

  const uvRect = new Float32Array(count * 4)
  const flags = new Float32Array(count * 4)
  const seeds = new Float32Array(count)
  const matrix = new THREE.Matrix4()
  const euler = new THREE.Euler()
  const quat = new THREE.Quaternion()
  const pos = new THREE.Vector3()
  const scl = new THREE.Vector3()

  const material = new THREE.ShaderMaterial({
    vertexShader: CARD_VERT,
    fragmentShader: CARD_FRAG,
    uniforms: {
      uAtlas: { value: null },
      uAccent: { value: new THREE.Vector3(accent.r, accent.g, accent.b) },
      uHolo: { value: new THREE.Vector3(holo.r, holo.g, holo.b) },
      uFogColor: { value: new THREE.Vector3(ground.r, ground.g, ground.b) },
      uFogDensity: { value: 0.031 },
      uTime: { value: 0 },
      uLight: { value: 1 },
    },
    side: THREE.DoubleSide,
  })

  const cards = new THREE.InstancedMesh(geometry, material, count)
  cards.frustumCulled = false

  const du = 1 / ATLAS_COLS
  const dv = 1 / ATLAS_ROWS
  population.forEach((item, i) => {
    pos.set(item.pos[0], item.pos[1], item.pos[2])
    euler.set(item.rot[0], item.rot[1], item.rot[2])
    quat.setFromEuler(euler)
    scl.set(item.scale, item.scale, item.scale)
    matrix.compose(pos, quat, scl)
    cards.setMatrixAt(i, matrix)

    uvRect[i * 4 + 0] = (item.tile % ATLAS_COLS) * du
    // Tiles are laid out top to bottom in the canvas and v runs bottom to top.
    uvRect[i * 4 + 1] = 1 - (Math.floor(item.tile / ATLAS_COLS) + 1) * dv
    uvRect[i * 4 + 2] = du
    uvRect[i * 4 + 3] = dv

    flags[i * 4 + 0] = item.foil
    flags[i * 4 + 1] = item.emissive
    flags[i * 4 + 2] = item.dim
    flags[i * 4 + 3] = item.spin
    seeds[i] = item.seed
  })
  cards.instanceMatrix.needsUpdate = true

  geometry.setAttribute('aUv', new THREE.InstancedBufferAttribute(uvRect, 4))
  geometry.setAttribute('aFlags', new THREE.InstancedBufferAttribute(flags, 4))
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1))
  scene.add(cards)

  /* --- the glow behind the emissive cards, standing in for a bloom pass -- */

  const lit = population
    .map((item, i) => ({ item, i }))
    .filter(({ item }) => item.emissive > 0.3)

  const glowGeo = new THREE.InstancedBufferGeometry()
  const glowPlane = new THREE.PlaneGeometry(1, 1)
  glowGeo.index = glowPlane.index
  glowGeo.attributes.position = glowPlane.attributes.position
  glowGeo.attributes.uv = glowPlane.attributes.uv
  glowGeo.instanceCount = lit.length

  const glowMat = new THREE.ShaderMaterial({
    vertexShader: GLOW_VERT,
    fragmentShader: GLOW_FRAG,
    uniforms: {
      uAccent: { value: new THREE.Vector3(accent.r, accent.g, accent.b) },
      uLight: { value: 1 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })

  const glow = new THREE.InstancedMesh(glowGeo, glowMat, Math.max(1, lit.length))
  glow.frustumCulled = false
  lit.forEach(({ item }, k) => {
    pos.set(item.pos[0], item.pos[1], item.pos[2] - 0.4)
    quat.identity()
    const size = item.scale * 4.0
    scl.set(size, size, 1)
    matrix.compose(pos, quat, scl)
    glow.setMatrixAt(k, matrix)
  })
  glow.instanceMatrix.needsUpdate = true
  if (lit.length) scene.add(glow)

  /* --- the particulate, one cloud for the whole dive -------------------- */

  const dustCount = Math.round(budget * 6)
  const dustPos = new Float32Array(dustCount * 3)
  const dustSeed = new Float32Array(dustCount)
  const span = WORLD_TRAVEL + 16
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3 + 0] = (Math.random() - 0.5) * 26
    dustPos[i * 3 + 1] = -Math.random() * span
    dustPos[i * 3 + 2] = -2 - Math.random() * 26
    dustSeed[i] = Math.random()
  }
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3))
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1))
  const dustMat = new THREE.ShaderMaterial({
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uSpan: { value: span },
      uSize: { value: 90 },
      uAccent: { value: new THREE.Vector3(accent.r, accent.g, accent.b) },
    },
    transparent: true,
    depthWrite: false,
  })
  const dust = new THREE.Points(dustGeo, dustMat)
  dust.frustumCulled = false
  scene.add(dust)

  /* --- the floor ------------------------------------------------------- */

  const floorMat = new THREE.MeshBasicMaterial({ color: ground, transparent: true, opacity: 0.9 })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 70), floorMat)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, -WORLD_TRAVEL + FLOOR_DROP - 0.05, -22)
  scene.add(floor)

  /* --- the loop -------------------------------------------------------- */

  const clock = new THREE.Clock()
  let raf = 0
  let running = false
  let disposed = false
  let eased = 0
  let ready = false

  const readProgress = opts.readProgress || (() => 0)

  function resize(width, height) {
    renderer.setSize(width, height, false)
    camera.aspect = width / Math.max(1, height)
    // A phone sees a narrow slice of the water, so it is given a wider lens
    // rather than a scene rebuilt at a second set of positions.
    camera.fov = camera.aspect < 1 ? 74 : 52
    camera.updateProjectionMatrix()
  }

  function frame(target) {
    const t = clock.getElapsedTime()
    material.uniforms.uTime.value = t
    dustMat.uniforms.uTime.value = t

    const p = clamp01(target)
    camera.position.y = -p * WORLD_TRAVEL

    // The floor is the only moment the camera looks anywhere but straight
    // ahead: it tips down so the grid recedes instead of standing up like a
    // wall. Position stays on Y throughout.
    const settle = clamp01((p - 0.86) / 0.14)
    camera.rotation.x = -0.42 * settle * settle

    // The abyss takes the light away and the floor gives it back.
    const dark = 1 - 0.55 * clamp01((p - 0.58) / 0.2) * (1 - clamp01((p - 0.84) / 0.16))
    material.uniforms.uLight.value = dark
    glowMat.uniforms.uLight.value = dark

    // Particulate thins in the abyss. Silence is the effect down there.
    dust.visible = p < 0.62 || p > 0.88
    dustMat.uniforms.uSize.value = lerp(90, 40, clamp01((p - 0.4) / 0.25))

    renderer.render(scene, camera)

    if (!ready) {
      ready = true
      opts.onReady?.()
    }
  }

  function loop() {
    if (!running || disposed) return
    const target = clamp01(readProgress())
    // Scroll never lands on the camera raw. The loop chases it, so a flung
    // scrollbar reads as a dive with weight rather than a cut.
    eased += (target - eased) * 0.09
    if (Math.abs(target - eased) < 0.0001) eased = target
    frame(eased)
    raf = requestAnimationFrame(loop)
  }

  // The fallback tile is drawn from the same tokens as everything else rather
  // than from two hex values written out a second time in here.
  buildAtlas(ATLAS_URLS, cssToken('--color-surface-active'), cssToken('--color-bg')).then((image) => {
    if (disposed) return
    const texture = new THREE.CanvasTexture(image)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.generateMipmaps = true
    texture.needsUpdate = true
    material.uniforms.uAtlas.value = texture
    material.needsUpdate = true
    handle.texture = texture
    // A still frame has already been painted when the loop is not running, and
    // would otherwise keep its untextured cards forever.
    if (!running) frame(eased)
  })

  const handle = {
    texture: null,
    start() {
      if (running || disposed) return
      running = true
      clock.getDelta()
      raf = requestAnimationFrame(loop)
    },
    stop() {
      running = false
      cancelAnimationFrame(raf)
    },
    renderStill(progress) {
      eased = clamp01(progress)
      frame(eased)
    },
    setViewport(width, height) {
      resize(width, height)
    },
    dispose() {
      disposed = true
      this.stop()
      geometry.dispose()
      plane.dispose()
      glowGeo.dispose()
      glowPlane.dispose()
      dustGeo.dispose()
      floor.geometry.dispose()
      material.dispose()
      glowMat.dispose()
      dustMat.dispose()
      floorMat.dispose()
      handle.texture?.dispose()
      renderer.dispose()
    },
    /** Projects a card's world position to viewport pixels, for the DOM labels. */
    project(index, out) {
      const item = population[index]
      if (!item) return false
      pos.set(item.pos[0], item.pos[1], item.pos[2])
      pos.project(camera)
      if (pos.z > 1) return false
      out.x = (pos.x * 0.5 + 0.5) * renderer.domElement.clientWidth
      out.y = (-pos.y * 0.5 + 0.5) * renderer.domElement.clientHeight
      return pos.x > -1.15 && pos.x < 1.15 && pos.y > -1.1 && pos.y < 1.1
    },
    population,
  }

  return handle
}
