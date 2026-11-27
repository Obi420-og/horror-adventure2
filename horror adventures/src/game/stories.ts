import type { StoryId } from './types'

export interface StoryDef {
  id: StoryId
  numeral: string
  title: string
  subtitle: string
  tagline: string
  description: string
  cover: string
  accent: 'gold' | 'salt' | 'static'
  time: string
  tags: string
  startScene: string
}

export const STORY_ORDER: StoryId[] = ['bell', 'salt', 'hush']

export const STORIES: Record<StoryId, StoryDef> = {
  bell: {
    id: 'bell',
    numeral: 'I',
    title: 'The Bell of Ashfall',
    subtitle: 'A debt comes due',
    tagline: 'Four places. One bell. Every choice is remembered.',
    description:
      'Your sister has rung the drowned town’s bell alone for seven years. Tonight it rings thirteen times, and the things under the water are no longer content to wait.',
    cover: '/assets/img/title.jpg',
    accent: 'gold',
    time: '60–90 min',
    tags: '4 places · 6 endings',
    startScene: 'arrival',
  },
  salt: {
    id: 'salt',
    numeral: 'II',
    title: 'The Salt Wife',
    subtitle: 'The sea returns what it takes',
    tagline: 'At low tide, the sea gives the faces back.',
    description:
      'You return to Bellwether Point to bury your father and find your sister’s coat on the beach. At low tide, something walks out of the fog wearing the faces of the drowned.',
    cover: '/assets/img/salt-house.jpg',
    accent: 'salt',
    time: '25–35 min',
    tags: '3 places · 3 endings',
    startScene: 'salt_arrival',
  },
  hush: {
    id: 'hush',
    numeral: 'III',
    title: 'The Hush',
    subtitle: 'Do not answer the radio',
    tagline: 'The voice in the static knows what you are thinking.',
    description:
      'A blizzard strands you at Relay 9, a radio station above the tree line. At 2:13 the dead frequency begins broadcasting your thoughts back to you — and something outside starts answering.',
    cover: '/assets/img/hush-cover.jpg',
    accent: 'static',
    time: '25–35 min',
    tags: '3 places · 3 endings',
    startScene: 'hush_arrival',
  },
}

export const STORY_LIST = STORY_ORDER.map((id) => STORIES[id])
