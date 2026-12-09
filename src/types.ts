export type Character = { id: string; name: string; emoji: string; description: string; sort: number }
export type Line = { id: number; scene: number; scene_title: string; character_id: string; line: string }
export type Badge = { id: string; piece: number; name: string; description: string }
export type Profile = {
  id: string
  email: string
  full_name: string | null
  character_id: string | null
  points: number
  correct_count: number
  answered_count: number
  correct_before: number
  correct_after: number
  streak: number
  best_streak: number
  days_played: number
  seen_intro: boolean
  actor_name: string | null
}
export type LeaderRow = {
  rank: number
  first_name: string
  character_id: string | null
  quiz: number
  script: number
  run: number
  total: number
  badges: number
  is_me: boolean
}
export type Question = {
  question_id: string
  q_type: 'before' | 'after'
  scene_title: string
  my_line: string
  options: { id: number; text: string }[]
}
export type AnswerResult = {
  correct: boolean
  points_gained: number
  streak: number
  points: number
  correct_line: { id: number; text: string; character_id: string }
  new_badges: Badge[]
}
export type GameData = {
  characters: Character[]
  lines: Line[]
  badges: Badge[]
  profile: Profile
  myBadgeIds: string[]
}
export type AdminRow = {
  email: string
  full_name: string | null
  character_id: string | null
  points: number
  answered_count: number
  correct_count: number
  streak: number
  best_streak: number
  days_played: number
  last_played: string | null
  badges: number
  created_at: string
  last_sign_in_at: string | null
}

export type AdminLine = {
  line_id: number
  scene: number
  scene_title: string
  character_id: string
  line: string
  has_ai: boolean
  rec_path: string | null
  rec_at: string | null
  rec_email: string | null
  rec_name: string | null
  rec_count: number
}

export type CastRow = { email: string; character_id: string; actor_name: string; joined: boolean }
