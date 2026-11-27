import type { Scene } from '../types'

export const prologueScenes: Scene[] = [
  {
    id: 'arrival',
    kind: 'scene',
    area: 'ashfall',
    phase: 'dusk',
    image: '/assets/img/tide-dusk.jpg',
    music: 'tide-dusk',
    location: 'The Sable Reservoir',
    chapter: 'Prologue — The Water Gives It Back',
    tension: 1,
    enter: { lore: ['letter'], flags: ['readLetter'] },
    text: [
      `The reservoir has given the town back.

It happens in dry years. The water pulls away from the roads, the roofs come up through the mud like teeth, and for a few weeks Ashfall is a place again instead of a rumour. You have seen the photographs. You have never seen it with your own eyes. You were eight when the county stopped pretending it was a town, and eighteen when you stopped pretending it was your home.

The letter is still on the passenger seat. You have read it forty times. You know it by heart.`,
      `A brass handbell hangs from the mooring post where the ferry used to tie up. It is green at the rim, the colour of old blood on copper. You remember it. Your mother rang it on the porch when supper was ready, and the sound carried all the way down to the water.

The chapel tower stands a half-mile out, black against the last light. The bell in it is huge and patient and has not rung in seven years.

At least, that is what you told yourself on the drive.`,
    ],
    choices: [
      {
        label: 'Take the handbell from the post.',
        sub: 'It is warm, as if someone has been holding it.',
        next: 'arrival_2',
        tone: 'strange',
        effects: {
          items: ['handbell'],
          flags: ['tookHandbell'],
          stats: { resolve: 1 },
          ledger: 'You took your mother’s handbell from the mooring post.',
        },
      },
      {
        label: 'Leave the bell. Walk into town.',
        sub: 'You came here to end something, not to carry it.',
        next: 'arrival_2',
        tone: 'neutral',
        effects: {
          flags: ['leftHandbell'],
          stats: { clarity: 1 },
          ledger: 'You left the handbell hanging on the post.',
        },
      },
      {
        label: 'Get back in the car and drive home.',
        sub: 'You can still choose the life you had this morning.',
        next: 'leave_early',
        tone: 'risk',
      },
    ],
  },
  {
    id: 'leave_early',
    kind: 'scene',
    area: 'ashfall',
    phase: 'dusk',
    image: '/assets/img/title.jpg',
    music: 'theme-title',
    location: 'The Sable Reservoir',
    chapter: 'Prologue — The Long Way Home',
    tension: 0,
    text: [
      `The engine turns over on the second try. The heater smells of dust. You sit with your hands on the wheel and watch the tower in the mirror, small and black and patient, while the road unspools behind you.

You are almost at the county line when the bell rings.

Not a recording. Not a memory. The sound comes up through the floor of the car, through the seat, through your teeth. Once. Twelve times. Then a pause so long you begin to breathe again.

You realise you have stopped the car. You realise you have been crying. You do not remember deciding to turn around.`,
    ],
    choices: [
      {
        label: 'Drive. Do not stop again.',
        sub: 'This ending is real. So is the bell.',
        next: 'ending_fled',
        tone: 'risk',
        effects: {
          ledger: 'You almost came back. You kept driving.',
        },
      },
      {
        label: 'Turn the car around.',
        sub: 'The road to Ashfall is shorter than it was.',
        next: 'arrival_2',
        tone: 'truth',
        effects: {
          stats: { resolve: 1 },
          ledger: 'You turned back at the county line.',
        },
      },
    ],
  },
  {
    id: 'arrival_2',
    kind: 'scene',
    area: 'ashfall',
    phase: 'dusk',
    image: '/assets/img/tide-dusk.jpg',
    music: 'tide-dusk',
    location: 'Ashfall — Main Street',
    chapter: 'Prologue — The Town That Was Taken Off the Map',
    tension: 1,
    enter: {
      lore: ['ashfall'],
      ledger: 'You walked into Ashfall as the light went down.',
    },
    text: [
      `The sign at the town line is still there. ASHFALL, it says. POP. 212. Someone has scratched out the number and written it again in chalk. The chalk has run in the rain.

The road is above the waterline, just. On either side the mud is full of ordinary things: a shoe, a telephone, a doll's pram with its wheels pointing at the sky. You keep walking. The chapel tower grows.

At 7:13 the bell rings.

The sun is still up. The sky is the colour of a bruise that has not finished forming. You count the tolls under your breath because your mother taught you to, and when you reach twelve you realise you have been counting for a long time and the bell is still going.`,
      `The thirteenth toll is so quiet you feel it more than hear it. It is not a sound. It is the shape a sound would make if the sound had been taken out of the air.

The bell rope is moving in the tower. There is no wind.`,
    ],
    choices: [
      {
        label: 'Read the flood marker on the chapel wall.',
        sub: 'The pencil line is at the height of your hand.',
        next: 'ward_approach',
        tone: 'truth',
        effects: {
          lore: ['floodline'],
          stats: { clarity: -1 },
          ledger: 'You read the floodline, and the pencil beneath it.',
        },
      },
      {
        label: 'Call Mara’s name.',
        sub: 'The town already knows you are here.',
        next: 'ward_approach',
        tone: 'strange',
        effects: {
          flags: ['calledMara'],
          stats: { resolve: 1, clarity: -1 },
          ledger: 'You called Mara’s name in the empty street.',
        },
      },
      {
        label: 'Follow the sound of running water.',
        sub: 'It is coming from the hospital.',
        next: 'ward_approach',
        tone: 'neutral',
      },
    ],
  },
]
