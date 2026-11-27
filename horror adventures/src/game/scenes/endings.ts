import type { Scene } from '../types'

export const endingScenes: Scene[] = [
  {
    id: 'ending_keeper',
    kind: 'ending',
    area: 'tide',
    image: '/assets/img/bell.jpg',
    music: 'ending-keeper',
    location: 'Ashfall',
    chapter: 'Ending',
    ending: {
      id: 'keeper',
      numeral: 'I',
      title: 'The Thirteenth Toll',
      subtitle: 'A keeper is only a hand that does not let go.',
      image: '/assets/img/bell.jpg',
      tone: 'dark',
      quote: 'The bell is a lid. Someone has to be the lid.',
    },
    text: [
      `You take the rope. It is lighter than you expected. Mara's fingers have worn it smooth in seven years.

She says something—your name, or the beginning of it—and then the bell takes the sound out of her mouth. You pull. The thirteenth toll goes out across the water, and every drowned thing in Ashfall hears it and turns toward the tower like a field turning toward the sun.

The bell takes your memory of her face first. Then her name. Then the reason you came. You hold on to the rope anyway. That is what a keeper does.`,
      `The water goes down. The town goes quiet. You ring at 7:13 every evening, and every evening the bell asks for something else, and every evening you give it. You write on the chapel wall so you can read yourself back. The wall fills up.

Years later a letter arrives, damp and unaddressed. It says, *I'm alive. I have a garden. I think about you every day.* You read it forty times. You cannot remember who wrote it, but you know you loved them, the way you know a word in a language you used to speak.

At dusk you climb the stairs. A young woman is waiting at the bottom with a lantern, and she is afraid of the dark, and you hold out your hand.`,
    ],
    conditional: [
      {
        req: { flags: ['promisedMara'] },
        text: `You promised her. You keep your promises. It is the only thing the bell has never been able to take.`,
      },
      {
        req: { flags: ['cutMemory'] },
        text: `You do not know whose sister you are saving. You know that it matters. You hold on to that.`,
      },
    ],
  },
  {
    id: 'ending_quiet',
    kind: 'ending',
    area: 'tide',
    image: '/assets/img/tide-dawn.jpg',
    music: 'ending-dark',
    location: 'Ashfall',
    chapter: 'Ending',
    ending: {
      id: 'quiet',
      numeral: 'II',
      title: 'The Quiet',
      subtitle: 'Not everything that ends is saved.',
      image: '/assets/img/tide-dawn.jpg',
      tone: 'strange',
      quote: 'The bell is gone. The silence has a shape now.',
    },
    text: [
      `You take the splinters of the bell and drive them into the crack. They fit. Of course they fit. They were always part of it.

The bell breaks.

The sound that comes out is not a bell. It is a town: every voice that ever said *goodnight* in Ashfall, every dog, every hymn, every axe in the orchard. It goes out across the water and keeps going, and the water comes with it.

You get Mara into the boat. You row until your hands are not hands anymore. Behind you the chapel goes under, and the orchard, and the hospital, and the street where you learned to ride a bicycle. Ashfall goes down for the last time. There is no bell to call it back.

The silence afterwards is enormous. Mara sleeps for three days. When she wakes she remembers everything except the bell. You remember all of it.`,
      `The reservoir is just water now. The county puts up a new sign. Tourists come to look at the ruins in dry years. You never go back.

Some nights you hear a bell, very faint, from the direction of the water. Mara does not hear it. You have never told her. You are not sure whether it is a ghost or a memory or just the ordinary way a person carries a town inside them.

You are alive. That is not the same as unburdened. But it is not nothing.`,
    ],
    conditional: [
      {
        req: { flags: ['burnedNames'] },
        text: `You burned the names before you broke the bell. The sound that came out had no words in it. You will never know whether that made it easier or worse.`,
      },
      {
        req: { flags: ['savedSilas'] },
        text: `Silas was not in the boat when you reached the shore. You did not see him go. You hope, very hard, that he went somewhere with a door he could open.`,
      },
    ],
  },
  {
    id: 'ending_dawn',
    kind: 'ending',
    area: 'tide',
    image: '/assets/img/tide-dawn.jpg',
    music: 'ending-dawn',
    location: 'Ashfall — Dawn',
    chapter: 'Ending',
    ending: {
      id: 'dawn',
      numeral: 'III',
      title: 'Dawn at Ashfall',
      subtitle: 'The bell was never the door.',
      image: '/assets/img/tide-dawn.jpg',
      tone: 'warm',
      quote: 'A debt is not paid by one person. It is paid by everyone who benefited.',
    },
    text: [
      `You ring the handbell. It is a small sound. It is almost nothing.

Then you say the names.

You start with the ones you know. Silas Roe. Mordecai Kell. Absalom Voss. The forty-seven. Your mother. You say them the way you would say them to their faces, not the way you would say them in a prayer. The drowned come up through the water and stand in it and listen.

You say your own name last. Wren Vale. I let go of the rope. I am here now. I am not leaving.

The bell does not ring. It cannot. It has been asked to listen, and a bell cannot ring and listen at the same time. Vesper hangs in the dark, both halves of it, and the names inside it pour out like birds. The crack closes. The bronze goes quiet. It is just bronze. It has always been just bronze.`,
      `Outside, the sky is doing something it has not done in Ashfall for sixty-three years. It is getting light.

Mara's rope falls away. Silas sits down in the water and asks if he can go home now, and then he is gone, without any noise at all. Absalom Voss leans against the chapel door and closes his eyes. The forty-seven sing one last time, and this time the hymn has words, and the words are their names.

You and Mara row back as the sun comes up. The reservoir is low. The town is a ruin. It is only a town. It was always only a town.

You do not look back. There is nothing behind you that needs you to.`,
    ],
    conditional: [
      {
        req: { flags: ['burnedOrchard'] },
        text: `The orchard is ash. Absalom does not look at it. He says, “I planted it. I can plant another.” It is the first thing he has said that sounds like a promise instead of an apology.`,
      },
      {
        req: { flags: ['candleLit'] },
        text: `The candle you lit in St. Verity's is still burning on the altar rail when the sun comes up. It is the only fire in Ashfall that is not a memory.`,
      },
      {
        req: { flags: ['acceptedQuill'] },
        text: `When you speak, your voice is your own. You do not know when it came back. You only know that the note in your throat is gone, and the silence where it was feels like a room you can live in.`,
      },
    ],
  },
  {
    id: 'ending_leave',
    kind: 'ending',
    area: 'tide',
    image: '/assets/img/tide-night.jpg',
    music: 'ending-dark',
    location: 'The Sable Reservoir',
    chapter: 'Ending',
    ending: {
      id: 'leave',
      numeral: 'IV',
      title: 'What the Water Keeps',
      subtitle: 'You rowed until your hands were clean.',
      image: '/assets/img/tide-night.jpg',
      tone: 'dark',
      quote: 'Some people are a place you cannot go back to.',
    },
    text: [
      `You grab Mara by the wrist and pull. The rope cuts into her. She does not resist, exactly. She lets you take her as far as the door.

The water is at the threshold. The drowned are in it, patient, enormous. Mara looks at them and then at you, and her face does something you have seen before, on the last night you saw your mother.

“It's all right,” she says. “I know how it ends.”

The tower goes under. You reach the boat with something in your arms, and the something is only rope. You row. Behind you, the bell rings thirteen times, and then it stops, and the water is still.

You tell yourself you did what you could. You tell yourself she chose. Both things might be true. Neither of them helps.`,
      `You go home. You live. Every evening at 7:13 you hear a bell, very faint, from a direction you cannot name. You never answer it. You never look for her.

Years pass. The reservoir dries up again. A newspaper runs a photograph of the chapel with its tower broken and its bell gone. You look at it for a long time. Then you put the paper in the bin and wash your hands, and go on with your evening, and do not think about the water.

You are very good at not thinking about the water.`,
    ],
    conditional: [
      {
        req: { flags: ['heldMara'] },
        text: `You can still feel her hand in yours. It was warm. It was always warmer than yours.`,
      },
      {
        req: { flags: ['toldMara'] },
        text: `You told her the truth. She heard you. That much you keep.`,
      },
    ],
  },
  {
    id: 'ending_hollow',
    kind: 'ending',
    area: 'tide',
    image: '/assets/img/ending-dark.jpg',
    music: 'ending-hollow',
    location: 'The Hollow',
    chapter: 'Ending',
    ending: {
      id: 'hollow',
      numeral: 'V',
      title: 'The Hollow',
      subtitle: 'It has your voice now.',
      image: '/assets/img/ending-dark.jpg',
      tone: 'dark',
      quote: 'It collects. It has been collecting since the first people came.',
    },
    text: [
      `You give it your name. It is easy. You had been carrying the name for years and it was heavier than it looked.

The bell rings with your voice. Once. It does not need to ring thirteen times. The water goes still. The drowned go still. Mara looks at you and does not see you, because you are not there anymore, not in the way a person is somewhere.

You are under the water. You are enormous. You are patient. You are the pressure at the bottom of the reservoir and the cold in the pipes and the dark behind every window in Ashfall. You collect. It is what you do. It is not personal.

Years later, someone comes. A woman with a lantern, or a man with a camera, or a child who has heard the town is haunted. They walk out onto the road. They see the tower. They hear the bell.

It rings thirteen times. You say their name.`,
    ],
    conditional: [
      {
        req: { flags: ['acceptedQuill'] },
        text: `Somewhere above you, the choir is still singing. You can hear your voice among them. You never did get it back.`,
      },
    ],
  },
  {
    id: 'ending_fled',
    kind: 'ending',
    area: 'ashfall',
    image: '/assets/img/title.jpg',
    music: 'theme-title',
    location: 'The Road Home',
    chapter: 'Ending',
    ending: {
      id: 'fled',
      numeral: 'VI',
      title: 'The Long Way Home',
      subtitle: 'Some bells are heard with the whole body.',
      image: '/assets/img/title.jpg',
      tone: 'dark',
      quote: 'You never found out what happened to Mara.',
    },
    text: [
      `You drive. The county line comes and goes. The reservoir disappears in the rearview mirror, then the tower, then the last of the drowned hills.

You make coffee. You go to work. You answer emails. You are careful not to look at the news from that part of the county, and after a few years there is no news to look at.

Every evening at 7:13 you hear a bell. Only you. It is not loud. It is the kind of sound you can mistake for a refrigerator, or a train, or your own blood. You have been mistaking it for seven years. For longer.

You live a long life. You are not unhappy, most of the time. You never find out what happened to Mara. You never read the letter again. The handbell stays on the mooring post, green at the rim, waiting for a hand.

At the very end, in a room with a window, a nurse asks if you want it open. You say yes. Far away, something rings once, and you hold the rail of the bed and do not let go.`,
    ],
  },
]

export const ENDINGS = endingScenes.map((s) => s.ending!)

export function getEnding(id: string) {
  return ENDINGS.find((e) => e.id === id)
}
