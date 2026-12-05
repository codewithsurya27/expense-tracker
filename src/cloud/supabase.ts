import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Set in Vercel (and locally in .env) as EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY.
// The publishable key is safe to ship in the app; row level security protects the data.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          // Lets the password-reset link from email sign the user in on the reset page.
          detectSessionInUrl: typeof window !== 'undefined',
        },
      })
    : null;

export function cloudEnabled(): boolean {
  return supabase !== null;
}
