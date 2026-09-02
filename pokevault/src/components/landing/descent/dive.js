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

   Chase cards only, and weighted to Special Illustration Rares. Rainbows are
   capped hard: those sets printed a lot of them and they all share one foil
   look, so left uncapped they crowd out everything else. Black Bolt and White
   Flare bring the two Black White Rares, which are the only monochrome cards
   in the scene and the reason it is not all one texture.

   Umbreon ex hangs under the surface, Cynthia's Garchomp, the 151 Charizard
   and both Black White Rares are in the holo band, and Base Set Charizard is
   the card alone in the abyss. Names, sets and rarities come from the
   PokeTCG API. */
export const CARDS = [
  { id: 'sv8pt5-161', name: "Umbreon ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-163', name: "Pecharunt ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-160', name: "Cornerstone Mask Ogerpon ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'sv3pt5-198', name: "Venusaur ex", set: "151", rarity: "Special Illustration Rare" },
  { id: 'zsv10pt5-168', name: "Excadrill ex", set: "Black Bolt", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-146', name: "Flareon ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-158', name: "Iron Crown ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'sv3pt5-204', name: "Giovanni's Charisma", set: "151", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-173', name: "Janine's Secret Art", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'zsv10pt5-169', name: "Genesect ex", set: "Black Bolt", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-150', name: "Glaceon ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'rsv10pt5-166', name: "Reshiram ex", set: "White Flare", rarity: "Special Illustration Rare" },
  { id: 'zsv10pt5-166', name: "Zekrom ex", set: "Black Bolt", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-147', name: "Ceruledge ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'zsv10pt5-167', name: "Meloetta ex", set: "Black Bolt", rarity: "Special Illustration Rare" },
  { id: 'rsv10pt5-169', name: "Hydreigon ex", set: "White Flare", rarity: "Special Illustration Rare" },
  { id: 'rsv10pt5-167', name: "Keldeo ex", set: "White Flare", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-162', name: "Roaring Moon ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'zsv10pt5-165', name: "Kyurem ex", set: "Black Bolt", rarity: "Special Illustration Rare" },
  { id: 'rsv10pt5-165', name: "Whimsicott ex", set: "White Flare", rarity: "Special Illustration Rare" },
  { id: 'rsv10pt5-170', name: "Bouffalant ex", set: "White Flare", rarity: "Special Illustration Rare" },
  { id: 'sv3pt5-202', name: "Zapdos ex", set: "151", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-172', name: "Drayton", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'sv3pt5-200', name: "Blastoise ex", set: "151", rarity: "Special Illustration Rare" },
  { id: 'zsv10pt5-164', name: "Serperior ex", set: "Black Bolt", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-169', name: "Terapagos ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-152', name: "Wellspring Mask Ogerpon ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'zsv10pt5-172', name: "Zekrom ex", set: "Black Bolt", rarity: "Black White Rare" },
  { id: 'rsv10pt5-173', name: "Reshiram ex", set: "White Flare", rarity: "Black White Rare" },
  { id: 'sv10-232', name: "Cynthia's Garchomp ex", set: "Destined Rivals", rarity: "Special Illustration Rare" },
  { id: 'sv3pt5-199', name: "Charizard ex", set: "151", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-155', name: "Espeon ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-156', name: "Sylveon ex", set: "Prismatic Evolutions", rarity: "Special Illustration Rare" },
  { id: 'sv8pt5-179', name: "Pikachu ex", set: "Prismatic Evolutions", rarity: "Hyper Rare" },
  { id: 'zsv10pt5-170', name: "N's Plan", set: "Black Bolt", rarity: "Special Illustration Rare" },
  { id: 'rsv10pt5-171', name: "Hilda", set: "White Flare", rarity: "Special Illustration Rare" },
  { id: 'sm9-186', name: "Gengar & Mimikyu-GX", set: "Team Up", rarity: "Rare Rainbow" },
  { id: 'xy4-121', name: "M Gengar-EX", set: "Phantom Forces", rarity: "Rare Secret" },
  { id: 'sv3pt5-173', name: "Pikachu", set: "151", rarity: "Illustration Rare" },
  { id: 'base1-4', name: "Charizard", set: "Base", rarity: "Rare Holo" },
  { id: 'rsv10pt5-168', name: "Jellicent ex", set: "White Flare", rarity: "Special Illustration Rare" },
  { id: 'sv3pt5-203', name: "Erika's Invitation", set: "151", rarity: "Special Illustration Rare" },
  { id: 'sv3pt5-201', name: "Alakazam ex", set: "151", rarity: "Special Illustration Rare" },
  { id: 'sv3pt5-205', name: "Mew ex", set: "151", rarity: "Hyper Rare" },
  { id: 'sv3pt5-206', name: "Switch", set: "151", rarity: "Hyper Rare" },
  { id: 'sv10-241', name: "Cynthia's Garchomp ex", set: "Destined Rivals", rarity: "Hyper Rare" },
  { id: 'sv3pt5-207', name: "Basic Psychic Energy", set: "151", rarity: "Hyper Rare" },
  { id: 'sv3pt5-167', name: "Ivysaur", set: "151", rarity: "Illustration Rare" },
  { id: 'rsv10pt5-144', name: "Vullaby", set: "White Flare", rarity: "Illustration Rare" },
  { id: 'zsv10pt5-133', name: "Whirlipede", set: "Black Bolt", rarity: "Illustration Rare" },
  { id: 'zsv10pt5-109', name: "Cubchoo", set: "Black Bolt", rarity: "Illustration Rare" },
  { id: 'rsv10pt5-136', name: "Purrloin", set: "White Flare", rarity: "Illustration Rare" },
  { id: 'rsv10pt5-120', name: "Swoobat", set: "White Flare", rarity: "Illustration Rare" },
  { id: 'rsv10pt5-114', name: "Blitzle", set: "White Flare", rarity: "Illustration Rare" },
  { id: 'zsv10pt5-117', name: "Musharna", set: "Black Bolt", rarity: "Illustration Rare" },
  { id: 'sv3pt5-168', name: "Charmander", set: "151", rarity: "Illustration Rare" },
  { id: 'rsv10pt5-91', name: "Deerling", set: "White Flare", rarity: "Illustration Rare" },
  { id: 'zsv10pt5-143', name: "Bisharp", set: "Black Bolt", rarity: "Illustration Rare" },
  { id: 'zsv10pt5-97', name: "Darumaka", set: "Black Bolt", rarity: "Illustration Rare" },
  { id: 'zsv10pt5-155', name: "Braviary", set: "Black Bolt", rarity: "Illustration Rare" },
  { id: 'rsv10pt5-110', name: "Swanna", set: "White Flare", rarity: "Illustration Rare" },
  { id: 'sv3pt5-169', name: "Charmeleon", set: "151", rarity: "Illustration Rare" },
  { id: 'sm12-249', name: "Venusaur & Snivy-GX", set: "Cosmic Eclipse", rarity: "Rare Rainbow" },
  { id: 'sm9-184', name: "Pikachu & Zekrom-GX", set: "Team Up", rarity: "Rare Rainbow" },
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
      foil: 0.4,
      emissive: 0,
      dim: 0.3 + hash01(i * 6.6) * 0.12,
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
      dim: 0,
      spin: 0,
      seed: hash01(700 + i),
      band: 'floor',
      card: tile,
    })
  })

  return out
}

export { CARD_W, CARD_H }
