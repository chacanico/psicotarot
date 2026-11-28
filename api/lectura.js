// Psicotarot · lectura con IA para la versión publicada en Vercel.
// La mesa le manda el texto de la consulta (ya armado en index.html) y esta función se lo pasa
// a la IA con una clave guardada en Vercel, que nunca llega al navegador.
//
// Funciona con OpenAI (ChatGPT) o con Anthropic (Claude): usa la clave que encuentre.
// Variables de entorno (Vercel → Settings → Environment Variables):
//   OPENAI_API_KEY      clave de platform.openai.com          (o bien…)
//   ANTHROPIC_API_KEY   clave de console.anthropic.com
//   IA_PROVEEDOR        opcional: "openai" o "anthropic", si cargaste las dos
//   OPENAI_MODEL        opcional: modelo de OpenAI (por defecto gpt-4o-mini)
//   ANTHROPIC_MODEL     opcional: modelo de Anthropic (por defecto claude-haiku-5-5)
//   LECTURAS_POR_MINUTO opcional: límite de consultas por persona y por minuto (por defecto 20)
//
// Diagnóstico: abrí /api/lectura?test=1 en el navegador para probar la conexión.

const MAX_PROMPT = 24000;              // caracteres; una tirada normal usa entre 2.000 y 6.000
const hits = new Map();                // límite simple por IP (se reinicia cuando Vercel recicla la función)

function provider() {
  const pref = String(process.env.IA_PROVEEDOR || '').toLowerCase();
  const hasOpenAI = !!process.env.OPENAI_API_KEY, hasAnthropic = !!process.env.ANTHROPIC_API_KEY;
  if (pref === 'openai' && hasOpenAI) return 'openai';
  if (pref === 'anthropic' && hasAnthropic) return 'anthropic';
  if (hasOpenAI) return 'openai';
  if (hasAnthropic) return 'anthropic';
  return null;
}
const model = p => p === 'openai' ? (process.env.OPENAI_MODEL || 'gpt-4o-mini') : (process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5');

function tooMany(ip) {
  const limit = Number(process.env.LECTURAS_POR_MINUTO) || 20;
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < 60000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > limit;
}

function parseJSON(text) {
  const clean = String(text || '').replace(/```json|```/g, '').trim();
  const start = clean.indexOf('{'), end = clean.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(clean.slice(start, end + 1)); } catch (e) { return null; }
}

async function callAI(p, prompt) {
  try {
    let r;
    if (p === 'openai') {
      r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + process.env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: model(p),
          max_completion_tokens: 800,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }]
        }),
        signal: AbortSignal.timeout(28000)
      });
    } else {
      r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: model(p), max_tokens: 800, messages: [{ role: 'user', content: prompt }] }),
        signal: AbortSignal.timeout(28000)
      });
    }
    if (!r.ok) {
      // el mensaje del proveedor explica el problema (clave inválida, sin crédito, modelo inexistente…)
      const detail = await r.json().catch(() => ({}));
      const message = (detail.error && detail.error.message) || ('Error ' + r.status);
      console.error(p, r.status, message);
      return { ok: false, status: r.status, message };
    }
    const data = await r.json();
    const text = p === 'openai'
      ? ((data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '')
      : (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    return { ok: true, text };
  } catch (e) {
    console.error('lectura', e && e.message);
    return { ok: false, status: 504, message: 'La IA tardó demasiado en responder o no hubo conexión.' };
  }
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const p = provider();

  if (req.method === 'GET') {
    const test = req.query ? req.query.test : new URL(req.url, 'http://x').searchParams.get('test');
    if (!test) return res.status(200).json({ ok: true, configured: !!p, proveedor: p, modelo: p ? model(p) : null });
    if (!p) return res.status(200).json({ ok: false, problema: 'No hay ninguna clave cargada. Agregá OPENAI_API_KEY (o ANTHROPIC_API_KEY) en Vercel → Settings → Environment Variables y hacé Redeploy.' });
    const t = await callAI(p, 'Respondé solo con este JSON: {"lectura": "ok"}');
    return res.status(200).json(t.ok
      ? { ok: true, proveedor: p, modelo: model(p), respuesta: t.text.slice(0, 200) }
      : { ok: false, proveedor: p, modelo: model(p), status: t.status, problema: t.message });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  if (!p) return res.status(503).json({ error: 'not_configured', message: 'No hay ninguna clave de IA cargada en Vercel.' });

  // solo responde a la propia página
  const origin = req.headers.origin || '';
  const host = req.headers['x-forwarded-host'] || req.headers.host || '';
  if (origin && host && !origin.endsWith('//' + host)) return res.status(403).json({ error: 'origin' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'anon';
  if (tooMany(ip)) return res.status(429).json({ error: 'rate_limited' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const prompt = String((body && body.prompt) || '');
  if (!prompt || prompt.length > MAX_PROMPT) return res.status(400).json({ error: 'invalid_prompt' });

  const t = await callAI(p, prompt);
  if (!t.ok) return res.status(502).json({ error: 'upstream', status: t.status, message: t.message });
  const out = parseJSON(t.text);
  if (!out) return res.status(502).json({ error: 'invalid_json', message: 'La IA respondió en un formato inesperado.' });
  return res.status(200).json(out);
};
