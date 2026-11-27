import type { StoryId } from './types'

export type LoreCategory = 'The Town' | 'The Bell' | 'The People'

export interface LoreEntry {
  id: string
  title: string
  category: LoreCategory
  kicker: string
  body: string[]
  story?: StoryId
}

export const LORE: Record<string, LoreEntry> = {
  letter: {
    id: 'letter',
    title: 'Mara’s letter',
    category: 'The People',
    kicker: 'Found on the passenger seat. Postmarked three days ago.',
    body: [
      `I'm not going to ask you to forgive me, because I don't think you can. I'm asking you to come home.

The bell has started ringing on its own. It rings at 7:13 now, not dusk. Four minutes earlier every night. Last night it rang twelve times. It has never rung twelve times.

Bring the little bell. You know the one. Don't let it out of your sight.

— M.`,
      `The handwriting is Mara's, but the letters get smaller toward the bottom of the page, as if she were running out of room, or air. There is a brown ring on the paper where a cup was set down. You remember that cup. It was your mother's.`,
    ],
  },
  ashfall: {
    id: 'ashfall',
    title: 'Ashfall',
    category: 'The Town',
    kicker: 'Population 212. Struck from the county maps, 1963.',
    body: [
      `Ashfall was built in the drowned valley of the Sable River, around a chapel, a clinic, and an orchard. It was never a town so much as a held breath. When the dam was finished in 1897, the water rose to the chapel steps and the town learned to live above its own reflection.

On the night of June 4, 1962, the bell rang nine times instead of twelve. At 11:40 the dam gave way. Two hundred and twelve people drowned in their beds, in the street, in the church, in the arms of people who could not hold them.

By morning the reservoir had closed over the roofs. The county did not rebuild. It drew a line through the name.`,
      `The water goes down in dry years. The roads come back. So does the chapel, with its bell still hanging in the tower, green and patient, and the bell has been heard underwater.`,
    ],
  },
  floodline: {
    id: 'floodline',
    title: 'The floodline',
    category: 'The Town',
    kicker: 'Painted on the chapel wall. Twice.',
    body: [
      `JUNE 4 1962 — 11:40 PM — 9 FT ABOVE THIS LINE.

The letters are white and careful. Beneath them, in pencil, someone has written a second line much lower down, where a child could reach:

IT WAS NOT THE WATER THAT RANG.`,
      `The pencil is fresh. You can still smell the graphite. The mark is exactly at the height of your own hand.`,
    ],
  },
  keepers: {
    id: 'keepers',
    title: 'The keepers',
    category: 'The Bell',
    kicker: 'Rules written in the back of the chapel registry.',
    body: [
      `Ring at dusk. Do not look at the water while the bell is ringing. Do not speak a name after the last toll. Never ring thirteen.

The keeper is not chosen. The bell chooses a hand. It takes one memory for every toll, and it keeps them somewhere you cannot follow. The keeper is not a priest. The keeper is a lid.

The last rule has been crossed out and written again, seven times, in seven different hands:

IT IS NOT A LID. IT IS A THROAT.`,
    ],
  },
  drownedNames: {
    id: 'drownedNames',
    title: 'What the water keeps',
    category: 'The Bell',
    kicker: 'Heard through the floor of the boat.',
    body: [
      `The drowned are not angry. Anger is a thing that needs a body. They are unremembered, and being unremembered is a kind of pressure.

They press up against the bell because the bell is the only thing in Ashfall that still knows their names. The bronze was cast around a list of them. The list is on the inside of the bell, where no one can read it.

They do not want to be let out. They want to be read.`,
    ],
  },
  kellLog: {
    id: 'kellLog',
    title: 'Kell’s last entry',
    category: 'The Town',
    kicker: 'St. Cordelia’s admission book, June 4 1962.',
    body: [
      `The dam is going. The council has known since spring. They will not open the school because the harvest fair is tomorrow and the fair brings money and money is the only thing this town has ever been able to hold.

I have forty-one patients and six beds. The water is at the second floor. I am going to give them the quiet cure. It is not mercy. Tell them it was mercy.

If anyone reads this: I was not brave. I was tired. There is a difference, and the water knows it.

— M. Kell`,
      `The last line has been written so hard the pen went through the page. On the back of the page, in a child's hand: THE DOCTOR CRIED WHEN HE DID IT.`,
    ],
  },
  kell: {
    id: 'kell',
    title: 'Mordecai Kell',
    category: 'The People',
    kicker: 'Physician. 1901–1962.',
    body: [
      `Dr. Kell came to Ashfall in 1936 with a leather bag and no family. He delivered half the town and buried the other half. He was known for his hands, which were always warm, and for the way he never charged the orchard families.

On the night of the flood he drowned forty-one people in a room on the second floor, one at a time, with a cloth and a cup of something sweet. The town remembers him as a monster because the alternative is worse: that a kind man looked at the water and decided drowning was the gentler thing.

He is still trying to spare people. He is not very good at knowing when to stop.`,
    ],
  },
  silas: {
    id: 'silas',
    title: 'Silas Roe',
    category: 'The People',
    kicker: 'Patient, room nine. Age nine.',
    body: [
      `Silas Roe was admitted on the afternoon of June 4 with a fever and a cough that sounded like a door closing. His mother worked at the orchard. His father was already in the water.

He was never found. For three days after the flood, people reported hearing a boy counting in the empty hospital. He counts to nine and stops. He has never been able to explain what happens after nine.

He asks everyone the same question: are you the keeper?`,
    ],
  },
  theFortySeven: {
    id: 'theFortySeven',
    title: 'The forty-seven',
    category: 'The Town',
    kicker: 'St. Verity’s choir, ages six to twelve.',
    body: [
      `When the water came, the children of St. Verity's choir were in the nave practising the Hymn of the Ninth Toll. Father Anselm locked the doors to keep them from running into the street. He thought the bell would hold. He stood with them and sang until the water was at his chest.

Forty-seven children drowned. Their names are cut into the wall behind the altar, under the window, at the height of a child's hand. The choir still practices. No one has told them the service is over.`,
    ],
  },
  hymn: {
    id: 'hymn',
    title: 'The Hymn of the Ninth Toll',
    category: 'The Bell',
    kicker: 'St. Verity’s choir book. No words, only breath marks.',
    body: [
      `A hymn is a thing you do with a body. This one has no words. It has nine breaths, then a silence, then a tenth breath that is not written down.

The children sing it so the bell remembers its own note. A bell that forgets its note will ring anyway. It will ring whatever is in the room with it.

The last page is torn out. In the gutter of the book, someone has written: THE TENTH BREATH IS THE TOWN.`,
    ],
  },
  anselm: {
    id: 'anselm',
    title: 'Father Anselm',
    category: 'The People',
    kicker: 'Priest. Drowned with his choir.',
    body: [
      `Father Anselm heard confessions in Ashfall for thirty-one years. He was not a good man, but he was a careful one, and he kept every secret he was given, even the ones that should have gone to the police.

On the night of the flood he locked the church doors because the children were trying to leave. He believed the bell would hold. He has been in the confessional ever since, waiting for someone to tell him whether that was love or murder.

He will ask you what you did. He will ask it very gently. He will not let you leave until you answer.`,
    ],
  },
  quill: {
    id: 'quill',
    title: 'Ambrose Quill',
    category: 'The People',
    kicker: 'Choirmaster. The only survivor of the choir.',
    body: [
      `Ambrose Quill taught music at St. Verity's for nineteen years. He had a tuning fork he used instead of a baton, and a way of looking at a child that made them want to be good.

When the water rose, he climbed inside the bell. The bell held him above the flood for six hours. It would not let him die. When they cut him out, he was still singing.

He has been teaching the dead children ever since. He believes that if he can make them sing perfectly, the bell will let them go. He has had sixty-three years to get it right.`,
    ],
  },
  bellCast: {
    id: 'bellCast',
    title: 'The casting',
    category: 'The Bell',
    kicker: 'From the chapel foundation stone.',
    body: [
      `The bell of St. Verity was cast in 1889 from the bronze of four drowned churches and the iron of the first dam. The town gave what it had. The Voss family gave the most.

The mould was lined with paper. On the paper were written the names of everyone who had drowned in the valley since the first settler. The bronze closed around the names. The names are still in there, on the inside of the bell, where the sound comes from.

A bell is a list of names that has learned to speak.`,
    ],
  },
  bellName: {
    id: 'bellName',
    title: 'Vesper',
    category: 'The Bell',
    kicker: 'The name under the bell’s note.',
    body: [
      `The bell's name is Vesper. Not the hour. The star that comes out before the dark does.

A bell is named for the hour it refuses to let go of. Vesper was made to call people home at dusk. It has been calling them home for a hundred and thirty-four years, and no one has come. That is the whole of its grief, and the whole of its hunger.

If you say its name while it is ringing, it will have to listen. A bell cannot ring and listen at the same time.`,
    ],
  },
  crack: {
    id: 'crack',
    title: 'The crack',
    category: 'The Bell',
    kicker: 'Inside the bell, above the clapper.',
    body: [
      `The crack begins at the lip and climbs toward the crown like a vein. It is thin enough to lose a fingernail in, and it is getting wider.

The bell cracked on the night Mara Vale first rang it alone. She was seventeen. She pulled the rope eleven times, and on the twelfth she said her mother's name, which is forbidden. The bell has been trying to say the name back ever since.

When the crack reaches the crown, the bell will not ring. It will open.`,
    ],
  },
  vossPact: {
    id: 'vossPact',
    title: 'The Voss covenant',
    category: 'The Town',
    kicker: 'The orchard ledger, first page.',
    body: [
      `This indenture made between the town of Ashfall and Absalom Voss, Esq., on the first day of harvest, 1889:

The town shall ring the bell at every dusk. The orchard shall receive the town's dead. The water shall be given its season and no more. In return, the Voss family shall keep the roots and the names, and the bell shall never be rung by one hand alone.

The last clause is underlined twice. Beneath it, in a different ink: ONE HAND IS ALL WE HAVE.`,
    ],
  },
  voss: {
    id: 'voss',
    title: 'Absalom Voss',
    category: 'The People',
    kicker: 'Orchardist. Bell-keeper. 1854–1962.',
    body: [
      `Absalom Voss planted the orchard that fed Ashfall and paid for the dam that drowned it. He was the keeper of the bell for forty years. He rang it every dusk, and he buried every body the town gave him, and he wrote every name in a ledger he kept under his bed.

On the night of the flood he was drunk in the orchard. The bell rang nine times. He was found the next morning hanging from the oldest apple tree, with the ledger in his coat and the rope in his hands.

The town cut him down and buried him standing up, because the ground was full of water. The orchard grew around him. It has been growing ever since.`,
    ],
  },
  theNames: {
    id: 'theNames',
    title: 'The names in the roots',
    category: 'The Town',
    kicker: 'Ashfall orchard, beneath the third row.',
    body: [
      `There are two hundred and twelve stones under the orchard. Each one has a name, and each name has a root grown through it. The roots are warm.

At the end of the row is a stone with no name. It is smaller than the others. It has been waiting a long time, and it has been kept very clean.

You know, without being told, whose stone it is. You have known since you were twelve years old and let go of the rope.`,
    ],
  },
  mara: {
    id: 'mara',
    title: 'Mara Vale',
    category: 'The People',
    kicker: 'Keeper. Age 24. Your sister.',
    body: [
      `Mara was nine when the choir took her. She was seventeen when your mother walked into the water and left the rope hanging. She has rung the bell every dusk since then. Two thousand five hundred and fifty-seven times.

She has written her memories on the chapel wall because the bell takes one for every toll and she wanted to keep the important ones. The wall is almost full. The last entry is a single sentence, written very small:

WREN CAME HOME.

She called you here to say goodbye. She called you here to say something else. It depends on the hour, and the hour is not reliable.`,
    ],
  },
  edith: {
    id: 'edith',
    title: 'Edith Vale',
    category: 'The People',
    kicker: 'Keeper. 1968–2016.',
    body: [
      `Your mother became keeper in the drought year, when the reservoir went down and Ashfall came back up and the bell began to ring on its own. She rang it for twenty-nine years. She was good at it. She was quiet about it.

She never told you what it cost. You found out the way children find out: by watching her forget things. First the names of the neighbours. Then the way home. Then your birthday. Then your face.

On the last night she walked into the water with the bell rope still in her hand. She did not look back. You have spent seven years being angry at her for that. It is easier than being angry at yourself.`,
    ],
  },
  wrenTruth: {
    id: 'wrenTruth',
    title: 'What you did',
    category: 'The People',
    kicker: 'St. Verity’s confessional, thirty-one years too late.',
    body: [
      `You were twelve. Mara was nine. You held the rope with her because she was scared of the dark and you were scared of her being scared. The bell rang nine times. On the tenth, the water came up through the floor and you let go.

You climbed the choir loft stairs. You did not look back. You told the police she was dead. You have been telling yourself the same story for seven years, and the story has worn smooth, and it is still a lie.

Mara did not die. Mara stayed. Mara has been ringing the bell alone ever since.`,
    ],
  },
  theThirteenth: {
    id: 'theThirteenth',
    title: 'The thirteenth toll',
    category: 'The Bell',
    kicker: 'The last page of the choir book.',
    body: [
      `The bell was made for twelve tolls. Twelve is the town. Twelve is the year. Twelve is the number of months a keeper can hold before the bell begins to take the keeper instead.

The thirteenth toll is not a toll. It is a name the bell says to itself when it has run out of numbers. On the thirteenth year of a keeper's service, the thirteenth toll will crack the crown. The bell will open. Whatever is inside will come out.

The covenant says a bell must never be rung by one hand alone. The founders were not being poetic. They were being practical. A debt is not paid by one person. It is paid by everyone who benefited. The town has been avoiding the bill for a hundred and thirty-four years.`,
    ],
  },
  theHollow: {
    id: 'theHollow',
    title: 'The Hollow',
    category: 'The Bell',
    kicker: 'The thing under the reservoir. It has no name you can keep.',
    body: [
      `It was here before the town. It was here before the river. It does not hate you. It is not interested in you in the way a fire is not interested in a house.

It collects. It has been collecting the valley's dead since the first people came, and the bell was built to keep the collection in one place. The bell is a jar with a very good lid.

When the lid comes off, it will not be angry. It will simply be hungry, and everything that has ever been forgotten in this valley will be part of the meal.`,
    ],
  },
  saltPoint: {
    id: 'saltPoint',
    title: 'Bellwether Point',
    category: 'The Town',
    kicker: 'A fishing village on the cold side of Ashfall County.',
    story: 'salt',
    body: [
      `Bellwether Point was built around a lighthouse and a harbour that the sea kept trying to take back. The Vane family kept the light for four generations. Every low tide uncovers a road of drowned cobbles that leads straight out into the water, and every year the road is a little longer.`,
      `Your father, Elias, kept the light until three winters ago. Your sister Maren kept it after him, until the night she walked down to the tide and did not come back. The village says the sea returned her coat. It is hanging in the hall, still wet.`,
    ],
  },
  saltWife: {
    id: 'saltWife',
    title: 'The Salt Wife',
    category: 'The Bell',
    kicker: 'The face the fog wears.',
    story: 'salt',
    body: [
      `They say she was a keeper's wife who waited at the window for a boat that never came. When the fog took the harbour she walked into it, and the sea kept her. It has been letting her borrow other faces ever since.

She cannot come inland past the salt line. She cannot speak a name she has not been given. She offers what the sea offers: a face for a face, a life for a life, a sister for a sister.`,
    ],
  },
  saltLog: {
    id: 'saltLog',
    title: 'Elias’s logbook',
    category: 'The People',
    kicker: 'The last page is written in salt.',
    story: 'salt',
    body: [
      `THE TIDE IS EARLY THIS YEAR. SHE WALKS ON THE THIRD NIGHT. DO NOT LET HER HEAR HER NAME.

Below that, in your father's ordinary hand: *Maren has started sleepwalking. I have locked the lamp room. I have hidden the key. God forgive me, I think the light is calling her.*`,
    ],
  },
  marenLetter: {
    id: 'marenLetter',
    title: 'Maren’s letter',
    category: 'The People',
    kicker: 'Found in the pocket of her coat.',
    story: 'salt',
    body: [
      `Iris,

If I come back wrong, don't let me in. I mean it. I know what I'm doing. The light needs a keeper and I am tired of being afraid of the dark.

If I don't come back at all, don't look for me at low tide. That's when she's closest.

— M.`,
      `The paper is dry. The coat around it is not.`,
    ],
  },
  relay9: {
    id: 'relay9',
    title: 'Relay 9',
    category: 'The Town',
    kicker: 'A radio station above the tree line.',
    story: 'hush',
    body: [
      `Relay 9 was built to carry the county's emergency band over the mountains. One room, one mast, one night operator. The station has been officially unmanned since Cal Ruin disappeared three winters ago.

The transmitter still draws power from somewhere. At 2:13 every morning the dead frequency opens, and the operator on shift hears their own thoughts coming back a half-second late, in their own voice.`,
    ],
  },
  hushSignal: {
    id: 'hushSignal',
    title: 'The dead frequency',
    category: 'The Bell',
    kicker: 'Channel nine. After 2:13.',
    story: 'hush',
    body: [
      `The Hush is not a sound. It is the interval between two sounds — the space a voice leaves behind when it stops. It learns a person by repeating them. Thoughts first. Then breathing. Then the voice.

It cannot take a face until it has been answered. Every night it calls into the trees and waits for someone to say *hello* back.`,
    ],
  },
  calTape: {
    id: 'calTape',
    title: 'Cal’s last tape',
    category: 'The People',
    kicker: 'Reel three. Recorded at 2:13.',
    story: 'hush',
    body: [
      `If you're hearing this, I'm already in the trees. Don't answer it. It uses your voice. It uses the people you miss. It will tell you exactly what you want to hear and then it will ask you a question, and if you answer, it has you.

The mast is the only thing it can't climb. Kill the transmitter before it learns the sound of your name. And whatever you do, don't look at it when it's wearing your face. It gets upset when it's not recognized.`,
    ],
  },
  listeners: {
    id: 'listeners',
    title: 'The Listeners',
    category: 'The Bell',
    kicker: 'What the snow keeps.',
    story: 'hush',
    body: [
      `They stand between the pines with their heads tilted, waiting for a voice to copy. They are tall and thin and white as birch. Their faces are smooth until they have heard you.

A Listener with your voice will walk into your life. It will sit at your table. It will answer to your name. The only way to tell the difference is that it never asks you anything.`,
    ],
  },

}

export const LORE_ORDER = [
  'saltPoint',
  'saltWife',
  'saltLog',
  'marenLetter',
  'relay9',
  'hushSignal',
  'calTape',
  'listeners',
  'letter',
  'ashfall',
  'floodline',
  'keepers',
  'bellCast',
  'bellName',
  'crack',
  'theThirteenth',
  'drownedNames',
  'theHollow',
  'kellLog',
  'kell',
  'silas',
  'theFortySeven',
  'hymn',
  'anselm',
  'quill',
  'vossPact',
  'voss',
  'theNames',
  'mara',
  'edith',
  'wrenTruth',
]
