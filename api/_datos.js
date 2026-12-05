import { timingSafeEqual } from 'node:crypto';
// Acceso a la base del registro de uso (Upstash Redis por REST). Se configura desde Vercel → Storage →
// Upstash for Redis, que agrega KV_REST_API_URL y KV_REST_API_TOKEN (o UPSTASH_REDIS_REST_URL / _TOKEN).
// Los archivos de api/ que empiezan con «_» no son rutas: esto lo usan evento.js y admin.js.
export const DB_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const DB_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
export const dbListo = () => !!(DB_URL && DB_TOKEN);
export async function db(cmds) {
  const r = await fetch(DB_URL.replace(/\/$/, '') + '/pipeline', {
    method: 'POST', headers: { authorization: `Bearer ${DB_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error('base ' + r.status);
  return (await r.json()).map(x => x.result);
}

// ¿el pedido trae la clave de administración (ADMIN_TOKEN) en «Authorization: Bearer …»?
const igual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
export function esAdmin(req) {
  const clave = process.env.ADMIN_TOKEN || '';
  const dada = String((req.headers && req.headers.authorization) || '').replace(/^Bearer\s+/i, '');
  return !!(clave && dada && igual(dada, clave));
}

// consumo de las APIs pagas: llamadas, tokens de entrada y salida, caracteres (voz) y segundos (dictado), en total y por
// día (pt:uso y pt:usodia:<día>, campos «api|modelo|dato»). Nunca guarda el texto. Si la base no está, no hace nada.
export async function uso(api, modelo, d = {}) {
  if (!dbListo()) return;
  const dia = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), k = `${api}|${modelo}`, cmds = [];
  const add = (f, n) => { n = Math.round(+n || 0); if (n > 0) cmds.push(['HINCRBY', 'pt:uso', `${k}|${f}`, n], ['HINCRBY', `pt:usodia:${dia}`, `${k}|${f}`, n]); };
  add('n', 1); add('in', d.in); add('out', d.out); add('car', d.car); add('seg', d.seg);
  cmds.push(['EXPIRE', `pt:usodia:${dia}`, 60 * 60 * 24 * 200]);
  try { await db(cmds); } catch (e) {}
}

// tiempos de la IA de la lectura (v2026.12.05·17, pedido del usuario: «hay lecturas que tardan mucho»): por modelo, cuántas consultas,
// milisegundos sumados, cuántas necesitaron una segunda consulta para corregir el JSON, cuántas fallaron y en qué tramo cayó cada una
// (b0 < 3 s, b1 3–6 s, b2 6–10 s, b3 10–20 s, b4 ≥ 20 s), en total (pt:lat) y por día (pt:latdia:<día>). Nunca guarda el texto.
export const LAT_TRAMOS = [3000, 6000, 10000, 20000];
export async function tiempo(modelo, ms, d = {}) {
  if (!dbListo()) return;
  const dia = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), cmds = [];
  const b = LAT_TRAMOS.filter(x => ms >= x).length;
  const add = (f, n) => { n = Math.round(+n || 0); if (n > 0) cmds.push(['HINCRBY', 'pt:lat', `${modelo}|${f}`, n], ['HINCRBY', `pt:latdia:${dia}`, `${modelo}|${f}`, n]); };
  add('n', 1); add('ms', ms); add('b' + b, 1); add('fix', d.fix ? 1 : 0); add('err', d.err ? 1 : 0); add('out', d.out);
  cmds.push(['EXPIRE', `pt:latdia:${dia}`, 60 * 60 * 24 * 200]);
  try { await db(cmds); } catch (e) {}
}
