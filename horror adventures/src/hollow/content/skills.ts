// Specialisation skill trees. No fixed classes: every level grants a point to spend anywhere.

export interface SkillDef {
  id: string
  tree: 'warden' | 'hunter' | 'occultist' | 'medic' | 'scavenger' | 'engineer'
  name: string
  desc: string
  ranks: number
}

export const SKILL_TREES: { id: SkillDef['tree']; name: string; blurb: string }[] = [
  { id: 'warden', name: 'The Warden', blurb: 'Defensive structures, traps, protection.' },
  { id: 'hunter', name: 'The Hunter', blurb: 'Weapons, tracking, monster combat.' },
  { id: 'occultist', name: 'The Occultist', blurb: 'Rituals, souls, supernatural powers.' },
  { id: 'medic', name: 'The Medic', blurb: 'Healing, reviving, Sanity restoration.' },
  { id: 'scavenger', name: 'The Scavenger', blurb: 'Resource collection, crafting, exploration.' },
  { id: 'engineer', name: 'The Engineer', blurb: 'Turrets, generators, fortifications.' },
]

export const SKILLS: SkillDef[] = [
  { id: 'warden_walls', tree: 'warden', name: 'Load-Bearing', desc: '+20% structure health per rank.', ranks: 3 },
  { id: 'warden_traps', tree: 'warden', name: 'Patient Steel', desc: '+25% trap damage per rank.', ranks: 2 },
  { id: 'hunter_melee', tree: 'hunter', name: 'Butcher’s Arm', desc: '+12% melee damage per rank.', ranks: 3 },
  { id: 'hunter_guns', tree: 'hunter', name: 'Steady Hand', desc: '-20% spread and +10% firearm damage per rank.', ranks: 2 },
  { id: 'occult_souls', tree: 'occultist', name: 'Open Vessel', desc: '-15% soul ability cooldown per rank.', ranks: 3 },
  { id: 'occult_mind', tree: 'occultist', name: 'Familiar Voices', desc: '-20% Sanity loss from entities per rank.', ranks: 2 },
  { id: 'medic_heal', tree: 'medic', name: 'Field Dressing', desc: '+20% healing from items per rank.', ranks: 3 },
  { id: 'medic_calm', tree: 'medic', name: 'Bedside Calm', desc: '+25% Sanity regeneration in light per rank.', ranks: 2 },
  { id: 'scav_loot', tree: 'scavenger', name: 'Nothing Is Empty', desc: '+15% chance of an extra item from containers per rank.', ranks: 3 },
  { id: 'scav_gather', tree: 'scavenger', name: 'Quick Hands', desc: '+25% gathering and searching speed per rank.', ranks: 2 },
  { id: 'eng_turret', tree: 'engineer', name: 'Valve Tuning', desc: '+15% turret damage per rank.', ranks: 3 },
  { id: 'eng_repair', tree: 'engineer', name: 'Make It Hold', desc: 'Repairs cost nothing at rank 2; faster repairs per rank.', ranks: 2 },
  { id: 'warden_hide', tree: 'warden', name: 'Hold Your Breath', desc: 'Hiding drains less Sanity; searching things are less likely to find you.', ranks: 2 },
  { id: 'hunter_bounty', tree: 'hunter', name: 'Bounty Hunter', desc: '+25% scrip from kills and bounties per rank.', ranks: 2 },
  { id: 'occult_census', tree: 'occultist', name: 'Uncounted', desc: 'The Census and the Witness take less from you.', ranks: 2 },
  { id: 'medic_revive', tree: 'medic', name: 'Steady Hands', desc: 'Revive teammates and yourself 30% faster per rank.', ranks: 2 },
  { id: 'scav_barter', tree: 'scavenger', name: 'Silver Tongue', desc: 'Vendors buy for 10% more and sell for 8% less per rank.', ranks: 3 },
  { id: 'eng_npc', tree: 'engineer', name: 'Foreman', desc: 'Helpers gather 25% faster per rank.', ranks: 2 },
  { id: 'eng_landlord', tree: 'engineer', name: 'Landlord', desc: '+15% rent from your properties per rank.', ranks: 2 },
]
