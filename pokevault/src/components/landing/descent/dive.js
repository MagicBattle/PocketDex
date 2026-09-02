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

/* The 64 cards in the dive. Every one is used exactly once, and every image
   URL was checked against the CDN before it was written here.

   Mostly modern chase cards, because a wall of 1999 holos all looks the same:
   Prismatic Evolutions and 151 carry the scene, with Base Set, the tag team
   era and a few odd sets as contrast. Names, sets and rarities come from the
   PokeTCG API. The card alone in the abyss is Base Set Charizard. */
export const CARDS = [
  { id: 'sv8pt5-161', name: "Umbreon ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'base1-91', name: "Bill", set: "Base", rarity: "Common" },
  { id: 'sv3pt5-79', name: "Slowpoke", set: "151", rarity: "Common" },
  { id: 'sv8pt5-123', name: "Professor's Research", set: "Prismatic Evolutions", rarity: "Common" },
  { id: 'sv3pt5-23', name: "Ekans", set: "151", rarity: "Common" },
  { id: 'sv3pt5-27', name: "Sandshrew", set: "151", rarity: "Common" },
  { id: 'sv3pt5-125', name: "Electabuzz", set: "151", rarity: "Common" },
  { id: 'base1-68', name: "Vulpix", set: "Base", rarity: "Common" },
  { id: 'sv3pt5-56', name: "Mankey", set: "151", rarity: "Common" },
  { id: 'sv3pt5-154', name: "Antique Old Amber", set: "151", rarity: "Common" },
  { id: 'sv3pt5-114', name: "Tangela", set: "151", rarity: "Common" },
  { id: 'sv8pt5-88', name: "Furfrou", set: "Prismatic Evolutions", rarity: "Common" },
  { id: 'sv3pt5-14', name: "Kakuna", set: "151", rarity: "Common" },
  { id: 'base1-59', name: "Poliwag", set: "Base", rarity: "Common" },
  { id: 'sv3pt5-96', name: "Drowzee", set: "151", rarity: "Common" },
  { id: 'sv3pt5-90', name: "Shellder", set: "151", rarity: "Common" },
  { id: 'sv3pt5-83', name: "Farfetch'd", set: "151", rarity: "Common" },
  { id: 'sv3pt5-74', name: "Geodude", set: "151", rarity: "Common" },
  { id: 'sv3pt5-133', name: "Eevee", set: "151", rarity: "Common" },
  { id: 'sv3pt5-37', name: "Vulpix", set: "151", rarity: "Common" },
  { id: 'sv8pt5-77', name: "Hoothoot", set: "Prismatic Evolutions", rarity: "Common" },
  { id: 'base1-44', name: "Bulbasaur", set: "Base", rarity: "Common" },
  { id: 'sv8pt5-99', name: "Black Belt's Training", set: "Prismatic Evolutions", rarity: "Common" },
  { id: 'sv8pt5-36', name: "Dusclops", set: "Prismatic Evolutions", rarity: "Common" },
  { id: 'sv3pt5-100', name: "Voltorb", set: "151", rarity: "Common" },
  { id: 'sv8pt5-111', name: "Haban Berry", set: "Prismatic Evolutions", rarity: "Common" },
  { id: 'sv8pt5-62', name: "Houndour", set: "Prismatic Evolutions", rarity: "Common" },
  { id: 'sv3pt5-199', name: "Charizard ex", set: "151", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-155', name: "Espeon ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-156', name: "Sylveon ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-179', name: "Pikachu ex", set: "Prismatic Evolutions", rarity: "Hyper Rare" },
  { id: 'sm9-186', name: "Gengar & Mimikyu-GX", set: "Team Up", rarity: "Rare Rainbow" },
  { id: 'sm115-69', name: "Moltres & Zapdos & Articuno-GX", set: "Hidden Fates", rarity: "Rare Rainbow" },
  { id: 'sm12-143a', name: "Togepi & Cleffa & Igglybuff-GX", set: "Cosmic Eclipse", rarity: "Rare Ultra" },
  { id: 'sm9-159', name: "Celebi & Venusaur-GX", set: "Team Up", rarity: "Rare Ultra" },
  { id: 'base1-10', name: "Mewtwo", set: "Base", rarity: "Rare Holo" },
  { id: 'sv3pt5-173', name: "Pikachu", set: "151", rarity: "Illustration Rare" },
  { id: 'xy4-121', name: "M Gengar-EX", set: "Phantom Forces", rarity: "Rare Secret" },
  { id: 'sm9-164', name: "Gengar & Mimikyu-GX", set: "Team Up", rarity: "Rare Ultra" },
  { id: 'base1-4', name: "Charizard", set: "Base", rarity: "Rare Holo" },
  { id: 'g1-35', name: "Gengar", set: "Generations", rarity: "Rare Holo" },
  { id: 'sv3pt5-57', name: "Primeape", set: "151", rarity: "Uncommon" },
  { id: 'sv3pt5-55', name: "Golduck", set: "151", rarity: "Uncommon" },
  { id: 'sv8pt5-2', name: "Exeggutor", set: "Prismatic Evolutions", rarity: "Uncommon" },
  { id: 'sv3pt5-33', name: "Nidorino", set: "151", rarity: "Uncommon" },
  { id: 'sv8pt5-24', name: "Suicune", set: "Prismatic Evolutions", rarity: "Uncommon" },
  { id: 'base1-8', name: "Machamp", set: "Base", rarity: "Rare Holo" },
  { id: 'base3-5', name: "Gengar", set: "Fossil", rarity: "Rare Holo" },
  { id: 'base1-36', name: "Magmar", set: "Base", rarity: "Uncommon" },
  { id: 'sm11-226', name: "Mega Sableye & Tyranitar-GX", set: "Unified Minds", rarity: "Rare Ultra" },
  { id: 'sv8pt5-11', name: "Hydrapple ex", set: "Prismatic Evolutions", rarity: "Double Rare" },
  { id: 'sm9-162', name: "Pikachu & Zekrom-GX", set: "Team Up", rarity: "Rare Ultra" },
  { id: 'sv8pt5-113', name: "Kieran", set: "Prismatic Evolutions", rarity: "Uncommon" },
  { id: 'sm12-234', name: "Red & Blue", set: "Cosmic Eclipse", rarity: "Rare Ultra" },
  { id: 'sv8pt5-26', name: "Glaceon ex", set: "Prismatic Evolutions", rarity: "Double Rare" },
  { id: 'sv8pt5-70', name: "Archaludon", set: "Prismatic Evolutions", rarity: "Rare" },
  { id: 'sm11-214', name: "Rowlet & Alolan Exeggutor-GX", set: "Unified Minds", rarity: "Rare Ultra" },
  { id: 'sv8pt5-8', name: "Whimsicott", set: "Prismatic Evolutions", rarity: "Rare" },
  { id: 'sv3pt5-146', name: "Moltres", set: "151", rarity: "Rare" },
  { id: 'sv8pt5-12', name: "Teal Mask Ogerpon ex", set: "Prismatic Evolutions", rarity: "Double Rare" },
  { id: 'sm12-228', name: "Cynthia & Caitlin", set: "Cosmic Eclipse", rarity: "Rare Ultra" },
  { id: 'sv8pt5-58', name: "Cornerstone Mask Ogerpon ex", set: "Prismatic Evolutions", rarity: "Double Rare" },
  { id: 'sv8pt5-17', name: "Hearthflame Mask Ogerpon ex", set: "Prismatic Evolutions", rarity: "Double Rare" },
  { id: 'sv8pt5-75', name: "Eevee ex", set: "Prismatic Evolutions", rarity: "Double Rare" },
]

/* Which slice of CARDS each band draws from. Contiguous and non overlapping,
   which is what guarantees no card is ever drawn twice. */
export const BAND_RANGE = {
  surface: [0, 1],
  shallows: [1, 27],
  holo: [27, 39],
  abyss: [39, 40],
  floor: [40, 64],
}

/* The atlas is one 8 by 8 texture, so 64 tiles and 64 cards. */
export const ATLAS_COLS = 8
export const ATLAS_ROWS = 8

/* The texture is uploaded to the GPU and read back per pixel, so it is fetched
   with CORS. The plain <img> tags elsewhere are not, and one URL requested both
   ways collides on a single cache entry, so the texture keeps its own. */
export const ATLAS_URLS = CARDS.map((c) => {
  const cut = c.id.lastIndexOf('-')
  return `https://images.pokemontcg.io/${c.id.slice(0, cut)}/${c.id.slice(cut + 1)}.png?tex=1`
})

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
/**
 * Takes a band's slice of the card list, trimmed to the budget.
 *
 * Slices never overlap, so a tile that appears in one band cannot appear in
 * another, and taking a prefix keeps that true on a smaller budget. This is the
 * whole mechanism behind no card ever being drawn twice.
 */
function bandTiles(band, scale) {
  const [from, to] = BAND_RANGE[band]
  const n = Math.max(1, Math.round((to - from) * scale))
  return Array.from({ length: n }, (_, i) => from + i)
}

/**
 * Where every card in the dive sits.
 *
 * Built once on the CPU and uploaded as instance attributes. The shader adds
 * drift and spin on top, so nothing here is recomputed while scrolling.
 *
 * @param budget total instances allowed, which is the only thing that changes
 *               between a desktop and a phone
 */
export function buildPopulation(budget = 64) {
  const scale = clamp(budget / 64, 0.25, 1)
  const yAt = (p) => -p * WORLD_TRAVEL
  const out = []

  // Band one. One card hanging just under the viewer, barely below the lens
  // axis so it is on screen for the whole surface band.
  const surface = bandTiles('surface', 1)[0]
  out.push({
    tile: surface,
    pos: [0.15, yAt(0.055), -4.2],
    rot: [0, 0, 0.07],
    scale: 1.75,
    foil: 1,
    emissive: 0.35,
    dim: 0,
    spin: 0,
    seed: 0.13,
    band: 'surface',
    card: surface,
  })

  // Band two. Loose schools of commons, dim and a little desaturated. These are
  // genuinely the set's commons, so the shallows are cheap by fact, not styling.
  const shallows = bandTiles('shallows', scale)
  shallows.forEach((tile, i) => {
    const s = hash01(i * 2.7)
    const school = Math.floor(i / 6)
    const t = i / Math.max(1, shallows.length - 1)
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
  })

  // Band three. The set's holos, bigger, foil alive, each worth stopping for.
  const holo = bandTiles('holo', scale)
  holo.forEach((tile, i) => {
    const s = hash01(100 + i * 3.9)
    const t = i / Math.max(1, holo.length - 1)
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
  })

  // Band four. The one card everybody wants, turning, alone in the dark.
  const abyss = bandTiles('abyss', 1)[0]
  out.push({
    tile: abyss,
    pos: [0, yAt(0.7), -6],
    rot: [0, 0, 0],
    scale: 3.1,
    foil: 1,
    emissive: 1,
    dim: 0,
    spin: 1,
    seed: 0.61,
    band: 'abyss',
    card: abyss,
  })

  // Band five. The floor: laid out flat and lit, running away into the fog.
  const floor = bandTiles('floor', scale)
  const cols = Math.max(3, Math.round(Math.sqrt(floor.length * 1.8)))
  const floorY = yAt(1) + FLOOR_DROP
  floor.forEach((tile, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    out.push({
      tile,
      // Face up on the floor plane, which is why these carry a quarter turn on
      // x that nothing else in the dive has.
      pos: [
        (col - (cols - 1) / 2) * (CARD_W + 0.3),
        floorY,
        -5.5 - row * (CARD_H + 0.45),
      ],
      rot: [-Math.PI / 2, 0, 0],
      scale: 1,
      foil: 0.55,
      emissive: 0.32,
      dim: 0.1,
      spin: 0,
      seed: hash01(700 + i),
      band: 'floor',
      card: tile,
    })
  })

  return out
}

export { CARD_W, CARD_H }
