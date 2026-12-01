// Registro anónimo de uso de la mesa: un identificador al azar por navegador (sin nombre ni textos de la tirada),
// el evento, el dispositivo y el país aproximado. Sirve para ver en el panel si una misma persona volvió o hizo
// varias tiradas. Si la base no está configurada, no guarda nada y responde igual.
import { db, dbListo } from './_datos.js';

const EVENTOS = new Set(['visita', 'tirada', 'explorar', 'mesa_libre', 'pregunta', 'carta', 'sumar_carta', 'lectura_final', 'practicas', 'compartir', 'nueva_tirada']);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'Método no permitido' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  b = b || {};
  const v = String(b.v || ''), s = String(b.s || ''), e = String(b.e || '');
  if (!/^[a-z0-9]{8,40}$/.test(v) || !/^[a-z0-9]{4,40}$/.test(s) || !EVENTOS.has(e)) return res.status(400).json({ message: 'evento inválido' });
  if (!dbListo()) return res.status(200).json({ ok: false, motivo: 'sin base' });
  const ts = Date.now(), dia = new Date(ts - 3 * 3600e3).toISOString().slice(0, 10);   // día de Argentina (UTC-3)
  const dev = b.dev === 'm' ? 'celular' : 'compu', pais = String(req.headers['x-vercel-ip-country'] || '').slice(0, 2);
  let d = {}; try { d = JSON.parse(JSON.stringify(b.d || {}).slice(0, 300)); } catch (x) { d = {}; }
  const ver = String(b.ver || '').slice(0, 24);
  try {
    await db([
      ['HSETNX', `pt:v:${v}`, 'first', ts],
      ['HSET', `pt:v:${v}`, 'last', ts, 'dev', dev, 'pais', pais],
      ['HINCRBY', `pt:v:${v}`, e, 1],
      ['SADD', `pt:vs:${v}`, s],
      ['ZADD', 'pt:visitors', ts, v],
      ['HINCRBY', `pt:dia:${dia}`, e, 1],
      ['SADD', `pt:diav:${dia}`, v],
      ['EXPIRE', `pt:diav:${dia}`, 60 * 60 * 24 * 200],
      ['LPUSH', 'pt:eventos', JSON.stringify({ t: ts, v, s, e, d, ver, dev, pais })],
      ['LTRIM', 'pt:eventos', 0, 4999],
    ]);
    return res.status(200).json({ ok: true });
  } catch (x) {
    return res.status(200).json({ ok: false, motivo: 'base no disponible' });
  }
}
