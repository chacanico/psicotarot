import { uso } from './_datos.js';
// Función de Vercel para la mesa: convierte texto en voz. Tres proveedores, según la voz elegida:
//  · OpenAI (gpt-4o-mini-tts, OPENAI_API_KEY): voz «coral» (o «oai:coral»)
//  · Gemini (GEMINI_API_KEY; modelo GEMINI_TTS_MODEL): voz «gem:Kore»
//  · ElevenLabs (ELEVENLABS_API_KEY; modelo ELEVENLABS_MODEL): voz «el:<voice_id>»
// Devuelve MP3 (OpenAI, ElevenLabs) o WAV (Gemini).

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

// voces de Gemini (prebuilt); hablan español aunque los nombres sean genéricos
const VOCES_GEMINI = [
  { id: 'Kore',    nombre: 'Kore',    nota: 'firme y clara' },
  { id: 'Aoede',   nombre: 'Aoede',   nota: 'liviana' },
  { id: 'Leda',    nombre: 'Leda',    nota: 'juvenil' },
  { id: 'Sulafat', nombre: 'Sulafat', nota: 'cálida' },
  { id: 'Vindemiatrix', nombre: 'Vindemiatrix', nota: 'suave' },
  { id: 'Achernar', nombre: 'Achernar', nota: 'serena' },
  { id: 'Charon',  nombre: 'Charon',  nota: 'grave, informativa' },
  { id: 'Puck',    nombre: 'Puck',    nota: 'animada' },
  { id: 'Orus',    nombre: 'Orus',    nota: 'firme' },
  { id: 'Zephyr',  nombre: 'Zephyr',  nota: 'luminosa' },
];
const GEM_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
const EL_MODEL = process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2';
let elCache = null;
// voces que la mesa usa aunque no estén guardadas en la cuenta (Noemí: la voz por defecto)
// la lista de voces solo la ve el admin (el selector está oculto para el resto), así que una voz de prueba acá no le llega a nadie más
const EL_FIJAS = [{ id: 'oOoAgeUfFOj88oh8A3k0', nombre: 'Tarotista', nota: 'la voz de la mesa' },
  { id: 'l9scF0fFaLRCM19Qek4d', nombre: 'Noemí', nota: 'la anterior' }];   // voces de ElevenLabs de la cuenta (se piden una vez por instancia)

async function vocesEleven(key) {
  if (elCache) return elCache;
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 3500);
    const r = await fetch('https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': key }, signal: ctl.signal });
    clearTimeout(t);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return EL_FIJAS;
    elCache = EL_FIJAS.concat((j.voices || []).filter(v => !EL_FIJAS.some(f => f.id === v.voice_id)).slice(0, 40).map(v => ({ id: v.voice_id, nombre: v.name, nota: (v.labels && (v.labels.accent || v.labels.description || v.labels.gender)) || v.category || '' })));
    return elCache;
  } catch (e) { return EL_FIJAS; }
}

// el audio de Gemini llega como PCM de 16 bits a 24 kHz: se le agrega el encabezado WAV
function wavDe(pcm, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate*2, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

export default async function handler(req, res) {
  const key = process.env.OPENAI_API_KEY, gkey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY, ekey = process.env.ELEVENLABS_API_KEY;

  if (req.method === 'GET') {
    return res.status(200).json({
      configured: !!(key || gkey || ekey), voces: key ? VOCES : [], openai: !!key,
      gemini: { configured: !!gkey, voces: gkey ? VOCES_GEMINI : [] },
      elevenlabs: { configured: !!ekey, voces: ekey ? await vocesEleven(ekey) : [] },
    });
  }
  if (req.method !== 'POST') return res.status(405).json({ message: 'Método no permitido' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const text = String((body && body.text) || '').trim().slice(0, 1500);
  if (!text) return res.status(400).json({ message: 'falta el texto' });
  const raw = String((body && body.voice) || 'coral');
  const prov = raw.startsWith('gem:') ? 'gemini' : raw.startsWith('el:') ? 'elevenlabs' : 'openai';
  const vid = raw.replace(/^(oai|gem|el):/, '');
  // modelo opcional (para comparar velocidades): solo de esta lista; si no, el de siempre
  const MODELOS = { gemini: ['gemini-2.5-flash-preview-tts', 'gemini-2.5-flash-lite-preview-tts', 'gemini-2.5-pro-preview-tts'],
    elevenlabs: ['eleven_multilingual_v2', 'eleven_flash_v2_5', 'eleven_turbo_v2_5', 'eleven_v3'], openai: ['gpt-4o-mini-tts', 'tts-1', 'tts-1-hd'] };
  const pedido = String((body && body.modelo) || ''), modelo = MODELOS[prov].includes(pedido) ? pedido : '';

  try {
    if (prov === 'gemini') {
      if (!gkey) return res.status(500).json({ message: 'falta GEMINI_API_KEY en Vercel' });
      const voice = VOCES_GEMINI.some(v => v.id === vid) ? vid : 'Kore';
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo || GEM_MODEL}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': gkey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${TONO}\nDecilo así: ${text}` }] }],
          generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ message: (j.error && j.error.message) || `error ${r.status}` });
      const part = ((((j.candidates || [])[0] || {}).content || {}).parts || []).find(p => p.inlineData && p.inlineData.data);
      if (!part) return res.status(502).json({ message: 'Gemini no devolvió audio' });
      const um = j.usageMetadata || {};
      await uso('voz', modelo || GEM_MODEL, { in: um.promptTokenCount, out: um.candidatesTokenCount, car: text.length });
      const m = String(part.inlineData.mimeType || '').match(/rate=(\d+)/);
      const audio = wavDe(Buffer.from(part.inlineData.data, 'base64'), m ? +m[1] : 24000);
      res.setHeader('Content-Type', 'audio/wav'); res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(audio);
    }
    if (prov === 'elevenlabs') {
      if (!ekey) return res.status(500).json({ message: 'falta ELEVENLABS_API_KEY en Vercel' });
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(vid)}?output_format=mp3_44100_128`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'xi-api-key': ekey, accept: 'audio/mpeg' },
        body: JSON.stringify({ text, model_id: modelo || EL_MODEL, language_code: 'es', voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.25, speed: 1.05 } }),
      });
      if (!r.ok) { const j = await r.json().catch(() => ({})); return res.status(r.status === 429 ? 429 : 502).json({ message: (j.detail && (j.detail.message || j.detail)) || `error ${r.status}` }); }
      const audio = Buffer.from(await r.arrayBuffer());
      await uso('voz', modelo || EL_MODEL, { car: +r.headers.get('character-cost') || text.length });
      res.setHeader('Content-Type', 'audio/mpeg'); res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(audio);
    }
    if (!key) return res.status(500).json({ message: 'falta OPENAI_API_KEY en Vercel' });
    const voice = VOCES.some(v => v.id === vid) ? vid : 'coral';
    const r = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: modelo || 'gpt-4o-mini-tts', voice, input: text, ...(modelo && modelo !== 'gpt-4o-mini-tts' ? {} : { instructions: TONO }), response_format: 'mp3' }),
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      return res.status(r.status === 429 ? 429 : 502).json({ message: (j.error && j.error.message) || `error ${r.status}` });
    }
    const audio = Buffer.from(await r.arrayBuffer());
    await uso('voz', modelo || 'gpt-4o-mini-tts', { car: text.length + (modelo && modelo !== 'gpt-4o-mini-tts' ? 0 : TONO.length) });
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(audio);
  } catch (e) {
    return res.status(502).json({ message: `no pude conectarme con ${prov === 'gemini' ? 'Gemini' : prov === 'elevenlabs' ? 'ElevenLabs' : 'OpenAI'}` });
  }
}
