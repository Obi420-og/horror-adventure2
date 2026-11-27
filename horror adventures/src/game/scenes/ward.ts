import type { Scene } from '../types'

export const wardScenes: Scene[] = [
  {
    id: 'ward_approach',
    kind: 'scene',
    area: 'ward',
    phase: 'dusk',
    image: '/assets/img/ward-dusk.jpg',
    music: 'ward-dusk',
    location: 'St. Cordelia’s Hospital',
    chapter: 'The Drowned Ward',
    tension: 2,
    text: [
      `St. Cordelia's is a long low building with its windows boarded from the inside. The emergency sign still works. It buzzes and stutters and paints the wet asphalt green.

There are three ambulances in the bay. Their doors are open. Their stretchers are gone. One of them has been running for sixty-three years; the engine is warm under your hand.

The front doors are open too. Water lies an inch deep across the lobby floor, perfectly still, moving very slightly against the slope of the ground. Upward.`,
    ],
    conditional: [
      {
        req: { flags: ['calledMara'] },
        text: `Your voice comes back to you from the doorway, delayed and thin, as if someone in the building is repeating your sister's name to herself.`,
      },
    ],
    choices: [
      {
        label: 'Go in through the emergency doors.',
        sub: 'The water will take your shoes first.',
        next: 'ward_1',
        sfx: 'door',
        tone: 'risk',
        effects: { stats: { resolve: 1 }, ledger: 'You entered St. Cordelia’s through the emergency doors.' },
      },
      {
        label: 'Follow the wheelchair tracks to the side entrance.',
        sub: 'They are fresh. They go both ways.',
        next: 'ward_1',
        tone: 'strange',
        effects: { flags: ['sideEntrance'], stats: { clarity: -1 }, ledger: 'You followed the wheelchair tracks.' },
      },
      {
        label: 'Read the evacuation notice taped to the door.',
        sub: 'The tape has held for sixty-three years.',
        next: 'ward_1',
        tone: 'truth',
        effects: {
          lore: ['kellLog'],
          stats: { clarity: -1 },
          ledger: 'You read the evacuation notice. It was never sent.',
        },
      },
    ],
  },
  {
    id: 'ward_1',
    kind: 'scene',
    area: 'ward',
    phase: 'dusk',
    image: '/assets/img/ward-dusk.jpg',
    music: 'ward-dusk',
    location: 'St. Cordelia’s — East Corridor',
    chapter: 'The Drowned Ward',
    tension: 2,
    text: [
      `The corridor is longer than it was from the outside. Doors pass on either side, each one shut, each one with a number. The water reflects the ceiling lights and doubles them, so that the whole hall seems to be floating upside down.

The boy is behind door nine.

You know he is a boy the way you know a room is occupied: by the quality of the silence. Then he speaks.

“Are you the keeper?”`,
      `His voice is small and hoarse, the voice of someone who has been counting for a very long time. Under the door, a strip of wet light. Something moves across it. Then a hand, palm up, waiting.

“Mara said you'd come,” he says. “She said you'd be tall. She didn't say you'd be scared.”`,
    ],
    conditional: [
      {
        req: { flags: ['sideEntrance'] },
        text: `The wheelchair is folded against the wall beside door nine. Its seat is wet. There is no one in the corridor who could have left it there.`,
      },
    ],
    choices: [
      {
        label: 'Open the door.',
        sub: 'He is nine years old. That is the whole argument.',
        next: 'ward_records',
        tone: 'mercy',
        effects: {
          flags: ['savedSilas', 'metSilas'],
          lore: ['silas'],
          stats: { resolve: 1 },
          ledger: 'You opened the door for the boy in room nine.',
        },
      },
      {
        label: 'Slide the key out from under the door.',
        sub: 'He will not be able to follow you. You will be faster.',
        next: 'ward_records',
        tone: 'cruel',
        effects: {
          flags: ['tookKey', 'metSilas'],
          items: ['boyKey'],
          lore: ['silas'],
          stats: { mark: 1 },
          ledger: 'You took the key from a child’s hand.',
        },
      },
      {
        label: 'Ask him who he is.',
        sub: 'He has been waiting a long time to be asked.',
        next: 'ward_boy',
        tone: 'neutral',
      },
      {
        label: 'Walk past door nine.',
        sub: 'You are not here for him.',
        next: 'ward_records',
        tone: 'cruel',
        effects: {
          flags: ['ignoredSilas'],
          stats: { clarity: -1 },
          ledger: 'You walked past the boy in room nine.',
        },
      },
    ],
  },
  {
    id: 'ward_boy',
    kind: 'scene',
    area: 'ward',
    phase: 'dusk',
    image: '/assets/img/ward-dusk.jpg',
    music: 'ward-dusk',
    location: 'St. Cordelia’s — Room Nine',
    chapter: 'The Drowned Ward',
    tension: 2,
    text: [
      `“Silas,” he says. “Silas Roe. I'm nine. I've been nine for a while.”

He tells you about the water. It came up through the floor while he was asleep, he says, and it was warm, like a bath, and the doctor carried him upstairs and held a cloth over his face and said *shh, shh, it's the quiet cure, it doesn't hurt*. He says he woke up in room nine and the doctor was still there, only taller.

“He counts my breaths,” Silas says. “He gets to nine and then he starts again.”

The hand under the door does not move. “If you open the door, I can help you. I know the way out. I've had a long time to learn it.”`,
      `A pause. The water at your feet shivers.

“You don't have to believe me,” he says. “Just don't leave me in here with him.”`,
    ],
    choices: [
      {
        label: 'Open the door. Promise him.',
        sub: 'A promise is a thing the dark can hear.',
        next: 'ward_records',
        tone: 'mercy',
        effects: {
          flags: ['savedSilas', 'promisedSilas', 'metSilas'],
          lore: ['silas'],
          stats: { resolve: 1 },
          ledger: 'You promised Silas you would not leave him.',
        },
      },
      {
        label: 'Take the key. You might need it more than he does.',
        sub: 'The key is cold. It will stay cold.',
        next: 'ward_records',
        tone: 'cruel',
        effects: {
          flags: ['tookKey', 'metSilas'],
          items: ['boyKey'],
          lore: ['silas'],
          stats: { mark: 1 },
          ledger: 'You took Silas’s key and left him behind the door.',
        },
      },
      {
        label: 'Tell him you cannot help him.',
        sub: 'It is not a lie. It is not the truth either.',
        next: 'ward_records',
        tone: 'cruel',
        effects: {
          flags: ['ignoredSilas', 'metSilas'],
          lore: ['silas'],
          stats: { clarity: -1 },
          ledger: 'You told Silas you could not help him.',
        },
      },
    ],
  },
  {
    id: 'ward_records',
    kind: 'scene',
    area: 'ward',
    phase: 'dusk',
    image: '/assets/img/ward-dusk.jpg',
    music: 'ward-dusk',
    location: 'St. Cordelia’s — Records Office',
    chapter: 'The Drowned Ward',
    tension: 2,
    enter: { lore: ['keepers'] },
    text: [
      `The records office is at the end of the corridor, and the water is deeper here. Files float in the drawers like jellyfish. The smell is wet paper and something sweeter underneath, something that has been left out.

On the desk, open, is an admission book. The last entry is in a doctor's hard, slanting hand. Beside it, pinned to the wall at the height of a child, is a drawing.

Two figures under a bell. One of them is holding the other's hand. The crayon is still bright.`,
      `There is a box of matches in your coat pocket. You do not know why you brought them. You know why you brought them.`,
    ],
    conditional: [
      {
        req: { flags: ['savedSilas'] },
        text: `Silas waits in the doorway with his hands in his pockets. He does not look at the admission book. “That's him,” he says, very quietly. “That's the doctor's writing.”`,
      },
      {
        req: { flags: ['tookKey'] },
        text: `The wet key turns in your pocket. Once. Twice. You take it out. It is still. When you put it away, it turns again, as if someone on the other side is trying the lock.`,
      },
      {
        req: { flags: ['ignoredSilas'] },
        text: `You can hear him counting through the wall. You try not to count with him. You get to nine.`,
      },
    ],
    choices: [
      {
        label: 'Read Kell’s last entry.',
        sub: 'Some things are worse for being understood.',
        next: 'ward_stair',
        tone: 'truth',
        effects: {
          flags: ['readKell', 'truthWard'],
          items: ['drawing'],
          lore: ['kellLog'],
          stats: { clarity: -1 },
          ledger: 'You read Dr. Kell’s last entry.',
        },
      },
      {
        label: 'Take the ledger and the drawing.',
        sub: 'Evidence. Or a weapon. You are not sure yet.',
        next: 'ward_stair',
        tone: 'neutral',
        effects: {
          flags: ['readKell', 'truthWard'],
          items: ['drawing', 'kellLedger'],
          lore: ['kellLog'],
          ledger: 'You took Kell’s ledger and the child’s drawing.',
        },
      },
      {
        label: 'Burn the admission book.',
        sub: 'If no one can read it, it cannot be true.',
        next: 'ward_stair',
        tone: 'cruel',
        effects: {
          flags: ['burnedLog'],
          stats: { resolve: 1, mark: 1 },
          ledger: 'You burned the record of what Kell did.',
        },
      },
      {
        label: 'Leave it all where it lies.',
        sub: 'You came here for Mara, not for the dead.',
        next: 'ward_stair',
        tone: 'neutral',
        effects: {
          stats: { clarity: 1 },
          ledger: 'You left the records room untouched.',
        },
      },
    ],
  },
  {
    id: 'ward_stair',
    kind: 'scene',
    area: 'ward',
    phase: 'dusk',
    image: '/assets/img/ward-dusk.jpg',
    music: 'ward-dusk',
    location: 'St. Cordelia’s — West Stairwell',
    chapter: 'The Drowned Ward',
    tension: 3,
    text: [
      `The stairwell goes down into black water. You can see the top step, the second, the third, and then nothing. The water is so still it looks like a hole cut in the floor.

There is a sliver of bronze caught in the handrail. It is warm when you touch it. It hums, very faintly, the way a struck bell hums after you have stopped hearing it.

When you close your eyes you are twelve years old, standing in the choir loft with your sister's hand in yours, and the water is climbing the stairs behind you, and you are deciding what kind of person you are going to be.`,
      `The memory has edges. It has been handled so often the edges are soft.`,
    ],
    conditional: [
      {
        req: { flags: ['savedSilas'] },
        text: `“Don't look down there,” Silas says from the top of the stairs. “That's where the quiet is.”`,
      },
      {
        req: { flags: ['tookKey'] },
        text: `The key in your pocket is wet. It was not wet before.`,
      },
    ],
    choices: [
      {
        label: 'Take the bronze splinter.',
        sub: 'It fits in your palm like it was made for it.',
        next: 'ward_bell',
        tone: 'strange',
        effects: {
          items: ['shardWard'],
          flags: ['hasSplinter'],
          ledger: 'You took a splinter of the bell from the stairwell.',
        },
      },
      {
        label: 'Touch the water and listen.',
        sub: 'The drowned have been trying to get your attention.',
        next: 'ward_bell',
        tone: 'truth',
        effects: {
          flags: ['heardWater'],
          lore: ['drownedNames'],
          stats: { resolve: 1, clarity: -2 },
          ledger: 'You listened to the water under St. Cordelia’s.',
        },
      },
      {
        label: 'Leave it. Climb back into the light.',
        sub: 'Some things should stay where they fell.',
        next: 'ward_bell',
        tone: 'neutral',
        effects: {
          stats: { clarity: 1 },
          ledger: 'You left the bronze in the handrail.',
        },
      },
    ],
  },
  {
    id: 'ward_bell',
    kind: 'bell',
    area: 'ward',
    phase: 'dusk',
    image: '/assets/img/bell.jpg',
    music: null,
    location: 'The Bell of Ashfall',
    chapter: 'The Drowned Ward',
    bell: 1,
    next: 'ward_night_1',
    text: [
      `The bell rings from the chapel across the water, and the hospital goes dark between one breath and the next.

It is not the dark of a power cut. It is the dark of a room that has been waiting for you to leave. Beneath it, something begins to count.`,
    ],
  },
  {
    id: 'ward_night_1',
    kind: 'scene',
    area: 'ward',
    phase: 'night',
    image: '/assets/img/ward-night.jpg',
    music: 'ward-night',
    location: 'St. Cordelia’s — East Corridor',
    chapter: 'The Drowned Ward — Night',
    tension: 5,
    jumpscare: { image: '/assets/img/monster-surgeon.jpg', flag: 'scareSurgeon', sound: 'scare' },
    text: [
      `The corridor has changed. The water is knee-deep, and the ceiling lights are red, and the doors are all open now. Every room is full of the same dark.

At the far end, where the double doors used to be, there is a man.

He is very tall and very thin, and he is wearing a surgeon's apron that has been wet for a long time. His face is a pale blur, not because you cannot see it, but because it will not stay still. One of his hands is a hand. The other is holding something curved and bright.

“You're carrying a memory in your chest,” he says. “I can hear it rattling. Hold still. I was very good at removing things.”`,
    ],
    conditional: [
      {
        req: { flags: ['savedSilas'] },
        text: `Silas's small wet hand finds yours. He is shaking. “Don't let him touch you,” he whispers. “That's how he does it.”`,
      },
      {
        req: { flags: ['tookKey'] },
        text: `Behind you, door nine is closed again. The key in your pocket is turning. You can hear the lock fighting itself.`,
      },
      {
        req: { flags: ['ignoredSilas'] },
        text: `From behind door nine, a boy's voice counts to nine. Then it says your name.`,
      },
      {
        req: { flags: ['heardWater'] },
        text: `The water has a taste in your mouth now, iron and sugar. You can hear the drowned saying something under the floor. It might be your name. It might be a warning.`,
      },
    ],
    choices: [
      {
        label: 'Say his name: Mordecai Kell.',
        sub: 'A named thing is a smaller thing.',
        next: 'ward_chase',
        req: { flags: ['readKell'] },
        lockedHint: 'You do not know his name.',
        tone: 'truth',
        effects: {
          flags: ['namedKell'],
          lore: ['kell'],
          stats: { resolve: 1 },
          ledger: 'You spoke Dr. Kell’s name in the dark.',
        },
      },
      {
        label: 'Hold up the child’s drawing.',
        sub: 'He drew this. He was nine.',
        next: 'ward_chase',
        req: { items: ['drawing'] },
        lockedHint: 'You have nothing to show him.',
        tone: 'mercy',
        effects: {
          flags: ['kellWept'],
          lore: ['kell'],
          stats: { resolve: 1, clarity: 1 },
          ledger: 'You showed the surgeon what he had done.',
        },
      },
      {
        label: 'Let him cut the memory out.',
        sub: 'It will not hurt. He promised it will not hurt.',
        next: 'ward_chase',
        tone: 'cruel',
        effects: {
          flags: ['cutMemory', 'forgotMara'],
          stats: { clarity: -2, mark: 2 },
          ledger: 'You let Dr. Kell cut a memory out of you.',
        },
      },
      {
        label: 'Run.',
        sub: 'The water is only knee-deep. To him.',
        next: 'ward_chase',
        tone: 'risk',
        effects: {
          flags: ['ranWard'],
          stats: { resolve: -1, mark: 1 },
          ledger: 'You ran from the surgeon.',
        },
      },
    ],
  },
  {
    id: 'ward_chase',
    kind: 'chase',
    area: 'ward',
    phase: 'night',
    image: '/assets/img/ward-night.jpg',
    music: 'chase',
    location: 'St. Cordelia’s — Flooded Wing',
    chapter: 'The Drowned Ward — Run',
    tension: 10,
    text: [`The surgeon is behind you. The water is rising. The corridor has stopped being a corridor.`],
    chase: {
      monster: 'The Quiet Cure',
      image: '/assets/img/monster-surgeon.jpg',
      intro: 'He is not running. He does not need to.',
      seconds: 6,
      rounds: [
        {
          prompt: 'The corridor forks. Where do you go?',
          options: [
            { label: 'The stairwell', correct: true },
            { label: 'Room nine' },
            { label: 'The morgue' },
          ],
        },
        {
          prompt: 'The fire door is chained. What now?',
          options: [
            { label: 'The laundry chute', correct: true },
            { label: 'The window' },
            { label: 'Under the gurney' },
          ],
        },
        {
          prompt: 'His hand closes on the rail behind you.',
          options: [
            { label: 'Keep climbing', correct: true },
            { label: 'Let go' },
            { label: 'Turn around' },
          ],
        },
      ],
      escape: 'ward_out',
      caught: 'ward_caught',
      escapeEffects: { stats: { resolve: 1 }, ledger: 'You outran Dr. Kell through the flooded ward.' },
      caughtEffects: { stats: { clarity: -2, mark: 2 }, ledger: 'Kell caught you, and took something with him.' },
    },
  },
  {
    id: 'ward_caught',
    kind: 'scene',
    area: 'ward',
    phase: 'night',
    image: '/assets/img/monster-surgeon.jpg',
    music: 'ward-night',
    location: 'St. Cordelia’s — The Quiet Room',
    chapter: 'The Drowned Ward — The Quiet Cure',
    tension: 7,
    text: [
      `You wake on a gurney with a clean sheet over you and a hole where a memory used to be.

Kell is gone. The door is open. You cannot remember what you are running from, but your legs do.`,
    ],
    choices: [
      {
        label: 'Run for the ambulance bay.',
        next: 'ward_out',
        tone: 'risk',
        effects: { stats: { resolve: 1 }, ledger: 'You ran without knowing why.' },
      },
    ],
  },
  {
    id: 'ward_out',
    kind: 'scene',
    area: 'ward',
    phase: 'night',
    image: '/assets/img/ward-night.jpg',
    music: 'ward-night',
    location: 'St. Cordelia’s — Ambulance Bay',
    chapter: 'The Drowned Ward — Night',
    tension: 4,
    text: [
      `You come out into a night that has no moon. The rain has stopped, but the air is full of water anyway, suspended and shining.

Behind you, St. Cordelia's is dark. In front of you, the street runs uphill toward St. Verity's, and every window in the church is lit.

Somewhere inside you, the memory of the bell is still ringing. It has a shape now. It has a direction. It is pulling you toward the singing.`,
    ],
    conditional: [
      {
        req: { flags: ['savedSilas'] },
        text: `Silas is beside you, barefoot on the wet asphalt. He does not look back at the hospital. “I don't want to go to the church,” he says. “But I think I have to.”`,
      },
      {
        req: { flags: ['ignoredSilas'] },
        text: `You are alone. You keep checking, the way you check a pocket for a key you know you have lost.`,
      },
      {
        req: { flags: ['cutMemory'] },
        text: `You cannot remember the way to the car. You cannot remember the car. You follow the singing because it is the only thing that knows where you are.`,
      },
    ],
    choices: [
      {
        label: 'Walk toward the singing.',
        sub: 'The church has been waiting for you.',
        next: 'choir_approach',
        tone: 'neutral',
        effects: {
          ledger: 'You followed the choir across the flooded town.',
        },
      },
      {
        label: 'Stop and wash the blood from your hands.',
        sub: 'The rain is clean. You are not.',
        next: 'choir_approach',
        tone: 'mercy',
        effects: {
          stats: { clarity: 1 },
          ledger: 'You washed your hands in the rain.',
        },
      },
    ],
  },
]
