// Datos del panel privado (admin.html). Solo responde con la clave ADMIN_TOKEN (variable de Vercel) en el
// encabezado «Authorization: Bearer …». Con ?check=1 solo confirma la clave (lo usa la mesa para el modo admin).
import { db, dbListo, esAdmin, uso } from './_datos.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const clave = process.env.ADMIN_TOKEN || '';
  if (!clave) return res.status(503).json({ message: 'falta ADMIN_TOKEN en Vercel' });
  if (!esAdmin(req)) return res.status(401).json({ message: 'clave incorrecta' });
  if (req.query && req.query.check) return res.status(200).json({ ok: true, base: dbListo() });
  if (!dbListo()) return res.status(200).json({ base: false, message: 'falta conectar la base (Vercel → Storage → Upstash for Redis)' });
  if (req.method === 'POST'){
    let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
    return b && b.insights ? insights(res) : excluir(req, res);
  }
  try {
    const [total, ids] = await db([['ZCARD', 'pt:visitors'], ['ZREVRANGE', 'pt:visitors', 0, 299]]);
    const lista = ids || [];
    const hs = lista.length ? await db(lista.flatMap(id => [['HGETALL', `pt:v:${id}`], ['SCARD', `pt:vs:${id}`]])) : [];
    const visitantes = lista.map((id, i) => {
      const arr = hs[i * 2] || [], o = {}; for (let k = 0; k < arr.length; k += 2) o[arr[k]] = arr[k + 1];
      const n = k => +(o[k] || 0);
      return { id, first: n('first'), last: n('last'), dev: o.dev || '', so: o.so || '', nombre: o.nombre || '', pais: o.pais || '', ciudad: o.ciudad || '', sesiones: hs[i * 2 + 1] || 0,
        visitas: n('visita'), tiradas: n('tirada'), preguntas: n('pregunta'), cartas: n('carta'), finales: n('lectura_final'),
        practicas: n('practicas'), compartidas: n('compartir'), explorar: n('explorar'), mesa: n('mesa_libre'), ampliadas: n('ampliar') + n('profundizar'), abiertas: n('abrir_carta'), respuestas: n('respuesta'), noa: n('noa_on') };
    });
    const dias = [], hoy = Date.now() - 3 * 3600e3;
    for (let k = 0; k < 30; k++) dias.push(new Date(hoy - k * 864e5).toISOString().slice(0, 10));
    const dd = await db(dias.flatMap(d => [['HGETALL', `pt:dia:${d}`], ['SCARD', `pt:diav:${d}`]]));
    const porDia = dias.map((d, i) => { const arr = dd[i * 2] || [], o = {}; for (let k = 0; k < arr.length; k += 2) o[arr[k]] = +arr[k + 1]; return { dia: d, unicos: dd[i * 2 + 1] || 0, ...o }; }).reverse();
    const hash = arr => { const o = {}; for (let k = 0; k < (arr || []).length; k += 2) o[arr[k]] = +arr[k + 1]; return o; };
    const json = l => (l || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean);
    const [ev, pq, tot, cat, tono, temas, paises, ciudades, ref, cartas, ampliadas, disp, noaLog, reviews] = await db([
      ['LRANGE', 'pt:eventos', 0, 299], ['LRANGE', 'pt:preguntas', 0, 499], ['HGETALL', 'pt:tot'], ['HGETALL', 'pt:cat'], ['HGETALL', 'pt:tono'],
      ['HGETALL', 'pt:temas'], ['HGETALL', 'pt:paises'], ['HGETALL', 'pt:ciudades'], ['HGETALL', 'pt:ref'], ['HGETALL', 'pt:cartas'], ['HGETALL', 'pt:ampliadas'], ['HGETALL', 'pt:disp'], ['LRANGE', 'pt:noa', 0, 199], ['LRANGE', 'pt:reviews', 0, 299]]);
    const [rp, remo, rap, rtem, rins] = await db([['LRANGE', 'pt:respuestas', 0, 499], ['HGETALL', 'pt:resp_emo'], ['HGETALL', 'pt:resp_ap'], ['HGETALL', 'pt:resp_temas'], ['GET', 'pt:insights']]);
    let ins = null; try { ins = rins ? JSON.parse(rins) : null; } catch (e) {}
    const cuotaP = cuotas();
    const cd = await db(dias.map(d => ['HGETALL', `pt:catdia:${d}`]));
    const [u0, ...ud] = await db([['HGETALL', 'pt:uso'], ...dias.map(d => ['HGETALL', `pt:usodia:${d}`])]);
    const usoDia = dias.map((d, i) => ({ dia: d, ...hash(ud[i]) })).reverse();
    const catPorDia = dias.map((d, i) => ({ dia: d, ...hash(cd[i]) })).reverse();
    return res.status(200).json({ base: true, total, visitantes, porDia, eventos: json(ev), preguntas: json(pq), tot: hash(tot), cat: hash(cat),
      tono: hash(tono), temas: hash(temas), paises: hash(paises), ciudades: hash(ciudades), ref: hash(ref), cartas: hash(cartas), ampliadas: hash(ampliadas), catPorDia, uso: hash(u0), usoDia, disp: hash(disp), noa: json(noaLog), reviews: json(reviews), respuestas: json(rp), respEmo: hash(remo), respAp: hash(rap), respTemas: hash(rtem), insights: ins, cuotas: await cuotaP });
  } catch (e) {
    return res.status(502).json({ message: 'no pude leer la base' });
  }
}

// «Soy yo»: saca a una persona (un navegador) del registro y descuenta lo que había sumado. Su id queda en
// pt:excluidos y api/evento ya no le registra nada. Las preguntas no se pueden quitar: se guardan sin el id.
const META = new Set(['first', 'last', 'dev', 'so', 'nombre', 'pais', 'ciudad', 'region']);
async function excluir(req, res) {
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  const id = String((b && b.excluir) || '');
  if (!/^[a-z0-9]{8,40}$/.test(id)) return res.status(400).json({ message: 'id inválido' });
  try {
    const [arr, ev] = await db([['HGETALL', `pt:v:${id}`], ['LRANGE', 'pt:eventos', 0, 4999]]);
    const o = {}; for (let k = 0; k < (arr || []).length; k += 2) o[arr[k]] = arr[k + 1];
    const cmds = [];
    for (const [k, n] of Object.entries(o)) if (!META.has(k) && +n) cmds.push(['HINCRBY', 'pt:tot', k, -n]);
    if (o.first && o.so) cmds.push(['HINCRBY', 'pt:disp', `${o.dev || 'compu'}|${o.so}`, -1]);
    if (o.first) cmds.push(['HINCRBY', 'pt:paises', o.pais || '??', -1], ['HINCRBY', 'pt:ciudades', `${o.pais || '??'}|${o.ciudad || 'sin dato'}`, -1]);
    // lo que se puede recalcular desde el registro de eventos (los últimos 5000)
    const todos = (ev || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } });
    const suyos = todos.filter(x => x && x.v === id), dias = new Set();
    for (const x of suyos) {
      const dia = new Date(x.t - 3 * 3600e3).toISOString().slice(0, 10), d = x.d || {}; dias.add(dia);
      cmds.push(['HINCRBY', `pt:dia:${dia}`, x.e, -1]);
      if (x.e === 'carta' && d.carta) cmds.push(['HINCRBY', 'pt:cartas', d.carta, -1]);
      if (x.e === 'carta' && d.n) cmds.push(['HINCRBY', 'pt:tot', 'carta' + Math.min(5, +d.n || 0), -1]);
      if ((x.e === 'ampliar' || x.e === 'profundizar') && d.carta) cmds.push(['HINCRBY', 'pt:ampliadas', d.carta, -1]);
      if (x.e === 'visita') cmds.push(['HINCRBY', 'pt:ref', d.ref || 'directo', -1]);
      if (x.e === 'respuesta' && d.modo) cmds.push(['HINCRBY', 'pt:tot', 'resp_' + (d.modo === 'voz' ? 'voz' : 'texto'), -1]);
      if (x.e === 'lectura_final' && d.seg) cmds.push(['HINCRBY', 'pt:tot', 'seg_final', -Math.min(7200, Math.round(+d.seg) || 0)]);
      { const n = x.e === 'satisfaccion' ? Math.round(+d.nota) : 0, m = ['normal', 'especial', 'profunda'].includes(d.modo) ? d.modo : 'normal';
        if (n >= 1 && n <= 5) cmds.push(['HINCRBY', 'pt:tot', 'sat_sum', -n], ['HINCRBY', 'pt:tot', 'sat_' + n, -1], ['HINCRBY', 'pt:tot', `sat_${m}_n`, -1], ['HINCRBY', 'pt:tot', `sat_${m}_sum`, -n]);
        const fb = x.e === 'satisfaccion' && ['descubri', 'parcial', 'sabia', 'no'].includes(d.fb) ? d.fb : '';
        if (fb) cmds.push(['HINCRBY', 'pt:tot', 'sat_fb_' + fb, -1], ['HINCRBY', 'pt:tot', `sat_${m}_fb_${fb}`, -1]); }
    }
    for (const dia of dias) cmds.push(['SREM', `pt:diav:${dia}`, id]);
    cmds.push(['ZREM', 'pt:visitors', id], ['DEL', `pt:v:${id}`, `pt:vs:${id}`], ['SADD', 'pt:excluidos', id]);
    // el registro de eventos se reescribe sin los suyos
    if (suyos.length) {
      const resto = (ev || []).filter((x, i) => !(todos[i] && todos[i].v === id));
      cmds.push(['DEL', 'pt:eventos']);
      for (let i = 0; i < resto.length; i += 500) cmds.push(['RPUSH', 'pt:eventos', ...resto.slice(i, i + 500)]);
    }
    await db(cmds);
    return res.status(200).json({ ok: true, eventos: suyos.length });
  } catch (e) {
    return res.status(502).json({ message: 'no pude actualizar la base' });
  }
}

// lo que queda disponible en cada servicio. Solo ElevenLabs lo informa por API (caracteres del plan); Anthropic, OpenAI
// y Gemini no tienen una API pública de saldo: el panel enlaza a sus consolas.
async function cuotas() {
  const out = {};
  // para leer la cuota la clave necesita el permiso «User → Read»; se puede usar una clave aparte solo para eso
  const key = process.env.ELEVENLABS_READ_KEY || process.env.ELEVENLABS_API_KEY;
  if (key) {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 4000);
    try {
      const r = await fetch('https://api.elevenlabs.io/v1/user/subscription', { headers: { 'xi-api-key': key }, signal: ctl.signal });
      const j = await r.json().catch(() => ({}));
      out.elevenlabs = r.ok ? { usados: j.character_count || 0, limite: j.character_limit || 0, reinicio: (j.next_character_count_reset_unix || 0) * 1000, plan: j.tier || '' }
        : { error: r.status === 401 ? 'la clave no tiene permiso para leer la cuenta: en ElevenLabs → API Keys, activá «User: Read» en la clave (o cargá una clave aparte en ELEVENLABS_READ_KEY)' : `error ${r.status}` };
    } catch (e) { out.elevenlabs = { error: 'no respondió' }; } finally { clearTimeout(to); }
  }
  return out;
}

// insights de las respuestas: la IA (Sonnet) lee las últimas respuestas anonimizadas (y las preguntas) y devuelve patrones,
// clima emocional, dónde la gente se abre o se cierra y qué mejorar en la mesa. Se guarda en pt:insights; se regenera a pedido.
const MOD_INS = 'claude-sonnet-5-5';
async function insights(res) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ message: 'falta ANTHROPIC_API_KEY en Vercel' });
  try {
    const [rp, pq] = await db([['LRANGE', 'pt:respuestas', 0, 299], ['LRANGE', 'pt:preguntas', 0, 149]]);
    const P = l => (l || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean);
    const R = P(rp), Q = P(pq);
    if (R.length < 3) return res.status(400).json({ message: 'todavía hay muy pocas respuestas guardadas (mínimo 3)' });
    const lineasR = R.map((x, i) => `${i + 1}. [${x.emocion || '?'} · ${x.apertura || '?'} · ${x.tema || '?'}${x.cartas ? ' · cartas: ' + x.cartas : ''}${x.grave ? ' · DELICADA' : ''}] Mesa: ${x.pq || '—'} | Persona: ${x.r}`).join('\n');
    const lineasQ = Q.map(x => `- [${x.cat} · ${x.tono || '?'}] ${x.q}`).join('\n');
    const prompt = `Sos analista de experiencia de Psicotarot, una mesa de cartas para reflexión personal (no predicción ni diagnóstico). En cada tirada la persona hace una pregunta inicial, la mesa saca cartas y le hace preguntas, y la persona responde. Abajo están las últimas ${R.length} respuestas (anonimizadas, sin datos de quién las dio), con la pregunta de la mesa que las provocó, y las últimas ${Q.length} preguntas iniciales.

RESPUESTAS (entre corchetes: emoción · apertura · tema · cartas):
${lineasR}

PREGUNTAS INICIALES:
${lineasQ}

Escribí insights útiles para quien diseña la mesa, en español rioplatense, concretos y basados en lo que se lee (nada genérico; si algo es poco frecuente, decilo). No cites datos que identifiquen a alguien; las citas, cortas (máx. 12 palabras) y tal cual aparecen. Respondé SOLO un objeto JSON con:
- "resumen": 3 o 4 frases con lo más importante
- "patrones": de 3 a 6 objetos {"titulo", "detalle" (2 o 3 frases), "cuantas" (número aproximado de respuestas), "citas" (1 o 2 citas cortas)}
- "clima": 2 o 3 frases sobre el clima emocional
- "apertura": 2 o 3 frases sobre qué preguntas o cartas hacen que la gente se abra y cuáles la cierran o la hacen esquivar
- "evitan": lista de 2 a 4 cosas que la gente evita, contradice o deja sin decir
- "para_la_mesa": lista de 3 a 5 sugerencias concretas para mejorar las preguntas o las lecturas
- "cuidado": una frase sobre señales delicadas (cuántas y de qué tipo, sin citar), o "" si no hay`;
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MOD_INS, max_tokens: 4000, system: 'Respondé únicamente con un objeto JSON válido, sin texto antes ni después y sin bloques de código. Dentro de los textos no uses comillas dobles: usá «comillas latinas».', messages: [{ role: 'user', content: prompt }] }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ message: (j.error && j.error.message) || `error ${r.status}` });
    await uso('insights', MOD_INS, { in: (j.usage || {}).input_tokens, out: (j.usage || {}).output_tokens });
    const txt = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    let data = null; try { data = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)); } catch (e) {}
    if (!data) return res.status(502).json({ message: 'la IA no devolvió JSON válido' });
    const out = { t: Date.now(), n: R.length, modelo: MOD_INS, data };
    await db([['SET', 'pt:insights', JSON.stringify(out)]]);
    return res.status(200).json(out);
  } catch (e) {
    return res.status(502).json({ message: 'no pude generar los insights' });
  }
}
