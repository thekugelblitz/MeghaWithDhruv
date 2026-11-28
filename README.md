# Megha & Dhruv — Wedding Website

Wedding invitation, cherished memories polaroid gallery, event schedule, Guest POV disposable camera, and RSVP website for **Megha & Dhruv** (February 11–12, 2027 • Ahmedabad, Gujarat).

## Project Structure

- `src/App.tsx` — Main scroll-driven wedding application
- `src/index.css` — Tailwind CSS v4 + invitation theme styles
- `public/` — Static assets copied directly to the build root (`dist/`)
- `.cpanel.yml` — cPanel Git™ Version Control deployment script (deploys `dist/` to `$HOME/public_html/`)
- `dist/` — Pre-built static production files ready for cPanel hosting without requiring Node.js on the server

## Adding Your Couple Photos & Invitation Artwork

Drop your photo files into `public/` and decorative invitation graphics into `public/invitation/`, then run `npm run build` and push:

- `public/IMG_8012.jpg` (hero background portrait)
- `public/IMG_5315_2.jpg`, `public/IMG_9741_2.jpg`, `public/IMG_5322_2.jpg`, `public/IMG_7280_2.jpg`, `public/IMG_2101_2.jpg`, `public/IMG_7938_2.jpg`, `public/IMG_7964_2.jpg`, `public/IMG_8026_2.jpg`, `public/IMG_8016_2.jpg`, `public/IMG_8012_2.jpg` (Cherished Memories polaroid strip; falls back to curated photography if omitted)
- `public/invitation/paper.jpg`, `band.jpg`, `pattern.webp`, `lanA.webp`, `lanB.webp`, `clusL.webp`, `clusR.webp` (optional invitation backdrop/lantern/floral layers)

## Local Development

```bash
npm install
npm run dev
```

To rebuild the production bundle in `dist/`:

```bash
npm run build
```

## Optional Firebase Setup (Live Guest POV Gallery & RSVP Storage)

Without Firebase environment variables, the site runs cleanly in static mode (RSVP opens email client to `meghawithdhruv@gmail.com`, and Guest POV snaps preview in the browser session). To persist Guest POV photos and RSVPs in Firestore:

1. Copy `.env.example` to `.env` and fill in `VITE_FIREBASE_CONFIG` (or individual `VITE_FIREBASE_*` keys).
2. Run `npm run build` so Vite bundles the public Firebase Web App config into `dist/`.

## Hosting on cPanel via Git™ Version Control

1. Open **cPanel → Git™ Version Control → Create**.
2. Toggle **Clone a Repository**, paste the public GitHub repository URL, and choose a repository path outside `public_html` (e.g., `/home/<cpanel-user>/repositories/megha-dhruv-wedding`).
3. Click **Manage → Pull or Deploy**, then click **Update from Remote** and **Deploy HEAD Commit**.
4. `.cpanel.yml` copies the pre-built `dist/` folder (including `.htaccess`) directly into `$HOME/public_html/`. If you are deploying to an addon domain or subdomain directory instead of `public_html/`, update `DEPLOYPATH` in `.cpanel.yml`.
