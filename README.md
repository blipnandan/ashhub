# CAB-OS

Co-Located Coal Ash & Sugarcane Bagasse Circular Valorization Framework. This Vite, React and TypeScript site presents the supplied project blueprint, including its grading framework, logistics loop, spatial view and local batch passport.

## Run locally

Requires Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Create and preview a production build:

```sh
npm run build
npm run preview
```

The batch ledger is stored in the browser's local storage. New records are user-entered and are not sent to a server. The Leaflet map uses OpenStreetMap tiles and needs an internet connection. Plant markers and the regional cluster overlay are approximate; the source blueprint does not provide named mill coordinates or pairwise road distances.

## Deploy to GitHub Pages

1. Push the repository to GitHub.
2. In **Settings → Pages**, set the source to **GitHub Actions**.
3. Ensure Actions have read access to repository contents and write access to Pages.
4. Push to `main` or run the **Deploy to GitHub Pages** workflow manually.

The workflow builds the site and publishes `dist/`. Vite sets the Pages base path from the GitHub repository name.
