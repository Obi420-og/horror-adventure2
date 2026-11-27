import type { Scene } from '../types'

export const saltScenes: Scene[] = [
  {
    id: 'salt_arrival',
    kind: 'scene',
    area: 'saltHouse',
    phase: 'dusk',
    image: '/assets/img/salt-house.jpg',
    music: 'salt-dusk',
    location: 'Bellwether Point',
    chapter: 'The Salt Wife — Low Tide',
    tension: 2,
    enter: { lore: ['saltPoint'] },
    text: [
      `The fog took the harbour before you did. Your father's house stands at the end of the road with one window lit, though no one has lived here for three winters.

Maren's coat is hanging in the hall. It is still wet.`,
    ],
    choices: [
      { label: 'Search the house.', next: 'salt_house', tone: 'neutral' },
      {
        label: 'Walk down to the shore.',
        sub: 'The tide is already low.',
        next: 'salt_shore',
        tone: 'risk',
        effects: { stats: { resolve: 1 }, ledger: 'You went straight down to the water.' },
      },
    ],
  },
  {
    id: 'salt_house',
    kind: 'scene',
    area: 'saltHouse',
    phase: 'dusk',
    image: '/assets/img/salt-house.jpg',
    music: 'salt-dusk',
    location: 'The Keeper’s House',
    chapter: 'The Salt Wife — Low Tide',
    tension: 3,
    jumpscare: { image: '/assets/img/monster-tidewalker.jpg', flag: 'scareSaltMirror', sound: 'scare' },
    text: [
      `The mirror in the hall is salted over. When you wipe it, a woman is standing behind you in the glass. She is not in the room when you turn.

On the table, your father's logbook lies open. Something is knocking at the front door, very softly, with wet hands.`,
    ],
    choices: [
      {
        label: 'Open the door.',
        next: 'salt_shore',
        tone: 'cruel',
        effects: {
          flags: ['letSaltWifeIn'],
          stats: { mark: 2, clarity: -1 },
          lore: ['saltLog'],
          ledger: 'You let the thing at the door inside.',
        },
      },
      {
        label: 'Take the iron poker and refuse her.',
        next: 'salt_shore',
        tone: 'mercy',
        effects: {
          items: ['ironPoker'],
          lore: ['saltLog'],
          stats: { resolve: 1 },
          ledger: 'You refused the Salt Wife and took up iron.',
        },
      },
      {
        label: 'Search the cellar while she knocks.',
        next: 'salt_shore',
        tone: 'strange',
        effects: {
          items: ['saltGlass'],
          flags: ['foundSaltGlass'],
          lore: ['saltLog', 'saltWife'],
          stats: { clarity: -1 },
          ledger: 'You found a name trapped in sea-glass.',
        },
      },
    ],
  },
  {
    id: 'salt_shore',
    kind: 'scene',
    area: 'saltMarsh',
    phase: 'dusk',
    image: '/assets/img/salt-marsh.jpg',
    music: 'salt-dusk',
    location: 'The Low Road',
    chapter: 'The Salt Wife — Low Tide',
    tension: 4,
    enter: { lore: ['marenLetter'] },
    text: [
      `The tide has pulled back off the drowned cobbles. Maren's footprints come up out of the water and stop at your feet.

Then they turn around and walk back in.`,
    ],
    choices: [
      {
        label: 'Follow the footprints onto the salt marsh.',
        next: 'salt_marsh',
        tone: 'risk',
        effects: { stats: { resolve: 1 }, ledger: 'You followed Maren’s footprints into the marsh.' },
      },
      {
        label: 'Take the flare from the harbour box first.',
        next: 'salt_marsh',
        tone: 'neutral',
        effects: { items: ['flare'], stats: { resolve: 1 }, ledger: 'You took a red flare from the harbour box.' },
      },
      {
        label: 'Call Maren’s name.',
        next: 'salt_marsh',
        tone: 'strange',
        effects: {
          flags: ['calledMaren'],
          stats: { mark: 1, clarity: -1 },
          ledger: 'You called your sister’s name at low tide.',
        },
      },
    ],
  },
  {
    id: 'salt_marsh',
    kind: 'chase',
    area: 'saltMarsh',
    phase: 'night',
    image: '/assets/img/salt-marsh.jpg',
    music: 'chase',
    location: 'The Salt Marsh',
    chapter: 'The Salt Wife — The Third Night',
    tension: 10,
    text: [`Something is walking the drowned road behind you. It has too many joints.`],
    chase: {
      monster: 'The Salt Wife',
      image: '/assets/img/monster-tidewalker.jpg',
      intro: 'The fog closes. Run for the light.',
      seconds: 6,
      rounds: [
        {
          prompt: 'The path splits between the black water and the reeds.',
          options: [
            { label: 'The reeds', correct: true },
            { label: 'The black water' },
            { label: 'The lantern post' },
          ],
        },
        {
          prompt: 'She is between you and the lighthouse.',
          options: [
            { label: 'The salt ditch' },
            { label: 'The iron gate', correct: true },
            { label: 'The open beach' },
          ],
        },
        {
          prompt: 'Something wet closes around your ankle.',
          options: [
            { label: 'Kick free' },
            { label: 'Drop the flare' },
            { label: 'Take the glass out', correct: true },
          ],
        },
      ],
      escape: 'salt_light',
      caught: 'salt_caught',
      escapeEffects: { stats: { resolve: 1 }, ledger: 'You outran the Salt Wife on the drowned road.' },
      caughtEffects: { stats: { clarity: -2, mark: 2 }, ledger: 'The Salt Wife had you, and let you go.' },
    },
  },
  {
    id: 'salt_caught',
    kind: 'scene',
    area: 'saltMarsh',
    phase: 'night',
    image: '/assets/img/monster-tidewalker.jpg',
    music: 'salt-night',
    location: 'The Salt Marsh',
    chapter: 'The Salt Wife — The Third Night',
    tension: 7,
    text: [
      `She holds you down with one hand and touches your face with the other. Her fingers are cold enough to taste.

Then she lets go. She wants you to reach the light. She wants you to see what she has waiting there.`,
    ],
    choices: [
      {
        label: 'Get up and run for the lighthouse.',
        next: 'salt_light',
        tone: 'risk',
        effects: { stats: { resolve: 1 }, ledger: 'You got up and kept running.' },
      },
    ],
  },
  {
    id: 'salt_light',
    kind: 'scene',
    area: 'saltLight',
    phase: 'night',
    image: '/assets/img/salt-lighthouse.jpg',
    music: 'salt-night',
    location: 'The Lighthouse',
    chapter: 'The Salt Wife — The Lamp Room',
    tension: 8,
    enter: { lore: ['saltWife'] },
    text: [
      `Maren is standing in the lamp room with salt in her hair. The Salt Wife stands behind her, wearing your father's face.

“One of us stays,” Maren says. “That is the whole bargain. Pick.”`,
    ],
    choices: [
      {
        label: 'Give the sea back the name in the glass.',
        next: 'salt_ending_true',
        req: { items: ['saltGlass'] },
        lockedHint: 'You have nothing of hers to give back.',
        tone: 'truth',
        effects: { ledger: 'You gave the sea back its stolen name.' },
      },
      {
        label: 'Burn the lamp room.',
        next: 'salt_ending_burn',
        req: { itemsAny: ['flare', 'matches'] },
        lockedHint: 'You have no fire.',
        tone: 'cruel',
        effects: { flags: ['burnedLight'], ledger: 'You burned the light.' },
      },
      {
        label: 'Put on your father’s face and take her place.',
        next: 'salt_ending_wife',
        tone: 'strange',
        effects: { flags: ['tookHerPlace'], stats: { mark: 2 }, ledger: 'You offered the sea a new wife.' },
      },
    ],
  },
  {
    id: 'salt_ending_true',
    kind: 'ending',
    area: 'saltLight',
    image: '/assets/img/salt-house.jpg',
    music: 'ending-dawn',
    location: 'Bellwether Point',
    chapter: 'Ending',
    ending: {
      id: 'salt_true',
      numeral: 'I',
      title: 'The Tide Comes In',
      subtitle: 'A name is a kind of door.',
      image: '/assets/img/salt-house.jpg',
      tone: 'warm',
      quote: 'The sea keeps what it is given. It cannot keep what it is owed.',
    },
    text: [
      `You break the glass. The name inside is Maren's, and you say it out loud.

The Salt Wife takes one step back, then another. The faces she borrowed go out of her like lights going off in a house. Your father's face is the last one. It looks at you, and it is tired, and it is grateful.

Maren falls into your arms. The lighthouse lamp goes dark. Outside, the drowned road sinks under the water for the last time.`,
      `At dawn the fog lifts, and Bellwether Point is only a village again. Maren sleeps for two days. When she wakes, she does not remember the sea. You keep the green glass on the mantel, empty now, and every low tide you check that the road has not come back.`,
    ],
  },
  {
    id: 'salt_ending_burn',
    kind: 'ending',
    area: 'saltLight',
    image: '/assets/img/salt-lighthouse.jpg',
    music: 'ending-dark',
    location: 'Bellwether Point',
    chapter: 'Ending',
    ending: {
      id: 'salt_burn',
      numeral: 'II',
      title: 'Salt and Bone',
      subtitle: 'You saved the village. You did not save her.',
      image: '/assets/img/salt-lighthouse.jpg',
      tone: 'dark',
      quote: 'Some lights are meant to go out.',
    },
    text: [
      `The flare catches the oil. The lamp room becomes a white sun, then a red one, then a column of smoke that the whole village can see.

The Salt Wife screams with every throat she has ever borrowed. Maren does not scream. She looks at you through the fire and says something you cannot hear, and then the floor gives way.

By morning the lighthouse is a black finger pointing at nothing. The sea is quiet. The village is safe. You are the only person left who knows what was burned.`,
      `You stay in your father's house. You keep the light unlit. Every third night you wake at low tide and check the door is still locked.`,
    ],
  },
  {
    id: 'salt_ending_wife',
    kind: 'ending',
    area: 'saltLight',
    image: '/assets/img/monster-tidewalker.jpg',
    music: 'ending-hollow',
    location: 'The Sea',
    chapter: 'Ending',
    ending: {
      id: 'salt_wife',
      numeral: 'III',
      title: 'The New Wife',
      subtitle: 'The sea always finds someone.',
      image: '/assets/img/monster-tidewalker.jpg',
      tone: 'dark',
      quote: 'A face for a face. A life for a life.',
    },
    text: [
      `You put your hand in the Salt Wife's hand. It is like putting your hand into a wave.

Maren is released. She runs out of the lamp room and down the stairs and does not look back, and you are glad, because you would not have been able to explain what your face was doing.

You stay. The light needs a keeper. The sea needs a wife. On the third night of every month you walk the drowned road and look for the ones who are still foolish enough to call a name at low tide.`,
    ],
  },
]
