import { createClient } from '@supabase/supabase-js'

// A chave "publishable" foi feita para ficar no navegador.
// A seguranca de verdade esta nas regras (RLS) do banco.
const url = import.meta.env.VITE_SUPABASE_URL ?? 'https://beddlqhgvqcsumfjcadk.supabase.co'
const key = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_npgy-a5iu_yAClHuD5z-tA_heniV0AE'

export const supabase = createClient(url, key)

export const SCHOOL_DOMAIN = 'olmrio.com'
export const isSchoolEmail = (email?: string | null) =>
  !!email && email.toLowerCase().endsWith('@' + SCHOOL_DOMAIN)
