// Temperatura actual aproximada de donde está la persona (para los comentarios del modo NOA: «qué calor que hace, chango»).
// Usa la ubicación que Vercel deduce de la IP (redondeada a ~10 km) y Open-Meteo, que no pide clave. No guarda nada.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, max-age=1800');
  const H = req.headers || {};
  const lat = parseFloat(H['x-vercel-ip-latitude']), lon = parseFloat(H['x-vercel-ip-longitude']);
  if (!isFinite(lat) || !isFinite(lon)) return res.status(200).json({ temp: null });
  const r1 = x => Math.round(x * 10) / 10;
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 3500);
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${r1(lat)}&longitude=${r1(lon)}&current=temperature_2m`, { signal: ctl.signal });
    const j = await r.json().catch(() => ({}));
    const t = j && j.current && j.current.temperature_2m;
    return res.status(200).json({ temp: typeof t === 'number' ? Math.round(t) : null });
  } catch (e) {
    return res.status(200).json({ temp: null });
  } finally { clearTimeout(to); }
}
