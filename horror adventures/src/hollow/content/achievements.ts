// Achievements. The simulation emits stat counters and named events;
// each achievement checks one of them. Secret ones hide their text until earned.

export interface AchievementDef {
  id: string
  name: string
  desc: string
  category: 'survival' | 'exploration' | 'combat' | 'cooperation' | 'cosmic'
  secret?: boolean
  /** Unlock when a counter reaches a value… */
  stat?: { key: string; at: number }
  /** …or when a named event fires. */
  event?: string
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'awake', name: 'Cold Room 3', desc: 'Wake beneath Ashen Vale.', category: 'exploration', event: 'start' },
  { id: 'light', name: 'Something to Hold', desc: 'Find the signal torch.', category: 'exploration', event: 'got_flashlight' },
  { id: 'power', name: 'Wrong Order', desc: 'Restore power to the facility.', category: 'exploration', event: 'power_on' },
  { id: 'surface', name: 'Grey Sky', desc: 'Reach the surface.', category: 'exploration', event: 'surface' },
  { id: 'hearth', name: 'A Circle of Light', desc: 'Light the Hearth.', category: 'survival', event: 'hearth_lit' },
  { id: 'first_night', name: 'First Night', desc: 'Survive your first night.', category: 'survival', stat: { key: 'nights', at: 1 } },
  { id: 'third_night', name: 'Settled In', desc: 'Survive three nights.', category: 'survival', stat: { key: 'nights', at: 3 } },
  { id: 'last_breath', name: 'Last Breath', desc: 'Survive a night with Sanity below 10%.', category: 'survival', event: 'night_low_sanity' },
  { id: 'builder', name: 'Something Like Home', desc: 'Build 10 structures.', category: 'survival', stat: { key: 'built', at: 10 } },
  { id: 'architect', name: 'The Lid Holds', desc: 'Build 40 structures.', category: 'survival', stat: { key: 'built', at: 40 } },
  { id: 'crafter', name: 'Make Do', desc: 'Craft 15 items.', category: 'survival', stat: { key: 'crafted', at: 15 } },
  { id: 'scholar', name: 'Load-Bearing Knowledge', desc: 'Complete 3 research projects.', category: 'survival', stat: { key: 'researched', at: 3 } },
  { id: 'first_blood', name: 'It Bleeds', desc: 'Defeat your first entity.', category: 'combat', stat: { key: 'kills', at: 1 } },
  { id: 'pest_control', name: 'Pest Control', desc: 'Defeat 100 minor entities.', category: 'combat', stat: { key: 'kills_minor', at: 100 } },
  { id: 'unconventional', name: 'Unconventional', desc: 'Kill an enemy with a trap.', category: 'combat', stat: { key: 'trap_kills', at: 1 } },
  { id: 'sentry', name: 'Sentry Duty', desc: 'Let your turrets kill 25 entities.', category: 'combat', stat: { key: 'turret_kills', at: 25 } },
  { id: 'executioner', name: 'Executioner', desc: 'Defeat a major entity.', category: 'combat', event: 'boss_killed' },
  { id: 'silent', name: 'Bedside Manner', desc: 'Drive off the Stitched Nurse.', category: 'combat', event: 'nurse_repelled' },
  { id: 'nothing_empty', name: 'Nothing Is Empty', desc: 'Search 30 containers.', category: 'exploration', stat: { key: 'searched', at: 30 } },
  { id: 'reader', name: 'Archivist', desc: 'Read 8 documents.', category: 'exploration', stat: { key: 'lore', at: 8 } },
  { id: 'forbidden', name: 'Forbidden Knowledge', desc: 'Read a forbidden document.', category: 'cosmic', event: 'forbidden_read' },
  { id: 'soul', name: 'The Second Fire', desc: 'Absorb an ancient soul.', category: 'cosmic', event: 'soul_absorbed' },
  { id: 'possessed', name: 'Not Myself', desc: 'Recover from possession.', category: 'cosmic', event: 'possession_recovered', secret: true },
  { id: 'shrine', name: 'Hymn Without Words', desc: 'Find the hidden shrine of the Choir.', category: 'cosmic', event: 'shrine_found', secret: true },
  { id: 'false_friend', name: 'It Was Never There', desc: 'Strike a hallucination.', category: 'cosmic', event: 'hit_hallucination', secret: true },
  { id: 'chapter1', name: 'The Awakening', desc: 'Complete Chapter I.', category: 'cosmic', event: 'chapter1_complete' },
  { id: 'toll_survived', name: 'The Thirteenth Toll', desc: 'Survive the siege after ringing the bell.', category: 'cosmic', event: 'toll_survived' },
  { id: 'ending_seal', name: 'The Lid Holds', desc: 'Seal the Hollow.', category: 'cosmic', secret: true },
  { id: 'ending_remember', name: 'Let It Remember', desc: 'Let the Hollow remember itself.', category: 'cosmic', secret: true },
  { id: 'landlord', name: 'Company Man', desc: 'Own three properties.', category: 'survival', stat: { key: 'properties', at: 3 } },
  { id: 'tycoon', name: 'Ashen Vale Tycoon', desc: 'Collect 1,000 scrip in rent.', category: 'survival', stat: { key: 'rent', at: 1000 } },
  { id: 'trader', name: 'Driving a Hard Bargain', desc: 'Barter 5 times.', category: 'survival', stat: { key: 'bartered', at: 5 } },
  { id: 'rescuer', name: 'Someone Answered', desc: 'Rescue a survivor.', category: 'cooperation', event: 'rescued' },
  { id: 'errands', name: 'Neighbourly', desc: 'Complete 10 notice board requests.', category: 'survival', stat: { key: 'quests_done', at: 10 } },
  { id: 'hidden', name: 'Hold Your Breath', desc: 'Hide 10 times.', category: 'survival', stat: { key: 'hid', at: 10 } },
  { id: 'revive', name: 'No One Left Behind', desc: 'Revive a teammate.', category: 'cooperation', stat: { key: 'revives', at: 1 } },
  { id: 'splinters', name: 'The Bell, Whole', desc: 'Hold all four splinters.', category: 'cosmic', event: 'got_splinter_4' },
]
