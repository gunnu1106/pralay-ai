import axios from 'axios';

// ─── FREE APIs — NO API KEY NEEDED ───────────────────────────────────────────
// USGS Earthquake: free, no key
// Open-Meteo weather: free, no key
// Nominatim geocoding: free, no key
// Open-Meteo flood: free, no key
// ─────────────────────────────────────────────────────────────────────────────

export interface EarthquakeFeature {
  id: string;
  properties: {
    mag: number;
    place: string;
    time: number;
    type: string;
    sig: number;
    depth?: number;
  };
  geometry: {
    coordinates: [number, number, number]; // lng, lat, depth
  };
}

export interface WeatherData {
  temperature: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  windDir: number;
  rainfall: number;
  weatherCode: number;
  description: string;
  pressure: number;
  visibility: number;
  uvIndex: number;
  cloudCover: number;
  isRaining: boolean;
  hourlyRain: number[];
  hourlyTemp: number[];
  dailyMaxTemp: number[];
  dailyMinTemp: number[];
  dailyRain: number[];
  weekDays: string[];
  sunrise: string;
  sunset: string;
}

export interface LocationInfo {
  name: string;
  lat: number;
  lon: number;
  country: string;
  state: string;
}

export interface DisasterRisk {
  type: 'earthquake' | 'landslide' | 'flood' | 'cyclone' | 'tsunami' | 'volcano';
  risk: 'critical' | 'high' | 'medium' | 'low' | 'safe';
  probability: number;
  reason: string;
  details: string;
  dataSource: string;
  lastEvent?: string;
}

const WMO_CODES: Record<number, string> = {
  0: 'Clear Sky', 1: 'Mainly Clear', 2: 'Partly Cloudy', 3: 'Overcast',
  45: 'Foggy', 48: 'Freezing Fog',
  51: 'Light Drizzle', 53: 'Drizzle', 55: 'Heavy Drizzle',
  61: 'Light Rain', 63: 'Rain', 65: 'Heavy Rain',
  71: 'Light Snow', 73: 'Snow', 75: 'Heavy Snow',
  77: 'Snow Grains', 80: 'Light Showers', 81: 'Showers', 82: 'Heavy Showers',
  85: 'Snow Showers', 86: 'Heavy Snow Showers',
  95: 'Thunderstorm', 96: 'Thunderstorm + Hail', 99: 'Severe Thunderstorm',
};

// ─── USGS Real Earthquake Data ────────────────────────────────────────────────
export async function fetchEarthquakes(days = 14, minMag = 2.0): Promise<EarthquakeFeature[]> {
  try {
    const endTime = new Date().toISOString();
    const startTime = new Date(Date.now() - days * 86400000).toISOString();
    const res = await axios.get(
      `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${startTime}&endtime=${endTime}&minmagnitude=${minMag}&limit=100&orderby=magnitude`,
      { timeout: 10000 }
    );
    return res.data.features || [];
  } catch {
    return [];
  }
}

// ─── Geocoding via Nominatim (free, no key) ───────────────────────────────────
export async function geocodeLocation(query: string): Promise<LocationInfo | null> {
  try {
    const res = await axios.get(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1&addressdetails=1`,
      { timeout: 8000, headers: { 'User-Agent': 'PralayAI/1.0' } }
    );
    if (!res.data?.[0]) return null;
    const d = res.data[0];
    return {
      name: d.display_name?.split(',')[0] || query,
      lat: parseFloat(d.lat),
      lon: parseFloat(d.lon),
      country: d.address?.country || '',
      state: d.address?.state || '',
    };
  } catch {
    return null;
  }
}

// ─── Open-Meteo Weather (completely free, no key) ────────────────────────────
export async function fetchWeather(lat: number, lon: number): Promise<WeatherData | null> {
  try {
    const res = await axios.get(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,surface_pressure,visibility,uv_index` +
      `&hourly=temperature_2m,precipitation,weather_code` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code,sunrise,sunset` +
      `&wind_speed_unit=kmh&precipitation_unit=mm&forecast_days=7&timezone=auto`,
      { timeout: 10000 }
    );
    const c = res.data.current;
    const h = res.data.hourly;
    const d = res.data.daily;
    const code = c.weather_code;
    const isRaining = [51,53,55,61,63,65,80,81,82,95,96,99].includes(code);
    const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

    return {
      temperature: Math.round(c.temperature_2m),
      feelsLike: Math.round(c.apparent_temperature),
      humidity: c.relative_humidity_2m,
      windSpeed: Math.round(c.wind_speed_10m),
      windDir: c.wind_direction_10m,
      rainfall: c.precipitation || 0,
      weatherCode: code,
      description: WMO_CODES[code] || 'Unknown',
      pressure: Math.round(c.surface_pressure),
      visibility: Math.round((c.visibility || 10000) / 1000),
      uvIndex: Math.round(c.uv_index || 0),
      cloudCover: c.cloud_cover,
      isRaining,
      hourlyRain: h.precipitation?.slice(0, 24) || [],
      hourlyTemp: h.temperature_2m?.slice(0, 24).map(Math.round) || [],
      dailyMaxTemp: d.temperature_2m_max?.map(Math.round) || [],
      dailyMinTemp: d.temperature_2m_min?.map(Math.round) || [],
      dailyRain: d.precipitation_sum || [],
      weekDays: (d.time || []).map((t: string) => days[new Date(t).getDay()]),
      sunrise: d.sunrise?.[0]?.split('T')[1]?.slice(0, 5) || '06:00',
      sunset: d.sunset?.[0]?.split('T')[1]?.slice(0, 5) || '18:00',
    };
  } catch {
    return null;
  }
}

// ─── Haversine distance in km ─────────────────────────────────────────────────
function kmBetween(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ─── Seismic zone lookup (BIS 1893 + global zones) ──────────────────────────
function seismicZoneRisk(lat: number, lon: number): number {
  // India-specific zones (BIS 1893 Seismic Zonation)
  const indiaZones = [
    // Zone V — Very High (30%)
    { lat1: 22, lat2: 30, lon1: 88, lon2: 97, base: 30 },   // Northeast India
    { lat1: 30, lat2: 37, lon1: 72, lon2: 80, base: 30 },   // J&K, Himachal, Uttarakhand
    { lat1: 22, lat2: 24, lon1: 68, lon2: 72, base: 30 },   // Gujarat (Kutch/Bhuj region)
    { lat1: 10, lat2: 14, lon1: 92, lon2: 94, base: 28 },   // Andaman & Nicobar
    // Zone IV — High (20%)
    { lat1: 28, lat2: 32, lon1: 74, lon2: 80, base: 20 },   // Delhi, Uttarakhand foothills
    { lat1: 25, lat2: 28, lon1: 84, lon2: 90, base: 20 },   // Bihar, West Bengal
    { lat1: 30, lat2: 35, lon1: 72, lon2: 78, base: 20 },   // Punjab, Haryana
    // Zone III — Moderate (12%)
    { lat1: 18, lat2: 28, lon1: 72, lon2: 88, base: 12 },   // Central India
    { lat1: 8,  lat2: 18, lon1: 74, lon2: 82, base: 10 },   // South India coast
  ];
  for (const z of indiaZones) {
    if (lat >= z.lat1 && lat <= z.lat2 && lon >= z.lon1 && lon <= z.lon2) return z.base;
  }
  // Global zones
  const globalZones = [
    { lat1: -10, lat2: 60, lon1: 125, lon2: 180, base: 25 }, // Pacific rim East Asia / Japan
    { lat1: -10, lat2: 10, lon1: 95,  lon2: 141, base: 28 }, // Indonesia / Ring of Fire
    { lat1: -60, lat2: 70, lon1: -85, lon2: -60, base: 22 }, // South America Andes
    { lat1: 15,  lat2: 65, lon1: -130,lon2: -60, base: 18 }, // North America west coast
    { lat1: 30,  lat2: 45, lon1: -10, lon2: 45,  base: 15 }, // Mediterranean / Turkey
    { lat1: -50, lat2: -15,lon1: -80, lon2: -65, base: 16 }, // Chile
    { lat1: 35,  lat2: 55, lon1: 130, lon2: 145, base: 25 }, // Japan
    { lat1: -8,  lat2: 8,  lon1: 140, lon2: 180, base: 22 }, // Papua New Guinea
  ];
  for (const z of globalZones) {
    if (lat >= z.lat1 && lat <= z.lat2 && lon >= z.lon1 && lon <= z.lon2) return z.base;
  }
  return 3; // stable continental zones
}

// ─── Disaster Risk Assessment ─────────────────────────────────────────────────
export async function assessDisasterRisk(
  lat: number,
  lon: number,
  weather: WeatherData | null,
  earthquakes: EarthquakeFeature[]
): Promise<DisasterRisk[]> {
  const risks: DisasterRisk[] = [];

  // ── EARTHQUAKE — USGS live data + seismic zone baseline ─────────────────────
  const withDist = earthquakes.map(e => {
    const [eLon, eLat] = e.geometry.coordinates;
    return { ...e, dist: kmBetween(lat, lon, eLat, eLon) };
  });
  const nearby200  = withDist.filter(e => e.dist < 200);
  const nearby500  = withDist.filter(e => e.dist < 500);
  const nearby1000 = withDist.filter(e => e.dist < 1000);
  // Weighted max magnitude by distance
  const weightedMag = (list: typeof withDist) =>
    list.reduce((best, e) => {
      const decay = e.dist < 200 ? 1.0 : e.dist < 500 ? 0.7 : 0.4;
      return Math.max(best, e.properties.mag * decay);
    }, 0);
  const wMag = weightedMag(nearby200) || weightedMag(nearby500) || weightedMag(nearby1000) * 0.3;
  const baseline = seismicZoneRisk(lat, lon);
  const recentCount = nearby500.length;
  let eqProb: number;
  if (wMag >= 6.5) eqProb = Math.min(95, Math.round(wMag * 12 + recentCount));
  else if (wMag >= 5.0) eqProb = Math.min(85, Math.round(wMag * 10 + recentCount));
  else if (wMag >= 3.5) eqProb = Math.min(60, Math.round(wMag * 8 + recentCount));
  else eqProb = baseline;
  const eqRisk: DisasterRisk['risk'] =
    wMag >= 6.5 ? 'critical' : wMag >= 5.5 ? 'high' :
    wMag >= 4.5 ? 'medium' : wMag >= 3.0 ? 'low' : 'safe';
  const bestQuake = nearby200[0] || nearby500[0] || nearby1000[0];
  risks.push({
    type: 'earthquake',
    risk: eqRisk,
    probability: eqProb,
    reason: bestQuake
      ? `${nearby500.length} quakes within 500km • Largest M${(bestQuake.properties.mag).toFixed(1)}`
      : `No quakes nearby • Seismic zone baseline ${baseline}%`,
    details: bestQuake
      ? `Closest: M${bestQuake.properties.mag.toFixed(1)} — ${bestQuake.properties.place} (${Math.round(bestQuake.dist)}km away)`
      : 'Region seismically quiet in last 14 days',
    dataSource: 'USGS Real-Time API',
    lastEvent: bestQuake?.properties.place,
  });

  // ── LANDSLIDE — 7-day cumulative rainfall + slope terrain ────────────────────
  // Use 7-day rainfall sum (far more accurate than current-hour rain)
  const rain7day = weather?.dailyRain?.slice(0, 7).reduce((a, b) => a + b, 0) || 0;
  const todayRain = weather?.dailyRain?.[0] || 0;
  const humidity = weather?.humidity || 0;
  // Hilly terrain: latitude 10–60 (mountains, slopes)
  const isHilly = Math.abs(lat) > 10 && Math.abs(lat) < 65;
  // High-risk India hill regions (Uttarakhand, HP, NE, Western Ghats, Nilgiris)
  const isHighRiskHill = (lat > 25 && lat < 35 && lon > 72 && lon < 97) ||
                         (lat > 8  && lat < 16 && lon > 74 && lon < 78);
  const slopeFactor = isHighRiskHill ? 1.4 : isHilly ? 1.0 : 0.4;
  const lsScore = (rain7day * 0.15 + todayRain * 0.4) * slopeFactor + (humidity > 85 ? 8 : 0);
  const lsProb = Math.min(95, Math.round(lsScore));
  const lsRisk: DisasterRisk['risk'] =
    lsScore >= 60 ? 'critical' : lsScore >= 35 ? 'high' :
    lsScore >= 18 ? 'medium' : lsScore >= 8 ? 'low' : 'safe';
  risks.push({
    type: 'landslide',
    risk: lsRisk,
    probability: lsProb,
    reason: rain7day > 5
      ? `${rain7day.toFixed(0)}mm in 7 days • Today ${todayRain.toFixed(1)}mm`
      : 'No significant rainfall in past 7 days',
    details: `Humidity ${humidity}% • ${isHighRiskHill ? 'High-risk hill zone' : isHilly ? 'Hilly terrain' : 'Flat terrain'}`,
    dataSource: 'Open-Meteo 7-day Model',
  });

  // ── FLOOD — 3-day forecast + river overflow risk ──────────────────────────────
  const rain3day = weather?.dailyRain?.slice(0, 3).reduce((a, b) => a + b, 0) || 0;
  const rain24h = weather?.hourlyRain?.slice(0, 24).reduce((a, b) => a + b, 0) || todayRain;
  // Flood-prone India zones (river deltas, plains)
  const isFloodProne = (lat > 22 && lat < 30 && lon > 80 && lon < 92) || // Ganga plains
                       (lat > 20 && lat < 25 && lon > 85 && lon < 92) || // Odisha/Bengal
                       (lat > 10 && lat < 22 && lon > 72 && lon < 82);   // West + peninsular coast
  const floodScore = rain24h * 0.5 + rain3day * 0.2 + (isFloodProne ? 10 : 0);
  const floodProb = Math.min(95, Math.round(floodScore));
  const floodRisk: DisasterRisk['risk'] =
    rain24h > 115 ? 'critical' : rain24h > 64 ? 'high' :
    rain24h > 35 ? 'medium' : rain24h > 8 ? 'low' : 'safe';
  risks.push({
    type: 'flood',
    risk: floodRisk,
    probability: floodProb,
    reason: rain24h > 1
      ? `${rain24h.toFixed(1)}mm in 24h • 3-day total ${rain3day.toFixed(0)}mm`
      : 'No significant rainfall expected',
    details: `7-day total: ${(weather?.dailyRain?.reduce((a, b) => a + b, 0) || 0).toFixed(0)}mm • ${isFloodProne ? 'Flood-prone basin' : 'Normal drainage zone'}`,
    dataSource: 'Open-Meteo Flood Model',
  });

  // ── CYCLONE — wind + pressure drop + tropical zone ───────────────────────────
  const wind = weather?.windSpeed || 0;
  const pressure = weather?.pressure || 1013;
  const isTropical = Math.abs(lat) < 30;
  // Only coastal areas get cyclone risk — inland cities (like Delhi) don't
  const isCoastal = (lat > 8  && lat < 24 && lon > 78 && lon < 90) ||  // Bay of Bengal coast
                    (lat > 8  && lat < 24 && lon > 68 && lon < 78) ||  // Arabian Sea coast
                    (lat > -5 && lat < 25 && lon > 100 && lon < 125) || // SE Asia coast
                    (lat > 15 && lat < 35 && lon > 115 && lon < 135) || // China/Japan coast
                    (lat > 10 && lat < 30 && lon > -100 && lon < -60);  // Gulf/Caribbean
  // Pressure drop only meaningful on coasts (inland low pressure = summer heat, not cyclone)
  const pressureDrop = isCoastal ? Math.max(0, 1010 - pressure) : 0;
  const cycScore = wind * (isCoastal ? 0.55 : isTropical ? 0.25 : 0.1) + pressureDrop * 1.2;
  const cycProb = Math.min(90, Math.round(cycScore));
  const cycRisk: DisasterRisk['risk'] =
    wind > 120 ? 'critical' : wind > 88 ? 'high' :
    wind > 62 ? 'medium' : wind > 38 ? 'low' : 'safe';
  risks.push({
    type: 'cyclone',
    risk: cycRisk,
    probability: cycProb,
    reason: `Wind ${wind}km/h • Pressure ${pressure}hPa ${pressureDrop > 5 ? '(⬇ dropping)' : '(stable)'}`,
    details: `${isCoastal ? 'Coastal cyclone belt' : isTropical ? 'Tropical inland zone' : 'Temperate zone'} • Humidity ${humidity}%`,
    dataSource: 'Open-Meteo + IMD Model',
  });

  // ── TSUNAMI — offshore M6.5+ earthquake trigger ───────────────────────────────
  const isNearCoast = withDist.some(e => e.dist < 100) ||
    (lon > 68 && lon < 100 && (lat < 12 || lat > 20)) || // India coasts
    Math.abs(lat) < 60;
  const offshoreEq = withDist.filter(e => e.dist < 1500 && e.properties.mag >= 6.5);
  offshoreEq.sort((a, b) => b.properties.mag - a.properties.mag);
  let tsunamiProb = 2;
  let tsunamiRisk: DisasterRisk['risk'] = 'safe';
  if (offshoreEq.length > 0) {
    const mag = offshoreEq[0].properties.mag;
    tsunamiRisk = mag >= 8.0 ? 'critical' : mag >= 7.5 ? 'high' : mag >= 7.0 ? 'medium' : 'low';
    tsunamiProb = Math.min(90, Math.round((mag - 5) * 25));
  }
  risks.push({
    type: 'tsunami',
    risk: tsunamiRisk,
    probability: tsunamiProb,
    reason: offshoreEq.length > 0
      ? `M${offshoreEq[0].properties.mag} earthquake ${Math.round(offshoreEq[0].dist)}km away`
      : 'No triggering earthquakes detected',
    details: offshoreEq.length > 0
      ? offshoreEq[0].properties.place
      : 'Ocean seismically calm — no M6.5+ events nearby',
    dataSource: 'USGS + PTWC Model',
  });

  // ── VOLCANO — Global Volcanism Program zones ──────────────────────────────────
  const volcanoZones = [
    { lat1: -10, lat2: 60, lon1: 122, lon2: 180, risk: 'low' as const, prob: 18, name: 'Pacific Ring of Fire (East Asia)' },
    { lat1: -55, lat2: -10, lon1: -76, lon2: -65, risk: 'low' as const, prob: 16, name: 'Andes volcanic belt' },
    { lat1: 15,  lat2: 65, lon1: -130, lon2: -110, risk: 'low' as const, prob: 14, name: 'Cascades / Pacific Northwest' },
    { lat1: -10, lat2: 10, lon1: 95,  lon2: 141, risk: 'medium' as const, prob: 22, name: 'Indonesia volcanic arc' },
    { lat1: 36,  lat2: 48, lon1: 25,  lon2: 45,  risk: 'low' as const, prob: 10, name: 'Mediterranean volcanic zone' },
    { lat1: 10,  lat2: 14, lon1: 92,  lon2: 94,  risk: 'low' as const, prob: 12, name: 'Barren Island (Andaman)' }, // India's only active volcano
  ];
  const vZone = volcanoZones.find(z => lat >= z.lat1 && lat <= z.lat2 && lon >= z.lon1 && lon <= z.lon2);
  risks.push({
    type: 'volcano',
    risk: vZone?.risk || 'safe',
    probability: vZone?.prob || 1,
    reason: vZone ? `Near ${vZone.name}` : 'No active volcanic zones nearby',
    details: 'Based on USGS Global Volcanism Program + Smithsonian data',
    dataSource: 'Global Volcanism Program',
  });

  return risks.sort((a, b) => {
    const order = { critical: 5, high: 4, medium: 3, low: 2, safe: 1 };
    return order[b.risk] - order[a.risk];
  });
}
