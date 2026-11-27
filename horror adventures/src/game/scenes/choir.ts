import type { Scene } from '../types'

export const choirScenes: Scene[] = [
  {
    id: 'choir_approach',
    kind: 'scene',
    area: 'choir',
    phase: 'dusk',
    image: '/assets/img/choir-dusk.jpg',
    music: 'choir-dusk',
    location: 'St. Verity’s Church',
    chapter: 'The Hollow Choir',
    tension: 2,
    enter: {
      ledger: 'The bell turned the hour backward. You arrived at St. Verity’s in evening light.',
    },
    text: [
      `You step out of the ambulance bay and the street is gold again. Evening. Not the same evening: the rain has already happened, the puddles have already dried at the edges, and the light is coming from the wrong side of the sky.

The bell has turned the hour backward. It wants you to see the whole thing.

St. Verity's stands at the top of the hill with its doors wide open. The choir is practising. You can hear them from the bottom of the steps: forty-seven voices, no words, a hymn made entirely of breath.`,
      `There is a graveyard along the east wall. The stones are small. You can see that from here. You choose not to look at them yet.`,
    ],
    conditional: [
      {
        req: { flags: ['savedSilas'] },
        text: `Silas stops at the bottom of the steps. “I'm not allowed in there,” he says. “The singing makes me sleepy.”`,
      },
      {
        req: { flags: ['cutMemory'] },
        text: `You do not know why the hymn makes your chest hurt. You only know that it does, and that the hurt is shaped like a name.`,
      },
    ],
    choices: [
      {
        label: 'Walk the graveyard before you go in.',
        sub: 'Forty-seven small stones. You can do the arithmetic.',
        next: 'choir_graveyard',
        tone: 'truth',
      },
      {
        label: 'Enter by the front doors.',
        sub: 'The hymn is already inside you.',
        next: 'choir_1',
        sfx: 'door',
        tone: 'neutral',
      },
      {
        label: 'Wait on the steps and listen.',
        sub: 'Sometimes a song is a warning.',
        next: 'choir_1',
        tone: 'strange',
        effects: {
          flags: ['listenedChoir'],
          lore: ['hymn'],
          stats: { clarity: -1 },
          ledger: 'You stood on the steps and listened to the choir.',
        },
      },
    ],
  },
  {
    id: 'choir_graveyard',
    kind: 'scene',
    area: 'choir',
    phase: 'dusk',
    image: '/assets/img/choir-dusk.jpg',
    music: 'choir-dusk',
    location: 'St. Verity’s — East Yard',
    chapter: 'The Hollow Choir',
    tension: 2,
    jumpscare: { image: '/assets/img/monster-choirmaster.jpg', flag: 'scareChoirYard', sound: 'scare' },
    text: [
      `Forty-seven stones, no names. Just dates and ages. The oldest is twelve. The youngest is six.

At the end of the row, set apart from the others, is a stone with no name and no date. It has been kept very clean. Someone has left a small brass bell on top of it, and a handful of apple pips, and a drawing of two figures holding hands.

The hymn drifts over the wall. It has no words, but the stones seem to lean toward it.`,
      `You kneel. The grass is wet. Under the forty-seventh stone, something is growing that is not grass.`,
    ],
    conditional: [
      {
        req: { flags: ['savedSilas'] },
        text: `Silas will not come into the yard. He waits by the gate with his back turned, counting the crows on the wall.`,
      },
    ],
    choices: [
      {
        label: 'Read the names cut into the wall.',
        sub: 'They are written at the height of a child’s hand.',
        next: 'choir_1',
        tone: 'truth',
        effects: {
          flags: ['sawGraves', 'truthChoir'],
          lore: ['theFortySeven'],
          stats: { resolve: 1, clarity: -1 },
          ledger: 'You read the names of the forty-seven.',
        },
      },
      {
        label: 'Take the brass bell from the blank stone.',
        sub: 'It is not the handbell. It is much older.',
        next: 'choir_1',
        tone: 'strange',
        effects: {
          flags: ['tookGraveBell'],
          stats: { mark: 1 },
          lore: ['theFortySeven'],
          ledger: 'You took the little bell from the blank grave.',
        },
      },
      {
        label: 'Leave the graves and go inside.',
        sub: 'The living need you more. Assuming there are any.',
        next: 'choir_1',
        tone: 'neutral',
      },
    ],
  },
  {
    id: 'choir_1',
    kind: 'scene',
    area: 'choir',
    phase: 'dusk',
    image: '/assets/img/choir-dusk.jpg',
    music: 'choir-dusk',
    location: 'St. Verity’s — Confessional',
    chapter: 'The Hollow Choir',
    tension: 2,
    text: [
      `The nave is full of light and dust. The pews are empty. The choir is singing from somewhere above, in the gallery, where you cannot see them.

The confessional is by the north wall. The curtain is half drawn. Inside, a man is breathing.

“Wren Vale,” says Father Anselm. His voice is dry and kind, like a hand on a fever. “You came. I've been hearing your footsteps since you were twelve.”

A pause. The hymn holds its breath.

“What did you do?”`,
    ],
    conditional: [
      {
        req: { flags: ['heardWater'] },
        text: `The water you listened to in the hospital has left a taste in your mouth. The priest waits for you to speak around it.`,
      },
    ],
    choices: [
      {
        label: 'Tell him the truth. You let go of the rope.',
        sub: 'You have been carrying this since you were twelve.',
        next: 'choir_2',
        tone: 'truth',
        effects: {
          flags: ['confessed'],
          lore: ['wrenTruth'],
          stats: { clarity: 1, resolve: 1 },
          ledger: 'You confessed that you let go of the rope.',
        },
      },
      {
        label: 'Lie. You were never here.',
        sub: 'It is a small lie. It has only been growing for seven years.',
        next: 'choir_2',
        tone: 'cruel',
        effects: {
          flags: ['lied'],
          stats: { mark: 1, clarity: -1 },
          ledger: 'You lied to Father Anselm.',
        },
      },
      {
        label: 'Say nothing.',
        sub: 'Silence is also an answer. It is the one he is used to.',
        next: 'choir_2',
        tone: 'neutral',
        effects: {
          flags: ['stayedSilent'],
          stats: { clarity: -1 },
          ledger: 'You gave Father Anselm nothing.',
        },
      },
      {
        label: 'Ask him what he did.',
        sub: 'The confessional has two sides for a reason.',
        next: 'choir_1b',
        tone: 'strange',
      },
    ],
  },
  {
    id: 'choir_1b',
    kind: 'scene',
    area: 'choir',
    phase: 'dusk',
    image: '/assets/img/choir-dusk.jpg',
    music: 'choir-dusk',
    location: 'St. Verity’s — Confessional',
    chapter: 'The Hollow Choir',
    tension: 3,
    enter: { lore: ['anselm'], flags: ['heardAnselm'] },
    text: [
      `“I locked the doors,” he says. “The water was in the street. The children wanted to run to their mothers. I told them the bell would hold. I told them to sing.”

His voice does not shake. That is the terrible thing about it. He has had sixty-three years to practise.

“I have asked God whether it was love or murder. He has not answered. I thought perhaps He was waiting for someone else to ask.”

The curtain moves, although there is no wind.

“So. What did you do, Wren?”`,
    ],
    choices: [
      {
        label: 'Tell him the truth. You let go of the rope.',
        next: 'choir_2',
        tone: 'truth',
        effects: {
          flags: ['confessed'],
          lore: ['wrenTruth'],
          stats: { clarity: 1, resolve: 1 },
          ledger: 'You confessed that you let go of the rope.',
        },
      },
      {
        label: 'Tell him it was not his fault.',
        sub: 'A lie is still a kindness if you mean it.',
        next: 'choir_2',
        tone: 'mercy',
        effects: {
          flags: ['absolvedAnselm'],
          stats: { clarity: 1 },
          ledger: 'You told Father Anselm it was not his fault.',
        },
      },
      {
        label: 'Tell him it was.',
        sub: 'The truth can be a knife. He has been waiting for one.',
        next: 'choir_2',
        tone: 'cruel',
        effects: {
          flags: ['condemnedAnselm'],
          stats: { mark: 1, clarity: -1 },
          ledger: 'You told Father Anselm he killed them.',
        },
      },
    ],
  },
  {
    id: 'choir_2',
    kind: 'scene',
    area: 'choir',
    phase: 'dusk',
    image: '/assets/img/choir-dusk.jpg',
    music: 'choir-dusk',
    location: 'St. Verity’s — Nave',
    chapter: 'The Hollow Choir',
    tension: 3,
    text: [
      `The nave is warm. It should not be warm. The candles along the altar are burning, and the air above them bends as if something is sitting very close.

The choir register lies open on the altar rail. MARA VALE, it says, SOPRANO, AGE NINE. And beneath, in a different hand, your own name, crossed out so hard the paper has torn.

Beside the register there is a hymn book, a row of unlit candles, and a gap in the altar cloth where something has been hidden.`,
      `Above you, in the gallery, the children sing on. They have been singing since 1962.`,
    ],
    conditional: [
      {
        req: { flags: ['confessed'] },
        text: `The church feels warmer since you spoke. One of the candles leans toward you, as if it has recognized a voice.`,
      },
      {
        req: { flags: ['lied'] },
        text: `The candles lean away from you. Every one of them.`,
      },
      {
        req: { flags: ['absolvedAnselm'] },
        text: `The air above the altar has relaxed, very slightly, like a held breath let go.`,
      },
    ],
    choices: [
      {
        label: 'Take the hymn book.',
        sub: 'The last page has been torn out. You can still feel where it was.',
        next: 'choir_bell',
        tone: 'strange',
        effects: {
          flags: ['truthChoir'],
          items: ['hymnBook'],
          lore: ['hymn'],
          ledger: 'You took the hymn book from the altar.',
        },
      },
      {
        label: 'Light a candle for the forty-seven.',
        sub: 'It is not much. It is not nothing.',
        next: 'choir_bell',
        tone: 'mercy',
        effects: {
          flags: ['candleLit', 'truthChoir'],
          lore: ['theFortySeven'],
          stats: { clarity: 1, resolve: 1 },
          ledger: 'You lit a candle for the forty-seven.',
        },
      },
      {
        label: 'Search the altar for the bronze splinter.',
        sub: 'The cloth is hiding something shaped like a bell.',
        next: 'choir_bell',
        tone: 'neutral',
        effects: {
          flags: ['truthChoir'],
          items: ['shardChoir'],
          stats: { clarity: -1 },
          ledger: 'You found a splinter of bronze beneath the altar cloth.',
        },
      },
    ],
  },
  {
    id: 'choir_bell',
    kind: 'bell',
    area: 'choir',
    phase: 'dusk',
    image: '/assets/img/bell.jpg',
    music: null,
    location: 'The Bell of Ashfall',
    chapter: 'The Hollow Choir',
    bell: 2,
    next: 'choir_night_1',
    text: [
      `The second toll goes through the church like a needle through cloth. Every candle in Ashfall leans toward the sound.

The children stop singing. In the silence, one of them begins to cry.`,
    ],
  },
  {
    id: 'choir_night_1',
    kind: 'scene',
    area: 'choir',
    phase: 'night',
    image: '/assets/img/choir-night.jpg',
    music: 'choir-night',
    location: 'St. Verity’s — Nave',
    chapter: 'The Hollow Choir — Night',
    tension: 6,
    text: [
      `The candles are out. The window is a red wound in the wall. The pews are full of children.

They are not moving. They are not breathing. They are singing, all forty-seven of them, and the sound comes from the air above their heads because their mouths are full of water.

At the altar, a man in a black coat raises a tuning fork.

“You're late,” says Ambrose Quill. “We've been rehearsing.”`,
      `He strikes the fork against the altar. The note goes through you like a wire. Every child turns their head at once.

“One voice is missing,” he says. “Mara's. The bell has been ringing with a hole in it for seven years. I can fix that. I only need a voice that belongs to the same blood.”`,
    ],
    conditional: [
      {
        req: { flags: ['confessed'] },
        text: `The children do not look at you the way they look at Quill. The one nearest the aisle—a girl with a green ribbon—reaches out and takes your hand. Her fingers are warm.`,
      },
      {
        req: { flags: ['lied'] },
        text: `The girl with the green ribbon looks at you and opens her mouth. Water spills out. She closes it. She does not look at you again.`,
      },
      {
        req: { flags: ['candleLit'] },
        text: `Your candle is the only one still burning. It sits on the altar rail, small and stubborn, and the dark will not come near it.`,
      },
    ],
    choices: [
      {
        label: 'Sing with the children.',
        sub: 'You do not know the words. There are no words.',
        next: 'choir_night_2',
        tone: 'mercy',
        effects: {
          flags: ['sangWithChoir'],
          lore: ['hymn'],
          stats: { clarity: -2, resolve: 1 },
          ledger: 'You sang the wordless hymn with the forty-seven.',
        },
      },
      {
        label: 'Ask Quill for the bell’s name.',
        sub: 'He has been inside it. He knows what it calls itself.',
        next: 'choir_name',
        req: { flags: ['confessed'] },
        lockedHint: 'You have not given him anything true. He will not give you anything back.',
        tone: 'truth',
      },
      {
        label: 'Saw through the bell rope with the bronze splinter.',
        sub: 'Let the bell fall. Let all of it fall.',
        next: 'choir_night_2',
        req: { shards: 1 },
        lockedHint: 'You have nothing sharp enough to cut it.',
        tone: 'risk',
        effects: {
          flags: ['cutRope'],
          stats: { clarity: 1, resolve: 1, mark: 1 },
          ledger: 'You cut the bell rope with a splinter of the bell.',
        },
      },
      {
        label: 'Accept Quill’s offer. Give the choir your voice.',
        sub: 'You would never have to leave. You would never have to remember.',
        next: 'choir_night_2',
        tone: 'cruel',
        effects: {
          flags: ['acceptedQuill'],
          lore: ['quill'],
          stats: { mark: 2, clarity: -2 },
          ledger: 'You offered your voice to the choirmaster.',
        },
      },
    ],
  },
  {
    id: 'choir_name',
    kind: 'scene',
    area: 'choir',
    phase: 'night',
    image: '/assets/img/choir-night.jpg',
    music: 'choir-night',
    location: 'St. Verity’s — Altar',
    chapter: 'The Hollow Choir — Night',
    tension: 5,
    enter: {
      flags: ['knowsBellName'],
      lore: ['bellName', 'quill'],
      ledger: 'Ambrose Quill told you the bell’s name.',
    },
    text: [
      `Quill lowers the tuning fork. For a moment he is not a monster. He is a tired man in a wet coat who has been teaching the same lesson for sixty-three years.

“Vesper,” he says. “That's its name. Not the hour. The star that comes out before the dark does.”

He tells you the rest quickly, as if he has been waiting to say it. The bell was made to call people home. It has been calling for a hundred and thirty-four years and no one has come. It is not evil. It is lonely, and loneliness in a thing that size becomes a kind of weather.

“A bell cannot ring and listen at the same time,” he says. “If you say its name while it is ringing, it will have to choose.”

The children wait. The red window burns.`,
    ],
    conditional: [
      {
        req: { flags: ['sangWithChoir'] },
        text: `The girl with the green ribbon is still holding your hand. “Say it,” she whispers. “Say it where it can hear.”`,
      },
    ],
    choices: [
      {
        label: 'Say the name aloud.',
        sub: 'Vesper. The word feels like a key turning.',
        next: 'choir_night_2',
        tone: 'truth',
        effects: {
          stats: { resolve: 1 },
          ledger: 'You spoke the bell’s name in St. Verity’s.',
        },
      },
      {
        label: 'Keep the name behind your teeth.',
        sub: 'A name is the only thing you have that it does not.',
        next: 'choir_night_2',
        tone: 'strange',
        effects: {
          stats: { clarity: 1, mark: 1 },
          ledger: 'You kept the bell’s name to yourself.',
        },
      },
    ],
  },
  {
    id: 'choir_night_2',
    kind: 'scene',
    area: 'choir',
    phase: 'night',
    image: '/assets/img/choir-night.jpg',
    music: 'choir-night',
    location: 'St. Verity’s — Bell Tower Door',
    chapter: 'The Hollow Choir — Night',
    tension: 6,
    text: [
      `The tower door is open. Beyond it, the rope goes up into the dark like a vein.

Quill has not followed you. He is standing at the altar with his tuning fork held against his chest, and the children are singing again, and the sound is not a hymn anymore. It is a question.

Behind you, the church begins to fill with water. It comes in under the doors, through the walls, out of the mouths of the children. It is warm. It smells of apples.

There is a shard of bronze on the altar rail, where your candle was. It was not there before.`,
    ],
    conditional: [
      {
        req: { flags: ['cutRope'] },
        text: `The bell rope ends in a clean cut. Above you, the bell shifts on its yoke with a sound like a held breath. The children are watching the ceiling.`,
      },
      {
        req: { flags: ['acceptedQuill'] },
        text: `Your throat is full of a note you did not choose. When the children sing, your mouth moves with them. You have already given him more than you meant to.`,
      },
      {
        req: { flags: ['sangWithChoir'] },
        text: `The forty-seven have stopped singing. They are waiting for you to decide what the silence means.`,
      },
    ],
    choices: [
      {
        label: 'Climb the bell rope into the belfry.',
        sub: 'Your hands will remember the way. They have done this before.',
        next: 'choir_chase',
        tone: 'risk',
        effects: {
          items: ['shardChoir'],
          lore: ['theFortySeven'],
          stats: { resolve: 1 },
          ledger: 'You climbed into the belfry at St. Verity’s.',
        },
      },
      {
        label: 'Ring the handbell three times.',
        sub: 'Answer the choir with something small.',
        next: 'choir_chase',
        req: { items: ['handbell'] },
        lockedHint: 'You left the handbell on the mooring post.',
        tone: 'strange',
        effects: {
          flags: ['answeredChoir'],
          items: ['shardChoir'],
          lore: ['hymn'],
          stats: { clarity: 1, resolve: 1 },
          ledger: 'You answered the choir with your mother’s handbell.',
        },
      },
      {
        label: 'Open the hymn book and sing the tenth breath.',
        sub: 'The last page is torn out. You know what belongs there.',
        next: 'choir_chase',
        req: { items: ['hymnBook'] },
        lockedHint: 'You left the hymn book on the altar.',
        tone: 'truth',
        effects: {
          flags: ['answeredChoir', 'sangTenthBreath'],
          items: ['shardChoir'],
          lore: ['hymn', 'theThirteenth'],
          stats: { clarity: 1, resolve: 1 },
          ledger: 'You sang the tenth breath from the missing page.',
        },
      },
      {
        label: 'Take the splinter and run.',
        sub: 'You cannot save the dead. You can still save yourself.',
        next: 'choir_chase',
        tone: 'risk',
        effects: {
          items: ['shardChoir'],
          stats: { mark: 1 },
          ledger: 'You took the bronze splinter and ran from St. Verity’s.',
        },
      },
    ],
  },
  {
    id: 'choir_chase',
    kind: 'chase',
    area: 'choir',
    phase: 'night',
    image: '/assets/img/choir-night.jpg',
    music: 'chase',
    location: 'St. Verity’s — The Bell Tower',
    chapter: 'The Hollow Choir — Run',
    tension: 10,
    text: [`Forty-seven voices rise behind you. The stairs go up into the dark, and the dark is singing.`],
    chase: {
      monster: 'Ambrose Quill',
      image: '/assets/img/monster-choirmaster.jpg',
      intro: 'The choir is between you and the door.',
      seconds: 6,
      rounds: [
        {
          prompt: 'The aisle is full of children. Where do you step?',
          options: [
            { label: 'The pews' },
            { label: 'The altar rail', correct: true },
            { label: 'The font' },
          ],
        },
        {
          prompt: 'The rope is gone. The tower stairs are not.',
          options: [
            { label: 'Up', correct: true },
            { label: 'The crypt' },
            { label: 'The window' },
          ],
        },
        {
          prompt: 'Quill is at the top of the stairs with his fork raised.',
          options: [
            { label: 'Cover your ears', correct: true },
            { label: 'Take the fork' },
            { label: 'Sing back' },
          ],
        },
      ],
      escape: 'choir_out',
      caught: 'choir_caught',
      escapeEffects: { stats: { resolve: 1 }, ledger: 'You escaped the choir by covering your ears.' },
      caughtEffects: { stats: { clarity: -2, mark: 2 }, ledger: 'The choir caught you, and taught you a note.' },
    },
  },
  {
    id: 'choir_caught',
    kind: 'scene',
    area: 'choir',
    phase: 'night',
    image: '/assets/img/monster-choirmaster.jpg',
    music: 'choir-night',
    location: 'St. Verity’s — Gallery',
    chapter: 'The Hollow Choir — A New Voice',
    tension: 8,
    text: [
      `You come back to yourself in the choir gallery with a hymn in your mouth and no memory of learning it.

Quill is watching from the altar. He inclines his head, the way he must have done for forty-seven other children. “Better,” he says. “Now go. You have a bell to answer.”`,
    ],
    choices: [
      {
        label: 'Leave the church.',
        next: 'choir_out',
        tone: 'risk',
        effects: { stats: { resolve: 1 }, ledger: 'You left the choir with a song you did not want.' },
      },
    ],
  },
  {
    id: 'choir_out',
    kind: 'scene',
    area: 'choir',
    phase: 'night',
    image: '/assets/img/choir-night.jpg',
    music: 'choir-night',
    location: 'St. Verity’s — West Door',
    chapter: 'The Hollow Choir — Night',
    tension: 4,
    text: [
      `You come out through the west door into air that tastes of apples.

The church behind you is silent. The church in front of you—the one across the valley, the one you walked to this evening—is still lit. You can see both of them at once, which should not be possible.

The street bends downhill toward the orchard. Somewhere out there, in the dark between the trees, a scarecrow is waiting.`,
    ],
    conditional: [
      {
        req: { flags: ['confessed'] },
        text: `Your confession is still in your mouth, warm and strange, like a coin you have been holding for years.`,
      },
      {
        req: { flags: ['lied'] },
        text: `The lie has got into your clothes. You can smell it: wet paper, candle smoke, something left too long in a drawer.`,
      },
      {
        req: { flags: ['acceptedQuill'] },
        text: `When you open your mouth to breathe, a note comes out. It is not your voice. It is very beautiful. It makes you want to be sick.`,
      },
    ],
    choices: [
      {
        label: 'Follow the smell of apples.',
        sub: 'The orchard is the last place the town buried anything.',
        next: 'orchard_approach',
        tone: 'neutral',
        effects: {
          ledger: 'You left St. Verity’s and walked toward the orchard.',
        },
      },
      {
        label: 'Look back at the church one last time.',
        sub: 'Forty-seven small faces in the gallery window.',
        next: 'orchard_approach',
        tone: 'mercy',
        effects: {
          stats: { clarity: 1 },
          lore: ['theFortySeven'],
          ledger: 'You looked back at the forty-seven before you left.',
        },
      },
    ],
  },
]
