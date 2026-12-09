import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://ovxrukhzwpuocminqvcx.supabase.co'
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_CkK25i5BTZm3hB21Fez5Cw_hH-qHDTe'

export const supabase = createClient(supabaseUrl, supabaseKey)
