# Corridor Compass: sign-in edition (public folder)

UNCLASSIFIED // OSINT · Prepared by Emi Rubio | Open source

This folder is what gets hosted at the app link. It holds only the sign-in screen and the code that talks to Supabase.
It contains no lexicon, Today, TCO, handbook, map or reporting content: those load from Supabase only after an approved sign-in.

- index.html: sign-in, create account, reset password, waiting-for-approval screens
- config.js: the one place for the Supabase project URL and the public anon key (never the service key)
- auth.js: sign-in, approval check, then loads the app plus favorites, notes, suggestions, welcome screen and admin review
- sw.js: caches only this sign-in shell for offline start; never caches content; deletes older caches
