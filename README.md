# 🎅 Secret Santa 2026: Once bitten, twice shy ~

A Secret Santa match portal with passcode login, editable wishlists, and an organizer dashboard for rules and live redraws.

## Run locally

```bash
node server.js
```

Open `http://localhost:3000/`. Local mode reads and writes `data.json` directly (only files in `public/` are served statically).

## Deploy to Vercel + Upstash Redis

1. Push your code to GitHub (`haizz3/secret-santa`).
2. Import the repository into **Vercel** (Framework Preset: **Other**).
3. In your Vercel project, go to **Storage** → **Create / Connect Database** → **Upstash Redis** (free tier). Vercel will automatically inject `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` and `KV_REST_API_TOKEN`), and redeploy.
4. *(Optional)* Set `ORGANIZER_PASSCODE` in Vercel **Settings → Environment Variables** if you want to override the passcode stored in `data.json`.

On the first API request, the server automatically seeds Redis from `data.json`. All subsequent wishlist updates, rule changes, and redraws persist directly in Upstash Redis without redeploying.

## Organizer controls

Open `?admin` (or press **Shift+O** / **Ctrl+Shift+A**) and enter the organizer passcode to view pairings, manage forced pairs/exclusions, and redraw names.
