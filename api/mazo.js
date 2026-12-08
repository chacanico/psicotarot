// Publicar el mazo desde el editor de cartas (v2026.12.08·12, pedido del usuario: editar nombres, descripciones, categorías e
// imágenes desde la web). Solo con la clave ADMIN_TOKEN. Hace un commit en GitHub (data/mazo.json y data/assets/<id>.jpg) y
// Vercel vuelve a publicar solo, en ~1 minuto. Necesita GITHUB_TOKEN en Vercel: un token «fine-grained» con acceso solo a este
// repositorio y permiso «Contents: Read and write». Opcionales: GITHUB_REPO (por defecto chacanico/psicotarot) y GITHUB_BRANCH (main).
//
// GET  → {configured}
// POST {cambios?: {cartas: {id: campos | {__del:true} | {__new:true, ...}}, categorias?: [...]}, imagenes?: {id: base64 jpg}}
//      Los cambios se aplican sobre el mazo.json que está en GitHub en ese momento (no sobre una copia vieja), así nunca se
//      pisan otros cambios. Cada campo que no se toca queda igual (efecto, acabado, efectoColor, dorso.modo…).
import { esAdmin } from './_datos.js';

const REPO = process.env.GITHUB_REPO || 'chacanico/psicotarot';
const RAMA = process.env.GITHUB_BRANCH || 'main';
const TOKEN = process.env.GITHUB_TOKEN || '';
const ID_IMG = /^[a-f0-9]{32}$/;
const ID_CARTA = /^[a-z0-9_\-]{1,60}$/;
const PROHIBIDOS = new Set(['id', '__new', '__del', '__proto__', 'constructor', 'prototype']);

async function gh(path, opt = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
    ...opt,
    headers: { authorization: `Bearer ${TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28',
      'user-agent': 'psicotarot-mesa', ...(opt.body ? { 'content-type': 'application/json' } : {}), ...(opt.headers || {}) },
  });
  if (!r.ok) { const e = new Error(`GitHub ${r.status} en ${path}: ${(await r.text()).slice(0, 200)}`); e.status = r.status; throw e; }
  return opt.raw ? r.text() : r.json();
}

function aplicar(mazo, cambios, nuevasImgs) {
  const cartas = mazo.cartas || (mazo.cartas = []);
  const porId = new Map(cartas.map(k => [k.id, k]));
  let n = 0;
  for (const [id, c] of Object.entries((cambios && cambios.cartas) || {})) {
    if (!ID_CARTA.test(id) || !c || typeof c !== 'object') continue;
    const k = porId.get(id);
    if (c.__del) { if (k) { cartas.splice(cartas.indexOf(k), 1); porId.delete(id); n++; } continue; }
    const dest = k || (c.__new ? { id } : null);
    if (!dest) continue;
    for (const [f, v] of Object.entries(c)) {
      if (PROHIBIDOS.has(f) || v === undefined) continue;
      if (typeof v === 'string' && v.length > 8000) continue;
      dest[f] = v;
    }
    if (!k) { cartas.push(dest); porId.set(id, dest); }
    n++;
  }
  const cats = cambios && cambios.categorias;
  if (Array.isArray(cats) && cats.length && cats.every(x => x && typeof x.nombre === 'string' && x.nombre.trim())) {
    // conserva lo que el editor no conoce de cada categoría (por nombre)
    const viejas = new Map((mazo.categorias || []).map(x => [x.nombre, x]));
    mazo.categorias = cats.map(x => { const v = viejas.get(x.nombre) || {}; return { ...v, ...x, dorso: { ...(v.dorso || {}), ...(x.dorso || {}) } }; });
    n++;
  }
  mazo.assets = mazo.assets || {};
  nuevasImgs.forEach(id => { mazo.assets[id] = `assets/${id}.jpg`; });
  return n;
}

async function publicar(cambios, imagenes) {
  const imgs = Object.entries(imagenes || {}).filter(([id, b]) => ID_IMG.test(id) && typeof b === 'string' && b.length > 100);
  for (const [, b] of imgs) {
    const buf = Buffer.from(b, 'base64');
    if (buf[0] !== 0xff || buf[1] !== 0xd8) throw Object.assign(new Error('una imagen no es JPG'), { status: 400 });
  }
  for (let intento = 0; intento < 3; intento++) {
    const ref = await gh(`/git/ref/heads/${RAMA}`), padre = ref.object.sha;
    const com = await gh(`/git/commits/${padre}`);
    const txt = await gh(`/contents/data/mazo.json?ref=${padre}`, { raw: true, headers: { accept: 'application/vnd.github.raw+json' } });
    const mazo = JSON.parse(txt);
    const n = aplicar(mazo, cambios, imgs.map(([id]) => id));
    if (!n && !imgs.length) return { ok: true, nada: true };
    mazo.exportado = new Date().toISOString();
    const arbol = [];
    for (const [id, b] of imgs) {
      const bl = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: b, encoding: 'base64' }) });
      arbol.push({ path: `data/assets/${id}.jpg`, mode: '100644', type: 'blob', sha: bl.sha });
    }
    const bm = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: JSON.stringify(mazo, null, 1), encoding: 'utf-8' }) });
    arbol.push({ path: 'data/mazo.json', mode: '100644', type: 'blob', sha: bm.sha });
    const tree = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: com.tree.sha, tree: arbol }) });
    const partes = [n ? `${n} ${n === 1 ? 'cambio' : 'cambios'}` : '', imgs.length ? `${imgs.length} ${imgs.length === 1 ? 'imagen' : 'imágenes'}` : ''].filter(Boolean);
    const nuevo = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message: `Mazo: ${partes.join(' y ')} desde el editor de cartas`, tree: tree.sha, parents: [padre] }) });
    try {
      await gh(`/git/refs/heads/${RAMA}`, { method: 'PATCH', body: JSON.stringify({ sha: nuevo.sha, force: false }) });
      return { ok: true, commit: nuevo.sha, cambios: n, imagenes: imgs.length };
    } catch (e) { if (e.status !== 422) throw e; } // alguien publicó justo antes: se vuelve a aplicar sobre lo nuevo
  }
  throw Object.assign(new Error('no se pudo publicar: la rama cambió varias veces seguidas'), { status: 409 });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!esAdmin(req)) return res.status(401).json({ message: 'clave incorrecta' });
  if (req.method === 'GET') return res.status(200).json({ configured: !!TOKEN, repo: REPO, rama: RAMA });
  if (req.method !== 'POST') return res.status(405).json({ message: 'usá GET o POST' });
  if (!TOKEN) return res.status(503).json({ message: 'falta GITHUB_TOKEN en Vercel' });
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  try {
    return res.status(200).json(await publicar(b && b.cambios, b && b.imagenes));
  } catch (e) {
    console.error('mazo:', e.message);
    return res.status(e.status && e.status < 500 ? e.status : 502).json({ message: e.message });
  }
}
