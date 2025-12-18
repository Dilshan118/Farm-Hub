# Frontend (Orders) - React + Vite

Green/white themed ordering UI for your backend at `/api/orders`.

## Setup

1. Create `.env` and set API URL if different:

```
echo "VITE_API_URL=http://localhost:3000" > .env
```

2. Install and run:

```
npm install
npm run dev
```

Backend should run at `http://localhost:3000` with CORS for `http://localhost:5173`.

## Google Places Autocomplete (optional)

The order form can suggest precise pickup/delivery addresses using Google Places.

1) Enable APIs in Google Cloud:
- Maps JavaScript API
- Places API

2) Create an API key and restrict to HTTP referrers:
- `http://localhost:5173/*` for local development
- Your production domain(s) when deployed

3) Add the key to `frontend/.env`:

```
VITE_GOOGLE_MAPS_API_KEY=YOUR_KEY
```

Restart `npm run dev`. If not set, the form still works with plain text addresses.
