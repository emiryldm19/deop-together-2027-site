# DEOP Together — 2026–2027

[Open the website](https://emiryldm19.github.io/deop-together-2027-site/)

Public HTML, CSS and JavaScript frontend on GitHub Pages. Contributions, images and reactions are stored in Supabase PostgreSQL (Canada Central), through the `deop-board` Edge Function. No accounts required. Do not share confidential or personal material.

## Backend

- `supabase/schema.sql`: schema and access grants.
- `supabase/functions/deop-board/index.ts`: public guest board API, with validation and browser-generated ownership tokens hashed server-side.
- PostgreSQL direct guest access is denied; the function uses a server-only service key supplied by Supabase. The browser uses a publishable API key only.

The private repository contains an independent Python/Flask implementation. Live data is never committed to Git.
