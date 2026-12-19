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
      return { id, first: n('first'), last: n('last'), dev: o.dev || '', so: o.so || '', nav: o.nav || '', nombre: o.nombre || '', pais: o.pais || '', ciudad: o.ciudad || '', sesiones: hs[i * 2 + 1] || 0,
        visitas: n('visita'), tiradas: n('tirada'), preguntas: n('pregunta'), cartas: n('carta'), finales: n('lectura_final'),
        practicas: n('practicas'), compartidas: n('compartir'), explorar: n('explorar'), mesa: n('mesa_libre'), ampliadas: n('ampliar') + n('profundizar'), abiertas: n('abrir_carta'), respuestas: n('respuesta'), noa: n('noa_on'), noaOff: n('noa_off') };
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
    const [rp, remo, rap, rtem, rins, nPq, nRp, nRv] = await db([['LRANGE', 'pt:respuestas', 0, 1499], ['HGETALL', 'pt:resp_emo'], ['HGETALL', 'pt:resp_ap'], ['HGETALL', 'pt:resp_temas'], ['GET', 'pt:insights'],
      ['LLEN', 'pt:preguntas'], ['LLEN', 'pt:respuestas'], ['LLEN', 'pt:reviews']]);
    let ins = null; try { ins = rins ? JSON.parse(rins) : null; } catch (e) {}
    const cuotaP = cuotas();
    const cd = await db(dias.map(d => ['HGETALL', `pt:catdia:${d}`]));
    const [u0, ...ud] = await db([['HGETALL', 'pt:uso'], ...dias.map(d => ['HGETALL', `pt:usodia:${d}`])]);
    const [lat, esperas, ...ld] = await db([['HGETALL', 'pt:lat'], ['LRANGE', 'pt:esperas', 0, 1999], ...dias.map(d => ['HGETALL', `pt:latdia:${d}`])]);
    // v2026.12.08·7: las últimas 800 tiradas de punta a punta (pt:t:<tid>, sin la persona), para «Calidad de las preguntas»
    // v2026.12.09·1: sesiones del explorar (pt:exp, sin la persona)
    const [exp, sug] = await db([['LRANGE', 'pt:exp', 0, 2999], ['LRANGE', 'pt:sug', 0, 4999]]);   // v2026.12.10·3: «No sé qué preguntar» (pt:sug)
    const tids = (await db([['ZREVRANGE', 'pt:tiradas', 0, 799]]))[0] || [];
    const th = tids.length ? await db(tids.map(t => ['HGETALL', `pt:t:${t}`])) : [];
    const tiradas = tids.map((tid, i) => { const a = th[i] || [], o = { tid }; for (let k = 0; k + 1 < a.length; k += 2) o[a[k]] = a[k + 1]; return o; }).filter(o => o.t);
    const latDia = dias.map((d, i) => ({ dia: d, ...hash(ld[i]) })).reverse();
    const usoDia = dias.map((d, i) => ({ dia: d, ...hash(ud[i]) })).reverse();
    const catPorDia = dias.map((d, i) => ({ dia: d, ...hash(cd[i]) })).reverse();
    return res.status(200).json({ base: true, total, visitantes, porDia, eventos: json(ev), preguntas: json(pq), tot: hash(tot), cat: hash(cat),
      tono: hash(tono), temas: hash(temas), paises: hash(paises), ciudades: hash(ciudades), ref: hash(ref), cartas: hash(cartas), ampliadas: hash(ampliadas), catPorDia, uso: hash(u0), usoDia, lat: hash(lat), latDia, esperas: json(esperas), exp: json(exp), sug: json(sug), disp: hash(disp), noa: json(noaLog), reviews: json(reviews), tiradas, respuestas: json(rp), respEmo: hash(remo), respAp: hash(rap), respTemas: hash(rtem), insights: ins, guardadas: { preguntas: +nPq || 0, respuestas: +nRp || 0, reviews: +nRv || 0 }, cuotas: await cuotaP });
  } catch (e) {
    return res.status(502).json({ message: 'no pude leer la base' });
  }
}

// «Soy yo»: saca a una persona (un navegador) del registro y descuenta lo que había sumado. Su id queda en
// pt:excluidos y api/evento ya no le registra nada. Las preguntas no se pueden quitar: se guardan sin el id.
const META = new Set(['first', 'last', 'dev', 'so', 'nav', 'nombre', 'pais', 'ciudad', 'region']);
async function excluir(req, res) {
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  const id = String((b && b.excluir) || '');
  if (!/^[a-z0-9]{8,40}$/.test(id)) return res.status(400).json({ message: 'id inválido' });
  try {
    const [arr, ev, nl] = await db([['HGETALL', `pt:v:${id}`], ['LRANGE', 'pt:eventos', 0, 4999], ['LRANGE', 'pt:noa', 0, 999]]);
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
      // v·30: respuestas por modo, «No sé» / «No me representa» y si la carta resonó
      if (x.e === 'respuesta' && ['normal', 'especial', 'profunda', 'noa'].includes(d.tmodo)) cmds.push(['HINCRBY', 'pt:tot', 'resp_m_' + d.tmodo, -1]);
      if (x.e === 'respuesta' && ['nose', 'norep'].includes(d.op)) cmds.push(['HINCRBY', 'pt:tot', 'op_' + d.op, -1], ['HINCRBY', 'pt:tot', `op_${d.tmodo || 'normal'}_${d.op}`, -1]);
      if (x.e === 'resono' && ['si', 'parcial', 'no'].includes(d.r)) { cmds.push(['HINCRBY', 'pt:tot', 'resono_' + d.r, -1]); if (d.noa) cmds.push(['HINCRBY', 'pt:tot', 'resono_noa_' + d.r, -1]); }
      if ((x.e === 'tirada' || x.e === 'nueva_tirada') && d.noa) cmds.push(['HINCRBY', 'pt:tot', 'tirada_noa', -1]);   // v2026.12.03·2
      if (x.e === 'lectura_final' && d.seg) cmds.push(['HINCRBY', 'pt:tot', 'seg_final', -Math.min(7200, Math.round(+d.seg) || 0)]);
      { const n = x.e === 'satisfaccion' ? Math.round(+d.nota) : 0, m = ['normal', 'especial', 'profunda'].includes(d.modo) ? d.modo : 'normal';
        if (n >= 1 && n <= 5) cmds.push(['HINCRBY', 'pt:tot', 'sat_sum', -n], ['HINCRBY', 'pt:tot', 'sat_' + n, -1], ['HINCRBY', 'pt:tot', `sat_${m}_n`, -1], ['HINCRBY', 'pt:tot', `sat_${m}_sum`, -n]);
        const fb = x.e === 'satisfaccion' && ['descubri', 'parcial', 'sabia', 'no', 'mas'].includes(d.fb) ? d.fb : '';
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
    // su rastro en el modo NOA también se va (v2026.12.03·2)
    const nlTodos = nl || [], nlResto = nlTodos.filter(x => { try { return JSON.parse(x).v !== id; } catch (e) { return true; } });
    if (nlResto.length !== nlTodos.length) { cmds.push(['DEL', 'pt:noa']); if (nlResto.length) cmds.push(['RPUSH', 'pt:noa', ...nlResto]); }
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

// insights de lo que preguntan y responden: la IA (Sonnet) lee todo lo guardado (preguntas iniciales, respuestas a la mesa y lo
// que contaron al final cuando la lectura no encajó), ya anonimizado, y devuelve patrones de las dos cosas por igual, el cruce entre
// ellas y qué mejorar en la mesa. Se guarda en pt:insights; se regenera a pedido. Topes para entrar en los 60 s de la función.
const MOD_INS = 'claude-sonnet-5-5', TOPE_Q = 600, TOPE_R = 600, TOPE_RV = 200;
async function insights(res) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ message: 'falta ANTHROPIC_API_KEY en Vercel' });
  try {
    const [rp, pq, rv, tt, ca] = await db([['LRANGE', 'pt:respuestas', 0, TOPE_R - 1], ['LRANGE', 'pt:preguntas', 0, TOPE_Q - 1], ['LRANGE', 'pt:reviews', 0, 1999], ['HGETALL', 'pt:tot'], ['HGETALL', 'pt:cartas']]);
    // v·30: señales de previsibilidad (devoluciones, si resonó, «No sé» / «No me representa», cartas que más salen)
    const H = l => { const o = {}; for (let i = 0; i + 1 < (l || []).length; i += 2) o[l[i]] = +l[i + 1] || 0; return o; }, T = H(tt), C = Object.entries(H(ca)).sort((a, b) => b[1] - a[1]);
    const ctot = C.reduce((m, x) => m + x[1], 0), n = k => T[k] || 0;
    const senales = `Devoluciones del final: descubrió algo ${n('sat_fb_descubri')}, parcialmente ${n('sat_fb_parcial')}, ya lo sabía ${n('sat_fb_sabia')}, no me representa ${n('sat_fb_no')}, quiere profundizar más ${n('sat_fb_mas')}.
¿Le resonó la carta anterior? (lo juzga la IA con la respuesta siguiente, desde hace poco): sí ${n('resono_si')}, en parte ${n('resono_parcial')}, no ${n('resono_no')}.
Durante la tirada: «No sé» ${n('op_nose')} y «No me representa» ${n('op_norep')} (respuestas por modo: normal ${n('resp_m_normal')}, NOA ${n('resp_m_noa')}, especial ${n('resp_m_especial')}, profunda ${n('resp_m_profunda')}).
Cartas que más salen (de ${ctot}): ${C.slice(0, 15).map(([k, v]) => `${k} ${v}`).join(', ') || '(sin datos)'}.`;
    const P = l => (l || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean);
    const corto = (t, n = 300) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
    const R = P(rp).filter(x => x.r), Q = P(pq).filter(x => x.q), RV = P(rv).filter(x => x.e === 'revision' && x.texto).slice(0, TOPE_RV);
    if (Q.length + R.length < 3) return res.status(400).json({ message: 'todavía hay muy pocas preguntas y respuestas guardadas (mínimo 3)' });
    const lineasQ = Q.map((x, i) => `Q${i + 1}. [${x.cat || '?'} · ${x.tono || '?'} · ${x.tema || '?'}${x.grave ? ' · DELICADA' : ''}] ${corto(x.q)}`).join('\n');
    const lineasR = R.map((x, i) => `R${i + 1}. [${x.emocion || '?'} · ${x.apertura || '?'} · ${x.tema || '?'}${x.cartas ? ' · cartas: ' + corto(x.cartas, 120) : ''}${x.grave ? ' · DELICADA' : ''}] Mesa: ${corto(x.pq, 200) || '—'} | Persona: ${corto(x.r)}`).join('\n');
    const FBN = { parcial: 'tiene sentido parcialmente', no: 'no me representa', descubri: 'descubrió algo', sabia: 'ya lo sabía', mas: 'quiere profundizar más' };
    const lineasRV = RV.map((x, i) => `D${i + 1}. [${FBN[x.fb] || x.fb || '?'} · ${x.modo || '?'}] ${corto(x.texto)}`).join('\n');
    const prompt = `Sos analista de experiencia de Psicotarot, una mesa de cartas para reflexión personal (no predicción ni diagnóstico). En cada tirada la persona hace una pregunta inicial, la mesa saca cartas y le hace preguntas, y la persona responde. Abajo está todo lo guardado hasta ahora, anonimizado y sin datos de quién lo dijo: ${Q.length} preguntas iniciales, ${R.length} respuestas a las preguntas de la mesa (cada una con la pregunta de la mesa que la provocó)${RV.length ? ` y ${RV.length} devoluciones del final donde la persona contó qué no encajó` : ''}. Las respuestas con texto existen recién desde hace poco: si son pocas, decilo y no generalices de más.

PREGUNTAS INICIALES (entre corchetes: categoría · tono · tema):
${lineasQ || '(ninguna)'}

RESPUESTAS A LA MESA (entre corchetes: emoción · apertura · tema · cartas):
${lineasR || '(ninguna)'}

SEÑALES DE PREVISIBILIDAD (conteos):
${senales}
${RV.length ? `
LO QUE NO ENCAJÓ (devoluciones del final):
${lineasRV}
` : ''}
Escribí insights útiles para quien diseña la mesa, en español rioplatense, concretos y basados en lo que se lee (nada genérico; si algo es poco frecuente, decilo). Dale el mismo peso a lo que preguntan y a lo que responden. No cites datos que identifiquen a alguien; las citas, cortas (máx. 12 palabras) y tal cual aparecen. Sé simple y breve: pocas cosas, bien dichas. Respondé SOLO un objeto JSON con:
- "resumen": 2 o 3 frases con lo más importante de las dos cosas
- "patrones": de 3 a 6 objetos {"titulo" (pocas palabras), "detalle" (una frase), "de" ("preguntas", "respuestas" o "ambas"), "cita" (una cita corta tal cual aparece, o "")}
- "mejorar": lista de 3 a 6 cosas a mejorar en la mesa (preguntas, cartas o lecturas), una frase concreta cada una; incluí dónde se vuelve previsible (según las señales), lo que la gente evita o deja sin decir${RV.length ? ' y lo que contaron que no encajó' : ''}
- "cuidado": una frase sobre señales delicadas (cuántas y de qué tipo, sin citar), o "" si no hay`;
    // se corta antes de que Vercel corte la función (60 s), para poder avisar en el panel
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 55000);
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MOD_INS, max_tokens: 4000, system: 'Respondé únicamente con un objeto JSON válido, sin texto antes ni después y sin bloques de código. Dentro de los textos no uses comillas dobles: usá «comillas latinas».', messages: [{ role: 'user', content: prompt }] }),
      signal: ctl.signal,
    }).finally(() => clearTimeout(to));
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ message: (j.error && j.error.message) || `error ${r.status}` });
    await uso('insights', MOD_INS, { in: (j.usage || {}).input_tokens, out: (j.usage || {}).output_tokens });
    const txt = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    let data = null; try { data = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)); } catch (e) {}
    if (!data) return res.status(502).json({ message: 'la IA no devolvió JSON válido' });
    const out = { t: Date.now(), n: R.length, nq: Q.length, nrv: RV.length, modelo: MOD_INS, data };
    await db([['SET', 'pt:insights', JSON.stringify(out)]]);
    return res.status(200).json(out);
  } catch (e) {
    if (e && e.name === 'AbortError') return res.status(504).json({ message: 'la IA tardó demasiado; probá de nuevo en un rato' });
    return res.status(502).json({ message: 'no pude generar los insights' });
  }
}
