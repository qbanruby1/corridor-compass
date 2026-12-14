// Corridor Compass sign-in settings. This is the ONE place to put the Supabase project values.
// Both values are public by design: the anon key can only do what row-level security allows.
// Never put a secret (server) key here (it stays on the box in ~/.config/corridor-compass/supabase_service_key).
window.CC_CONFIG = {
  SUPABASE_URL: 'https://oszmwhtwzotazqjzzvpq.supabase.co',            // Project Settings > API > Project URL, e.g. https://abcdefghijklmnop.supabase.co
  SUPABASE_ANON_KEY: 'sb_publishable_YqOHyOP2VxISSb8vqHDGkA_B4jmYv39',  // publishable key (public by design)
  SITE_URL: 'https://qbanruby1.github.io/corridor-compass/'  // where confirmation and password-reset emails send people back
};
