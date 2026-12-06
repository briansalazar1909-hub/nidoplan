import { createClient } from "@supabase/supabase-js";

// Next.js inlina NEXT_PUBLIC_* en el build: deben leerse como propiedades directas.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Cliente de Supabase, o null si faltan las variables (modo local con localStorage). */
export const supabase =
  url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
