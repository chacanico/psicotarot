// Psicotarot · lectura con IA para la versión publicada en Vercel.
// La mesa le manda el texto de la consulta (ya armado en index.html) y esta función
// se lo pasa a Claude con la clave guardada en Vercel, que nunca llega al navegador.
//
// Variables de entorno (Vercel → Settings → Environment Variables):
//   ANTHROPIC_API_KEY   obligatoria: la clave de console.anthropic.com
//   ANTHROPIC_MODEL     opcional: modelo a usar (por defecto, claude-haiku-5-5: rápido y económico)
//   LECTURAS_POR_MINUTO opcional: límite de consultas por persona y por minuto (por defecto 20)

const DEFAULT_MODEL = 'claude-haiku-5-5';
const MAX_PROMPT = 24000;              // caracteres; una tirada normal usa entre 2.000 y 6.000
const hits = new Map();                // límite simple por IP (se reinicia cuando Vercel recicla la función)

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

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.ANTHROPIC_API_KEY;

  // la mesa pregunta primero si la lectura con IA está disponible.
  // Diagnóstico: abrí /api/lectura?test=1 en el navegador para probar la conexión con Claude.
  if (req.method === 'GET'){
    const test = req.query ? req.query.test : new URL(req.url, 'http://x').searchParams.get('test');
    if (!test) return res.status(200).json({ ok: true, configured: !!key });
    if (!key) return res.status(200).json({ ok: false, problema: 'Falta la variable ANTHROPIC_API_KEY en Vercel (Settings → Environment Variables) o no hiciste Redeploy después de cargarla.' });
    const t = await callClaude(key, 'Respondé solo con este JSON: {"lectura": "ok"}');
    return res.status(200).json(t.ok
      ? { ok: true, modelo: model(), respuesta: t.text.slice(0, 200) }
      : { ok: false, modelo: model(), status: t.status, problema: t.message });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  if (!key) return res.status(503).json({ error: 'not_configured' });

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

  const t = await callClaude(key, prompt);
  if (!t.ok) return res.status(502).json({ error: 'upstream', status: t.status, message: t.message });
  const out = parseJSON(t.text);
  if (!out) return res.status(502).json({ error: 'invalid_json', message: 'La IA respondió en un formato inesperado.' });
  return res.status(200).json(out);
};

const model = () => process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
async function callClaude(key, prompt) {
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: model(),
        max_tokens: 800,
        messages: [{ role: 'user', content: prompt }]
      }),
      signal: AbortSignal.timeout(28000)
    });
    if (!r.ok) {
      // el mensaje de Anthropic explica el problema (clave inválida, sin crédito, modelo inexistente…)
      const detail = await r.json().catch(() => ({}));
      const message = (detail.error && detail.error.message) || ('Error ' + r.status);
      console.error('Anthropic', r.status, message);
      return { ok: false, status: r.status, message };
    }
    const data = await r.json();
    return { ok: true, text: (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('') };
  } catch (e) {
    console.error('lectura', e && e.message);
    return { ok: false, status: 504, message: 'Claude tardó demasiado en responder o no hubo conexión.' };
  }
}
