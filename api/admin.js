// Datos del panel privado (admin.html). Solo responde con la clave ADMIN_TOKEN (variable de Vercel) en el
// encabezado «Authorization: Bearer …». Con ?check=1 solo confirma la clave (lo usa la mesa para el modo admin).
import { db, dbListo, esAdmin } from './_datos.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const clave = process.env.ADMIN_TOKEN || '';
  if (!clave) return res.status(503).json({ message: 'falta ADMIN_TOKEN en Vercel' });
  if (!esAdmin(req)) return res.status(401).json({ message: 'clave incorrecta' });
  if (req.query && req.query.check) return res.status(200).json({ ok: true, base: dbListo() });
  if (!dbListo()) return res.status(200).json({ base: false, message: 'falta conectar la base (Vercel → Storage → Upstash for Redis)' });
  try {
    const [total, ids] = await db([['ZCARD', 'pt:visitors'], ['ZREVRANGE', 'pt:visitors', 0, 299]]);
    const lista = ids || [];
    const hs = lista.length ? await db(lista.flatMap(id => [['HGETALL', `pt:v:${id}`], ['SCARD', `pt:vs:${id}`]])) : [];
    const visitantes = lista.map((id, i) => {
      const arr = hs[i * 2] || [], o = {}; for (let k = 0; k < arr.length; k += 2) o[arr[k]] = arr[k + 1];
      const n = k => +(o[k] || 0);
      return { id, first: n('first'), last: n('last'), dev: o.dev || '', pais: o.pais || '', sesiones: hs[i * 2 + 1] || 0,
        visitas: n('visita'), tiradas: n('tirada'), preguntas: n('pregunta'), cartas: n('carta'), finales: n('lectura_final'),
        practicas: n('practicas'), compartidas: n('compartir'), explorar: n('explorar'), mesa: n('mesa_libre') };
    });
    const dias = [], hoy = Date.now() - 3 * 3600e3;
    for (let k = 0; k < 30; k++) dias.push(new Date(hoy - k * 864e5).toISOString().slice(0, 10));
    const dd = await db(dias.flatMap(d => [['HGETALL', `pt:dia:${d}`], ['SCARD', `pt:diav:${d}`]]));
    const porDia = dias.map((d, i) => { const arr = dd[i * 2] || [], o = {}; for (let k = 0; k < arr.length; k += 2) o[arr[k]] = +arr[k + 1]; return { dia: d, unicos: dd[i * 2 + 1] || 0, ...o }; }).reverse();
    const [ev] = await db([['LRANGE', 'pt:eventos', 0, 299]]);
    const eventos = (ev || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean);
    return res.status(200).json({ base: true, total, visitantes, porDia, eventos });
  } catch (e) {
    return res.status(502).json({ message: 'no pude leer la base' });
  }
}
