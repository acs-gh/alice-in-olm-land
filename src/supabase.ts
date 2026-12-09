import { createClient } from '@supabase/supabase-js'

// The "publishable" key is meant to live in the browser.
// Real security is in the database rules (RLS).
const url = import.meta.env.VITE_SUPABASE_URL ?? 'https://beddlqhgvqcsumfjcadk.supabase.co'
const key = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_npgy-a5iu_yAClHuD5z-tA_heniV0AE'

export const supabase = createClient(url, key)

export const SCHOOL_DOMAIN = 'olmrio.com'
export const isSchoolEmail = (email?: string | null) =>
  !!email && email.toLowerCase().endsWith('@' + SCHOOL_DOMAIN)
