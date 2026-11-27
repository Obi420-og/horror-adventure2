// Lore documents found in the world. `sanity` is the cost of reading forbidden material.

export interface LoreDef {
  id: string
  title: string
  category: 'facility' | 'town' | 'occult' | 'witness' | 'bestiary'
  text: string
  sanity?: number
  forbidden?: boolean
}

export const LORE: Record<string, LoreDef> = {
  expedition1: {
    id: 'expedition1', title: 'Survey Log — Team Three, Day 1', category: 'town',
    text: 'Truck stalled at the treeline at 7:13 exactly. Every watch in the party stopped at the same second. Reyes says the valley floor is a hundred feet lower than the old survey. Brandt says it is breathing. We are going in on foot.',
  },
  expedition2: {
    id: 'expedition2', title: 'Survey Log — Team Three, Day 2', category: 'town', sanity: 4,
    text: 'Found a settlement. Lamps lit. Laundry on the lines. Nobody home, and every chair turned to face the chapel. Coombs counted the houses three times and got three answers. We are not splitting up.',
  },
  expedition3: {
    id: 'expedition3', title: 'Survey Log — Team Three, last page', category: 'witness', sanity: 8, forbidden: true,
    text: 'We split up. I can hear the others calling from the trees, each of them in my own voice. If anyone finds this: the fire works. Stay in the light. It cannot finish reading you in the light.',
  },
  letter: {
    id: 'letter', title: 'A Letter, Never Sent', category: 'town',
    text: 'My dearest — if the bell rings thirteen, do not come. Do not look for me. I am needed here; somebody has to keep count of who is left. Burn this. — your loving Grandmother, Nurse M. Hale, Ashen Vale Infirmary',
  },
  patient: {
    id: 'patient', title: 'Patient File 31 — “The Survivor”', category: 'facility', sanity: 5,
    text: 'Patient draws one quarter of a symbol, repeatedly, on every surface. When asked where the other quarters are, he points at the observing staff, one by one. Recommend the staff be reassigned. Recommend it soon.',
  },
  wake: {
    id: 'wake', title: 'Intake Card — Unnamed', category: 'facility',
    text: 'Subject found in Cold Room 3 with no record of entry. Carved symbol on the left forearm, partial. Subject asked what year it was. We did not tell them. We did not know which answer would be true.',
  },
  generator: {
    id: 'generator', title: 'Maintenance Log, Sub-Level 2', category: 'facility',
    text: 'Generator B tripped again at 7:13. Replaced the fuse twice. Both times, the lights came up in the wrong order — east wing first, though the wiring runs west. Hadley says the building is learning where we walk.',
  },
  nurse: {
    id: 'nurse', title: 'Staff Notice (Torn)', category: 'bestiary',
    text: 'DO NOT RUN IN THE CORRIDORS. Sister Agathe responds to haste. If you hear the cart, stand still and breathe slowly. She is checking for fever. Do not have one.',
  },
  census: {
    id: 'census', title: 'Ashen Vale Census, 1927 (Page 4)', category: 'town',
    text: 'Four hundred and twelve residents. A second hand has added a column headed “Incorporated”, and ticked every name. The final entry is the census-taker’s own.',
  },
  hearth: {
    id: 'hearth', title: 'A Child’s Drawing', category: 'town',
    text: 'Crayon on butcher paper. A house with a big orange fire in the middle and stick people holding hands around it. Outside the circle, the paper has been coloured solid black, pressed so hard it tore.',
  },
  bell: {
    id: 'bell', title: 'Parish Bulletin, March 1927', category: 'town',
    text: 'Mr. Orrin Vance has generously volunteered to ring the hours through Lent. We ask parishioners to forgive the occasional extra toll. Mr. Vance says the bell asks for it.',
  },
  markings: {
    id: 'markings', title: 'Field Sketch: The Symbol', category: 'occult',
    text: 'Four fragments, carved into four bodies. When the bearers stand together the fragments almost meet. The space left between them is the shape of a door. I do not think it opens outward.',
    sanity: 4,
  },
  containment: {
    id: 'containment', title: 'Memorandum: Project VALE', category: 'witness', forbidden: true, sanity: 10,
    text: 'The town is not the settlement. The town is the lid. Every street is a stitch. Every resident was a knot. We did not build Ashen Vale to house people. We built it to keep something from remembering itself all at once.',
  },
  witness1: {
    id: 'witness1', title: 'Recovered Transmission (Transcribed)', category: 'witness', forbidden: true, sanity: 12,
    text: '…not a god. Gods want. It does not want. It notices. Everything it has ever noticed is still happening, somewhere under the hill. That is what we are. That is what you are. Noticed…',
  },
  rotwood: {
    id: 'rotwood', title: 'Forester’s Note', category: 'town',
    text: 'The trees north of the Vale are growing toward the town, not toward the light. I measured one a foot closer this morning. I have stopped measuring.',
  },
  chapel: {
    id: 'chapel', title: 'Sexton’s Key Tag', category: 'town',
    text: 'CHAPEL — DO NOT RING AFTER DARK. The words have been scratched over and rewritten, many times, in different hands.',
  },
  choir_shrine: {
    id: 'choir_shrine', title: 'Hymn Without Words', category: 'occult', sanity: 6,
    text: 'The page is staff paper with no notes on it. Holding it, you can hear the melody perfectly. You cannot stop.',
  },
  hollow_king: {
    id: 'hollow_king', title: 'Stained Glass Fragment', category: 'witness', sanity: 6,
    text: 'A crowned figure, its chest an open cupboard. Kneeling bell-ringers fill the empty space with small, bright things. Their hands. Their names.',
  },
}
