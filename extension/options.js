/* Signatures OWA — page de réglages (Renaud Godefroid) */
'use strict';

const $ = (id) => document.getElementById(id);
let state = null;          // { templates, people, images, defaultTemplateId, local }
let currentId = null;      // modèle ouvert
let mode = 'visual';
let dirty = false;
let previewRoot = null;

/* ---------- utilitaires ---------- */
function status(text, ok = true) {
  const s = $('status');
  s.textContent = text;
  s.className = 'status floating-status show ' + (ok ? 'ok' : 'err');
  clearTimeout(status.t);
  status.t = setTimeout(() => { s.className = 'status floating-status'; }, ok ? 2500 : 6000);
}

async function persist(message) {
  try {
    await SigOWA.saveAll(state);
    updateMeter();
    if (message) status(message);
    return true;
  } catch (e) {
    status(e.message, false);
    return false;
  }
}

function updateMeter() {
  const used = SigOWA.usage(state);
  const pct = Math.min(100, Math.round(used / SigOWA.SYNC_MAX * 100));
  $('meterFill').style.width = pct + '%';
  $('meterFill').className = pct > 85 ? 'warn' : '';
  $('syncText').textContent = 'Synchronisé · ' + Math.round(used / 1024) + ' Ko / 100 Ko';
}

const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

/* ---------- navigation ---------- */
document.querySelectorAll('.navtab').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.navtab').forEach((x) => x.classList.toggle('active', x === b));
  document.querySelectorAll('.page').forEach((p) => { p.hidden = p.id !== 'page-' + b.dataset.page; });
  if (b.dataset.page === 'templates') renderPreview();
}));

/* ---------- images dans l'éditeur visuel ---------- */
const IMG_TAG = /^\{\{\s*image\s*:\s*([^{}]+?)\s*\}\}$/i;

/* Les blocs <style> (mode sombre) passent dans <head> à l'analyse : on les garde. */
function headStyles(doc) {
  return Array.from(doc.head.querySelectorAll('style')).map((st) => st.outerHTML).join('');
}

function toVisual(html) {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  doc.querySelectorAll('img').forEach((img) => {
    const m = (img.getAttribute('src') || '').match(IMG_TAG);
    if (!m) return;
    const im = state.images.find((x) => x.code === SigOWA.imageCode(m[1]));
    img.setAttribute('data-sigowa-img', m[1]);
    if (im) img.setAttribute('src', im.data);
  });
  return headStyles(doc) + doc.body.innerHTML;
}

function fromVisual(html) {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  doc.querySelectorAll('img[data-sigowa-img]').forEach((img) => {
    img.setAttribute('src', '{{image:' + img.getAttribute('data-sigowa-img') + '}}');
    img.removeAttribute('data-sigowa-img');
  });
  return headStyles(doc) + doc.body.innerHTML;
}

function currentHtml() {
  return SigOWA.sanitize(mode === 'visual' ? fromVisual($('visual').innerHTML) : $('code').value);
}

function loadEditor(html) {
  $('visual').innerHTML = toVisual(html);
  $('code').value = prettify(html);
  renderPreview();
}

function prettify(html) { return String(html || '').replace(/>\s*</g, '>\n<').trim(); }

function switchTab(to) {
  if (to === mode) return;
  const html = currentHtml();
  mode = to;
  if (to === 'code') $('code').value = prettify(html);
  else $('visual').innerHTML = toVisual(html);
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === to));
  $('visual').hidden = to !== 'visual';
  $('code').hidden = to !== 'code';
  document.querySelectorAll('#miniTools [data-cmd]').forEach((b) => { b.disabled = to === 'code'; });
  $('tabhint').textContent = to === 'visual'
    ? 'Collez une signature copiée (Word, site, ancien e-mail) ou écrivez-la.'
    : 'Collez ou modifiez le code HTML, balises comprises. L’aperçu se met à jour en direct.';
}

/* Insère du texte (balise) ou du HTML (image) à l'endroit du curseur. */
function insertAtCursor(text, html) {
  if (mode === 'code') {
    const ta = $('code');
    const s = ta.selectionStart, e = ta.selectionEnd;
    ta.setRangeText(html || text, s, e, 'end');
    ta.focus();
  } else {
    $('visual').focus();
    if (html) document.execCommand('insertHTML', false, toVisual(html));
    else document.execCommand('insertText', false, text);
  }
  dirty = true;
  renderPreview();
}

/* ---------- aperçu ---------- */
function previewPerson() {
  return state.people.find((p) => p.id === $('previewPerson').value) || state.people[0] || null;
}

function renderPreview() {
  if (!previewRoot) previewRoot = $('preview').attachShadow({ mode: 'open' });
  const html = currentHtml();
  const filled = SigOWA.sanitize(SigOWA.resolveImages(SigOWA.fill(html, previewPerson(), state.globals), state.images));
  previewRoot.innerHTML = '<style>:host{all:initial;display:block}.mail{padding:14px;font-family:Calibri,Helvetica,sans-serif;font-size:12pt;color:#000}.mail p{margin:0}</style><div class="mail">' + (filled || '<span style="color:#999">(vide)</span>') + '</div>';
  $('warnings').innerHTML = '';
  const w = SigOWA.warnings(html);
  const missing = [];
  html.replace(/\{\{\s*image\s*:\s*([^{}]+?)\s*\}\}/gi, (m, c) => { if (!state.images.some((x) => x.code === SigOWA.imageCode(c))) missing.push(c); return m; });
  if (missing.length) w.push('Image introuvable : ' + missing.map((c) => '{{image:' + c + '}}').join(', ') + '. Ajoutez-la dans l’onglet « Images » avec ce nom.');
  if (SigOWA.usesPerson(html) && !state.people.length) w.push('Le modèle utilise des balises de personne : ajoutez l’équipe dans l’onglet « Équipe ».');
  w.forEach((t) => { const li = document.createElement('li'); li.textContent = t; $('warnings').appendChild(li); });
  let canInline = false;
  try { canInline = /<style[\s>]/i.test(html) && SigOWA.inlineCss(html).count > 0; } catch (e) { /* ignoré */ }
  const ext = SigOWA.externalImages(html);
  $('inlineBtn').hidden = !canInline;
  $('imgImportBtn').hidden = !ext.length;
  $('imgImportBtn').textContent = 'Intégrer ' + (ext.length > 1 ? 'les ' + ext.length + ' images' : 'l’image') + ' dans l’extension';
  $('fixbar').hidden = !canInline && !ext.length;
}

/* ---------- balises ---------- */
function renderTags() {
  const box = $('tagList');
  box.innerHTML = '';
  SigOWA.TAGS.forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tagchip';
    b.title = t.label + ' (cliquer pour insérer)';
    b.textContent = '{{' + t.key + '}}';
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => insertAtCursor('{{' + t.key + '}}'));
    box.appendChild(b);
  });
  const gb = $('globalTagList');
  gb.innerHTML = '';
  (state.globals || []).filter((g) => g.key).forEach((g) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tagchip global';
    b.textContent = '{{' + g.key + '}}';
    b.title = g.value || '(vide)';
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => insertAtCursor('{{' + g.key + '}}'));
    gb.appendChild(b);
  });
  if (!gb.children.length) gb.innerHTML = '<span class="small">Aucune pour l’instant.</span>';
  const ib = $('imgTagList');
  ib.innerHTML = '';
  if (!state.images.length) ib.innerHTML = '<span class="small">Aucune pour l’instant.</span>';
  state.images.forEach((im) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tagchip img';
    b.textContent = '{{image:' + im.code + '}}';
    b.title = 'Insérer l’image « ' + im.name + ' »';
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => insertImage(im));
    ib.appendChild(b);
  });
  const pick = $('imgPick');
  pick.innerHTML = '<option value="">Image…</option>' + state.images.map((im) => '<option value="' + im.id + '">' + SigOWA.esc(im.name) + '</option>').join('');
}

function insertImage(im) {
  const w = Math.min(im.w || 200, 200);
  insertAtCursor(null, '<img src="{{image:' + im.code + '}}" width="' + w + '" alt="' + SigOWA.esc(im.name) + '" style="display:block;border:0;">');
}

/* ---------- modèles ---------- */
function tagSummary(html) {
  const keys = new Set();
  String(html).replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (m, k) => { keys.add(k.split(':')[0].trim().toLowerCase()); return m; });
  return Array.from(keys).join(', ');
}

function renderTplList() {
  const ul = $('tplList');
  ul.innerHTML = '';
  state.templates.forEach((t) => {
    const li = document.createElement('li');
    li.className = t.id === currentId ? 'active' : '';
    const main = document.createElement('div');
    main.className = 'li-main';
    const name = document.createElement('span');
    name.textContent = t.name || 'Sans nom';
    main.appendChild(name);
    const sum = tagSummary(t.html);
    if (sum) { const s = document.createElement('small'); s.textContent = 'Balises : ' + sum; main.appendChild(s); }
    li.appendChild(main);
    if (t.id === state.defaultTemplateId) {
      const b = document.createElement('span'); b.className = 'badge'; b.textContent = 'par défaut'; li.appendChild(b);
    }
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'li-del';
    del.title = 'Supprimer ce modèle';
    del.setAttribute('aria-label', 'Supprimer le modèle ' + (t.name || ''));
    del.textContent = '🗑';
    del.addEventListener('click', (e) => { e.stopPropagation(); deleteTpl(t.id); });
    li.appendChild(del);
    li.addEventListener('click', () => selectTpl(t.id));
    ul.appendChild(li);
  });
  $('editorPane').classList.toggle('disabled', !currentId);
}

function selectTpl(id) {
  if (dirty && id !== currentId && !confirm('Des modifications ne sont pas enregistrées. Continuer sans enregistrer ?')) return;
  const t = state.templates.find((x) => x.id === id);
  currentId = t ? t.id : null;
  $('tplName').value = t ? t.name : '';
  $('isDefault').checked = !!t && state.defaultTemplateId === t.id;
  loadEditor(t ? t.html : '');
  dirty = false;
  renderTplList();
}

async function saveTpl() {
  const t = state.templates.find((x) => x.id === currentId);
  if (!t) return;
  const name = $('tplName').value.trim();
  if (!name) { status('Donnez un nom au modèle.', false); $('tplName').focus(); return; }
  const before = { name: t.name, html: t.html, def: state.defaultTemplateId };
  t.name = name;
  t.html = currentHtml();
  if ($('isDefault').checked) state.defaultTemplateId = t.id;
  else if (state.defaultTemplateId === t.id) state.defaultTemplateId = null;
  if (await persist('Modèle enregistré.')) { dirty = false; renderTplList(); }
  else { t.name = before.name; t.html = before.html; state.defaultTemplateId = before.def; }
}

async function createTpl(name, html) {
  const t = { id: SigOWA.uid('t'), name: name || 'Nouveau modèle', html: SigOWA.sanitize(html || '') };
  state.templates.push(t);
  if (!state.defaultTemplateId) state.defaultTemplateId = t.id;
  if (!(await persist('Modèle créé.'))) { state.templates.pop(); return; }
  dirty = false;
  selectTpl(t.id);
}

async function deleteTpl(id) {
  const t = state.templates.find((x) => x.id === (id || currentId));
  if (!t || !confirm('Supprimer le modèle « ' + t.name + ' » ?')) return;
  state.templates = state.templates.filter((x) => x.id !== t.id);
  if (state.defaultTemplateId === t.id) state.defaultTemplateId = state.templates[0] ? state.templates[0].id : null;
  await persist('Modèle « ' + t.name + ' » supprimé.');
  if (t.id === currentId || !currentId) { dirty = false; selectTpl(state.templates[0] && state.templates[0].id); }
  else renderTplList();
}

async function moveTpl(d) {
  const i = state.templates.findIndex((x) => x.id === currentId);
  const j = i + d;
  if (i < 0 || j < 0 || j >= state.templates.length) return;
  const [t] = state.templates.splice(i, 1);
  state.templates.splice(j, 0, t);
  await persist();
  renderTplList();
}

/* ---------- coller un HTML complet ---------- */
function renderPasteTags() {
  renderImportReport();
  const html = $('pasteCode').value;
  const box = $('pasteTags');
  box.innerHTML = '';
  const found = new Set();
  html.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (m) => { if (!/^\{\{\s*\//.test(m)) found.add(m.replace(/\s+/g, '')); return m; });
  if (!found.size) { box.innerHTML = $('pasteReport').innerHTML ? '' : '<span class="small">Aucune balise détectée pour l’instant.</span>'; return; }
  found.forEach((tag) => {
    const k = tag.slice(2, -2);
    const isImg = /^image:/i.test(k);
    const key = k.replace(/^[#^\/]/, '');
    const ok = isImg ? state.images.some((x) => x.code === SigOWA.imageCode(k.slice(6))) : SigOWA.valueOf(key, {}, state.globals) !== null;
    const s = document.createElement('span');
    s.className = 'tagchip static ' + (ok ? 'ok' : 'bad');
    s.textContent = tag + (ok ? ' ✓' : isImg ? ' · image à ajouter' : ' · inconnue (ajoutez-la dans « Infos communes »)');
    box.appendChild(s);
  });
}

/* ---------- équipe ---------- */
const FIELDS = ['prenom', 'nom', 'fonction', 'email', 'telephone', 'code'];
const saveTeam = debounce(async () => { await persist('Équipe enregistrée.'); refreshPeopleSelects(); renderPreview(); }, 700);

function renderTeam() {
  const body = $('teamBody');
  body.innerHTML = '';
  state.people.forEach((p, idx) => {
    const tr = document.createElement('tr');
    FIELDS.forEach((f) => {
      const td = document.createElement('td');
      const inp = document.createElement('input');
      inp.type = f === 'email' ? 'email' : 'text';
      inp.value = p[f] || '';
      inp.placeholder = { prenom: 'Prénom', nom: 'Nom', fonction: 'Fonction', email: 'facultatif', telephone: 'facultatif', code: SigOWA.initials([p.prenom, p.nom].filter(Boolean).join(' ')) }[f];
      if (f === 'code') { inp.className = 'code-input'; inp.maxLength = 6; }
      inp.addEventListener('input', () => { p[f] = f === 'code' ? inp.value.replace(/[^A-Za-z0-9À-ÿ]/g, '').toUpperCase() : inp.value.trim(); if (f === 'code' && inp.value !== p[f]) inp.value = p[f]; saveTeam(); });
      td.appendChild(inp);
      tr.appendChild(td);
    });
    const td = document.createElement('td');
    td.className = 'row-actions';
    const up = document.createElement('button'); up.type = 'button'; up.className = 'ghost small-btn'; up.textContent = '↑'; up.title = 'Monter';
    up.addEventListener('click', () => { if (idx > 0) { state.people.splice(idx - 1, 0, state.people.splice(idx, 1)[0]); renderTeam(); saveTeam(); } });
    const del = document.createElement('button'); del.type = 'button'; del.className = 'danger small-btn'; del.textContent = '✕'; del.title = 'Supprimer';
    del.addEventListener('click', () => {
      if (!confirm('Retirer ' + (p.prenom || 'cette personne') + ' de l’équipe ?')) return;
      state.people.splice(idx, 1); renderTeam(); saveTeam();
    });
    td.append(up, del);
    tr.appendChild(td);
    body.appendChild(tr);
  });
}

function refreshPeopleSelects() {
  const opts = state.people.map((p) => '<option value="' + p.id + '">' + SigOWA.esc(p.prenom || 'Sans prénom') + '</option>').join('');
  const keepPrev = $('previewPerson').value;
  $('previewPerson').innerHTML = opts || '<option value="">(aucune personne)</option>';
  if (state.people.some((p) => p.id === keepPrev)) $('previewPerson').value = keepPrev;
  else if (state.local.personId && state.people.some((p) => p.id === state.local.personId)) $('previewPerson').value = state.local.personId;
  $('devicePerson').innerHTML = '<option value="">(le premier de la liste)</option>' + opts;
  $('devicePerson').value = state.people.some((p) => p.id === state.local.personId) ? state.local.personId : '';
}

/* ---------- images ---------- */
function loadImg(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image illisible.'));
    img.src = url;
  });
}

function hasAlpha(ctx, w, h) {
  const d = ctx.getImageData(0, 0, w, h).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}

async function processImage(file, maxW, maxBytes = 45000) {
  const img = await loadImg(file);
  const scale = Math.min(1, maxW / img.naturalWidth);
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  const png = c.toDataURL('image/png');
  let best = png;
  if (!hasAlpha(ctx, w, h)) {
    for (const q of [0.9, 0.82, 0.74, 0.66, 0.58]) {
      const j = c.toDataURL('image/jpeg', q);
      if (j.length < best.length) best = j;
      if (best.length <= maxBytes) break;
    }
  }
  // Image transparente : on garde le PNG (le WebP est mal lu par certaines messageries).
  return { data: best, w, h };
}

async function addImageFile(file) {
  try {
    const maxW = $('imgCompact').checked ? 400 : 800;
    const res = await processImage(file, maxW);
    let name = file.name.replace(/\.[a-z0-9]+$/i, '');
    let code = SigOWA.imageCode(name);
    let n = 2;
    while (state.images.some((x) => x.code === code)) code = SigOWA.imageCode(name) + '-' + n++;
    const im = { id: SigOWA.uid('i'), name, code, w: res.w, h: res.h, data: res.data };
    state.images.push(im);
    if (!(await persist('Image ajoutée (' + Math.round(res.data.length / 1024) + ' Ko).'))) { state.images.pop(); return; }
    renderImages(); renderTags(); renderPreview();
  } catch (e) {
    status(e.message, false);
  }
}

function renderImages() {
  const grid = $('imageGrid');
  grid.innerHTML = '';
  if (!state.images.length) { grid.innerHTML = '<p class="empty">Aucune image pour l’instant.</p>'; return; }
  state.images.forEach((im) => {
    const card = document.createElement('div');
    card.className = 'imgcard';
    const th = document.createElement('div'); th.className = 'thumb';
    const img = document.createElement('img'); img.src = im.data; img.alt = im.name; th.appendChild(img);
    const nm = document.createElement('input'); nm.type = 'text'; nm.value = im.name; nm.title = 'Nom de l’image';
    const code = document.createElement('label'); code.className = 'imgcode'; code.title = 'Code de l’image, utilisé dans la balise';
    const codeIn = document.createElement('input'); codeIn.type = 'text'; codeIn.value = im.code; codeIn.spellcheck = false;
    code.append('{{image:', codeIn, '}}');
    codeIn.addEventListener('change', () => renameImageCode(im, codeIn));
    const meta = document.createElement('small'); meta.textContent = im.w + ' × ' + im.h + ' px · ' + Math.round(im.data.length / 1024) + ' Ko';
    nm.addEventListener('change', async () => { im.name = nm.value.trim() || im.name; await persist('Nom enregistré.'); renderTags(); });
    const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'ghost small-btn'; copy.textContent = 'Copier la balise';
    copy.addEventListener('click', () => { navigator.clipboard.writeText('{{image:' + im.code + '}}'); status('Balise copiée.'); });
    const del = document.createElement('button'); del.type = 'button'; del.className = 'danger small-btn'; del.textContent = 'Supprimer';
    del.addEventListener('click', async () => {
      const used = state.templates.filter((t) => new RegExp('\\{\\{\\s*image\\s*:\\s*' + im.code + '\\s*\\}\\}', 'i').test(t.html)).map((t) => t.name);
      if (!confirm((used.length ? 'Cette image est utilisée dans : ' + used.join(', ') + '.\n' : '') + 'Supprimer l’image « ' + im.name + ' » ?')) return;
      state.images = state.images.filter((x) => x.id !== im.id);
      await persist('Image supprimée.');
      renderImages(); renderTags(); renderPreview();
    });
    const acts = document.createElement('div'); acts.className = 'row-actions'; acts.append(copy, del);
    card.append(th, nm, code, meta, acts);
    grid.appendChild(card);
  });
}

/* Change le code d'une image et met à jour les balises {{image:…}} de tous les modèles. */
async function renameImageCode(im, input) {
  const next = SigOWA.imageCode(input.value);
  if (next === im.code) { input.value = im.code; return; }
  if (state.images.some((x) => x !== im && x.code === next)) {
    input.value = im.code;
    return status('Le code « ' + next + ' » est déjà utilisé par une autre image.', false);
  }
  const re = new RegExp('\\{\\{\\s*image\\s*:\\s*' + im.code.replace(/[-]/g, '\\-') + '\\s*\\}\\}', 'gi');
  const repl = '{{image:' + next + '}}';
  const before = { code: im.code, html: state.templates.map((t) => t.html) };
  state.templates.forEach((t) => { t.html = t.html.replace(re, repl); });
  im.code = next;
  if (!(await persist('Code de l’image changé : {{image:' + next + '}}.'))) {
    im.code = before.code;
    state.templates.forEach((t, i) => { t.html = before.html[i]; });
    input.value = im.code;
    return;
  }
  if (currentId) {
    const wasDirty = dirty;
    loadEditor(currentHtml().replace(re, repl));
    dirty = wasDirty;
  }
  renderImages(); renderTags(); renderPreview();
}

/* ---------- import / export ---------- */
function exportJson() {
  const data = { app: 'Signatures OWA', version: 3, exported: new Date().toISOString(), templates: state.templates, people: state.people, globals: state.globals, images: state.images, defaultTemplateId: state.defaultTemplateId };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = 'signatures-owa-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* Guide pour une IA (fichier guide-ia.md de l'extension), avec ou sans les réglages actuels. */
async function downloadGuide(withContext) {
  let md;
  try { md = await (await fetch(chrome.runtime.getURL('guide-ia.md'))).text(); } catch (e) { return status('Guide introuvable.', false); }
  if (withContext) {
    const ctx = {
      app: 'Signatures OWA', version: 3,
      templates: state.templates.map((t) => ({ id: t.id, name: t.name, html: t.html })),
      defaultTemplateId: state.defaultTemplateId,
      people: state.people.map((p) => { const q = {}; FIELDS.forEach((f) => { if (p[f]) q[f] = p[f]; }); return q; }),
      globals: state.globals,
      images: []
    };
    const codes = state.images.map((im) => '- `{{image:' + im.code + '}}` : ' + im.name + ' (' + im.w + ' × ' + im.h + ' px)').join('\n') || '- (aucune image)';
    md += '\n---\n\n## Réglages actuels de l\'utilisateur\n\n' +
      'Images déjà enregistrées dans l\'extension (réutilise ces codes, ne les recrée pas) :\n\n' + codes + '\n\n' +
      'Modèles, équipe et infos communes actuels. Pour modifier un modèle existant, livre un fichier qui ne contient que le modèle modifié (avec un nouveau nom) ; ne remets pas les personnes et infos communes déjà présentes.\n\n' +
      '```json\n' + JSON.stringify(ctx, null, 2) + '\n```\n';
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
  a.download = withContext ? 'signatures-owa-guide-ia-avec-reglages.md' : 'signatures-owa-guide-ia.md';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  status('Guide téléchargé : donnez-le à votre IA avec votre demande.');
}

async function importJson(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch (e) { return status('Fichier illisible : choisissez un export .json de Signatures OWA.', false); }
  const backup = JSON.parse(JSON.stringify({ templates: state.templates, people: state.people, globals: state.globals, images: state.images, defaultTemplateId: state.defaultTemplateId }));
  const tpls = Array.isArray(data.templates) ? data.templates : Array.isArray(data.signatures) ? data.signatures : [];
  // Premier import : on remplace l'exemple de départ s'il n'a pas été utilisé.
  const onlyStarter = state.templates.length === 1 && state.templates[0].id === 'modele' && tpls.length;
  if (onlyStarter) {
    state.templates = [];
    state.defaultTemplateId = null;
    if (state.people.length === 1 && state.people[0].prenom === 'Prénom') state.people = [];
  }
  let nT = 0, nP = 0, nI = 0;
  (data.images || []).forEach((im) => {
    if (!im || typeof im.data !== 'string' || !/^data:image\//.test(im.data)) return;
    const code = SigOWA.imageCode(im.code || im.name);
    if (state.images.some((x) => x.code === code)) return;
    state.images.push({ id: SigOWA.uid('i'), name: String(im.name || code), code, w: im.w, h: im.h, data: im.data });
    nI++;
  });
  (data.people || []).forEach((p) => {
    if (!p || !p.prenom) return;
    if (state.people.some((x) => (x.prenom || '').toLowerCase() === String(p.prenom).toLowerCase() && (x.nom || '') === (p.nom || ''))) return;
    const q = { id: SigOWA.uid('p') };
    FIELDS.forEach((f) => { q[f] = String(p[f] || ''); });
    state.people.push(q);
    nP++;
  });
  (data.globals || []).forEach((g) => {
    if (!g || !g.key || state.globals.some((x) => SigOWA.norm(x.key) === SigOWA.norm(g.key))) return;
    state.globals.push({ key: String(g.key), value: String(g.value || '') });
  });
  let firstNew = null;
  tpls.forEach((t) => {
    if (!t || typeof t.html !== 'string') return;
    const nt = { id: SigOWA.uid('t'), name: String(t.name || 'Modèle importé').slice(0, 60), html: SigOWA.sanitize(t.html) };
    state.templates.push(nt);
    if (!firstNew) firstNew = nt;
    if (data.defaultTemplateId && t.id === data.defaultTemplateId && !state.defaultTemplateId) state.defaultTemplateId = nt.id;
    nT++;
  });
  if (!state.defaultTemplateId && state.templates[0]) state.defaultTemplateId = state.templates[0].id;
  if (!(await persist())) { Object.assign(state, backup); return; }
  status('Importé : ' + nT + ' modèle(s), ' + nP + ' personne(s), ' + nI + ' image(s).');
  renderAll();
  if (firstNew) { dirty = false; selectTpl(firstNew.id); }
}

/* ---------- import d'une signature HTML ---------- */
function openImportDialog(html, name) {
  $('pasteName').value = name || '';
  $('pasteCode').value = html || '';
  renderPasteTags();
  $('pasteDlg').showModal();
}

function guessName(fileName, html) {
  const t = (new DOMParser().parseFromString(html, 'text/html').title || '').trim();
  return (t || fileName.replace(/\.[a-z]+$/i, '')).replace(/[-_]+/g, ' ').slice(0, 60);
}

/* Ce que l'import va faire, mis à jour pendant la saisie. */
function renderImportReport() {
  const html = $('pasteCode').value;
  const out = [];
  if (html.trim()) {
    const t = SigOWA.autoTag(html, state.people);
    if (t.person) out.push('Personne reconnue : <b>' + SigOWA.esc(t.person.prenom) + '</b>, remplacé par ' + t.done.map((k) => '<code>{{' + k + '}}</code>').join(' '));
    else if (!SigOWA.usesPerson(html)) out.push('Aucun prénom de l’équipe trouvé : ajoutez <code>{{prenom}}</code> vous-même après l’import si besoin.');
    let n = 0;
    try { n = SigOWA.inlineCss(html).count; } catch (e) { /* ignoré */ }
    if (n) out.push(n + ' élément(s) dont les couleurs seront écrites directement dans le HTML.');
    const ext = SigOWA.externalImages(html);
    if (ext.length) out.push(ext.length + ' image(s) hébergée(s) sur un autre site.');
  }
  $('pasteReport').innerHTML = out.map((l) => '<div>' + l + '</div>').join('');
}

async function prepareImport(raw, opts) {
  const report = [];
  let html = raw;
  if (opts.inline) {
    try { const r = SigOWA.inlineCss(html); if (r.count) { html = r.html; report.push('styles intégrés'); } } catch (e) { /* ignoré */ }
  }
  if (opts.autoTag) {
    const t = SigOWA.autoTag(html, state.people);
    if (t.person) { html = t.html; report.push(t.person.prenom + ' remplacé par des balises'); }
  }
  html = SigOWA.sanitize(html);
  if (opts.images) {
    const r = await importRemoteImages(html);
    html = r.html;
    if (r.ok) report.push(r.ok + ' image(s) enregistrée(s) dans l’extension');
    if (r.failed) report.push(r.failed + ' image(s) non récupérée(s)');
  }
  return { html, report };
}

function originsOf(urls) {
  return Array.from(new Set(urls.map((u) => { try { return new URL(u).origin + '/*'; } catch (e) { return null; } }).filter(Boolean)));
}

function askImageAccess(urls) {
  const origins = originsOf(urls);
  if (!origins.length) return Promise.resolve(false);
  return new Promise((resolve) => chrome.permissions.request({ origins }, (ok) => { void chrome.runtime.lastError; resolve(!!ok); }));
}

/* Télécharge les images externes, les enregistre dans l'extension et remplace leur adresse par {{image:…}}. */
async function importRemoteImages(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const imgs = Array.from(doc.querySelectorAll('img[src]')).filter((i) => /^https?:\/\//i.test(i.getAttribute('src')));
  const cache = new Map();
  const added = [];
  let ok = 0, failed = 0;
  const failedHosts = new Set();
  for (const img of imgs) {
    const url = img.getAttribute('src');
    if (!cache.has(url)) {
      try {
        const resp = await fetch(url, { credentials: 'omit' });
        if (!resp.ok) throw new Error(String(resp.status));
        const blob = await resp.blob();
        if (!/^image\//.test(blob.type)) throw new Error('type');
        const display = parseInt(img.getAttribute('width') || (img.style.width || '').replace('px', ''), 10) || 0;
        const maxW = display ? Math.min(Math.max(display * 2, 40), 600) : 400;
        const res = await processImage(new File([blob], 'image'), maxW, display && display < 60 ? 6000 : 45000);
        const base = img.getAttribute('alt') || decodeURIComponent(new URL(url).pathname.split('/').pop() || 'image');
        const root = SigOWA.imageCode(base).slice(0, 40) || 'image';
        let code = root;
        let n = 2;
        while (state.images.some((x) => x.code === code)) code = root + '-' + n++;
        const im = { id: SigOWA.uid('i'), name: base.slice(0, 60), code, w: res.w, h: res.h, data: res.data };
        state.images.push(im);
        added.push(im.id);
        cache.set(url, code);
        ok++;
      } catch (e) {
        cache.set(url, null);
        failed++;
        failedHosts.add((() => { try { return new URL(url).hostname; } catch (x) { return url; } })());
      }
    }
    const code = cache.get(url);
    if (code) img.setAttribute('src', '{{image:' + code + '}}');
  }
  if (ok && !(await persist())) {
    state.images = state.images.filter((x) => !added.includes(x.id));
    return { html, ok: 0, failed: imgs.length, hosts: [] };
  }
  renderImages(); renderTags();
  const styles = Array.from(doc.head.querySelectorAll('style')).map((st) => st.outerHTML).join('');
  return { html: styles + doc.body.innerHTML, ok, failed, hosts: Array.from(failedHosts) };
}

/* ---------- infos communes ---------- */
const saveGlobals = debounce(async () => { await persist('Infos communes enregistrées.'); renderTags(); renderPreview(); }, 700);

function renderGlobals() {
  const body = $('globalsBody');
  body.innerHTML = '';
  state.globals.forEach((g, idx) => {
    const tr = document.createElement('tr');
    const k = document.createElement('input');
    k.value = g.key; k.placeholder = 'email_general';
    k.addEventListener('input', () => { g.key = k.value.trim().replace(/[{}\s]+/g, '_'); saveGlobals(); });
    const v = document.createElement('input');
    v.value = g.value; v.placeholder = 'Valeur';
    v.addEventListener('input', () => { g.value = v.value; saveGlobals(); });
    const td1 = document.createElement('td'); td1.appendChild(k);
    const td2 = document.createElement('td'); td2.appendChild(v);
    const td3 = document.createElement('td'); td3.className = 'row-actions';
    const del = document.createElement('button'); del.type = 'button'; del.className = 'danger small-btn'; del.textContent = '✕'; del.title = 'Supprimer';
    del.addEventListener('click', () => { state.globals.splice(idx, 1); renderGlobals(); saveGlobals(); });
    td3.appendChild(del);
    tr.append(td1, td2, td3);
    body.appendChild(tr);
  });
}

/* ---------- événements ---------- */
$('addGlobal').addEventListener('click', () => {
  state.globals.push({ key: '', value: '' });
  renderGlobals();
  const i = $('globalsBody').querySelector('tr:last-child input');
  if (i) i.focus();
});
$('inlineBtn').addEventListener('click', () => {
  const r = SigOWA.inlineCss(currentHtml());
  loadEditor(SigOWA.sanitize(r.html));
  dirty = true;
  status(r.count + ' élément(s) mis à jour. Pensez à enregistrer.');
});
$('imgImportBtn').addEventListener('click', async () => {
  const html = currentHtml();
  if (!(await askImageAccess(SigOWA.externalImages(html)))) return status('Accès refusé : les images restent hébergées ailleurs.', false);
  const r = await importRemoteImages(html);
  loadEditor(r.html);
  dirty = true;
  // Le modèle est enregistré tout de suite : sinon il garderait les liens externes.
  if (r.ok) await saveTpl();
  status(r.ok + ' image(s) enregistrée(s) dans l’extension et modèle enregistré' +
    (r.failed ? '. ' + r.failed + ' image(s) non récupérée(s) (' + r.hosts.join(', ') + ') : ajoutez-la depuis votre ordinateur dans l’onglet Images, puis remplacez son adresse par sa balise {{image:…}}.' : '.'), !r.failed);
});
document.querySelectorAll('[data-goto]').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  document.querySelector('.navtab[data-page="' + a.dataset.goto + '"]').click();
}));

document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));
$('visual').addEventListener('input', () => { dirty = true; renderPreview(); });
$('code').addEventListener('input', () => { dirty = true; renderPreview(); });
$('tplName').addEventListener('input', () => { dirty = true; });
$('isDefault').addEventListener('change', () => { dirty = true; });
$('previewPerson').addEventListener('change', renderPreview);

document.querySelectorAll('#miniTools [data-cmd]').forEach((b) => b.addEventListener('mousedown', (e) => {
  e.preventDefault();
  let arg = null;
  if (b.dataset.cmd === 'createLink') { arg = prompt('Adresse du lien (https://… ou mailto:…)'); if (!arg) return; }
  document.execCommand(b.dataset.cmd, false, arg);
  dirty = true;
  renderPreview();
}));
$('imgPick').addEventListener('change', (e) => {
  const im = state.images.find((x) => x.id === e.target.value);
  e.target.value = '';
  if (im) insertImage(im);
});

$('newTpl').addEventListener('click', () => {
  if (dirty && !confirm('Des modifications ne sont pas enregistrées. Continuer sans enregistrer ?')) return;
  dirty = false;
  createTpl('Nouveau modèle', '<p style="margin:0 0 10px 0;">Bien à vous,</p><p style="margin:0;"><b>{{prenom}}</b>, <i>{{fonction}}</i></p>');
});
$('pasteTpl').addEventListener('click', () => openImportDialog());
$('pasteCode').addEventListener('input', renderPasteTags);
$('pasteFileBtn').addEventListener('click', () => $('pasteFile').click());
$('pasteFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  $('pasteCode').value = await f.text();
  if (!$('pasteName').value.trim()) $('pasteName').value = guessName(f.name, $('pasteCode').value);
  renderPasteTags();
});
$('pasteCancel').addEventListener('click', () => $('pasteDlg').close());
$('pasteOk').addEventListener('click', async () => {
  const raw = $('pasteCode').value.trim();
  if (!raw) return status('Choisissez un fichier ou collez d’abord le code HTML.', false);
  if (dirty && !confirm('Des modifications ne sont pas enregistrées dans le modèle ouvert. Continuer ?')) return;
  const ext = SigOWA.externalImages(raw);
  // la demande d'accès doit partir pendant le clic (règle de Chrome)
  const granted = $('optImages').checked && ext.length ? await askImageAccess(ext) : false;
  const res = await prepareImport(raw, { autoTag: $('optAutoTag').checked, inline: $('optInline').checked, images: granted });
  dirty = false;
  $('pasteDlg').close();
  await createTpl($('pasteName').value.trim() || 'Signature importée', res.html);
  status(res.report.length ? 'Modèle créé : ' + res.report.join(', ') + '.' : 'Modèle créé.');
});
$('saveTpl').addEventListener('click', saveTpl);
$('delTpl').addEventListener('click', () => deleteTpl());
$('dupTpl').addEventListener('click', () => {
  const t = state.templates.find((x) => x.id === currentId);
  if (t) { dirty = false; createTpl(t.name + ' (copie)', currentHtml()); }
});
$('upTpl').addEventListener('click', () => moveTpl(-1));
$('downTpl').addEventListener('click', () => moveTpl(1));

$('addPerson').addEventListener('click', () => {
  state.people.push({ id: SigOWA.uid('p'), prenom: '', nom: '', fonction: '', email: '', telephone: '', code: '' });
  renderTeam();
  const inputs = $('teamBody').querySelectorAll('tr:last-child input');
  if (inputs[0]) inputs[0].focus();
});

$('addImage').addEventListener('click', () => $('imageFile').click());
$('imageFile').addEventListener('change', (e) => { if (e.target.files[0]) addImageFile(e.target.files[0]); e.target.value = ''; });

$('devicePerson').addEventListener('change', async (e) => {
  state.local.personId = e.target.value || null;
  await SigOWA.saveLocal(state.local);
  status('Réglage du poste enregistré.');
});
$('autoInsert').addEventListener('change', async (e) => {
  state.local.autoInsert = e.target.checked;
  await SigOWA.saveLocal(state.local);
  status(e.target.checked ? 'Insertion automatique activée sur ce poste.' : 'Insertion automatique désactivée sur ce poste.');
});
$('export').addEventListener('click', exportJson);
$('aiGuide').addEventListener('click', () => downloadGuide(false));
$('aiGuideCtx').addEventListener('click', () => downloadGuide(true));
$('importBtn').addEventListener('click', () => $('importFile').click());
$('importFile').addEventListener('change', (e) => { if (e.target.files[0]) importJson(e.target.files[0]); e.target.value = ''; });

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !$('page-templates').hidden) { e.preventDefault(); saveTpl(); }
});
window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

/* Mise à jour quand un autre poste synchronise des changements */
chrome.storage.onChanged.addListener(debounce(async (changes, area) => {
  if (area !== 'sync' || dirty) return;
  const fresh = await SigOWA.loadAll();
  const cfgChanged = JSON.stringify([fresh.templates, fresh.people, fresh.globals, fresh.images.map((i) => i.id), fresh.defaultTemplateId]) !==
    JSON.stringify([state.templates, state.people, state.globals, state.images.map((i) => i.id), state.defaultTemplateId]);
  if (!cfgChanged) return;
  state = fresh;
  renderAll();
  selectTpl(state.templates.some((t) => t.id === currentId) ? currentId : state.templates[0] && state.templates[0].id);
}, 400));

function renderAll() {
  renderTags();
  renderTeam();
  renderGlobals();
  renderImages();
  refreshPeopleSelects();
  renderTplList();
  updateMeter();
  $('autoInsert').checked = !!state.local.autoInsert;
}

(async function init() {
  await SigOWA.migrateV1();
  state = await SigOWA.loadAll();
  $('version').textContent = chrome.runtime.getManifest().version;
  renderAll();
  selectTpl(state.defaultTemplateId || (state.templates[0] && state.templates[0].id));
})();
