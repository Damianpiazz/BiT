import { supabase } from '@/shared/lib/supabase'

/** Email/password sign-in. The Supabase auth listener handles the backend session exchange. */
export function signInWithEmail(email, password) {
  return supabase.auth.signInWithPassword({ email, password })
}

/** Email/password sign-up (requires Auto Confirm enabled to get an immediate session). */
export function signUpWithEmail(email, password) {
  return supabase.auth.signUp({ email, password })
}
