/*
 * Signatures OWA — stockage et fonctions partagées
 * Auteur : Renaud Godefroid
 *
 * Les modèles, l'équipe et les images sont dans chrome.storage.sync : ils suivent le compte Google
 * connecté à Chrome (synchronisation activée). Les réglages propres au poste restent dans chrome.storage.local.
 * Aucune donnée n'est envoyée ailleurs.
 */
(function (root) {
  'use strict';

  const ITEM_MAX = 7600;          // limite Chrome : 8 192 octets par élément synchronisé
  const SYNC_MAX = 102400;        // limite Chrome : 100 Ko au total
  const DEFAULT_LOCAL = { personId: null, autoInsert: false };
  const enc = new TextEncoder();
  const bytes = (s) => enc.encode(s).length;

  function uid(prefix) {
    return (prefix || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  /* Découpe une longue chaîne en morceaux qui tiennent dans un élément synchronisé. */
  function chunk(key, str) {
    const out = [];
    let i = 0;
    while (i < str.length) {
      let size = Math.min(str.length - i, 7000);
      let piece = str.slice(i, i + size);
      while (bytes(JSON.stringify(piece)) + bytes(key) + 8 > ITEM_MAX) {
        size = Math.floor(size * 0.85);
        piece = str.slice(i, i + size);
      }
      out.push(piece);
      i += size;
    }
    return out.length ? out : [''];
  }

  function get(area, keys) {
    return new Promise((resolve) => chrome.storage[area].get(keys, (r) => resolve(r || {})));
  }
  function set(area, items) {
    return new Promise((resolve, reject) => chrome.storage[area].set(items, () => {
      const e = chrome.runtime.lastError;
      e ? reject(new Error(e.message)) : resolve();
    }));
  }
  function remove(area, keys) {
    return new Promise((resolve) => chrome.storage[area].remove(keys, resolve));
  }

  /* Lit tout : { templates, people, images, defaultTemplateId, local } */
  async function loadAll() {
    const s = await get('sync', null);
    const local = Object.assign({}, DEFAULT_LOCAL, (await get('local', ['local'])).local || {});
    const cfg = s.cfg || { templates: [], people: [], images: [], defaultTemplateId: null };
    const join = (prefix, id, n) => Array.from({ length: n }, (_, k) => s[prefix + id + ':' + k] || '').join('');
    return {
      templates: (cfg.templates || []).map((t) => ({ id: t.id, name: t.name, html: join('t:', t.id, t.n) })),
      people: cfg.people || [],
      images: (cfg.images || []).map((im) => ({ id: im.id, name: im.name, code: im.code || imageCode(im.name), w: im.w, h: im.h, data: join('i:', im.id, im.n) })),
      globals: cfg.globals || [],
      defaultTemplateId: cfg.defaultTemplateId || null,
      local,
      hasCfg: !!s.cfg
    };
  }

  /* Prépare tous les éléments à synchroniser (sans les écrire). */
  function buildItems(state) {
    const items = {};
    const cfg = { v: 3, defaultTemplateId: state.defaultTemplateId || null, people: state.people || [], globals: state.globals || [], templates: [], images: [] };
    (state.templates || []).forEach((t) => {
      const parts = chunk('t:' + t.id + ':00', t.html || '');
      parts.forEach((p, k) => { items['t:' + t.id + ':' + k] = p; });
      cfg.templates.push({ id: t.id, name: t.name, n: parts.length });
    });
    (state.images || []).forEach((im) => {
      const parts = chunk('i:' + im.id + ':00', im.data || '');
      parts.forEach((p, k) => { items['i:' + im.id + ':' + k] = p; });
      cfg.images.push({ id: im.id, name: im.name, code: im.code || imageCode(im.name), w: im.w, h: im.h, n: parts.length });
    });
    items.cfg = cfg;
    return items;
  }

  function sizeOf(items) {
    return Object.entries(items).reduce((sum, [k, v]) => sum + bytes(k) + bytes(JSON.stringify(v)), 0);
  }

  /* Enregistre modèles, équipe et images dans le stockage synchronisé, en une seule écriture. */
  async function saveAll(state) {
    const items = buildItems(state);
    const total = sizeOf(items);
    if (total > SYNC_MAX - 1024) {
      throw new Error('Espace de synchronisation dépassé (' + Math.round(total / 1024) + ' Ko sur 100 Ko). Réduisez ou supprimez une image.');
    }
    const current = await get('sync', null);
    const changed = {};
    Object.entries(items).forEach(([k, v]) => { if (JSON.stringify(current[k]) !== JSON.stringify(v)) changed[k] = v; });
    const stale = Object.keys(current).filter((k) => !(k in items));
    if (Object.keys(changed).length) await set('sync', changed);
    if (stale.length) await remove('sync', stale);
    return total;
  }

  function usage(state) { return sizeOf(buildItems(state)); }

  async function saveLocal(local) { await set('local', { local }); }

  /* Reprend les signatures de la version 1 (stockage local) si besoin. */
  async function migrateV1() {
    const old = await get('local', ['signatures', 'settings']);
    if (!Array.isArray(old.signatures) || !old.signatures.length) return false;
    const state = await loadAll();
    if (state.hasCfg) return false;
    state.templates = old.signatures.map((s) => ({ id: s.id, name: s.name, html: s.html }));
    state.defaultTemplateId = (old.settings && old.settings.defaultId) || state.templates[0].id;
    await saveAll(state);
    await saveLocal(Object.assign({}, DEFAULT_LOCAL, { autoInsert: !!(old.settings && old.settings.autoInsert) }));
    await remove('local', ['signatures', 'settings']);
    return true;
  }

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Balises de personne disponibles dans les modèles. */
  const TAGS = [
    { key: 'prenom', label: 'Prénom' },
    { key: 'nom', label: 'Nom' },
    { key: 'fonction', label: 'Fonction' },
    { key: 'email', label: 'E-mail personnel' },
    { key: 'telephone', label: 'Téléphone personnel' },
    { key: 'initiales', label: 'Initiales (calculées)' }
  ];
  const norm = (k) => String(k).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  const TAG_RE = /\{\{\s*([^{}#^\/:]+?)\s*\}\}/g;
  const SECTION_RE = /\{\{\s*([#^])\s*([^{}]+?)\s*\}\}([\s\S]*?)\{\{\s*\/\s*\2\s*\}\}/g;
  const isPersonKey = (k) => TAGS.some((t) => t.key === norm(k));

  function usesPerson(html) {
    let found = false;
    String(html || '').replace(TAG_RE, (m, k) => { if (isPersonKey(k)) found = true; return m; });
    String(html || '').replace(SECTION_RE, (m, t, k) => { if (isPersonKey(k)) found = true; return m; });
    return found;
  }

  /* Valeur d'une balise : d'abord la personne, puis les infos communes. */
  function valueOf(key, person, globals) {
    const k = norm(key);
    const p = person || {};
    if (k === 'initiales') return p.code || initials([p.prenom, p.nom].filter(Boolean).join(' '));
    if (TAGS.some((t) => t.key === k)) return p[k] || '';
    const g = (globals || []).find((x) => norm(x.key) === k);
    return g ? g.value || '' : null;   // null = balise inconnue, laissée telle quelle
  }

  /* Remplit le modèle : blocs {{#cle}}…{{/cle}} (affiché si rempli), {{^cle}}…{{/cle}} (si vide), puis {{cle}}. */
  function fill(html, person, globals) {
    let out = String(html || '');
    for (let i = 0; i < 3; i++) {
      out = out.replace(SECTION_RE, (m, type, key, inner) => {
        const v = valueOf(key, person, globals);
        const has = v != null && String(v).trim() !== '';
        return (type === '#' ? has : !has) ? inner : '';
      });
    }
    return out.replace(TAG_RE, (m, k) => {
      const v = valueOf(k, person, globals);
      return v == null ? m : esc(v);
    });
  }

  /* Intègre les règles CSS simples (classes, balises, id) dans les attributs style, pour Outlook et Gmail.
     Les règles @media (mode sombre…) sont conservées dans un bloc <style>. */
  function inlineCss(html) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    const styles = Array.from(doc.querySelectorAll('style'));
    if (!styles.length || typeof CSSStyleSheet === 'undefined') return { html: String(html || ''), count: 0 };
    let count = 0;
    const kept = [];
    styles.forEach((st) => {
      const sheet = new CSSStyleSheet();
      try { sheet.replaceSync(st.textContent); } catch (e) { kept.push(st.textContent); return; }
      Array.from(sheet.cssRules).forEach((rule) => {
        if (rule.type !== 1) { kept.push(rule.cssText); return; }
        let targets;
        try { targets = doc.body.querySelectorAll(rule.selectorText); } catch (e) { kept.push(rule.cssText); return; }
        targets.forEach((el) => {
          const own = el.getAttribute('style') || '';
          const props = Array.from(rule.style).filter((p) => !new RegExp('(^|;)\\s*' + p + '\\s*:', 'i').test(own));
          if (!props.length) return;
          const add = props.map((p) => p + ':' + rule.style.getPropertyValue(p) + (rule.style.getPropertyPriority(p) ? ' !important' : '')).join(';');
          el.setAttribute('style', add + (own ? ';' + own : ''));
          count++;
        });
      });
      st.remove();
    });
    const rest = kept.join('\n').trim();
    return { html: (rest ? '<style>' + rest + '</style>' : '') + doc.body.innerHTML, count };
  }

  /* Conversion assistée : remplace le prénom, le nom, la fonction… d'une personne de l'équipe par les balises. */
  function autoTag(html, people) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    const text = doc.body.textContent || '';
    const escRe = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const person = (people || []).find((p) => p.prenom && new RegExp('(^|[^\\p{L}])' + escRe(p.prenom) + '(?![\\p{L}])', 'u').test(text));
    const done = [];
    if (!person) return { html: String(html || ''), person: null, done };
    const pairs = ['prenom', 'nom', 'fonction', 'email', 'telephone']
      .filter((k) => person[k] && person[k].trim().length > 1)
      .map((k) => [k, person[k].trim()])
      .sort((a, b) => b[1].length - a[1].length);
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
      let v = n.nodeValue;
      pairs.forEach(([k, val]) => {
        const re = new RegExp('(^|[^\\p{L}])' + escRe(val) + '(?![\\p{L}])', 'gu');
        if (re.test(v)) { v = v.replace(re, (m, pre) => pre + '{{' + k + '}}'); if (!done.includes(k)) done.push(k); }
      });
      n.nodeValue = v;
    });
    doc.querySelectorAll('a[href^="mailto:"]').forEach((a) => {
      if (person.email && a.getAttribute('href').toLowerCase() === 'mailto:' + person.email.toLowerCase()) a.setAttribute('href', 'mailto:{{email}}');
    });
    const head = Array.from(doc.head.querySelectorAll('style')).map((st) => st.outerHTML).join('');
    return { html: head + doc.body.innerHTML, person, done };
  }

  /* Adresses des images hébergées ailleurs (http/https). */
  function externalImages(html) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    return Array.from(new Set(Array.from(doc.querySelectorAll('img[src]')).map((i) => i.getAttribute('src')).filter((u) => /^https?:\/\//i.test(u))));
  }

  function imageCode(name) {
    return String(name || 'image').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'image';
  }

  /* Remplace les images de l'extension ({{image:code}} ou ext-img:ID) par leur contenu. */
  function resolveImages(html, images) {
    const list = images || [];
    return String(html || '')
      .replace(/\{\{\s*image\s*:\s*([^{}]+?)\s*\}\}/gi, (m, code) => {
        const im = list.find((x) => x.code === imageCode(code) || x.id === code.trim());
        return im ? im.data : m;
      })
      .replace(/(["'])ext-img:([\w-]+)\1/g, (m, q, id) => {
        const im = list.find((x) => x.id === id);
        return im ? q + im.data + q : m;
      });
  }

  /* Nettoie le HTML : garde la mise en forme, retire tout ce qui peut s'exécuter. */
  function sanitize(html) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    doc.querySelectorAll('script, iframe, object, embed, form, input, button, select, textarea, meta, base, link, title, noscript')
      .forEach((n) => n.remove());
    doc.querySelectorAll('*').forEach((el) => {
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const val = (attr.value || '').trim().toLowerCase();
        if (name.startsWith('on')) el.removeAttribute(attr.name);
        else if ((name === 'href' || name === 'src' || name === 'xlink:href') && val.startsWith('javascript:')) el.removeAttribute(attr.name);
        else if (name === 'contenteditable') el.removeAttribute(attr.name);
      }
    });
    const headStyles = Array.from(doc.head.querySelectorAll('style')).map((s) => s.outerHTML).join('');
    return (headStyles + doc.body.innerHTML).trim();
  }

  function warnings(html) {
    const out = [];
    if (/src\s*=\s*["']?\s*data:/i.test(html)) out.push("Une image a été collée directement dans la signature. Elle n'est pas optimisée : ajoutez-la plutôt dans « Images », puis insérez-la avec le bouton « Image ».");
    if (/src\s*=\s*["']?\s*(file:|[a-z]:\\)/i.test(html)) out.push("Une image pointe vers un fichier de ce poste (file:) : le destinataire ne la verra pas. Ajoutez-la dans « Images ».");
    if (/src\s*=\s*["']?\s*http:\/\//i.test(html)) out.push("Une image utilise http:// au lieu de https:// : elle risque d'être bloquée.");
    try { if (/<style[\s>]/i.test(html) && inlineCss(html).count > 0) out.push("Des couleurs ou styles sont définis dans un bloc <style> : Outlook et Gmail les ignorent souvent. Cliquez sur « Intégrer les styles » pour les recopier dans le HTML."); } catch (e) { /* ignoré */ }
    if (externalImages(html).length) out.push("Des images sont hébergées sur un autre site : cliquez sur « Intégrer les images » pour les enregistrer dans l'extension.");
    return out;
  }

  function initials(name) {
    return String(name || '?').trim().split(/[\s-]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
  }

  /* Personne correspondant à un raccourci //XX (raccourci, initiales ou prénom). */
  function personByCode(people, code) {
    const c = norm(code);
    if (!c) return null;
    const list = people || [];
    return list.find((p) => norm(p.code) === c) ||
      list.find((p) => !p.code && norm(initials([p.prenom, p.nom].filter(Boolean).join(' '))) === c) ||
      list.find((p) => norm(p.prenom) === c) || null;
  }

  root.SigOWA = { personByCode, TAGS, norm, valueOf, inlineCss, autoTag, externalImages, imageCode, uid, loadAll, saveAll, saveLocal, usage, migrateV1, fill, resolveImages, usesPerson, sanitize, warnings, initials, esc, SYNC_MAX, DEFAULT_LOCAL };
})(typeof self !== 'undefined' ? self : this);
