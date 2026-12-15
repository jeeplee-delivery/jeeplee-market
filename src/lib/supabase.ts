import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  'https://bmxvpnesyrkmdukmdjet.supabase.co';

const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_ck0scEdhXw2mYgEm477_vA_B35CoiAf';

export const supabase = createClient(supabaseUrl, supabaseKey);
