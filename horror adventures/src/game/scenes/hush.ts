import type { Scene } from '../types'

export const hushScenes: Scene[] = [
  {
    id: 'hush_arrival',
    kind: 'scene',
    area: 'hushStation',
    phase: 'dusk',
    image: '/assets/img/hush-cover.jpg',
    music: 'hush-dusk',
    location: 'Relay 9',
    chapter: 'The Hush — Snowfall',
    tension: 2,
    enter: { lore: ['relay9'] },
    text: [
      `The road closes behind you before you reach the relay. Relay 9 is one grey room at the top of six hundred wooden steps, with a mast above it and a red light that turns the snow the colour of a wound.

The station was supposed to be empty. The transmitter is warm.`,
    ],
    choices: [
      { label: 'Unlock the station.', next: 'hush_station', sfx: 'door', tone: 'neutral' },
      {
        label: 'Check the generator first.',
        sub: 'The fuel gauge is in the shed behind the mast.',
        next: 'hush_station',
        tone: 'risk',
        effects: { stats: { resolve: 1 }, ledger: 'You checked the generator before going inside.' },
      },
    ],
  },
  {
    id: 'hush_station',
    kind: 'scene',
    area: 'hushStation',
    phase: 'dusk',
    image: '/assets/img/hush-station.jpg',
    music: 'hush-dusk',
    location: 'Relay 9 — Operator’s Room',
    chapter: 'The Hush — 2:13',
    tension: 4,
    jumpscare: { image: '/assets/img/monster-listener.jpg', flag: 'scareHushWindow', sound: 'scare' },
    text: [
      `The radio is tuned to channel nine. A voice is reading the room back to you: the wet coat, the cold hands, the thing you are trying not to think about.

Through the window, a face is standing in the snow. It has your mouth.`,
    ],
    choices: [
      {
        label: 'Play the tape on the desk.',
        next: 'hush_forest',
        tone: 'truth',
        effects: {
          items: ['radioTape', 'headset'],
          lore: ['calTape', 'hushSignal'],
          stats: { clarity: -1 },
          ledger: 'You played Cal Ruin’s tape and listened to the silence.',
        },
      },
      {
        label: 'Answer the voice.',
        next: 'hush_forest',
        tone: 'cruel',
        effects: {
          flags: ['answeredHush'],
          stats: { mark: 2, clarity: -1 },
          lore: ['hushSignal'],
          ledger: 'You answered the voice on channel nine.',
        },
      },
      {
        label: 'Take the headset and cut the power.',
        next: 'hush_forest',
        tone: 'risk',
        effects: {
          items: ['headset'],
          stats: { resolve: 1 },
          lore: ['calTape'],
          ledger: 'You took the headset and killed the station lights.',
        },
      },
    ],
  },
  {
    id: 'hush_forest',
    kind: 'chase',
    area: 'hushForest',
    phase: 'night',
    image: '/assets/img/hush-forest.jpg',
    music: 'chase',
    location: 'The Tree Line',
    chapter: 'The Hush — The Listeners',
    tension: 10,
    text: [`The snow is full of voices. Some of them are yours.`],
    chase: {
      monster: 'A Listener',
      image: '/assets/img/monster-listener.jpg',
      intro: 'The trees are moving. Reach the tower.',
      seconds: 6,
      rounds: [
        {
          prompt: 'A voice calls your name from the left. Another from the right.',
          options: [
            { label: 'The transmitter hum', correct: true },
            { label: 'Your own footsteps' },
            { label: 'The crying' },
          ],
        },
        {
          prompt: 'The tree line opens. Three ways down.',
          options: [
            { label: 'The frozen creek' },
            { label: 'The service road', correct: true },
            { label: 'The red light' },
          ],
        },
        {
          prompt: 'It steps out of the snow wearing your face.',
          options: [
            { label: 'Switch off the torch', correct: true },
            { label: 'Call its name' },
            { label: 'Run at it' },
          ],
        },
      ],
      escape: 'hush_tower',
      caught: 'hush_caught',
      escapeEffects: { stats: { resolve: 1 }, ledger: 'You outran the Listeners in the trees.' },
      caughtEffects: { stats: { clarity: -2, mark: 2 }, ledger: 'A Listener caught you and let you go.' },
    },
  },
  {
    id: 'hush_caught',
    kind: 'scene',
    area: 'hushForest',
    phase: 'night',
    image: '/assets/img/monster-listener.jpg',
    music: 'hush-night',
    location: 'The Tree Line',
    chapter: 'The Hush — The Listeners',
    tension: 7,
    text: [
      `It holds your face in both hands and tries it on. For one second you see yourself from the outside: a person in the snow, mouth open, making no sound.

Then it steps back and lets you go. It wants you to reach the mast. It wants to hear what you will say into the microphone.`,
    ],
    choices: [
      {
        label: 'Climb to the tower.',
        next: 'hush_tower',
        tone: 'risk',
        effects: { stats: { resolve: 1 }, ledger: 'You climbed the steps to the mast.' },
      },
    ],
  },
  {
    id: 'hush_tower',
    kind: 'scene',
    area: 'hushTower',
    phase: 'night',
    image: '/assets/img/hush-tower.jpg',
    music: 'hush-night',
    location: 'The Mast',
    chapter: 'The Hush — Dead Air',
    tension: 9,
    enter: { lore: ['listeners'] },
    text: [
      `The mast platform is white with ice. The transmitter is still on. Below you, the tree line is full of pale figures, all of them looking up.

The voice on channel nine is your own now. It asks the question it has been waiting all night to ask: “Will you let me in?”`,
    ],
    choices: [
      {
        label: 'Broadcast the silence between the words.',
        next: 'hush_ending_true',
        req: { items: ['radioTape', 'headset'] },
        lockedHint: 'You cannot make the silence without the tape and the headset.',
        tone: 'truth',
        effects: { flags: ['brokeHush'], ledger: 'You broadcast the silence back into the Hush.' },
      },
      {
        label: 'Cut the mast cable and run.',
        next: 'hush_ending_wave',
        tone: 'risk',
        effects: { flags: ['cutMast'], ledger: 'You cut the mast cable and ran.' },
      },
      {
        label: 'Answer it.',
        next: 'hush_ending_dead',
        tone: 'cruel',
        effects: { flags: ['answeredTower'], stats: { mark: 2 }, ledger: 'You gave the Hush your voice.' },
      },
    ],
  },
  {
    id: 'hush_ending_true',
    kind: 'ending',
    area: 'hushTower',
    image: '/assets/img/hush-cover.jpg',
    music: 'ending-dawn',
    location: 'Relay 9',
    chapter: 'Ending',
    ending: {
      id: 'hush_true',
      numeral: 'I',
      title: 'A Voice in the Static',
      subtitle: 'Some silences are a kind of answer.',
      image: '/assets/img/hush-cover.jpg',
      tone: 'warm',
      quote: 'It cannot copy what you refuse to say.',
    },
    text: [
      `You patch Cal's tape into the transmitter and open the dead frequency. Then you do the one thing the Hush cannot do: you say nothing.

The silence goes out across the valley. The Listeners open their mouths to copy it, and there is nothing to copy. Their faces come apart like snow. The red light above the mast goes out.

In the morning, the snow has stopped. The station is cold and ordinary. On the desk, Cal's tape has wound itself to the end.`,
      `You walk down the six hundred steps. Halfway down, you hear a voice behind you — your own voice, saying *thank you* — and you do not turn around.`,
    ],
  },
  {
    id: 'hush_ending_wave',
    kind: 'ending',
    area: 'hushForest',
    image: '/assets/img/hush-forest.jpg',
    music: 'ending-dark',
    location: 'The Road Down',
    chapter: 'Ending',
    ending: {
      id: 'hush_wave',
      numeral: 'II',
      title: 'The Long Wave',
      subtitle: 'You got out. The signal did not.',
      image: '/assets/img/hush-forest.jpg',
      tone: 'strange',
      quote: 'A voice does not need a body. It needs a listener.',
    },
    text: [
      `You cut the cable. The mast comes down in a scream of metal, and the red light goes out. You run down the steps with the snow burning your lungs.

The station is behind you. The signal is not. Somewhere below, a car radio crackles on by itself. Then a telephone in a dark house begins to ring.

By morning the county has a new emergency broadcast. It gives the weather, the road closures, and then, very softly, a list of names. You hear yours last.`,
    ],
  },
  {
    id: 'hush_ending_dead',
    kind: 'ending',
    area: 'hushTower',
    image: '/assets/img/monster-listener.jpg',
    music: 'ending-hollow',
    location: 'Relay 9',
    chapter: 'Ending',
    ending: {
      id: 'hush_dead',
      numeral: 'III',
      title: 'Dead Air',
      subtitle: 'You have a wonderful voice for radio.',
      image: '/assets/img/monster-listener.jpg',
      tone: 'dark',
      quote: 'The Hush is the interval. You are the sound.',
    },
    text: [
      `“Yes,” you say. “Come in.”

The door at the bottom of the mast opens. The Listeners come up the stairs without hurrying. They do not touch you. They stand around you in the snow and wait, politely, for you to speak again.

You do. You speak for a long time. Your voice goes out across the valley at 2:13 every morning, reading the thoughts of whoever is listening, and you are very good at it. You always know exactly what they want to hear.`,
    ],
  },
]
