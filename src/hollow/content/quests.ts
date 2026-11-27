// Chapter I objective chain. Each step names the event that completes it.

export interface QuestStep {
  id: string
  title: string
  hint: string
  /** Simulation event name that completes the step. */
  completeOn: string
  /** Optional world marker the HUD can point at (tile coords). */
  marker?: string
}

export interface ChapterDef {
  id: string
  numeral: string
  title: string
  steps: QuestStep[]
  status: 'playable' | 'planned'
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'ch1', numeral: 'I', title: 'The Awakening', status: 'playable',
    steps: [
      { id: 'torch', title: 'Find a light', hint: 'Search the lockers in Cold Room 3 (hold E). Something in here is not for the dark.', completeOn: 'got_flashlight', marker: 'flashlight' },
      { id: 'fuse', title: 'Find a fuse for the generator', hint: 'Maintenance logs mention spares in the records room, east wing.', completeOn: 'got_fuse', marker: 'fuse' },
      { id: 'power', title: 'Restore power', hint: 'Hold E at the generator. Repairs are loud.', completeOn: 'power_on', marker: 'generator' },
      { id: 'ascend', title: 'Climb to the surface', hint: 'The bulkhead to the north stair is unsealed now.', completeOn: 'surface', marker: 'stairs' },
      { id: 'hearth', title: 'Light the Hearth', hint: 'The settlement clearing is south-east. The Hearth needs 5 wood. Trees and wrecked fences give wood.', completeOn: 'hearth_lit', marker: 'hearth' },
      { id: 'fortify', title: 'Fortify the settlement', hint: 'Press B to build. Raise a Workbench and three defences before dark.', completeOn: 'fortified', marker: 'hearth' },
      { id: 'night', title: 'Survive the night', hint: 'They come for the fire. Keep it burning until the grey hours.', completeOn: 'night_survived', marker: 'hearth' },
      { id: 'key', title: 'Find the chapel key', hint: 'The sexton lived in the town. Search the houses of Ashen Vale.', completeOn: 'got_chapel_key', marker: 'chapel_key' },
      { id: 'bellman', title: 'Silence the bell', hint: 'Something is ringing in the chapel at the north of town.', completeOn: 'boss_killed', marker: 'chapel' },
      { id: 'absorb', title: 'Take what the bell kept', hint: 'Hold E over the Bellman’s remains.', completeOn: 'soul_absorbed', marker: 'chapel' },
    ],
  },
  {
    id: 'ch2', numeral: 'II', title: 'The Splinters of the Bell', status: 'playable',
    steps: [
      { id: 'relay', title: 'Silence Relay 9', hint: 'The radio station in the snow to the north-west is still broadcasting. The Listener holds the second splinter.', completeOn: 'got_splinter_2', marker: 'relay' },
      { id: 'orchard', title: 'Burn the orchard', hint: 'The dead orchard in the north-east. The Harvestman fears fire.', completeOn: 'got_splinter_3', marker: 'orchard' },
      { id: 'marsh', title: 'Drown the Salt Wife', hint: 'Bellwether marsh, south of the settlement. Bring salt.', completeOn: 'got_splinter_4', marker: 'marsh' },
      { id: 'ring', title: 'Ring the thirteenth toll', hint: 'Bring all four splinters to the bell in the chapel. Prepare first — something will answer.', completeOn: 'toll_rung', marker: 'bell' },
      { id: 'survive', title: 'Survive the Thirteenth Toll', hint: 'Hold the chapel until the bell falls silent.', completeOn: 'toll_survived', marker: 'bell' },
    ],
  },
  { id: 'ch3', numeral: 'III', title: 'The Flesh Beneath', status: 'planned', steps: [] },
  { id: 'ch4', numeral: 'IV', title: 'The Choir', status: 'planned', steps: [] },
  { id: 'ch5', numeral: 'V', title: 'The Impossible City', status: 'planned', steps: [] },
  { id: 'ch6', numeral: 'VI', title: 'The First Witness', status: 'planned', steps: [] },
]
