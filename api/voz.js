// Función de Vercel para la mesa: convierte texto en voz con OpenAI (gpt-4o-mini-tts)
// usando la clave guardada en Vercel (OPENAI_API_KEY). Devuelve el audio en MP3.

const VOCES = [
  { id: 'coral',   nombre: 'Coral',   nota: 'cálida' },
  { id: 'marin',   nombre: 'Marin',   nota: 'natural' },
  { id: 'cedar',   nombre: 'Cedar',   nota: 'grave y serena' },
  { id: 'sage',    nombre: 'Sage',    nota: 'suave' },
  { id: 'shimmer', nombre: 'Shimmer', nota: 'clara' },
  { id: 'nova',    nombre: 'Nova',    nota: 'luminosa' },
  { id: 'ballad',  nombre: 'Ballad',  nota: 'expresiva' },
  { id: 'verse',   nombre: 'Verse',   nota: 'versátil' },
  { id: 'ash',     nombre: 'Ash',     nota: 'firme' },
  { id: 'alloy',   nombre: 'Alloy',   nota: 'neutra' },
  { id: 'echo',    nombre: 'Echo',    nota: 'masculina' },
  { id: 'fable',   nombre: 'Fable',   nota: 'narradora' },
  { id: 'onyx',    nombre: 'Onyx',    nota: 'profunda' },
];
// cómo tiene que sonar la mesa: se puede cambiar con la variable VOZ_TONO en Vercel
const TONO = process.env.VOZ_TONO ||
  'Voz cálida y serena, con un ritmo ágil y fluido, algo más rápido que una charla tranquila, sin pausas largas entre frases. ' +
  'Español rioplatense de Argentina, con voseo y entonación suave. ' +
  'Tono íntimo y cercano, como alguien que acompaña una lectura de cartas, sin dramatismo ni exageración.';

export default async function handler(req, res) {
  const key = process.env.OPENAI_API_KEY;

  if (req.method === 'GET') return res.status(200).json({ configured: !!key, voces: VOCES });
  if (req.method !== 'POST') return res.status(405).json({ message: 'Método no permitido' });
  if (!key) return res.status(500).json({ message: 'falta OPENAI_API_KEY en Vercel' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const text = String((body && body.text) || '').trim().slice(0, 1500);
  if (!text) return res.status(400).json({ message: 'falta el texto' });
  const voice = VOCES.some(v => v.id === (body && body.voice)) ? body.voice : 'coral';

  try {
    const r = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice, input: text, instructions: TONO, response_format: 'mp3' }),
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      return res.status(r.status === 429 ? 429 : 502).json({ message: (j.error && j.error.message) || `error ${r.status}` });
    }
    const audio = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(audio);
  } catch (e) {
    return res.status(502).json({ message: 'no pude conectarme con OpenAI' });
  }
}
