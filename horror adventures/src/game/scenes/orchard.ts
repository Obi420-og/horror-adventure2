import type { Scene } from '../types'

export const orchardScenes: Scene[] = [
  {
    id: 'orchard_approach',
    kind: 'scene',
    area: 'orchard',
    phase: 'dusk',
    image: '/assets/img/orchard-dusk.jpg',
    music: 'orchard-dusk',
    location: 'The Voss Orchard',
    chapter: 'The Rust Orchard',
    tension: 2,
    enter: {
      ledger: 'The bell turned the hour again. The orchard was waiting in its own evening.',
    },
    text: [
      `The road out of town runs between apple trees. They are dead, or they have been dead for so long that death has become a way of standing. Their branches are black and crooked and they do not move in the wind.

The orchard is planted in rows, like a church. You can see the scarecrow from the gate: a tall figure on a pole, a hat pulled low, a coat that might once have been good. There are crows on the crossbar. They do not fly away when you look at them.

At the far end of the rows, a farmhouse has one window lit.`,
      `You have been here before. You do not remember arriving. You remember the smell of the cider press and the sound of your mother's voice saying *don't go past the third row, Wren, the ground is soft there.*`,
    ],
    conditional: [
      {
        req: { flags: ['confessed'] },
        text: `The confession is still working its way through you. You feel lighter and worse at the same time, like a wound that has finally been cleaned.`,
      },
      {
        req: { flags: ['acceptedQuill'] },
        text: `When you breathe out, a note comes with it. The crows turn their heads toward the sound.`,
      },
    ],
    choices: [
      {
        label: 'Go to the farmhouse first.',
        sub: 'The light is on. Someone has been paying the bills.',
        next: 'orchard_farmhouse',
        sfx: 'door',
        tone: 'neutral',
      },
      {
        label: 'Speak to the scarecrow.',
        sub: 'It has been waiting longer than you have.',
        next: 'orchard_1',
        tone: 'strange',
      },
    ],
  },
  {
    id: 'orchard_farmhouse',
    kind: 'scene',
    area: 'orchard',
    phase: 'dusk',
    image: '/assets/img/orchard-dusk.jpg',
    music: 'orchard-dusk',
    location: 'The Voss Farmhouse',
    chapter: 'The Rust Orchard',
    tension: 2,
    jumpscare: { image: '/assets/img/monster-harvestman.jpg', flag: 'scareHarvestman', sound: 'scare' },
    enter: {
      lore: ['vossPact'],
      flags: ['truthOrchard'],
      ledger: 'You read the Voss covenant in the farmhouse kitchen.',
    },
    text: [
      `The kitchen is clean. That is the first wrong thing. The table has been laid for two, with a knife and a fork and a glass of water that has not evaporated in sixty-three years.

On the table, open, is a ledger bound in black leather. The first page is a covenant. The last page is a list of names, in alphabetical order, and every name has a date beside it and a space left for a date of death. Some of the spaces are filled in. Most are not.

On the hook by the stove hangs a boning knife. On the shelf, a tin of lamp oil and a box of matches. On the mantelpiece, a photograph of a man with a wide, tired face and a hat pulled low.`,
      `The man in the photograph is wearing the same coat as the scarecrow.`,
    ],
    choices: [
      {
        label: 'Take the boning knife.',
        sub: 'It is heavier than it looks.',
        next: 'orchard_1',
        tone: 'neutral',
        effects: {
          items: ['knife'],
          stats: { resolve: 1 },
          ledger: 'You took the knife from the Voss kitchen.',
        },
      },
      {
        label: 'Take the lamp oil and matches.',
        sub: 'The label on the tin shows an apple tree on fire.',
        next: 'orchard_1',
        tone: 'risk',
        effects: {
          items: ['oil', 'matches'],
          stats: { mark: 1 },
          ledger: 'You took the lamp oil and matches from the Voss kitchen.',
        },
      },
      {
        label: 'Take nothing. Leave the house as it was.',
        sub: 'Someone still lives here. In a manner of speaking.',
        next: 'orchard_1',
        tone: 'mercy',
        effects: {
          stats: { clarity: 1 },
          ledger: 'You left the Voss farmhouse untouched.',
        },
      },
    ],
  },
  {
    id: 'orchard_1',
    kind: 'scene',
    area: 'orchard',
    phase: 'dusk',
    image: '/assets/img/orchard-dusk.jpg',
    music: 'orchard-dusk',
    location: 'The Voss Orchard — Third Row',
    chapter: 'The Rust Orchard',
    tension: 3,
    text: [
      `The scarecrow's head turns before you reach it. There is nothing inside the burlap but a smell of apples and old rain, and yet it has a voice, and the voice is tired and amused and very old.

“Edith's girl,” says Absalom Voss. “The one who ran.”

The crows lift off the crossbar and settle again. He does not move his arms. They are tied to the crossbar with rope that has grown into the wood.

“I've been out here a long time. Longer than the trees. I know what the bell wants and what it costs and what happens when it gets tired of being fed. Cut me down and I'll tell you. Or don't. I'm not going anywhere.”`,
      `The rope creaks. It sounds like a question.`,
    ],
    conditional: [
      {
        req: { flags: ['savedSilas'] },
        text: `Silas is standing at the edge of the rows, far enough away that the crows ignore him. He is looking at the scarecrow the way children look at adults who are about to do something embarrassing.`,
      },
      {
        req: { flags: ['truthOrchard'] },
        text: `You have read the covenant. You know the clause he is about to use. You know it says *never by one hand alone*, and you know what the town did to him when he tried to obey it.`,
      },
    ],
    choices: [
      {
        label: 'Hear him out.',
        sub: 'He has had sixty-three years to get his story straight.',
        next: 'orchard_2',
        tone: 'truth',
        effects: {
          flags: ['heardVoss'],
          lore: ['voss'],
          ledger: 'You listened to Absalom Voss.',
        },
      },
      {
        label: 'Cut him down.',
        sub: 'The rope is old. The knife is sharp.',
        next: 'orchard_2',
        req: { items: ['knife'] },
        lockedHint: 'You have nothing to cut the rope with.',
        tone: 'mercy',
        effects: {
          flags: ['freedVoss'],
          items: ['noose', 'ring'],
          lore: ['voss'],
          stats: { resolve: 1 },
          ledger: 'You cut Absalom Voss down from the crossbar.',
        },
      },
      {
        label: 'Pour the oil over him and strike a match.',
        sub: 'The orchard has been feeding on this town for a hundred years.',
        next: 'orchard_2',
        req: { items: ['oil', 'matches'] },
        lockedHint: 'You did not bring a fire.',
        tone: 'cruel',
        effects: {
          flags: ['burnedOrchard'],
          stats: { resolve: 1, mark: 2 },
          ledger: 'You set Absalom Voss alight.',
        },
      },
      {
        label: 'Turn your back on him.',
        sub: 'He is already dead. Let him stay dead.',
        next: 'orchard_2',
        tone: 'cruel',
        effects: {
          flags: ['ignoredVoss'],
          stats: { mark: 1, clarity: 1 },
          ledger: 'You turned your back on the scarecrow.',
        },
      },
    ],
  },
  {
    id: 'orchard_2',
    kind: 'scene',
    area: 'orchard',
    phase: 'dusk',
    image: '/assets/img/orchard-dusk.jpg',
    music: 'orchard-dusk',
    location: 'The Orchard — The Names',
    chapter: 'The Rust Orchard',
    tension: 3,
    text: [
      `Behind the third row the ground is soft. The trees here are older and their roots come up out of the soil like hands.

There are stones under the roots. Each one has a name on it. You can read a few before you stop: ROE. KELL. ANSELM. VOSS. The dates are all 1962.

At the end of the row is a stone with no name. It has been kept very clean. There is a bronze sliver pushed into the soil beside it, bright against the black earth, and when you touch it the whole orchard goes quiet.`,
      `The roots are warm. The stone with no name is exactly the size of your hand.`,
    ],
    conditional: [
      {
        req: { flags: ['freedVoss'] },
        text: `Absalom is sitting against the oldest tree, rubbing the rope burns on his wrists. He does not look at the stones. “I wrote every one of them down,” he says. “Didn't do a damn bit of good.”`,
      },
      {
        req: { flags: ['burnedOrchard'] },
        text: `Behind you, the scarecrow is burning without smoke. The fire has not spread to the trees. It is waiting for something.`,
      },
      {
        req: { flags: ['ignoredVoss'] },
        text: `Somewhere in the rows, a voice says your name. You do not look. It says it again, closer.`,
      },
    ],
    choices: [
      {
        label: 'Dig up the name-stones.',
        sub: 'If no one remembers them, the orchard will keep doing it for you.',
        next: 'orchard_bell',
        tone: 'truth',
        effects: {
          flags: ['namesKnown', 'truthOrchard'],
          items: ['shardOrchard'],
          lore: ['theNames'],
          stats: { clarity: -1, resolve: 1 },
          ledger: 'You dug up the names the orchard had swallowed.',
        },
      },
      {
        label: 'Take only the bronze splinter.',
        sub: 'You cannot carry two hundred names. You can carry this.',
        next: 'orchard_bell',
        tone: 'neutral',
        effects: {
          items: ['shardOrchard'],
          stats: { clarity: -1 },
          ledger: 'You took a bronze splinter from the roots.',
        },
      },
      {
        label: 'Set fire to the mound.',
        sub: 'Burn the names and the bell will have nothing left to hold.',
        next: 'orchard_bell',
        req: { items: ['oil', 'matches'] },
        lockedHint: 'You have no oil and no matches.',
        tone: 'cruel',
        effects: {
          flags: ['burnedNames'],
          stats: { mark: 2, clarity: -1 },
          ledger: 'You burned the names under the orchard.',
        },
      },
      {
        label: 'Leave the dead alone.',
        sub: 'You are not the keeper of this place. Not yet.',
        next: 'orchard_bell',
        tone: 'neutral',
        effects: {
          stats: { clarity: 1 },
          ledger: 'You left the names in the ground.',
        },
      },
    ],
  },
  {
    id: 'orchard_bell',
    kind: 'bell',
    area: 'orchard',
    phase: 'dusk',
    image: '/assets/img/bell.jpg',
    music: null,
    location: 'The Bell of Ashfall',
    chapter: 'The Rust Orchard',
    bell: 3,
    next: 'orchard_night_1',
    text: [
      `The third toll rolls down the valley and through the roots.

In the orchard, every stone turns over at once, like a mouth trying to speak.`,
    ],
  },
  {
    id: 'orchard_night_1',
    kind: 'scene',
    area: 'orchard',
    phase: 'night',
    image: '/assets/img/orchard-night.jpg',
    music: 'orchard-night',
    location: 'The Orchard — The Cider Press',
    chapter: 'The Rust Orchard — Night',
    tension: 6,
    text: [
      `The orchard at night is a different orchard. The rows are longer. The trees have moved closer together.

Something is walking between them.

It is very tall and it is made of the things a farm uses to take a life: a scythe, a hook, a length of chain, a cider press screw, all of it lashed together with rope and lit from inside by a red glow. Its head is a rusted bucket and its hands are many.

The Harvestman.

It has not seen you yet. It is listening to the ground.`,
    ],
    conditional: [
      {
        req: { flags: ['freedVoss'] },
        text: `Absalom steps out of the trees beside you, noose in one hand, ring in the other. “That's my oldest mistake,” he says. “I made it the night I stopped ringing.”`,
      },
      {
        req: { flags: ['burnedOrchard'] },
        text: `The scarecrow is still burning behind you, a red flower in the dark. The Harvestman keeps turning its bucket toward the light, as if it has forgotten which way the fire is supposed to come from.`,
      },
      {
        req: { flags: ['ignoredVoss'] },
        text: `The voice in the rows has stopped saying your name. It is closer now.`,
      },
      {
        req: { flags: ['savedSilas'] },
        text: `Silas is hiding under the cider press. You can see his eyes. He has his hands over his ears.`,
      },
    ],
    choices: [
      {
        label: 'Call Absalom’s name.',
        sub: 'The orchard remembers its keeper.',
        next: 'orchard_night_2',
        req: { flags: ['freedVoss'] },
        lockedHint: 'There is no one here who can answer.',
        tone: 'mercy',
        effects: {
          flags: ['vossHelped'],
          lore: ['voss'],
          stats: { resolve: 1 },
          ledger: 'You called Absalom Voss out of the trees.',
        },
      },
      {
        label: 'Hold up the iron ring.',
        sub: 'A signet is a kind of name.',
        next: 'orchard_night_2',
        req: { items: ['ring'] },
        lockedHint: 'You have no token the orchard would know.',
        tone: 'strange',
        effects: {
          flags: ['vossHelped'],
          stats: { resolve: 1, clarity: 1 },
          ledger: 'You held up the Voss ring in the dark.',
        },
      },
      {
        label: 'Throw Absalom’s noose around its neck.',
        sub: 'A hanged man knows what a rope is for.',
        next: 'orchard_night_2',
        req: { items: ['noose'] },
        lockedHint: 'You have no rope that would hold it.',
        tone: 'strange',
        effects: {
          flags: ['vossHelped', 'boundHarvestman'],
          stats: { resolve: 1, clarity: 1 },
          ledger: 'You bound the Harvestman with Absalom’s noose.',
        },
      },
      {
        label: 'Hide inside the cider press.',
        sub: 'It smells of apples and iron. It smells of every harvest.',
        next: 'orchard_night_2',
        tone: 'risk',
        effects: {
          flags: ['hidPress'],
          stats: { clarity: -1, resolve: -1 },
          ledger: 'You hid inside the cider press.',
        },
      },
      {
        label: 'Pour the oil and light the rows.',
        sub: 'Burn the whole orchard. Let it have nothing to walk through.',
        next: 'orchard_night_2',
        req: { items: ['oil', 'matches'] },
        lockedHint: 'You have no oil and no matches.',
        tone: 'cruel',
        effects: {
          flags: ['burnedOrchard'],
          stats: { mark: 2, resolve: 1 },
          ledger: 'You set the orchard on fire.',
        },
      },
      {
        label: 'Run for the tree line.',
        sub: 'You are done being brave for tonight.',
        next: 'orchard_night_2',
        tone: 'risk',
        effects: {
          stats: { resolve: -1, clarity: -1, mark: 1 },
          ledger: 'You ran from the Harvestman.',
        },
      },
    ],
  },
  {
    id: 'orchard_night_2',
    kind: 'scene',
    area: 'orchard',
    phase: 'night',
    image: '/assets/img/orchard-night.jpg',
    music: 'orchard-night',
    location: 'The Orchard — The Oldest Tree',
    chapter: 'The Rust Orchard — Night',
    tension: 5,
    text: [
      `You are on the ground, and the dark is not as dark as it was. The Harvestman is gone. In its place, at the foot of the oldest apple tree, there is a shape under a coat: a man kneeling in the roots, his hands over his face.

“I stopped at nine,” Absalom says. “I was drunk and I was angry and I was tired of ringing for a town that never came to church. I thought one night off. One night.”

The roots have grown through his coat. The ring on his hand catches the red light.`,
      `Above the trees, the bell is still ringing the echo of the third toll. The dark has a grain to it now, like the inside of a photograph.`,
    ],
    conditional: [
      {
        req: { flags: ['vossHelped'] },
        text: `He looks up. His face is not a scarecrow's face. It is the face from the photograph, tired and wide, and it is wet. “You called my name,” he says. “Nobody's done that in sixty years.”`,
      },
      {
        req: { flags: ['burnedOrchard'] },
        text: `The orchard is burning behind him. He does not seem to notice. The fire is very quiet, and it gives off no smoke, and it smells of apples.`,
      },
      {
        req: { flags: ['hidPress'] },
        text: `Your hands are sticky with old cider. Your ears are ringing. You can still hear the press screw turning, although you know it is not.`,
      },
    ],
    choices: [
      {
        label: 'Take the splinter from the scarecrow’s chest.',
        sub: 'The bronze has been keeping something in.',
        next: 'orchard_out',
        tone: 'strange',
        effects: {
          items: ['shardOrchard'],
          lore: ['theNames'],
          stats: { clarity: -1 },
          ledger: 'You pulled a bronze splinter from the scarecrow’s chest.',
        },
      },
      {
        label: 'Ask Voss what the bell wants.',
        sub: 'He has been on the other side of the rope.',
        next: 'orchard_out',
        req: { flags: ['freedVoss'] },
        lockedHint: 'The orchard keeps its keeper to itself.',
        tone: 'truth',
        effects: {
          flags: ['truthOrchard', 'heardCovenant'],
          lore: ['crack'],
          stats: { resolve: 1 },
          ledger: 'Absalom Voss told you about the crack in the bell.',
        },
      },
      {
        label: 'Leave before the fire reaches the house.',
        sub: 'There is nothing here you can carry.',
        next: 'orchard_out',
        tone: 'neutral',
        effects: {
          stats: { clarity: 1 },
          ledger: 'You left the orchard to its roots.',
        },
      },
    ],
  },
  {
    id: 'orchard_out',
    kind: 'scene',
    area: 'orchard',
    phase: 'night',
    image: '/assets/img/orchard-night.jpg',
    music: 'orchard-night',
    location: 'The Orchard — South Gate',
    chapter: 'The Rust Orchard — Night',
    tension: 4,
    text: [
      `The gate is where you left it. Beyond it, the reservoir shines like a held breath.

The water is closer than it was. It has come up the road while you were in the trees, and now it touches the bottom of the gate, and it is waiting with the patience of something that has all the time in the world.

Out on the water, a light is moving. A boat.`,
    ],
    conditional: [
      {
        req: { flags: ['vossHelped'] },
        text: `Absalom's voice follows you to the gate. “Don't ring it thirteen,” he calls. “Whatever it promises you. Don't.”`,
      },
      {
        req: { flags: ['burnedOrchard'] },
        text: `The orchard burns behind you all the way to the waterline. You can see the reflection of the fire in the reservoir: a second orchard, upside down, burning upward.`,
      },
    ],
    choices: [
      {
        label: 'Walk down to the water.',
        next: 'tide_approach',
        tone: 'neutral',
        effects: {
          ledger: 'You left the orchard and went down to the reservoir.',
        },
      },
    ],
  },
]
