// Ancient souls. One bearer per soul. In co-op, nearby teammates get the passive.

export interface SoulDef {
  id: string
  name: string
  ability: string
  abilityDesc: string
  passive: string
  cooldown: number
  sanityCost: number
  color: string
  source: string
}

export const SOULS: Record<string, SoulDef> = {
  hollow: {
    id: 'hollow', name: 'Soul of the Hollow', ability: 'Void Step', abilityDesc: 'Step through the world a short distance in the direction you face. Passes through enemies and small gaps.',
    passive: 'Footsteps are quieter.', cooldown: 6, sanityCost: 4, color: '#8a7ab8', source: 'Taken from the Bellman in the chapel.',
  },
  choir: {
    id: 'choir', name: 'Soul of the Choir', ability: 'Resonance', abilityDesc: 'Hum the note the Choir taught you. For eight seconds every entity nearby is revealed through walls, and hallucinations dissolve.',
    passive: 'Hallucinations are rarer.', cooldown: 20, sanityCost: 6, color: '#c6a268', source: 'A hidden shrine in Ashen Vale.',
  },
}
