// Función de Vercel para la mesa: recibe el prompt de la tirada y lo manda a Claude
// con la clave guardada en Vercel (ANTHROPIC_API_KEY). Solo el administrador (ADMIN_TOKEN) puede elegir el modelo;
// el resto usa el modelo por defecto (y Haiku, que la mesa pide para los comentarios cortos).
import { esAdmin, uso, tiempo } from './_datos.js';

const MODELOS = [
  { id: 'claude-haiku-5-5',  nombre: 'Claude Haiku 5.5',  nota: 'rápido' },
  { id: 'claude-sonnet-5-5', nombre: 'Claude Sonnet 5.5', nota: 'equilibrado' },
  { id: 'claude-opus-5-5',   nombre: 'Claude Opus 5.5',   nota: 'más profundo y más lento' },
];
// modelo por defecto: se puede cambiar con la variable MODELO_IA en Vercel
const POR_DEFECTO = MODELOS.some(m => m.id === process.env.MODELO_IA) ? process.env.MODELO_IA : 'claude-sonnet-5-5';

const SISTEMA = 'Respondé únicamente con un objeto JSON válido, sin texto antes ni después y sin bloques de código. Dentro de los textos no uses comillas dobles: si citás algo, usá «comillas latinas».';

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
  // caché del mazo (v2026.12.19·3): la lista de todas las cartas llega aparte y siempre igual; va en el system con cache_control,
  // así Anthropic la cobra ~10 % (y la lee más rápido) mientras siga en caché (5 min desde el último uso)
  const mazo = typeof (body && body.cache) === 'string' ? body.cache.slice(0, 40000) : '';
  // solo se aceptan los modelos de la lista; sin la clave de admin, solo el de por defecto o Haiku
  const pedido = body && body.model, libre = pedido === POR_DEFECTO || pedido === 'claude-haiku-5-5' || esAdmin(req);
  const model = libre && MODELOS.some(m => m.id === pedido) ? pedido : POR_DEFECTO;
  // esfuerzo (v2026.12.19·7): Sonnet 5.5 y Haiku 5.5 piensan solos (adaptive) si no se dice nada; el pensamiento se cobra como salida y
  // en algunas cartas sumaba ~9 s y 5 veces más tokens de salida (1391 contra ~270, medido en la vista previa). Por defecto «medium»:
  // misma calidad en las pruebas, ~3 s. Se puede pedir otro en `effort`
  const effort = ['low', 'medium', 'high'].includes(body && body.effort) ? body.effort : 'medium';

  // pide la respuesta; si no llega como JSON válido, intenta repararla y, si no alcanza, le pide a la IA que la corrija
  const ask = messages => fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model,
      max_tokens: 4000,   // la tirada profunda devuelve un estado más largo; solo se cobra lo que se usa
      ...(effort ? { output_config: { effort } } : {}),
      system: mazo ? [{ type: 'text', text: SISTEMA }, { type: 'text', text: mazo, cache_control: { type: 'ephemeral' } }] : SISTEMA,
      messages,
    }),
  }).then(async r => ({ r, j: await r.json().catch(() => ({})) }));
  const textOf = j => (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  const parse = text => {
    const m = String(text || '').match(/\{[\s\S]*\}/), raw = m ? m[0] : String(text || '');
    try { return JSON.parse(raw); } catch (e) {}
    // reparaciones comunes: comillas tipográficas, comas colgando y saltos de línea dentro de los textos
    try { return JSON.parse(raw.replace(/[\u201C\u201D]/g, '"').replace(/,\s*([}\]])/g, '$1').replace(/\n/g, ' ')); } catch (e) {}
    return null;
  };

  // cuánto tarda cada lectura, de punta a punta (con la corrección, si hizo falta): queda en pt:lat para el panel
  const t0 = Date.now(), medir = d => tiempo(model, Date.now() - t0, d);
  try {
    const first = await ask([{ role: 'user', content: prompt }]);
    if (!first.r.ok) {
      await medir({ err: true });
      return res.status(first.r.status === 429 ? 429 : 502).json({ message: (first.j.error && first.j.error.message) || `error ${first.r.status}` });
    }
    const tok = j => uso('lectura', model, { in: ((j.usage || {}).input_tokens || 0) + ((j.usage || {}).cache_read_input_tokens || 0) + ((j.usage || {}).cache_creation_input_tokens || 0), out: (j.usage || {}).output_tokens });
    await tok(first.j);
    if (mazo) console.log('lectura: caché del mazo', JSON.stringify({ leido: (first.j.usage || {}).cache_read_input_tokens || 0, escrito: (first.j.usage || {}).cache_creation_input_tokens || 0, salida: (first.j.usage || {}).output_tokens || 0, texto: textOf(first.j).length, effort, ms: Date.now() - t0 }));
    const text = textOf(first.j);
    let out = parse(text), corrigio = false;
    if (!out) {
      corrigio = true;
      // queda registrado en los logs de Vercel para poder ver qué pasó
      console.error('lectura: JSON inválido', JSON.stringify({ stop: first.j.stop_reason, largo: text.length, inicio: text.slice(0, 300), fin: text.slice(-300) }));
      const fix = await ask([{ role: 'user', content: prompt }, { role: 'assistant', content: text },
        { role: 'user', content: 'Tu respuesta no es JSON válido (puede tener comillas dobles sin escapar dentro de un texto, o estar cortada). Devolvé el mismo contenido como un único objeto JSON válido y completo.' }]);
      if (fix.r.ok){ await tok(fix.j); out = parse(textOf(fix.j)); }
      if (!out) console.error('lectura: la corrección tampoco fue JSON válido', fix.j.stop_reason);
    }
    await medir({ fix: corrigio, err: !out, out: (first.j.usage || {}).output_tokens });
    if (out) return res.status(200).json(out);
    return res.status(502).json({ message: first.j.stop_reason === 'max_tokens' ? 'la IA no devolvió JSON válido (la respuesta se cortó por largo)' : 'la IA no devolvió JSON válido' });
  } catch (e) {
    await medir({ err: true });
    return res.status(502).json({ message: 'no pude conectarme con Anthropic' });
  }
}
