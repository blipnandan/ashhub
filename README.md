# Ashhub

Local-first marketplace and batch tracker for coal ash and sugarcane bagasse. Demo lots and prices are editable in `src/data/seed.json`; user changes persist in browser local storage.

## Setup

Requires Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Copy `.env.example` to `.env` to enable Google Maps. Set `VITE_GOOGLE_MAPS_API_KEY` and `VITE_GOOGLE_MAPS_MAP_ID`, then enable Maps JavaScript, Routes and Geocoding APIs and create a Map ID. Restrict the browser key by allowed referrers and APIs because it is included in client builds. Without these values, maps use Leaflet and OpenStreetMap; straight-line distances are labeled and no road ETA is claimed.

```sh
npm run build
npm run preview
```

## GitHub Pages

Set Pages to **GitHub Actions**. Add the `GOOGLE_MAPS_API_KEY` repository secret and `GOOGLE_MAPS_MAP_ID` repository variable. Push to `main` or run the deploy workflow. The app uses `HashRouter` for Pages routes.

Plant markers are approximate. Mill clusters, batch records, pickup locations, payouts and prices are demo data. The blueprint does not provide named mill coordinates, numeric grade cutoffs or pairwise road distances.
