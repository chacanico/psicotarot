// Registro anónimo de uso de la mesa: un identificador al azar por navegador (sin nombre), el evento, el dispositivo
// y el lugar aproximado (país y ciudad según Vercel). Sirve para ver en el panel si una misma persona volvió, cuántas
// tiradas hizo y hasta dónde llegó.
// Las preguntas se guardan aparte y SIN el identificador de la persona: la IA (Haiku) les quita nombres, lugares,
// mails y teléfonos y las agrupa por categoría, tema y tono. Las respuestas a las preguntas de la mesa, igual: aparte, sin el
// identificador, anonimizadas y con tema, emoción y apertura (desde v2026.12.02·22). Si la base no está configurada, no guarda nada.
import { db, dbListo, uso } from './_datos.js';

const EVENTOS = new Set(['visita', 'tirada', 'explorar', 'mesa_libre', 'pregunta', 'respuesta', 'aclarar', 'carta', 'dos_cartas', 'sumar_carta', 'expandir',
  'ampliar', 'profundizar', 'abrir_carta', 'lectura_final', 'practicas', 'compartir', 'nueva_tirada', 'noa_on', 'noa_off', 'satisfaccion', 'revision', 'resono', 'espera', 'filtro', 'abandono', 'explorar_fin', 'sugerir', 'escala', 'lectura_completa']);
const TMODOS = ['normal', 'especial', 'profunda', 'noa'];
const SAT_FB = ['descubri', 'parcial', 'sabia', 'no', 'mas'];
// v2026.12.08·7: tipo de la pregunta de la mesa (qk), a qué punta apuntaba (qp) y en qué paso dejó la tirada quien se fue
const QK = ['previa', 'seguir', 'aclarar', 'noa_previa', 'noa_entre', 'beta'];
const QP = ['desafío', 'sentimiento', 'sensación', 'vínculo', 'creencia', 'necesidad', 'recurso', 'situación'];
const PASOS = ['intro', 'nombre', 'pregunta', 'respuesta', 'elegir', 'esperando_mesa', 'leyendo', 'seguir', 'resumen', 'practicas'];
const FILTROS = ['fuera', 'incompleta', 'futuro'];
// v2026.12.10·3: «No sé qué preguntar» (evento «sugerir»): qué hizo la persona (a) y con qué tema
const SUG_A = ['abrir', 'tema', 'propuesta', 'usar', 'otra', 'otro_tema', 'escribir', 'cerrar'];
const SUG_T = ['conflicto', 'forma', 'proposito', 'cuerpo', 'cambio'];
const CATEGORIAS = ['Pareja y amor', 'Familia', 'Amistades y vínculos', 'Trabajo y vocación', 'Dinero', 'Autoestima e identidad',
  'Emociones y ansiedad', 'Duelo y pérdidas', 'Decisiones y cambios', 'Propósito y sentido', 'Cuerpo y salud', 'Espiritualidad', 'Otro'];
const TONOS = ['curiosidad', 'búsqueda', 'confusión', 'inquietud', 'angustia', 'tristeza', 'enojo', 'esperanza'];

// sin IA: palabras clave y limpieza básica
const CLAVES = [
  ['Pareja y amor', /pareja|novi[oa]|amor|enamor|ex\b|relaci[oó]n|cita|casar|separ|divorci|celos|infiel/i],
  ['Familia', /famili|madre|padre|mam[aá]|pap[aá]|herman|hij[oa]|abuel|t[ií][oa]\b/i],
  ['Amistades y vínculos', /amig|v[ií]nculo|gente|personas|soledad|solo\b|sola\b/i],
  ['Trabajo y vocación', /trabaj|laburo|empleo|jefe|carrera|vocaci|estudi|facultad|proyecto|emprend/i],
  ['Dinero', /plata|dinero|deuda|econ[oó]m|sueldo|pagar/i],
  ['Duelo y pérdidas', /muri|muert|duelo|p[eé]rdida|perd[ií]|extra[ñn]o/i],
  ['Emociones y ansiedad', /ansied|miedo|angust|triste|enojo|bronca|culpa|verg[uü]enza|estr[eé]s|llor/i],
  ['Autoestima e identidad', /autoestima|valgo|merezco|qui[eé]n soy|confiar en m[ií]|exij|perfecc|l[ií]mites/i],
  ['Decisiones y cambios', /decid|decisi|cambi|mudar|elegir|dejar|empezar|camino/i],
  ['Propósito y sentido', /prop[oó]sito|sentido|para qu[eé]|misi[oó]n|vida/i],
  ['Cuerpo y salud', /cuerpo|salud|enferm|dorm|cansad|comer|peso/i],
  ['Espiritualidad', /esp[ií]ritu|alma|universo|dios|energ[ií]a|destino/i],
];
const limpiar = (t, n = 400) => String(t).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[mail]').replace(/\+?\d[\d\s-]{6,}\d/g, '[número]').slice(0, n);
const sinIA = t => ({ categoria: (CLAVES.find(([, r]) => r.test(t)) || ['Otro'])[0], tema: '', tono: '', grave: false, anonima: limpiar(t), ia: false });

async function clasificar(texto) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return sinIA(texto);
  const prompt = `Una persona le hizo esta pregunta a un mazo de cartas de reflexión personal:
"""${texto.replace(/"""/g, '')}"""
Respondé SOLO un objeto JSON con:
- "categoria": exactamente una de ${JSON.stringify(CATEGORIAS)}
- "tema": el tema concreto en 2 a 4 palabras, en minúscula (ej. "poner límites", "miedo al cambio")
- "tono": exactamente uno de ${JSON.stringify(TONOS)}
- "grave": true solo si habla de autolesión, ideas de muerte, violencia, abuso o una crisis aguda
- "anonima": la misma pregunta, con las mismas palabras, pero reemplazando nombres de personas por [nombre], lugares y empresas por [lugar], y mails o teléfonos por [dato]`;
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 7000);
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 300, messages: [{ role: 'user', content: prompt }] }),
    });
    const j = await r.json();
    await uso('clasificar', 'claude-haiku-5-5', { in: (j.usage || {}).input_tokens, out: (j.usage || {}).output_tokens });
    const txt = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    const o = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
    return {
      categoria: CATEGORIAS.includes(o.categoria) ? o.categoria : sinIA(texto).categoria,
      tema: String(o.tema || '').toLowerCase().slice(0, 40), tono: TONOS.includes(o.tono) ? o.tono : '',
      grave: o.grave === true, anonima: limpiar(o.anonima || texto), ia: true,
    };
  } catch (e) { return sinIA(texto); } finally { clearTimeout(to); }
}

// respuestas: qué emoción trae y cuánto se abre la persona (evita, breve, concreta, profunda)
const EMOCIONES = ['calma', 'alivio', 'esperanza', 'curiosidad', 'confusión', 'ambivalencia', 'miedo', 'angustia', 'tristeza', 'enojo', 'culpa', 'vergüenza', 'cansancio', 'neutral'];
const APERTURA = ['evita', 'breve', 'concreta', 'profunda'];
async function clasificarResp(texto, pq) {
  const base = { cat: '', tema: '', emocion: '', apertura: texto.split(/\s+/).length < 5 ? 'breve' : '', grave: false, anonima: limpiar(texto, 700), pq: limpiar(pq, 300), ia: false };
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return base;
  const prompt = `En una tirada de cartas de reflexión personal, la mesa le preguntó a una persona:
"""${pq.replace(/"""/g, '')}"""
y la persona respondió:
"""${texto.replace(/"""/g, '')}"""
Respondé SOLO un objeto JSON con:
- "categoria": de qué área de la vida habla la respuesta, exactamente una de ${JSON.stringify(CATEGORIAS)}
- "tema": de qué habla la respuesta, en 2 a 4 palabras, en minúscula (ej. "miedo a decepcionar", "cansancio del trabajo")
- "emocion": exactamente una de ${JSON.stringify(EMOCIONES)}
- "apertura": exactamente una de ${JSON.stringify(APERTURA)} — evita: esquiva, dice «no sé» o cambia de tema; breve: responde sin desarrollar; concreta: da hechos, situaciones o ejemplos; profunda: se mira a sí misma, nombra lo que siente o un patrón propio
- "grave": true solo si habla de autolesión, ideas de muerte, violencia, abuso o una crisis aguda
- "anonima": la misma respuesta, con las mismas palabras, pero reemplazando nombres de personas por [nombre], lugares y empresas por [lugar], y mails o teléfonos por [dato]
- "pregunta_anonima": la pregunta de la mesa con el mismo reemplazo`;
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 7000);
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 600, messages: [{ role: 'user', content: prompt }] }),
    });
    const j = await r.json();
    await uso('clasificar', 'claude-haiku-5-5', { in: (j.usage || {}).input_tokens, out: (j.usage || {}).output_tokens });
    const txt = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    const o = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
    return { cat: CATEGORIAS.includes(o.categoria) ? o.categoria : '', tema: String(o.tema || '').toLowerCase().slice(0, 40), emocion: EMOCIONES.includes(o.emocion) ? o.emocion : '',
      apertura: APERTURA.includes(o.apertura) ? o.apertura : base.apertura, grave: o.grave === true,
      anonima: limpiar(o.anonima || texto, 700), pq: limpiar(o.pregunta_anonima || pq, 300), ia: true };
  } catch (e) { return base; } finally { clearTimeout(to); }
}

export default async function handler(req, res) {
  // cartas «gastadas» (v2026.12.02·30): las que salen mucho más que el promedio en todas las tiradas. La mesa las pide una vez por visita
  // y le avisa a la IA que no las elija por costumbre (para que las tiradas no se vuelvan previsibles). Solo nombres de cartas y conteos.
  if (req.method === 'GET' && req.query && req.query.gastadas) {
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    if (!dbListo()) return res.status(200).json({ cartas: [] });
    try {
      const [h] = await db([['HGETALL', 'pt:cartas']]);
      const m = {}; for (let i = 0; i + 1 < (h || []).length; i += 2) m[h[i]] = +h[i + 1] || 0;
      const tot = Object.values(m).reduce((a, b) => a + b, 0), media = tot / Math.max(60, Object.keys(m).length);
      if (tot < 80) return res.status(200).json({ cartas: [], tot });
      const cartas = Object.entries(m).filter(([, n]) => n >= 6 && n >= media * 2.5).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k]) => k);
      return res.status(200).json({ cartas, tot });
    } catch (x) { return res.status(200).json({ cartas: [] }); }
  }
  // las 3 cartas que más salieron en todas las tiradas (v2026.12.05·22, pedido del usuario): se muestran en el inicio. Solo nombres y conteos.
  if (req.method === 'GET' && req.query && req.query.top) {
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=86400');
    if (!dbListo()) return res.status(200).json({ cartas: [] });
    try {
      const [h] = await db([['HGETALL', 'pt:cartas']]);
      const l = []; for (let i = 0; i + 1 < (h || []).length; i += 2) l.push({ carta: h[i], n: +h[i + 1] || 0 });
      return res.status(200).json({ cartas: l.filter(x => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 3) });
    } catch (x) { return res.status(200).json({ cartas: [] }); }
  }
  if (req.method !== 'POST') return res.status(405).json({ message: 'Método no permitido' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  b = b || {};
  const v = String(b.v || ''), s = String(b.s || ''), e = String(b.e || '');
  if (!/^[a-z0-9]{8,40}$/.test(v) || !/^[a-z0-9]{4,40}$/.test(s) || !EVENTOS.has(e)) return res.status(400).json({ message: 'evento inválido' });
  if (!dbListo()) return res.status(200).json({ ok: false, motivo: 'sin base' });
  // cuánto esperó la persona cada lectura (v2026.12.05·17, pedido del usuario): va a una lista aparte (pt:esperas), sin el id de la
  // persona y sin sumar a sus eventos. Se registra también al admin (marcado «adm»), porque sirve para medir sus pruebas.
  if (e === 'espera') {
    const r = b.d && typeof b.d === 'object' ? b.d : {}, ms = x => Math.max(0, Math.min(600000, Math.round(+x || 0))), ts = Date.now();
    const o = { t: Math.floor(ts / 60e3) * 60e3, dia: new Date(ts - 3 * 3600e3).toISOString().slice(0, 10), ms: ms(r.ms), ia: ms(r.ia), voz: ms(r.voz),
      pre: ['listo', 'esperando', 'nuevo', 'descartado'].includes(r.pre) ? r.pre : 'nuevo', dos: !!r.dos, reask: !!r.reask, ult: !!r.ult, n: Math.min(9, +r.n || 0),
      tmodo: TMODOS.includes(r.tmodo) ? r.tmodo : 'normal', adm: !!r.adm, ok: r.ok !== false, dev: b.dev === 'm' ? 'celular' : 'compu', ver: String(b.ver || '').slice(0, 24) };
    try { await db([['LPUSH', 'pt:esperas', JSON.stringify(o)], ['LTRIM', 'pt:esperas', 0, 2999]]); } catch (x) {}
    return res.status(200).json({ ok: true });
  }
  // navegadores marcados con «Soy yo» en el panel (el admin, sus dispositivos, pruebas): no se registran
  try { const [ex] = await db([['SISMEMBER', 'pt:excluidos', v]]); if (ex === 1) return res.status(200).json({ ok: false, motivo: 'excluido' }); } catch (x) {}
  const ts = Date.now(), dia = new Date(ts - 3 * 3600e3).toISOString().slice(0, 10);   // día de Argentina (UTC-3)
  const H = req.headers, dev = b.dev === 'm' ? 'celular' : 'compu', pais = String(H['x-vercel-ip-country'] || '').slice(0, 2);
  let ciudad = ''; try { ciudad = decodeURIComponent(String(H['x-vercel-ip-city'] || '')).slice(0, 40); } catch (x) {}
  const region = String(H['x-vercel-ip-country-region'] || '').slice(0, 8);
  const ua = String(H['user-agent'] || ''), so = /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Macintosh|Mac OS X/.test(ua) ? (dev === 'celular' ? 'iPad' : 'Mac') : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'otro';
  // navegador (v2026.12.03·2, para las estadísticas de preguntas; no se guarda el User-Agent): primero los de apps y los derivados de Chrome
  const nav = /Instagram/.test(ua) ? 'Instagram' : /FBAN|FBAV|FB_IAB/.test(ua) ? 'Facebook' : /TikTok|musical_ly|BytedanceWebview/.test(ua) ? 'TikTok' : /WhatsApp/.test(ua) ? 'WhatsApp'
    : /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Brave/.test(ua) ? 'Brave' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'otro';
  const raw = b.d && typeof b.d === 'object' ? b.d : {};
  // v2026.12.09·1 (pedido del usuario): una sesión del explorar (qué cartas miró y cuánto, qué buscó, qué enlaces siguió). Va aparte
  // (pt:exp, últimas 3000), sin el id de la persona y con la hora redondeada; no suma a sus eventos.
  if (e === 'explorar_fin') {
    const S = (x, n = 40) => limpiar(String(x == null ? '' : x).replace(/[\u0000-\u001f]/g, ' ').trim(), n), N = (x, mx) => Math.max(0, Math.min(mx, Math.round(+x || 0)));
    const A = (x, n) => (Array.isArray(x) ? x : []).slice(0, n);
    const ch = {}; if (raw.ch && typeof raw.ch === 'object') Object.entries(raw.ch).slice(0, 20).forEach(([k, n]) => { const kk = S(k, 30); if (kk) ch[kk] = N(n, 99); });
    const o = { t: Math.floor(ts / 60e3) * 60e3, dia, ver: String(b.ver || '').slice(0, 24), dev, so, pais, seg: N(raw.seg, 86400), fin: raw.fin === 'oculta' ? 'oculta' : 'cerrar',
      det: N(raw.det, 999), c: A(raw.c, 60).map(x => Array.isArray(x) ? [S(x[0]), N(x[1], 600000), N(x[2], 999), x[3] ? 1 : 0] : null).filter(x => x && x[0]),
      k: A(raw.k, 30).map(x => S(x)).filter(Boolean), b: A(raw.b, 20).map(x => Array.isArray(x) ? [S(x[0], 30), N(x[1], 99), S(x[2])] : null).filter(x => x && x[0]),
      l: A(raw.l, 40).map(x => Array.isArray(x) ? [S(x[0]), S(x[1]), x[2] === 'rel' ? 'rel' : 'sec', S(x[3], 30)] : null).filter(x => x && x[0] && x[1]), ch, sh: A(raw.sh, 10).map(x => S(x)).filter(Boolean) };
    try { await db([['LPUSH', 'pt:exp', JSON.stringify(o)], ['LTRIM', 'pt:exp', 0, 2999]]); } catch (x) {}
    return res.status(200).json({ ok: true });
  }
  const texto = e === 'pregunta' ? String(raw.texto || '').trim().slice(0, 600) : '';
  const rtexto = e === 'respuesta' ? String(raw.texto || '').trim().slice(0, 800) : '';
  // lo que queda en el registro de eventos (ligado a la persona) nunca lleva el texto de la pregunta ni de la respuesta
  const d = {}; for (const [k, x] of Object.entries(raw)) if (k !== 'texto' && k !== 'lista' && k !== 'pq' && k !== 'tid' && (typeof x === 'number' || typeof x === 'boolean' || typeof x === 'string')) d[k] = typeof x === 'string' ? x.slice(0, 60) : x;
  const ver = String(b.ver || '').slice(0, 24);
  // v2026.12.08·7: id de la tirada (al azar, uno por tirada). Une los pasos de una misma tirada en pt:t:<tid> y en las listas de
  // preguntas, respuestas y devoluciones, que ya se guardan sin el id de la persona. Nunca va junto al id del navegador.
  const tid = /^[a-z0-9]{6,16}$/.test(String(raw.tid || '')) ? String(raw.tid) : '';
  const qk = QK.includes(raw.qk) ? raw.qk : '', qp = QP.includes(raw.qp) ? raw.qp : '';
  try {
    const cmds = [
      ['HSETNX', `pt:v:${v}`, 'first', ts],
      ['HSET', `pt:v:${v}`, 'last', ts, 'dev', dev, 'so', so, 'nav', nav, 'pais', pais, 'ciudad', ciudad, 'region', region],
      ['HINCRBY', `pt:v:${v}`, e, 1],
      ['SADD', `pt:vs:${v}`, s],
      ['ZADD', 'pt:visitors', ts, v],
      ['HINCRBY', `pt:dia:${dia}`, e, 1],
      ['SADD', `pt:diav:${dia}`, v],
      ['EXPIRE', `pt:diav:${dia}`, 60 * 60 * 24 * 200],
      ['HINCRBY', 'pt:tot', e, 1],
    ];
    if (e === 'carta' && d.n) cmds.push(['HINCRBY', 'pt:tot', 'carta' + Math.min(5, +d.n || 0), 1]);
    if (e === 'carta' && d.carta) cmds.push(['HINCRBY', 'pt:cartas', d.carta, 1]);
    if ((e === 'ampliar' || e === 'profundizar') && d.carta) cmds.push(['HINCRBY', 'pt:ampliadas', d.carta, 1]);
    if (e === 'lectura_final' && d.seg) cmds.push(['HINCRBY', 'pt:tot', 'seg_final', Math.min(7200, Math.round(+d.seg) || 0)]);
    if (e === 'respuesta' && d.modo) cmds.push(['HINCRBY', 'pt:tot', 'resp_' + (d.modo === 'voz' || d.modo === 'opcion' ? d.modo : 'texto'), 1]);
    // v·30: respuestas por modo de tirada, y cuántas fueron «No sé» / «No me representa» (en total y por modo)
    const tmodo = TMODOS.includes(d.tmodo) ? d.tmodo : '', op = ['nose', 'norep'].includes(d.op) ? d.op : '';
    if (e === 'respuesta' && tmodo) cmds.push(['HINCRBY', 'pt:tot', 'resp_m_' + tmodo, 1]);
    if (e === 'respuesta' && op) cmds.push(['HINCRBY', 'pt:tot', 'op_' + op, 1], ['HINCRBY', 'pt:tot', `op_${tmodo || 'normal'}_${op}`, 1]);
    // ¿le resonó la carta anterior? (lo juzga la IA con la respuesta siguiente; tirada normal y NOA)
    if (e === 'resono' && ['si', 'parcial', 'no'].includes(d.r)) cmds.push(['HINCRBY', 'pt:tot', 'resono_' + d.r, 1], ...(d.noa ? [['HINCRBY', 'pt:tot', 'resono_noa_' + d.r, 1]] : []));
    if (e === 'visita') cmds.push(['HINCRBY', 'pt:ref', d.ref || 'directo', 1]);
    // «No sé qué preguntar» (v2026.12.10·3, pedido del usuario): cada paso suma en pt:tot (sug_<a> y sug_<a>_<tema>) y queda en una
    // lista aparte (pt:sug, últimas 5000), sin el id de la persona y con la hora redondeada, junto con la pregunta que propuso el oráculo
    // (la escribe la mesa, no la persona) y el id de la tirada, para ver cuáles se usan, cuáles se cambian y cómo sigue la tirada
    const sa = e === 'sugerir' && SUG_A.includes(d.a) ? d.a : '', st = SUG_T.includes(d.tema) ? d.tema : '';
    if (sa) cmds.push(['HINCRBY', 'pt:tot', 'sug_' + sa, 1], ...(st ? [['HINCRBY', 'pt:tot', `sug_${sa}_${st}`, 1]] : []),
      ['LPUSH', 'pt:sug', JSON.stringify({ t: Math.floor(ts / 60e3) * 60e3, dia, a: sa, tema: st, n: Math.min(99, Math.max(0, Math.round(+d.n || 0))),
        q: ['propuesta', 'usar', 'otra', 'otro_tema', 'escribir'].includes(sa) ? limpiar(String(raw.q || '').replace(/\s+/g, ' ').trim(), 160) : '',
        ia: d.ia === 1 || d.ia === true, desde: d.desde === 'propuesta' ? 'propuesta' : d.desde === 'temas' ? 'temas' : '', dev, tid, ver })], ['LTRIM', 'pt:sug', 0, 4999]);
    // devolución al final de la tirada («¿Cómo te resultó?»): conteo por respuesta, total y por modo, en pt:tot
    // (hasta v2026.12.02·10 era una nota de 1 a 5: sat_sum, sat_<nota>, sat_<modo>_n/_sum siguen guardadas)
    const fb = e === 'satisfaccion' && SAT_FB.includes(d.fb) ? d.fb : '', modo = ['normal', 'especial', 'profunda'].includes(d.modo) ? d.modo : 'normal';
    if (fb) cmds.push(['HINCRBY', 'pt:tot', 'sat_fb_' + fb, 1], ['HINCRBY', 'pt:tot', `sat_${modo}_fb_${fb}`, 1]);
    // cada devolución queda en una lista aparte (pt:reviews), sin el id de la persona y con la hora redondeada: qué respondió, en qué
    // modo, con qué cartas y, si la lectura se revisó, lo que contó que no encajaba (sin mails ni teléfonos)
    const rfb = e === 'revision' && SAT_FB.includes(d.fb) ? d.fb : fb;
    if (rfb) cmds.push(['LPUSH', 'pt:reviews', JSON.stringify({ t: Math.floor(ts / 3600e3) * 3600e3, dia, e, fb: rfb, modo, n: +d.cartas || 0,
      cartas: String(raw.lista || '').slice(0, 300), texto: e === 'revision' ? limpiar(String(raw.texto || '').trim().slice(0, 600)) : '', noa: !!d.noa, pais, dev, tid, ver })], ['LTRIM', 'pt:reviews', 0, 1999]);
    // modo NOA: el nombre que escribió la persona (solo viene en estos eventos) queda en su ficha y en una lista aparte
    // v2026.12.03·2: queda registrado siempre (antes, solo con nombre: la pestaña NOA del panel mostraba menos personas que el resumen)
    if (e === 'noa_on' || e === 'noa_off'){ if (d.nombre) cmds.push(['HSET', `pt:v:${v}`, 'nombre', d.nombre]); cmds.push(['LPUSH', 'pt:noa', JSON.stringify({ t: ts, v, e, nombre: d.nombre || '', pais, ciudad, dev, so, nav })], ['LTRIM', 'pt:noa', 0, 999]); }
    if ((e === 'tirada' || e === 'nueva_tirada') && d.noa) cmds.push(['HINCRBY', 'pt:tot', 'tirada_noa', 1]);   // tiradas en modo NOA
    // la tirada de punta a punta (sin la persona): cuándo (hora redondeada), versión, modo, preguntas, filtros, respuestas, cartas,
    // si resonó cada una, final, devolución y, si se fue antes, en qué paso. «ult» es el último paso registrado.
    const T = tid ? `pt:t:${tid}` : '';
    if (T) {
      const th = Math.floor(ts / 3600e3) * 3600e3;
      cmds.push(['HSETNX', T, 't', th], ['HSETNX', T, 'dia', dia], ['HSETNX', T, 'ver', ver], ['HSETNX', T, 'dev', dev], ['HSET', T, 'ult', e], ['EXPIRE', T, 60 * 60 * 24 * 200]);
      if (e === 'tirada' || e === 'nueva_tirada') cmds.push(['ZADD', 'pt:tiradas', th, tid], ['ZREMRANGEBYRANK', 'pt:tiradas', 0, -5001], ...(d.noa ? [['HSET', T, 'noa', 1]] : []));
      if (e === 'pregunta') cmds.push(['HINCRBY', T, 'preg', 1]);
      if (sa === 'usar' && st) cmds.push(['HSET', T, 'sug', st]);
      if (sa === 'abrir') cmds.push(['HSET', T, 'sug_ab', 1]);
      if (e === 'filtro' && FILTROS.includes(d.tipo)) cmds.push(['HINCRBY', T, 'f_' + d.tipo, 1]);
      if (e === 'respuesta') cmds.push(['HINCRBY', T, 'resp', 1], ...(op ? [['HINCRBY', T, 'op_' + op, 1]] : []), ...(tmodo ? [['HSET', T, 'modo', tmodo]] : []));
      if (e === 'aclarar') cmds.push(['HINCRBY', T, 'acl', 1]);
      if (e === 'carta' && d.n) cmds.push(['HSET', T, 'n', Math.min(9, +d.n || 0)]);
      if (e === 'resono' && ['si', 'parcial', 'no'].includes(d.r) && d.n) cmds.push(['HSET', T, 'r' + Math.min(9, +d.n || 0), d.r]);
      if (e === 'lectura_final') cmds.push(['HSET', T, 'fin', 1]);
      if (e === 'practicas') cmds.push(['HSET', T, 'pr', 1]);
      if (e === 'compartir') cmds.push(['HSET', T, 'sh', 1]);
      if (e === 'satisfaccion' && fb) cmds.push(['HSET', T, 'fb', fb]);
      if (e === 'abandono' && PASOS.includes(d.paso)) cmds.push(['HSET', T, 'ab', d.paso, 'abn', Math.min(9, +d.n || 0), 'abk', qk || String(QK.includes(d.k) ? d.k : ''),
        'abp', QP.includes(d.p) ? d.p : '', 'abc', d.como === 'inicio' ? 'inicio' : 'oculta', 'abs', Math.min(7200, Math.max(0, Math.round(+d.seg || 0)))]);
    }
    if (texto) {
      const c = await clasificar(texto);
      cmds.push(
        // la hora va redondeada para que no se pueda cruzar con el evento de la persona
        ['LPUSH', 'pt:preguntas', JSON.stringify({ t: Math.floor(ts / 3600e3) * 3600e3, dia, q: c.anonima, cat: c.categoria, tema: c.tema, tono: c.tono, grave: c.grave, ia: c.ia, palabras: d.palabras || 0, pais, region, dev, so, nav, tid, ver })],
        ['LTRIM', 'pt:preguntas', 0, 1999],
        ['HINCRBY', 'pt:cat', c.categoria, 1],
        ['HINCRBY', `pt:catdia:${dia}`, c.categoria, 1],
        ['EXPIRE', `pt:catdia:${dia}`, 60 * 60 * 24 * 200],
      );
      if (c.tono) cmds.push(['HINCRBY', 'pt:tono', c.tono, 1]);
      if (T) cmds.push(['HSET', T, 'cat', c.categoria], ...(c.tono ? [['HSET', T, 'tono', c.tono]] : []));
      if (c.tema) cmds.push(['HINCRBY', 'pt:temas', c.tema, 1]);
      if (c.grave) cmds.push(['HINCRBY', 'pt:tot', 'grave', 1]);
    }
    if (rtexto) {
      const c = await clasificarResp(rtexto, String(raw.pq || '').trim().slice(0, 400));
      // igual que las preguntas: sin el id de la persona y con la hora redondeada
      cmds.push(['LPUSH', 'pt:respuestas', JSON.stringify({ t: Math.floor(ts / 3600e3) * 3600e3, dia, r: c.anonima, pq: c.pq, cat: c.cat, tema: c.tema, emocion: c.emocion,
        apertura: c.apertura, grave: c.grave, ia: c.ia, cartas: String(raw.lista || '').slice(0, 200), n: +d.n || 0, palabras: d.palabras || 0,
        modo: d.modo === 'voz' || d.modo === 'opcion' ? d.modo : 'texto', noa: !!d.noa, tmodo, op, pais, dev, tid, ver, qk, qp })], ['LTRIM', 'pt:respuestas', 0, 1999]);
      if (c.emocion) cmds.push(['HINCRBY', 'pt:resp_emo', c.emocion, 1]);
      if (c.apertura) cmds.push(['HINCRBY', 'pt:resp_ap', c.apertura, 1]);
      if (c.tema) cmds.push(['HINCRBY', 'pt:resp_temas', c.tema, 1]);
      if (c.grave) cmds.push(['HINCRBY', 'pt:tot', 'resp_grave', 1]);
    }
    cmds.push(['LPUSH', 'pt:eventos', JSON.stringify({ t: ts, v, s, e, d, ver, dev, pais, ciudad })], ['LTRIM', 'pt:eventos', 0, 4999]);
    const r = await db(cmds);
    // primera vez de este navegador: suma al conteo por lugar (personas distintas, no visitas)
    if (r[0] === 1) await db([['HINCRBY', 'pt:disp', `${dev}|${so}`, 1], ['HINCRBY', 'pt:paises', pais || '??', 1], ['HINCRBY', 'pt:ciudades', `${pais || '??'}|${ciudad || 'sin dato'}`, 1]]);
    return res.status(200).json({ ok: true });
  } catch (x) {
    return res.status(200).json({ ok: false, motivo: 'base no disponible' });
  }
}
