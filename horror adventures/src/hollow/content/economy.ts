// The living economy of the settlement: vendors, properties, quests, random
// events, helpers — and the rules of the game, written for the player.

export interface VendorDef {
  id: string
  name: string
  title: string
  greeting: string
  /** item id → base price; stock refills each dawn. */
  stock: { item: string; price: number; qty: number }[]
  /** Multiplier on the value of items this vendor buys from you. */
  buys: number
  /** Appearance seed for the vendor's sprite. */
  look: { skin: number; hair: number; hairColor: number; coat: number; style: number; hat: number; beard: number }
  /** Requires this world flag before they set up shop. */
  after?: string
}

export const VENDORS: Record<string, VendorDef> = {
  peddler: {
    id: 'peddler', name: 'Old Mags', title: 'Peddler',
    greeting: 'Scrip, salt, or something shiny. I take all three. I don’t take questions.',
    buys: 0.45,
    look: { skin: 1, hair: 2, hairColor: 5, coat: 4, style: 2, hat: 3, beard: 0 },
    stock: [
      { item: 'wood', price: 3, qty: 30 }, { item: 'scrap', price: 4, qty: 30 }, { item: 'cloth', price: 4, qty: 20 }, { item: 'glass', price: 5, qty: 10 },
      { item: 'fuel', price: 10, qty: 8 }, { item: 'battery', price: 14, qty: 6 }, { item: 'ration', price: 12, qty: 6 }, { item: 'beans', price: 9, qty: 8 },
      { item: 'coffee', price: 18, qty: 3 }, { item: 'salt', price: 8, qty: 12 }, { item: 'parts', price: 12, qty: 10 }, { item: 'electronics', price: 18, qty: 6 },
    ],
  },
  gunsmith: {
    id: 'gunsmith', name: 'Odile Brandt', title: 'Gunsmith',
    greeting: 'Brandt. Team Three. I walked out of the trees with my rifle and nobody else. I can make you something that goes bang.',
    buys: 0.5,
    look: { skin: 2, hair: 4, hairColor: 6, coat: 6, style: 5, hat: 1, beard: 0 },
    after: 'ev_hearth_lit',
    stock: [
      { item: 'ammo_pistol', price: 3, qty: 60 }, { item: 'ammo_revolver', price: 5, qty: 36 }, { item: 'ammo_shell', price: 7, qty: 24 }, { item: 'ammo_rifle', price: 9, qty: 20 },
      { item: 'gunpowder', price: 8, qty: 20 }, { item: 'w_pistol', price: 120, qty: 1 }, { item: 'w_revolver', price: 190, qty: 1 }, { item: 'w_shotgun', price: 320, qty: 1 },
      { item: 'w_rifle', price: 420, qty: 1 }, { item: 'w_machete', price: 110, qty: 1 }, { item: 'w_axe', price: 140, qty: 1 }, { item: 'w_molotov', price: 25, qty: 6 }, { item: 'w_saltbomb', price: 30, qty: 6 },
    ],
  },
  apothecary: {
    id: 'apothecary', name: 'Sister Nell', title: 'Apothecary',
    greeting: 'The infirmary was mine, in 1927. I have been keeping count of who is left. Sit. Let me see that.',
    buys: 0.5,
    look: { skin: 0, hair: 5, hairColor: 4, coat: 2, style: 4, hat: 4, beard: 0 },
    after: 'ev_fortified',
    stock: [
      { item: 'bandage', price: 10, qty: 12 }, { item: 'medkit', price: 55, qty: 4 }, { item: 'salve', price: 14, qty: 10 }, { item: 'antiseptic', price: 22, qty: 6 },
      { item: 'tonic', price: 28, qty: 5 }, { item: 'smelling_salts', price: 60, qty: 3 }, { item: 'adrenaline', price: 70, qty: 2 }, { item: 'herbs', price: 4, qty: 20 }, { item: 'stew', price: 30, qty: 4 },
    ],
  },
}

/** Monopoly-like property groups. Owning a whole group doubles its rent. */
export const PROPERTY_GROUPS: Record<string, { name: string; color: string }> = {
  mine: { name: 'Mine Street', color: '#8a5a3a' },
  market: { name: 'Market Row', color: '#b8442e' },
  chapel: { name: 'Chapel Hill', color: '#8b6bb0' },
  works: { name: 'The Works', color: '#c6a268' },
  landmark: { name: 'Landmarks', color: '#91a08b' },
}

export interface PropertyTemplate {
  name: string
  group: string
  price: number
  rent: [number, number, number, number]
}

/** In lot order (see worldgen), then the pumphouse and the three reclaimed landmarks. */
export const PROPERTY_TEMPLATES: PropertyTemplate[] = [
  { name: 'The Adler House', group: 'mine', price: 120, rent: [10, 22, 40, 70] },
  { name: 'The Brandt Boarding House', group: 'mine', price: 140, rent: [12, 26, 46, 80] },
  { name: 'Coombs General Store', group: 'market', price: 180, rent: [16, 34, 60, 100] },
  { name: 'The Dunmore Assay Office', group: 'market', price: 200, rent: [18, 38, 66, 110] },
  { name: 'The Ellery Cottage', group: 'chapel', price: 160, rent: [14, 30, 52, 90] },
  { name: 'The Sexton’s House', group: 'chapel', price: 170, rent: [15, 32, 56, 95] },
  { name: 'The Vance Parsonage', group: 'chapel', price: 190, rent: [17, 36, 62, 105] },
  { name: 'The Pumphouse', group: 'works', price: 150, rent: [20, 30, 45, 70] },
  { name: 'Relay 9', group: 'landmark', price: 260, rent: [30, 55, 90, 140] },
  { name: 'The Orchard Farmhouse', group: 'landmark', price: 260, rent: [30, 55, 90, 140] },
  { name: 'Bellwether Light', group: 'landmark', price: 260, rent: [30, 55, 90, 140] },
]

export const UPGRADE_NAMES = ['Claimed', 'Boarded up', 'Lived in', 'Fortified']
export const UPGRADE_COST = (price: number, level: number) => Math.round(price * (0.5 + level * 0.35))

export type QuestKind = 'gather' | 'hunt' | 'explore' | 'rescue' | 'deliver'

export interface QuestOffer {
  id: string
  kind: QuestKind
  title: string
  text: string
  target: string
  count: number
  reward: { scrip: number; xp: number; item?: [string, number] }
  giver: string
}

export const QUEST_GIVERS = ['Old Mags', 'Odile Brandt', 'Sister Nell', 'A child’s note', 'Unsigned', 'The Survey Team', 'A voice on the radio']

export const GATHER_TARGETS: [string, number, number][] = [
  ['wood', 12, 20], ['scrap', 10, 18], ['stone', 10, 16], ['raw_meat', 3, 6], ['herbs', 5, 9], ['bone', 4, 8], ['cloth', 6, 10], ['salt', 4, 8],
]
export const HUNT_TARGETS: [string, number, number][] = [['rat', 6, 10], ['stray', 2, 4], ['stalker', 3, 5], ['hands', 2, 4], ['child', 1, 3]]
export const EXPLORE_TARGETS: [string, string][] = [
  ['camp', 'the expedition camp at the edge of the Rotwood'], ['relay', 'Relay 9, in the snow to the north-west'], ['orchard', 'the dead orchard in the north-east'],
  ['marsh', 'Bellwether marsh, south of the settlement'], ['shrine', 'the hidden clearing in the Rotwood'], ['chapel', 'the chapel on the hill'],
]

export interface EventDef {
  id: string
  name: string
  text: string
  duration: number
  weight: number
  /** Only at night / only in the day / any time. */
  when: 'night' | 'day' | 'any'
  /** Minimum story progress (splinters + days) before it can happen. */
  minProgress: number
}

export const WORLD_EVENTS: EventDef[] = [
  { id: 'trader', name: 'A Wandering Trader', text: 'A cart rattles into the settlement. Rare goods, for one day only.', duration: 240, weight: 3, when: 'day', minProgress: 1 },
  { id: 'survivor', name: 'A Voice Calling', text: 'Someone is calling for help out in the Vale. Find them before something else does.', duration: 200, weight: 4, when: 'any', minProgress: 1 },
  { id: 'supply', name: 'Supply Wreck', text: 'A supply truck has crashed nearby. Its cargo is still there. So is whatever crashed it.', duration: 220, weight: 4, when: 'any', minProgress: 0 },
  { id: 'bloodmoon', name: 'Blood Moon', text: 'The sky has a red eye tonight. They are stronger — and they carry more.', duration: 150, weight: 2, when: 'night', minProgress: 2 },
  { id: 'fog', name: 'The Fog Bank', text: 'A fog rolls up from the marsh. You can barely see your own hands.', duration: 120, weight: 3, when: 'any', minProgress: 1 },
  { id: 'ashstorm', name: 'Ash Storm', text: 'The ash comes down in sheets. Get to a fire or freeze.', duration: 110, weight: 3, when: 'any', minProgress: 1 },
  { id: 'census', name: 'The Census', text: 'The voice is counting. Hide, or be counted. Lockers, wardrobes, firelight.', duration: 35, weight: 2, when: 'any', minProgress: 2 },
  { id: 'horde', name: 'The Bell Tolls', text: 'Thirteen tolls from nowhere. Something is coming for the fire — now.', duration: 90, weight: 2, when: 'any', minProgress: 2 },
  { id: 'bounty', name: 'A Marked Thing', text: 'Something big is roaming the Vale with a bounty on its head.', duration: 260, weight: 3, when: 'any', minProgress: 1 },
  { id: 'echo', name: 'Echoes of 1927', text: 'The townsfolk are back, for a moment, walking their old routes. Do not answer them.', duration: 60, weight: 2, when: 'any', minProgress: 1 },
]

export const NPC_NAMES = ['Ada Ellery', 'Silas Coombs', 'June Dunmore', 'Hob Adler', 'Ruth Vance', 'Eli Marsh', 'Clara Hale', 'Abe Brandt', 'Nora Quill', 'Jonah Pike']
export const NPC_JOBS: { id: 'wood' | 'scrap' | 'stone' | 'herbs' | 'guard'; name: string; desc: string }[] = [
  { id: 'wood', name: 'Woodcutter', desc: 'Strips dead trees and fences for wood.' },
  { id: 'scrap', name: 'Scavenger', desc: 'Picks scrap piles for metal and parts.' },
  { id: 'stone', name: 'Quarrier', desc: 'Breaks stone in the quarry.' },
  { id: 'herbs', name: 'Herbalist', desc: 'Gathers grave herbs and bones.' },
  { id: 'guard', name: 'Guard', desc: 'Stays by the Hearth and shoots what comes near.' },
]

/** The rules, as the game explains them. */
export const RULES: { title: string; body: string[] }[] = [
  { title: 'The goal', body: [
    'Ashen Vale is a lid on something old. Four Splinters of the Bell hold it shut — and four things have taken them.',
    'Take the splinters back: the Bellman in the chapel, the Listener at Relay 9, the Harvestman in the orchard, the Salt Wife in Bellwether marsh.',
    'Bring all four to the chapel bell and ring the thirteenth toll. Survive what answers. Then decide what the Hollow becomes.',
  ] },
  { title: 'Staying alive', body: [
    'Health, Sanity, Stamina, Food and Warmth all matter. Eat. Stand by fires. Bandages and antiseptic stop bleeding.',
    'At 0 health you are downed. Patch yourself up with a bandage or medkit, or a teammate can revive you (hold E). If time runs out you die and wake at your bed or the Hearth, keeping your gear.',
    'Light holds your mind together. The dark, monsters and forbidden things wear it down. At 0 Sanity something else takes over for a while — struggle (mash E) to come back.',
  ] },
  { title: 'Hiding', body: [
    'Lockers, wardrobes and closets can be hidden in (E). While hidden, nothing can see you — unless it watched you climb in.',
    'Crouching in bushes and tall grass makes you very hard to spot. Blind things still hear your heartbeat if your Sanity is low.',
    'During the Census, hide or stand in firelight, or be counted.',
  ] },
  { title: 'Night and the Hearth', body: [
    'Every night, things made of ash come for the Hearth. If it goes out, the settlement goes dark — relight it with wood.',
    'Build walls, traps, turrets and lights inside the Hearth’s circle. Upgrade the Hearth to widen the circle.',
    'Comfort — rugs, tables, banners, lanterns — makes the settlement a place your mind can rest.',
  ] },
  { title: 'Scrip, trade and property', body: [
    'Company Scrip is the currency. Earn it from quests, bounties, selling goods and rent.',
    'Vendors buy and sell. Bartering lets you pay in goods instead of scrip.',
    'Claim abandoned houses with their deeds. Each dawn, properties pay rent to their owner. Upgrade them for more. Own a whole street to double its rent.',
  ] },
  { title: 'Helpers and quests', body: [
    'Rescue survivors and they will join the settlement. Give them a job — gathering wood, scrap, stone or herbs, or guarding the Hearth. They bring what they gather to the stockpile.',
    'The notice board offers three requests each day. Accept up to three; turn them in at the board for scrip and experience.',
  ] },
  { title: 'Together', body: [
    'Up to four players can share a campaign: on one screen with gamepads, or online through a relay server.',
    'Teammates share the world, the Hearth and the objective. Inventories, scrip and properties are your own.',
  ] },
]
