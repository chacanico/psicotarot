// Función de Vercel para la mesa: recibe el prompt de la tirada y lo manda a Claude
// con la clave guardada en Vercel (ANTHROPIC_API_KEY). La página puede elegir el modelo.

const MODELOS = [
  { id: 'claude-haiku-5-5',  nombre: 'Claude Haiku 5.5',  nota: 'rápido' },
  { id: 'claude-sonnet-5-5', nombre: 'Claude Sonnet 5.5', nota: 'equilibrado' },
  { id: 'claude-opus-5-5',   nombre: 'Claude Opus 5.5',   nota: 'más profundo y más lento' },
];
// modelo por defecto: se puede cambiar con la variable MODELO_IA en Vercel
const POR_DEFECTO = MODELOS.some(m => m.id === process.env.MODELO_IA) ? process.env.MODELO_IA : 'claude-sonnet-5-5';

export default async function handler(req, res) {
  const key = process.env.ANTHROPIC_API_KEY;

  if (req.method === 'GET') {
    return res.status(200).json({ configured: !!key, proveedor: 'anthropic', modelo: POR_DEFECTO, modelos: MODELOS });
  }
  if (req.method !== 'POST') return res.status(405).json({ message: 'Método no permitido' });
  if (!key) return res.status(500).json({ message: 'falta ANTHROPIC_API_KEY en Vercel' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const prompt = String((body && body.prompt) || '').slice(0, 60000);
  if (!prompt) return res.status(400).json({ message: 'falta el prompt' });
  // solo se aceptan los modelos de la lista
  const model = MODELOS.some(m => m.id === (body && body.model)) ? body.model : POR_DEFECTO;

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model,
        max_tokens: 1500,
        system: 'Respondé únicamente con un objeto JSON válido, sin texto antes ni después y sin bloques de código.',
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      return res.status(r.status === 429 ? 429 : 502).json({ message: (j.error && j.error.message) || `error ${r.status}` });
    }
    const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    const m = text.match(/\{[\s\S]*\}/);
    try { return res.status(200).json(JSON.parse(m ? m[0] : text)); }
    catch (e) { return res.status(502).json({ message: 'la IA no devolvió JSON válido' }); }
  } catch (e) {
    return res.status(502).json({ message: 'no pude conectarme con Anthropic' });
  }
}
