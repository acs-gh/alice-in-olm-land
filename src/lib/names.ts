import type { Profile } from '../types'

// ' (also known as "Sofia")' when the admin has linked an actor to this character.
export const aka = (p: Pick<Profile, 'actor_name'>) => (p.actor_name ? ` (also known as "${p.actor_name}")` : '')
