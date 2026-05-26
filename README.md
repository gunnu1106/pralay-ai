# Pralay AI — Real-Time Disaster Prediction App

> **Built by Gunjan Rani | MCA Student, MIET Meerut**

A smart Android app that predicts earthquakes, floods, cyclones, landslides, tsunamis, and volcanic activity in real time — for any location on Earth.

---

## Features

### Live Disaster Risk Assessment
- Real-time earthquake data from **USGS API** (M2.5+ worldwide, last 7 days)
- Flood risk via **Open-Meteo** rainfall forecast model
- Cyclone risk based on live wind speed and tropical zone detection
- Landslide probability from rainfall + terrain analysis
- Tsunami warning from offshore M6.5+ earthquake detection
- Volcano risk from Global Volcanism Program zones

### World Map (Satellite)
- **Google Maps-quality satellite tiles** — zoom into any colony, gali, building
- **Hybrid view** — satellite + colony names, sector numbers, street labels
- Live earthquake markers (color-coded: green M2.5 → red M7+)
- Heatmap visualization of seismic activity
- Distance measurement tool
- My Location (GPS)
- Saved bookmarks
- Search any city, colony, sector, pincode, address worldwide

### Smart Alerts
- 10 global cities monitored in real time
- Animated pulse rings for critical alerts
- Full safety guide for each disaster type (Do's and Don'ts)
- Emergency numbers (NDRF, Police, Ambulance, Fire)
- Filter by risk level: Critical / High / Medium / Safe

### Location Search
- Search any location worldwide
- Instant disaster risk assessment for searched location
- Quick chips: Mumbai, Tokyo, Los Angeles, Istanbul

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React Native + Expo v56 |
| Language | TypeScript |
| Map | Leaflet.js + Google Satellite Tiles |
| Earthquake Data | USGS Real-Time Earthquake API |
| Weather/Flood | Open-Meteo API (free, no key) |
| Geocoding | Nominatim / OpenStreetMap |
| Navigation | React Navigation (Bottom Tabs + Stack) |
| Animations | React Native Animated API |
| UI | expo-linear-gradient, expo-blur |

---

## APIs Used (All Free)

| API | Purpose | Key Required |
|---|---|---|
| USGS FDSN | Real-time earthquakes | No |
| Open-Meteo | Weather + rainfall + flood | No |
| Nominatim | Geocoding + reverse geocoding | No |
| Google Maps Tiles | Satellite imagery | No |

---

## Screenshots

> *(Add screenshots here after running the app)*

---

## Run Locally

```bash
# 1. Clone the repo
git clone https://github.com/GunjanRani/pralay-android.git
cd pralay-android

# 2. Install dependencies
npm install

# 3. Start Expo
npx expo start

# 4. Scan QR code with Expo Go app (Android / iOS)
```

---

## How It Works

### Earthquake Risk Algorithm
```
1. Fetch last 7 days M2.5+ earthquakes from USGS
2. Calculate haversine distance from user location
3. Nearby (< 300km): direct risk score = mag × 10 + count × 2
4. Far (300–500km): score × 0.6 (distance decay)
5. Regional seismic zone baseline added (Himalaya: +20, Ring of Fire: +18)
6. Final risk: critical (M6.5+), high (M5.5+), medium (M4.5+), low (M3.5+)
```

### Disaster Types Monitored
- Earthquake — USGS seismic data
- Landslide — rainfall + terrain heuristic
- Flood — daily precipitation forecast
- Cyclone — wind speed + tropical zone
- Tsunami — offshore earthquake trigger
- Volcano — regional volcanism zones

---

## Project Structure

```
pralay-android/
├── App.tsx                    # Navigation + custom tab bar
├── src/
│   ├── screens/
│   │   ├── HomeScreen.tsx     # Main dashboard + risk cards
│   │   ├── MapScreen.tsx      # World satellite map + earthquake markers
│   │   ├── AlertsScreen.tsx   # Live alerts + safety guide modal
│   │   └── SearchScreen.tsx   # Location search + risk preview
│   ├── services/
│   │   └── api.ts             # All API calls + disaster risk engine
│   └── theme/
│       └── colors.ts          # Dark theme colors
└── app.json                   # Expo config
```

---

## License

Copyright © 2025 Gunjan Rani. All Rights Reserved.

This project is **source-available** for viewing purposes only.
**Copying, redistribution, or commercial use is strictly prohibited.**
See [LICENSE](./LICENSE) for details.

---

## About the Developer

**Gunjan Rani**
- MCA Student, MIET Meerut
- AI/ML Developer
- iDEX (Defence Innovation Organisation) Applicant
- Email: gunnugunjan582@gmail.com

---

*Pralay AI — Because early warning saves lives.*
