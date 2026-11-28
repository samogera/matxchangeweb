// Public Supabase settings. Both values are safe in the browser (row-level security protects the data).
// Env vars override them, so a staging project can point elsewhere without a code change.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://mbmpayfkgkfutdpuwmyo.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_3bsvg2-ijWCpSB4U7MiH2A_0GG40pKf";
