import { uso } from './_datos.js';
// Función de Vercel para la mesa: convierte tu voz en texto con OpenAI (gpt-4o-mini-transcribe)
// usando la misma clave que la voz (OPENAI_API_KEY). Recibe el audio grabado en el navegador.

export const config = { api: { bodyParser: { sizeLimit: '4mb' } } };

const EXT = { 'audio/webm': 'webm', 'audio/mp4': 'mp4', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav' };

export default async function handler(req, res) {
  const key = process.env.OPENAI_API_KEY;

  if (req.method === 'GET') return res.status(200).json({ configured: !!key });
  if (req.method !== 'POST') return res.status(405).json({ message: 'Método no permitido' });
  if (!key) return res.status(500).json({ message: 'falta OPENAI_API_KEY en Vercel' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const b64 = String((body && body.audio) || '');
  if (!b64) return res.status(400).json({ message: 'falta el audio' });
  const audio = Buffer.from(b64, 'base64');
  if (audio.length > 3_500_000) return res.status(413).json({ message: 'el audio es demasiado largo' });
  const type = String((body && body.type) || 'audio/webm').split(';')[0];
  const ext = EXT[type] || 'webm';

  try {
    const form = new FormData();
    form.append('file', new Blob([audio], { type }), `voz.${ext}`);
    form.append('model', 'gpt-4o-mini-transcribe');
    form.append('language', 'es');
    form.append('response_format', 'json');
    // contexto para que respete el voseo y no invente texto cuando hay silencio
    // si la mesa pidió tu nombre, el contexto es otro: con el de siempre, un nombre corto a veces no se reconocía
    const nombre = body && body.campo === 'nombre';
    form.append('prompt', nombre ? 'Una persona dice su nombre de pila, en español rioplatense.'
      : 'Respuesta hablada en español rioplatense, con voseo, durante una lectura de cartas de reflexión personal.');
    const r = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}` },
      body: form,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      return res.status(r.status === 429 ? 429 : 502).json({ message: (j.error && j.error.message) || `error ${r.status}` });
    }
    const u = j.usage || {};
    await uso('dictado', 'gpt-4o-mini-transcribe', { in: u.input_tokens, out: u.output_tokens, seg: u.type === 'duration' ? u.seconds : 0 });
    return res.status(200).json({ text: String(j.text || '').trim() });
  } catch (e) {
    return res.status(502).json({ message: 'no pude conectarme con OpenAI' });
  }
}
