# Ashhub

Local-first marketplace and batch tracker for coal ash and sugarcane bagasse. Demo lots and prices are editable in `src/data/seed.json`; user changes persist in browser local storage.

## Setup

Requires Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Copy `.env.example` to `.env` to enable Google Maps. Set `VITE_GOOGLE_MAPS_API_KEY` and `VITE_GOOGLE_MAPS_MAP_ID`, then enable the Maps JavaScript and Geocoding APIs and create a Map ID. Restrict the browser key by allowed referrers and APIs because it is included in client builds. Without these values, maps use Esri World Street Map and World Imagery tiles through Leaflet. Road routes use the public OSRM service, with a labeled straight-line estimate when routing is unavailable.

```sh
npm run build
npm run preview
```

## Demo sign-in

Choose a role card, then select **Fill Demo Credentials** to enter its sample workspace immediately. These public local credentials are for demonstrations only.

| Role | Organization | Work Email / ID | Password |
| --- | --- | --- | --- |
| Feedstock Producer | Raichur Thermal & Sugar Mill | `producer@ashhub.in` | `ASH-PROD-101` |
| Logistics Partner | Shakti Fleet BC-04 | `logistics@ashhub.in` | `ASH-LOG-202` |
| Product Buyer | Deccan Eco-Bricks & Nursery | `buyer@ashhub.in` | `ASH-BUY-303` |

Product Buyer lot reservations add the full lot to the local cart; checkout confirms the demo order.

## GitHub Pages

Set Pages to **GitHub Actions**. Add the `GOOGLE_MAPS_API_KEY` repository secret and `GOOGLE_MAPS_MAP_ID` repository variable. Push to `main` or run the deploy workflow. The app uses `HashRouter` for Pages routes.

Plant markers are approximate. Mill clusters, batch records, pickup locations, payouts and prices are demo data. The blueprint does not provide named mill coordinates, numeric grade cutoffs or pairwise road distances.

Pond readings are editable sample values. Risk labels are derived from fill level: High above 80%, Moderate from 65% through 80%, and Normal below 65%.
