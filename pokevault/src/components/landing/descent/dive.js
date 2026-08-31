/* ===========================================================================
   The dive, as numbers.

   One scroll value drives everything: how deep the camera is, which band it is
   in, and what the instrument on the left reads. Pure functions only, no DOM
   and no three, so the canvas and the depth rail can never disagree about
   where the visitor is.
   =========================================================================== */

/** What the instrument reads at the bottom. A display scale, not a world one. */
export const MAX_DEPTH = 260

/**
 * How far the camera actually travels, in scene units.
 *
 * Deliberately not the same number as the depth readout. A card is about 1.4
 * units tall and the lens sees roughly 4 units of height at the distance these
 * drift past, so a card is only on screen across about five units of travel. At
 * a world travel of 260 the whole dive would flick past in a few frames with
 * nothing ever legible. Metres are what the visitor is told; units are what the
 * camera does.
 */
export const WORLD_TRAVEL = 40

/* Every card image used in the dive, in atlas order. Nine tiles, one texture.
   Names and rarities are the real ones, checked against the PokeTCG API. */
export const CARDS = [
  { id: 'base1-4', name: 'Charizard', set: 'Base Set', rarity: 'Rare Holo', price: 412.0 },
  { id: 'base1-46', name: 'Charmander', set: 'Base Set', rarity: 'Common', price: 5.4 },
  { id: 'base1-63', name: 'Squirtle', set: 'Base Set', rarity: 'Common', price: 4.85 },
  { id: 'base1-56', name: 'Onix', set: 'Base Set', rarity: 'Common', price: 3.2 },
  { id: 'base1-58', name: 'Pikachu', set: 'Base Set', rarity: 'Common', price: 24.8 },
  { id: 'base1-2', name: 'Blastoise', set: 'Base Set', rarity: 'Rare Holo', price: 189.5 },
  { id: 'base4-4', name: 'Charizard', set: 'Base Set 2', rarity: 'Rare Holo', price: 118.0 },
  { id: 'sv3pt5-199', name: 'Charizard ex', set: '151', rarity: 'Special Illustration', price: 328.9 },
  { id: 'sm115-68', name: 'Jessie and James', set: 'Hidden Fates', rarity: 'Rare Ultra', price: 34.6 },
]

/* The texture is uploaded to the GPU and read back per pixel, so it is fetched
   with CORS. The plain <img> tags further down the page are not, and one URL
   requested both ways collides on a single cache entry, so the texture keeps
   its own. */
export const ATLAS_URLS = CARDS.map((c) => {
  const cut = c.id.lastIndexOf('-')
  return `https://images.pokemontcg.io/${c.id.slice(0, cut)}/${c.id.slice(cut + 1)}.png?tex=1`
})

/* Which tiles belong to which band. Band two is dimmed and desaturated in the
   shader on top of being genuinely cheap cards, so the shallows read as the
   shallows. */
export const BAND_TILES = {
  surface: [0],
  shallows: [1, 2, 3, 4],
  holo: [5, 6, 7],
  abyss: [8],
  floor: [0, 1, 2, 3, 4, 5, 6, 7, 8],
}

/**
 * The five bands, in scroll order.
 *
 * `value` is what the instrument reads when the visitor reaches the bottom of
 * that band. It is an illustrative dive readout, not a claim about anyone's
 * collection, which is why the rail labels it as an estimate at depth.
 */
export const BANDS = [
  { key: 'surface', name: 'Surface', from: 0.0, to: 0.1, value: 0 },
  { key: 'shallows', name: 'The shallows', from: 0.1, to: 0.34, value: 38 },
  { key: 'holo', name: 'The holo band', from: 0.34, to: 0.58, value: 1240 },
  { key: 'abyss', name: 'The abyss', from: 0.58, to: 0.82, value: 4870 },
  { key: 'floor', name: 'Vault floor', from: 0.82, to: 1.0, value: 7318 },
]

export function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x
}

export function clamp01(x) {
  return clamp(x, 0, 1)
}

export function lerp(a, b, t) {
  return a + (b - a) * t
}

export function smoothstep(t) {
  const x = clamp01(t)
  return x * x * (3 - 2 * x)
}

/** Metres below the surface at this scroll position. */
export function depthAt(progress) {
  return clamp01(progress) * MAX_DEPTH
}

/** The band the visitor is currently inside. */
export function bandAt(progress) {
  const p = clamp01(progress)
  for (let i = BANDS.length - 1; i >= 0; i--) {
    if (p >= BANDS[i].from) return BANDS[i]
  }
  return BANDS[0]
}

/**
 * What the instrument reads at this depth.
 *
 * Interpolated inside the band rather than stepped at its edge, so the number
 * climbs with the scroll instead of jumping when a band changes.
 */
export function valueAt(progress) {
  const p = clamp01(progress)
  let prev = 0
  for (const band of BANDS) {
    if (p <= band.to) {
      const t = smoothstep((p - band.from) / Math.max(1e-6, band.to - band.from))
      return lerp(prev, band.value, t)
    }
    prev = band.value
  }
  return BANDS[BANDS.length - 1].value
}

/* ------------------------------------------------------------ the population */

/** Deterministic noise. The dive must look identical on every visit. */
function hash01(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

const CARD_W = 1
const CARD_H = 1.4

/** How far below the camera's final position the floor plane sits. */
export const FLOOR_DROP = -1.6

/**
 * Where every card in the dive sits.
 *
 * Built once on the CPU and uploaded as instance attributes. The shader adds
 * drift and spin on top, so nothing here is ever recomputed while scrolling.
 *
 * @param budget total instances allowed, which is the only thing that changes
 *               between a desktop and a phone
 */
export function buildPopulation(budget = 120) {
  const scale = clamp(budget / 120, 0, 1)
  const counts = {
    shallows: Math.max(8, Math.round(56 * scale)),
    holo: Math.max(4, Math.round(16 * scale)),
    floor: Math.max(9, Math.round(46 * scale)),
  }

  // Each band owns the slice of world travel its scroll range maps to.
  const yAt = (p) => -p * WORLD_TRAVEL
  const out = []

  // Band one. One card, hanging just under the viewer, face up and lit. It sits
  // barely below the lens axis so it is on screen for the whole surface band.
  out.push({
    tile: BAND_TILES.surface[0],
    pos: [0.15, yAt(0.032), -4.2],
    rot: [0, 0, 0.07],
    scale: 1.75,
    foil: 1,
    emissive: 0.35,
    dim: 0,
    spin: 0,
    seed: 0.13,
    band: 'surface',
    card: 0,
  })

  // Band two. Loose schools of commons, dim and a little desaturated.
  for (let i = 0; i < counts.shallows; i++) {
    const s = hash01(i * 2.7)
    const school = Math.floor(i / 7)
    const tile = BAND_TILES.shallows[i % BAND_TILES.shallows.length]
    const t = i / Math.max(1, counts.shallows - 1)
    out.push({
      tile,
      pos: [
        (hash01(i * 5.1) - 0.5) * 13 + Math.sin(school * 1.9) * 1.8,
        yAt(lerp(0.115, 0.335, t)) + (hash01(i * 3.3) - 0.5) * 1.1,
        -4 - hash01(i * 7.7) * 15,
      ],
      rot: [(hash01(i * 9.4) - 0.5) * 0.5, (hash01(i * 4.2) - 0.5) * 1.1, (s - 0.5) * 0.9],
      scale: 0.78 + s * 0.34,
      foil: 0.12,
      emissive: 0,
      dim: 0.62 + hash01(i * 6.6) * 0.22,
      spin: 0,
      seed: s,
      band: 'shallows',
      card: tile,
    })
  }

  // Band three. Fewer, bigger, foil alive, each one worth stopping for.
  for (let i = 0; i < counts.holo; i++) {
    const s = hash01(100 + i * 3.9)
    const tile = BAND_TILES.holo[i % BAND_TILES.holo.length]
    const t = i / Math.max(1, counts.holo - 1)
    out.push({
      tile,
      pos: [
        (i % 2 === 0 ? -1 : 1) * (1.9 + hash01(200 + i) * 2.3),
        yAt(lerp(0.355, 0.565, t)),
        -4.5 - hash01(300 + i) * 6,
      ],
      rot: [(s - 0.5) * 0.3, (hash01(400 + i) - 0.5) * 0.8, (hash01(500 + i) - 0.5) * 0.4],
      scale: 1.35 + s * 0.5,
      foil: 1,
      emissive: 0.55 + s * 0.3,
      dim: 0,
      spin: 0,
      seed: s,
      band: 'holo',
      card: tile,
    })
  }

  // Band four. One secret rare, turning, the only light down here.
  out.push({
    tile: BAND_TILES.abyss[0],
    pos: [0, yAt(0.745), -6],
    rot: [0, 0, 0],
    scale: 3.1,
    foil: 1,
    emissive: 1,
    dim: 0,
    spin: 1,
    seed: 0.61,
    band: 'abyss',
    card: BAND_TILES.abyss[0],
  })

  // Band five. The floor: everything dived past, laid out flat and lit, running
  // away from the camera into the fog.
  const cols = Math.max(3, Math.round(Math.sqrt(counts.floor * 1.8)))
  const floorY = yAt(1) + FLOOR_DROP
  for (let i = 0; i < counts.floor; i++) {
    const col = i % cols
    const row = Math.floor(i / cols)
    const tile = BAND_TILES.floor[i % BAND_TILES.floor.length]
    out.push({
      tile,
      // Laid face up on the floor plane, which is why they carry a quarter turn
      // on x that nothing else in the dive has.
      pos: [
        (col - (cols - 1) / 2) * (CARD_W + 0.3),
        floorY,
        -4.6 - row * (CARD_H + 0.4),
      ],
      rot: [-Math.PI / 2, 0, 0],
      scale: 1,
      foil: 0.55,
      emissive: 0.52,
      dim: 0.06,
      spin: 0,
      seed: hash01(700 + i),
      band: 'floor',
      card: tile,
    })
  }

  return out
}

export { CARD_W, CARD_H }
