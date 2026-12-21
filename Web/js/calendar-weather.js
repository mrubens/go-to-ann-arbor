// Hourly conditions at Ann Arbor (Open-Meteo, CC BY 4.0). These are
// modeled estimates, not the live KARB observation used under Now.
// https://open-meteo.com/en/docs/historical-weather-api
// https://open-meteo.com/en/docs
import { detroitParts, isoDay } from './game-clock.js';

const DAY = 86400000;
const fields = 'temperature_2m,weather_code,precipitation,snowfall,snow_depth,cloud_cover,wind_speed_10m,wind_direction_10m';
const records = new Map();
const descriptions = { fair: 'Clear', partly: 'Partly cloudy', cloudy: 'Cloudy', overcast: 'Overcast',
  fog: 'Fog', rain: 'Rain', snow: 'Snow', storm: 'Thunderstorms' };

export function weatherAt(hourly, ms, source) {
  const i = hourly?.time?.indexOf(Math.floor(ms / 3600000) * 3600);
  if (!(i >= 0)) return null;
  const get = key => hourly[key]?.[i];
  const temp = get('temperature_2m'), code = get('weather_code'), clouds = get('cloud_cover');
  if (!Number.isFinite(temp) || !(Number.isFinite(code) || Number.isFinite(clouds))) return null;
  const precip = get('precipitation') || 0, snow = get('snowfall') || 0;
  let kind = 'fair';
  if (code >= 95) kind = 'storm';
  else if (snow > 0 || (code >= 71 && code <= 77) || code === 85 || code === 86) kind = 'snow';
  else if (precip > 0 || (code >= 51 && code <= 67) || (code >= 80 && code <= 82)) kind = 'rain';
  else if (code === 45 || code === 48) kind = 'fog';
  else if (clouds >= 90 || (clouds == null && code === 3)) kind = 'overcast';
  else if (clouds >= 55 || (clouds == null && code === 2)) kind = 'cloudy';
  else if (clouds >= 18 || (clouds == null && code === 1)) kind = 'partly';
  const rate = kind === 'snow' ? snow : precip;
  const amount = kind === 'storm' ? 1 : kind === 'rain' || kind === 'snow' ? Math.min(1, 0.28 + 0.35 * Math.sqrt(rate)) : 0;
  const speed = get('wind_speed_10m') || 0;
  const from = (get('wind_direction_10m') || 0) * Math.PI / 180;
  return { source, live: false, text: descriptions[kind], kind, tempF: Math.round(temp),
    wind: [-Math.sin(from) * speed, Math.cos(from) * speed], amount,
    thunder: kind === 'storm' ? 'here' : null, depth: Math.max(0, get('snow_depth') || 0) };
}

// Request the two UTC dates that cover the local day. Index by absolute
// hour so both DST transitions work. Browsing hours reuses the same day.
export async function calendarWeather(ms) {
  const now = Date.now();
  if (!Number.isFinite(ms) || ms > now + 14 * DAY || ms < Date.UTC(1940, 0, 1)) return null;
  const date = isoDay(detroitParts(ms));
  const end = new Date(Date.parse(date) + DAY).toISOString().slice(0, 10);
  const archive = Date.parse(date) <= now - 7 * DAY;
  const base = archive ? 'https://archive-api.open-meteo.com/v1/archive' : 'https://api.open-meteo.com/v1/forecast';
  const key = base + date;
  let record = records.get(key);
  if (!record || record.until < now) {
    const url = `${base}?latitude=42.2808&longitude=-83.743&hourly=${fields}&temperature_unit=fahrenheit&wind_speed_unit=ms&timeformat=unixtime&timezone=GMT&start_date=${date}&end_date=${end}`;
    const data = (async () => {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(7000), credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (res.ok) return (await res.json()).hourly;
      } catch { /* A selected date works offline too. */ }
      return null;
    })();
    record = { data, until: now + (archive ? DAY : 15 * 60000) };
    if (records.size >= 24) records.delete(records.keys().next().value);
    records.set(key, record);
  }
  const hourly = await record.data;
  if (!Array.isArray(hourly?.time)) {
    if (records.get(key) === record) records.delete(key);
    return null;
  }
  return weatherAt(hourly, ms, ms > now ? 'Forecast' : 'Historical estimate');
}
