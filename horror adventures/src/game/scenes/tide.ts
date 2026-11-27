import type { Scene } from '../types'

export const tideScenes: Scene[] = [
  {
    id: 'tide_approach',
    kind: 'scene',
    area: 'tide',
    phase: 'dusk',
    image: '/assets/img/tide-dusk.jpg',
    music: 'tide-dusk',
    location: 'The Sable Reservoir — North Shore',
    chapter: 'The Black Tide',
    tension: 3,
    enter: {
      ledger: 'You reached the reservoir as the last light went out of the sky.',
    },
    text: [
      `The shore is the same shore you arrived on, but the jetty is gone. In its place, a rowboat is pulled up on the mud, oars shipped, a lantern hanging from the bow.

Out on the water, the drowned chapel stands in its own reflection. You can see the bell in the tower, black against a sky that has forgotten how to be dark. It is the only thing in Ashfall that has not moved.

Between you and the chapel, the reservoir is glass.`,
      `The boat knows what it is for. You can feel it.`,
    ],
    conditional: [
      {
        req: { flags: ['freedVoss'] },
        text: `Absalom's ring is warm in your pocket. It has been getting warmer since you reached the shore.`,
      },
      {
        req: { flags: ['burnedOrchard'] },
        text: `The orchard fire has followed you. Not the flames—the smell. Apples and paraffin, all the way down to the water.`,
      },
      {
        req: { flags: ['savedSilas'] },
        text: `Silas is sitting in the bow of the boat as if he has been there all along. “I don't like boats,” he says. “But I know the way.”`,
      },
    ],
    choices: [
      {
        label: 'Take the lantern.',
        sub: 'A small light for a large dark.',
        next: 'tide_1',
        tone: 'mercy',
        effects: {
          items: ['lantern'],
          stats: { resolve: 1 },
          ledger: 'You took the lantern from the boat.',
        },
      },
      {
        label: 'Take the rope.',
        sub: 'You may need to tie something down. Or someone.',
        next: 'tide_1',
        tone: 'risk',
        effects: {
          flags: ['hasRope'],
          stats: { resolve: 1 },
          ledger: 'You coiled the boat’s rope and took it with you.',
        },
      },
      {
        label: 'Leave both. Push off.',
        sub: 'The water will provide. That is what the water does.',
        next: 'tide_1',
        sfx: 'water',
        tone: 'strange',
        effects: {
          stats: { clarity: 1 },
          ledger: 'You pushed off from the shore with nothing.',
        },
      },
    ],
  },
  {
    id: 'tide_1',
    kind: 'scene',
    area: 'tide',
    phase: 'dusk',
    image: '/assets/img/tide-dusk.jpg',
    music: 'tide-dusk',
    location: 'The Sable Reservoir',
    chapter: 'The Black Tide',
    tension: 4,
    text: [
      `The oars make no sound. The water is so still that each stroke opens a wound in it and the wound closes behind you without a ripple.

Halfway across, the boat begins to drift against the current.

You can see them under the surface. Not faces—shapes. Dozens of them, pale as drowned paper, turning slowly beneath the boat. They are not swimming. They are listening.

One of them reaches up and puts its palm against the hull.`,
      `The chapel is closer now. The bell is very large. You can see the crack in it from here, a black line running from the lip toward the crown like a river on a map.`,
    ],
    conditional: [
      {
        req: { items: ['handbell'] },
        text: `The handbell in your pocket has begun to hum. It has never done that before.`,
      },
      {
        req: { flags: ['savedSilas'] },
        text: `Silas kneels in the bow and looks over the side. “They're not trying to hurt us,” he says. “They're trying to remember.”`,
      },
      {
        req: { flags: ['acceptedQuill'] },
        text: `Your throat aches with someone else's note. When the oars break the water, the sound comes out of you before you can stop it.`,
      },
    ],
    choices: [
      {
        label: 'Look down into the water.',
        sub: 'Two hundred and twelve faces. You know some of them.',
        next: 'tide_2',
        tone: 'truth',
        effects: {
          flags: ['lookedIntoWater'],
          lore: ['drownedNames'],
          stats: { resolve: 1, clarity: -2 },
          ledger: 'You looked into the water and listened.',
        },
      },
      {
        label: 'Keep your eyes on the far shore.',
        sub: 'The dead have waited this long. They can wait a little longer.',
        next: 'tide_2',
        tone: 'neutral',
        effects: {
          stats: { clarity: 1 },
          ledger: 'You kept your eyes on the far shore.',
        },
      },
      {
        label: 'Hold the lantern over the water.',
        sub: 'Let them see a face that is still above the surface.',
        next: 'tide_2',
        req: { items: ['lantern'] },
        lockedHint: 'You left the lantern on the shore.',
        tone: 'mercy',
        effects: {
          flags: ['lanternLit', 'lookedIntoWater'],
          lore: ['drownedNames'],
          stats: { resolve: 1, clarity: -1 },
          ledger: 'You held the lantern over the drowned.',
        },
      },
      {
        label: 'Ring the handbell over the water.',
        sub: 'Let them know the keeper’s family is here.',
        next: 'tide_2',
        req: { items: ['handbell'] },
        lockedHint: 'You left the bell on the mooring post.',
        tone: 'strange',
        effects: {
          flags: ['calledDrowned'],
          lore: ['drownedNames'],
          stats: { resolve: 1, mark: 1 },
          ledger: 'You rang the handbell over the drowned.',
        },
      },
    ],
  },
  {
    id: 'tide_2',
    kind: 'scene',
    area: 'tide',
    phase: 'dusk',
    image: '/assets/img/tide-dusk.jpg',
    music: 'tide-dusk',
    location: 'The Drowned Chapel',
    chapter: 'The Black Tide',
    tension: 4,
    jumpscare: { image: '/assets/img/monster-drowned.jpg', flag: 'scareMara', sound: 'scare' },
    enter: { lore: ['mara'] },
    text: [
      `The chapel is full of water up to the second pew, and the water is full of light. Mara is standing in it.

She is twenty-four. She looks it. She also looks nine, and seventeen, and very old. Her hair is tied back with a piece of bell rope. There is rope around her wrist, too, and the other end goes up into the dark.

For a moment neither of you says anything. Seven years is a physical thing. It stands between you, breathing.

“You came,” she says. It is not an accusation. It is not relief. It is closer to wonder.`,
      `The bell hangs above her. It is enormous. The crack in it is ajar, not open, not closed, like a door someone is holding their shoulder against.`,
    ],
    conditional: [
      {
        req: { flags: ['cutMemory'] },
        text: `You know her. You do not know how. The word *sister* arrives late, like a guest who was not invited. She sees it in your face and something in her goes quiet.`,
      },
      {
        req: { flags: ['confessed'] },
        text: `You have already said the worst thing out loud tonight. It should make this easier. It makes everything more real.`,
      },
      {
        req: { flags: ['savedSilas'] },
        text: `Silas hangs back by the door. He looks at Mara and Mara looks at him, and something passes between them that you will never be part of.`,
      },
    ],
    choices: [
      {
        label: 'Tell her the truth. You let go.',
        sub: 'She has been waiting seven years to hear it.',
        next: 'tide_3',
        tone: 'truth',
        effects: {
          flags: ['toldMara'],
          items: ['shardTide'],
          lore: ['wrenTruth'],
          stats: { clarity: 1, resolve: 1 },
          ledger: 'You told Mara you let go of the rope.',
        },
      },
      {
        label: 'Hold her.',
        sub: 'Words can wait. The water has taken enough.',
        next: 'tide_3',
        tone: 'mercy',
        effects: {
          flags: ['heldMara'],
          items: ['shardTide'],
          stats: { clarity: 1, resolve: 1 },
          ledger: 'You held your sister.',
        },
      },
      {
        label: 'Ask about your mother.',
        sub: 'Edith walked into this water. You want to know what she saw.',
        next: 'tide_3',
        tone: 'strange',
        effects: {
          lore: ['edith'],
          stats: { clarity: -1 },
          ledger: 'You asked Mara about your mother.',
        },
      },
      {
        label: 'Ask why she called you here.',
        sub: 'There is always a reason. There is usually more than one.',
        next: 'tide_3',
        tone: 'neutral',
        effects: {
          flags: ['heardMara'],
          stats: { clarity: 1 },
          ledger: 'You asked Mara why she wrote to you.',
        },
      },
      {
        label: 'Tie the boat to the altar with your rope.',
        sub: 'Whatever happens, the water will not take the way back.',
        next: 'tide_3',
        req: { flags: ['hasRope'] },
        lockedHint: 'You did not bring a rope.',
        tone: 'risk',
        effects: {
          flags: ['boatTied'],
          stats: { resolve: 1 },
          ledger: 'You tied the boat to the altar.',
        },
      },
    ],
  },
  {
    id: 'tide_3',
    kind: 'scene',
    area: 'tide',
    phase: 'dusk',
    image: '/assets/img/tide-dusk.jpg',
    music: 'tide-dusk',
    location: 'The Bell Chamber',
    chapter: 'The Black Tide',
    tension: 5,
    enter: {
      lore: ['crack', 'keepers', 'theThirteenth', 'bellCast'],
      ledger: 'Mara told you what the thirteenth toll would do.',
    },
    text: [
      `She takes you up the tower stairs. The water follows, a step behind, like a dog.

The bell chamber is open to the sky. Vesper hangs from its yoke, huge and green and trembling very slightly, and the crack in it goes all the way up. Inside the bell, there are letters. Thousands of them, tiny and dark, turning slowly in the air.

“Every toll takes a memory,” Mara says. “I have nineteen left. I've written them on the wall so I can read them back.” She touches the stone. “I wrote your name first.”

She tells you the rest quickly, as if she has been holding it for seven years. The bell is not a lock. It is a mouth. The keeper is not a guardian. The keeper is a meal, and the town has been passing the plate for a hundred and thirty-four years.`,
      `“Tonight it rings thirteen,” she says. “I can't do it again. I'm not asking you to take my place. I'm asking you to stay until it's over. I don't want to be alone.”`,
      `The rope is in her hand. She holds it out to you.`,
    ],
    conditional: [
      {
        req: { flags: ['toldMara'] },
        text: `She has not let go of your sleeve since you told her. There is a bronze splinter in the palm of her other hand, already warm.`,
      },
      {
        req: { flags: ['heldMara'] },
        text: `She is standing very close. She smells of rain and rope and the same soap your mother used.`,
      },
      {
        req: { flags: ['forgotMara'] },
        text: `You are holding the hand of a stranger. She is holding the hand of someone she used to know. Both of you are trying very hard.`,
      },
    ],
    choices: [
      {
        label: 'Promise to take her place.',
        sub: 'One hand. One town. One more night.',
        next: 'tide_bell',
        tone: 'mercy',
        effects: {
          flags: ['promisedMara'],
          stats: { resolve: 1, mark: 1 },
          ledger: 'You promised Mara you would take her place.',
        },
      },
      {
        label: 'Refuse. There has to be another way.',
        sub: 'You did not come all this way to feed the bell.',
        next: 'tide_bell',
        tone: 'risk',
        effects: {
          flags: ['refusedMara'],
          stats: { resolve: 1 },
          ledger: 'You refused to let Mara pass you the rope.',
        },
      },
      {
        label: 'Ask what the bell is really for.',
        sub: 'There is a difference between a lock and a mouth.',
        next: 'tide_bell',
        tone: 'truth',
        effects: {
          flags: ['heardCovenant'],
          lore: ['theThirteenth'],
          stats: { clarity: -1 },
          ledger: 'You asked what the bell was really for.',
        },
      },
      {
        label: 'Take the splinter from her palm.',
        sub: 'Four pieces. A bell is still a bell in pieces.',
        next: 'tide_bell',
        tone: 'strange',
        effects: {
          items: ['shardTide'],
          stats: { clarity: 1 },
          ledger: 'Mara pressed a bronze splinter into your palm.',
        },
      },
    ],
  },
  {
    id: 'tide_bell',
    kind: 'bell',
    area: 'tide',
    phase: 'dusk',
    image: '/assets/img/bell.jpg',
    music: null,
    location: 'The Bell of Ashfall',
    chapter: 'The Black Tide',
    bell: 13,
    next: 'finale',
    text: [
      `The thirteenth toll does not come from the tower.

It comes from underneath the water, from the roots of the orchard, from the walls of the hospital, from the mouths of the forty-seven. It comes from the inside of your own chest, where you have been keeping a sound for seven years.

The bell opens.`,
    ],
  },
  {
    id: 'finale',
    kind: 'scene',
    area: 'tide',
    phase: 'night',
    image: '/assets/img/bell.jpg',
    music: 'finale',
    location: 'The Drowned Chapel — The Thirteenth Toll',
    chapter: 'The Black Tide — The Thirteenth Toll',
    tension: 9,
    enter: { lore: ['theHollow'] },
    text: [
      `The crack runs from lip to crown. The bell splits with a sound like a town being taken off a map.

Water comes up through the floor. It is black and warm and full of voices. The drowned rise with it—not as bodies, but as pressure, as memory, as a hundred and thirty-four years of names nobody said out loud. They fill the chapel until the air is thick with them.

Mara is still holding the rope. Her wrist is bleeding where it has cut into her. She is saying something you cannot hear.

The bell hangs open above you, both halves of it, the names inside pouring out like light.`,
      `You have one moment. The town has been waiting for it since before you were born.`,
    ],
    conditional: [
      {
        req: { flags: ['savedSilas'] },
        text: `Silas is standing in the water beside you, waist-deep. He is holding the wet key up like a candle. “I'm here,” he says. “I'm not going back in the room.”`,
      },
      {
        req: { flags: ['freedVoss'] },
        text: `Absalom Voss is in the doorway with his noose in one hand and his ring in the other. He looks like a man who has finally been allowed to attend his own funeral.`,
      },
      {
        req: { flags: ['confessed'] },
        text: `The words you said in the confessional are still in your mouth, and they are the only thing in the chapel that belongs to you.`,
      },
      {
        req: { flags: ['namesKnown'] },
        text: `You know their names. Not all of them—but enough. The stones under the orchard are speaking in your voice.`,
      },
      {
        req: { flags: ['acceptedQuill'] },
        text: `The note in your throat is trying to get out. If you open your mouth, it will not be your voice that comes out.`,
      },
      {
        req: { flags: ['cutMemory'] },
        text: `You do not know who the woman on the rope is. You know that you cannot leave her. That will have to be enough.`,
      },
      {
        req: { flags: ['burnedNames'] },
        text: `The names are ash. The bell is open, and there is nothing inside it to read, and the water is coming anyway.`,
      },
    ],
    choices: [
      {
        label: 'Speak the names. Make the town a witness.',
        sub: 'A bell cannot ring and listen at the same time.',
        next: 'ending_dawn',
        req: {
          flags: ['confessed', 'savedSilas', 'freedVoss', 'namesKnown', 'knowsBellName'],
          items: ['handbell'],
          shards: 4,
        },
        lockedHint: 'You are still missing something the bell needs.',
        tone: 'truth',
        effects: {
          ledger: 'You spoke for the dead.',
        },
      },
      {
        label: 'Break the bell with the splinters.',
        sub: 'No more tolls. No more keepers. No more Ashfall.',
        next: 'ending_quiet',
        req: { shards: 3 },
        lockedHint: 'You have not gathered enough of the bell.',
        tone: 'risk',
        effects: {
          ledger: 'You broke the bell of Ashfall.',
        },
      },
      {
        label: 'Take the rope. Keep your promise.',
        sub: 'She has carried it for seven years. You can carry it for one more night.',
        next: 'ending_keeper',
        tone: 'mercy',
        effects: {
          flags: ['tookRope'],
          ledger: 'You took the bell rope from your sister.',
        },
      },
      {
        label: 'Pull Mara toward the boat.',
        sub: 'You can still save one person. Maybe that is enough.',
        next: 'ending_leave',
        tone: 'risk',
        effects: {
          flags: ['triedToLeave'],
          ledger: 'You tried to take Mara out of the water.',
        },
      },
      {
        label: 'Give the bell your name.',
        sub: 'It is the only thing you have that it does not.',
        next: 'ending_hollow',
        req: { minStats: { mark: 4 } },
        lockedHint: 'You are not yet that far gone.',
        tone: 'cruel',
        effects: {
          flags: ['gaveName'],
          ledger: 'You gave the bell your name.',
        },
      },
    ],
  },
]
