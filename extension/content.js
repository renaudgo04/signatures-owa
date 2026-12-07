/*
 * Signatures OWA — script injecté dans Outlook Web App (*.mail.ovh.net)
 * Auteur : Renaud Godefroid
 * Ajoute le bouton « Choisir la signature » dans la barre de rédaction et insère la signature choisie.
 */
(function () {
  'use strict';
  if (window.__sigOwaLoaded) return;
  window.__sigOwaLoaded = true;

  const S = window.SigOWA;
  const EDITOR_SEL = [
    'div[contenteditable="true"][useinlinestyle]',
    'div[contenteditable="true"][aria-label="Corps du message"]',
    'div[contenteditable="true"][aria-label="Message body"]',
    'div[contenteditable="true"][aria-label="Berichttekst"]'
  ].join(', ');
  const QUOTE_SEL = '#appendonsend, #divRplyFwdMsg, [id$="divRplyFwdMsg"], div.BodyFragment, blockquote';
  const DISCARD_LABELS = ['Ignorer', 'Discard', 'Negeren', 'Verwerfen'];
  const SIG_ATTR = 'data-sigowa';

  let data = null;
  let lastEditor = null;
  let lastRange = null;
  let menu = null;
  let menuTemplateId = null;
  const seenEditors = new WeakSet();

  /* ---------- données ---------- */
  function refresh() { return S.loadAll().then((d) => { data = d; return d; }); }
  chrome.storage.onChanged.addListener(() => { refresh(); });

  function defaultTemplate() {
    if (!data || !data.templates.length) return null;
    return data.templates.find((t) => t.id === data.defaultTemplateId) || data.templates[0];
  }
  function currentPerson() {
    return data && (data.people.find((p) => p.id === data.local.personId) || null);
  }

  /* ---------- éditeur & curseur ---------- */
  function isVisible(el) {
    return !!(el && el.isConnected && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  }
  function visibleEditors() {
    return Array.from(document.querySelectorAll(EDITOR_SEL)).filter(isVisible);
  }
  function currentEditor(near) {
    const eds = visibleEditors();
    if (!eds.length) return null;
    if (lastEditor && eds.includes(lastEditor)) return lastEditor;
    if (near && eds.length > 1) {
      const y = near.getBoundingClientRect().bottom;
      return eds.slice().sort((a, b) => Math.abs(a.getBoundingClientRect().top - y) - Math.abs(b.getBoundingClientRect().top - y))[0];
    }
    return eds[0];
  }

  document.addEventListener('focusin', (e) => {
    const ed = e.target && e.target.closest && e.target.closest(EDITOR_SEL);
    if (ed) lastEditor = ed;
  }, true);

  document.addEventListener('selectionchange', () => {
    const sel = document.getSelection();
    if (!sel || !sel.rangeCount) return;
    const r = sel.getRangeAt(0);
    const node = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
    const ed = node && node.closest && node.closest(EDITOR_SEL);
    if (ed) { lastEditor = ed; lastRange = r.cloneRange(); }
  });

  /* Raccourci clavier dans le message : //AB puis Espace ou Entrée. */
  document.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'Tab') return;
    if (e.ctrlKey || e.altKey || e.metaKey || !data) return;
    const sel = document.getSelection();
    if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
    const r = sel.getRangeAt(0);
    const node = r.startContainer;
    if (node.nodeType !== 3) return;
    const editor = node.parentElement && node.parentElement.closest(EDITOR_SEL);
    if (!editor) return;
    const before = node.nodeValue.slice(0, r.startOffset);
    const m = before.match(/(^|[\s\u00a0])\/\/([A-Za-z0-9À-ÿ]{1,12})$/);
    if (!m) return;
    const person = S.personByCode(data.people, m[2]);
    const template = defaultTemplate();
    if (!person || !template) return;
    e.preventDefault();
    e.stopPropagation();
    const start = r.startOffset - m[2].length - 2;
    node.nodeValue = node.nodeValue.slice(0, start) + node.nodeValue.slice(r.startOffset);
    const block = topLevelChild(editor, node);
    const range = document.createRange();
    range.setStart(node, Math.min(start, node.nodeValue.length));
    range.collapse(true);
    lastEditor = editor;
    lastRange = range;
    const existing = existingSignature(editor);
    if (existing) existing.remove();
    insertSignature(editor, template, person);
    if (block && block.isConnected && block.textContent.trim() === '' && !block.querySelector('img')) block.remove();
    if (data.local.personId !== person.id) { data.local.personId = person.id; S.saveLocal(data.local); }
    toast('Signature insérée · ' + (person.prenom || m[2]));
  }, true);

  /* Début de la conversation citée (réponse / transfert), en enfant direct de l'éditeur. */
  function quoteBoundary(editor) {
    const q = editor.querySelector(QUOTE_SEL);
    if (!q) return null;
    let top = q;
    while (top.parentElement && top.parentElement !== editor) top = top.parentElement;
    if (top.parentElement !== editor) return null;
    const prev = top.previousElementSibling;
    if (prev && prev.tagName === 'HR') top = prev;
    return top;
  }
  function beforeBoundary(node, boundary) {
    return !boundary || !!(node.compareDocumentPosition(boundary) & Node.DOCUMENT_POSITION_FOLLOWING);
  }
  function existingSignature(editor) {
    const boundary = quoteBoundary(editor);
    return Array.from(editor.querySelectorAll('[' + SIG_ATTR + '], #Signature')).find((n) => beforeBoundary(n, boundary)) || null;
  }
  function topLevelChild(editor, node) {
    let n = node && node.nodeType === 1 ? node : node && node.parentElement;
    while (n && n.parentElement !== editor) n = n.parentElement;
    return n && n.parentElement === editor ? n : null;
  }
  function emptyLine() {
    const p = document.createElement('p');
    p.innerHTML = '<br>';
    return p;
  }
  function notifyChange(editor) {
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    editor.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'Shift' }));
    editor.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function buildHtml(template, person) {
    return S.sanitize(S.resolveImages(S.fill(template.html, person, data.globals), data.images));
  }

  function insertSignature(editor, template, person) {
    if (!editor || !template) return false;
    const html = buildHtml(template, person);
    const tag = template.id + (person ? ':' + person.id : '');
    const existing = existingSignature(editor);
    if (existing) {
      existing.innerHTML = html;
      existing.setAttribute(SIG_ATTR, tag);
      existing.id = 'Signature';
      notifyChange(editor);
      return true;
    }
    const wrap = document.createElement('div');
    wrap.id = 'Signature';
    wrap.setAttribute(SIG_ATTR, tag);
    wrap.innerHTML = html;

    const boundary = quoteBoundary(editor);
    let anchor = null;
    if (lastRange && editor.contains(lastRange.startContainer)) {
      const block = topLevelChild(editor, lastRange.startContainer);
      if (block && beforeBoundary(block, boundary)) anchor = block;
    }
    if (anchor) anchor.after(wrap);
    else if (boundary) { editor.insertBefore(wrap, boundary); editor.insertBefore(emptyLine(), boundary); }
    else {
      if (!editor.lastElementChild || editor.textContent.trim() !== '') editor.appendChild(emptyLine());
      editor.appendChild(wrap);
    }
    notifyChange(editor);
    return true;
  }

  function removeSignature(editor) {
    const existing = editor && existingSignature(editor);
    if (!existing) return false;
    existing.remove();
    notifyChange(editor);
    return true;
  }

  function choose(templateId, personId, near) {
    const template = data.templates.find((t) => t.id === templateId) || defaultTemplate();
    const person = data.people.find((p) => p.id === personId) || null;
    const editor = currentEditor(near);
    if (!template) { toast('Aucune signature configurée.'); return false; }
    if (!editor) { toast("Ouvrez d'abord un message en rédaction."); return false; }
    insertSignature(editor, template, person);
    if (person && data.local.personId !== person.id) {
      data.local.personId = person.id;
      S.saveLocal(data.local);
    }
    toast('Signature insérée' + (person ? ' · ' + person.prenom : ''));
    return true;
  }

  function insertDefault(near) {
    const t = defaultTemplate();
    if (!t) { toast('Aucune signature configurée.'); return false; }
    const person = S.usesPerson(t.html) ? (currentPerson() || data.people[0]) : null;
    return choose(t.id, person && person.id, near);
  }

  /* ---------- confirmation ---------- */
  let toastTimer = null;
  function toast(text) {
    let t = document.getElementById('sigowa-toast');
    if (!t) { t = document.createElement('div'); t.id = 'sigowa-toast'; document.body.appendChild(t); }
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ---------- menu « Choisir la signature » ---------- */
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function keepCaret(node) { node.addEventListener('mousedown', (e) => e.preventDefault()); return node; }

  function closeMenu() {
    if (menu) { menu.remove(); menu = null; }
    document.removeEventListener('mousedown', outside, true);
    document.removeEventListener('keydown', onKey, true);
  }
  function outside(e) {
    if (menu && !menu.contains(e.target) && !(e.target.closest && e.target.closest('.sigowa-btn'))) closeMenu();
  }
  function onKey(e) { if (e.key === 'Escape') closeMenu(); }

  function renderMenu(btn) {
    menu.innerHTML = '';
    menu.appendChild(el('div', 'sigowa-menu-title', 'Choisir la signature'));

    if (!data.templates.length) {
      menu.appendChild(el('div', 'sigowa-empty', 'Aucune signature configurée.'));
    } else {
      if (!menuTemplateId || !data.templates.find((t) => t.id === menuTemplateId)) menuTemplateId = defaultTemplate().id;
      const tpl = data.templates.find((t) => t.id === menuTemplateId);

      if (data.templates.length > 1) {
        const chips = el('div', 'sigowa-chips');
        data.templates.forEach((t) => {
          const c = keepCaret(el('button', 'sigowa-chip' + (t.id === tpl.id ? ' on' : ''), t.name || 'Sans nom'));
          c.type = 'button';
          c.addEventListener('click', () => { menuTemplateId = t.id; renderMenu(btn); });
          chips.appendChild(c);
        });
        menu.appendChild(chips);
      }

      if (S.usesPerson(tpl.html)) {
        if (!data.people.length) {
          menu.appendChild(el('div', 'sigowa-empty', "Ajoutez les prénoms de l'équipe dans « Gérer les signatures »."));
        }
        const mine = data.local.personId;
        const people = data.people.slice().sort((a, b) => (b.id === mine) - (a.id === mine));
        people.forEach((p) => {
          const item = keepCaret(el('button', 'sigowa-item'));
          item.type = 'button';
          item.setAttribute('role', 'menuitem');
          const av = el('span', 'sigowa-avatar', S.initials(p.prenom));
          const txt = el('span', 'sigowa-txt');
          txt.appendChild(el('span', 'sigowa-name', p.prenom || 'Sans prénom'));
          if (p.fonction) txt.appendChild(el('span', 'sigowa-sub', p.fonction));
          item.append(av, txt);
          if (p.id === mine) item.appendChild(el('span', 'sigowa-badge', 'dernier utilisé'));
          item.addEventListener('click', () => { choose(tpl.id, p.id, btn); closeMenu(); });
          menu.appendChild(item);
        });
      } else {
        const item = keepCaret(el('button', 'sigowa-item'));
        item.type = 'button';
        item.append(el('span', 'sigowa-avatar', '✎'), el('span', 'sigowa-name', 'Insérer « ' + (tpl.name || 'Sans nom') + ' »'));
        item.addEventListener('click', () => { choose(tpl.id, null, btn); closeMenu(); });
        menu.appendChild(item);
      }
    }

    menu.appendChild(el('div', 'sigowa-sep'));
    const none = keepCaret(el('button', 'sigowa-item sigowa-secondary', 'Sans signature (retirer)'));
    none.type = 'button';
    none.addEventListener('click', () => {
      toast(removeSignature(currentEditor(btn)) ? 'Signature retirée' : 'Aucune signature à retirer');
      closeMenu();
    });
    const manage = el('button', 'sigowa-item sigowa-secondary', 'Gérer les signatures…');
    manage.type = 'button';
    manage.addEventListener('click', () => { chrome.runtime.sendMessage({ type: 'open-options' }); closeMenu(); });
    menu.append(none, manage);
  }

  function openMenu(btn) {
    if (menu) { closeMenu(); return; }
    menu = el('div', 'sigowa-menu');
    menu.setAttribute('role', 'menu');
    document.body.appendChild(menu);
    refresh().then(() => {
      if (!menu) return;
      renderMenu(btn);
      const r = btn.getBoundingClientRect();
      menu.style.left = Math.max(8, Math.min(r.left, window.innerWidth - menu.offsetWidth - 8)) + 'px';
      const below = r.bottom + 6;
      menu.style.top = (below + menu.offsetHeight > window.innerHeight - 8 ? Math.max(8, r.top - menu.offsetHeight - 6) : below) + 'px';
    });
    document.addEventListener('mousedown', outside, true);
    document.addEventListener('keydown', onKey, true);
  }

  /* ---------- bouton dans la barre de rédaction ---------- */
  function makeButton(floating) {
    const btn = el('button', 'sigowa-btn' + (floating ? ' sigowa-floating' : ''));
    btn.type = 'button';
    btn.title = 'Choisir la signature (Alt + Maj + S : insérer directement)';
    btn.setAttribute('aria-label', 'Choisir la signature');
    btn.setAttribute('aria-haspopup', 'menu');
    btn.innerHTML = '<span class="sigowa-ico" aria-hidden="true">✎</span><span class="sigowa-label">Choisir la signature</span><span class="sigowa-caret" aria-hidden="true">▾</span>';
    keepCaret(btn);
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openMenu(btn); });
    return btn;
  }

  function label(b) { return (b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || '').trim(); }

  function findSendButton(toolbar) {
    return toolbar.querySelector('button .ms-Icon--mailSend')?.closest('button') ||
      Array.from(toolbar.querySelectorAll('button')).find((b) => /^(Envoyer|Send|Verzenden|Senden)$/i.test(label(b)));
  }

  function injectButtons() {
    let placed = false;
    document.querySelectorAll('[role="toolbar"]').forEach((toolbar) => {
      const send = findSendButton(toolbar);
      if (!send || !isVisible(send)) return;
      placed = true;
      const existing = toolbar.querySelector('.sigowa-btn');
      if (existing) { alignTo(existing); return; }
      const buttons = Array.from(toolbar.querySelectorAll('button')).filter(isVisible);
      const ref = buttons.find((b) => DISCARD_LABELS.includes(label(b))) || send;
      let holder = ref.closest('[role="presentation"]');
      if (!holder || !toolbar.contains(holder)) holder = ref;
      const btn = makeButton(false);
      btn.__ref = ref;
      if (holder !== ref) {
        const box = holder.cloneNode(false);
        box.removeAttribute('style');
        box.style.display = 'inline';
        box.classList.add('sigowa-holder');
        box.appendChild(btn);
        holder.after(box);
      } else {
        ref.after(btn);
      }
      alignTo(btn);
    });

    // Secours : aucune barre reconnue mais un message en rédaction → bouton au-dessus du message
    document.querySelectorAll('.sigowa-floating').forEach((b) => {
      if (placed || !isVisible(b.__editor)) { if (b.__editor) b.__editor.__sigowaFloat = null; b.remove(); }
    });
    if (!placed) {
      visibleEditors().forEach((ed) => {
        if (!ed.__sigowaFloat) {
          const b = makeButton(true);
          b.__editor = ed;
          ed.__sigowaFloat = b;
          document.body.appendChild(b);
        }
        positionFloat(ed);
      });
    }
  }
  /* Aligne le bouton sur « Ignorer » : même hauteur (au plus 32 px) et même centre vertical,
     quelle que soit la mise en page de la barre (certaines versions d'OWA décalent ou coupent le bouton). */
  function alignTo(btn) {
    const ref = btn.__ref;
    if (!ref || !ref.isConnected || !isVisible(ref)) return;
    const r = ref.getBoundingClientRect();
    if (!r.height) return;
    const h = Math.max(24, Math.min(32, Math.round(r.height - 4)));
    if (btn.style.height !== h + 'px') {
      btn.style.setProperty('height', h + 'px', 'important');
      btn.style.setProperty('border-radius', Math.round(h / 2) + 'px', 'important');
    }
    const box = btn.parentElement && btn.parentElement.classList.contains('sigowa-holder') ? btn.parentElement : btn;
    const cur = parseFloat(box.style.top) || 0;
    const b = btn.getBoundingClientRect();
    const diff = Math.round((r.top + r.height / 2) - (b.top + b.height / 2));
    if (Math.abs(diff) >= 1) {
      box.style.setProperty('position', 'relative', 'important');
      box.style.setProperty('top', (cur + diff) + 'px', 'important');
    }
  }

  function positionFloat(ed) {
    const b = ed.__sigowaFloat;
    const r = ed.getBoundingClientRect();
    b.style.top = Math.max(4, r.top - 38) + 'px';
    b.style.left = Math.max(4, r.right - b.offsetWidth - 8) + 'px';
  }

  /* ---------- insertion automatique (option du poste) ---------- */
  function autoInsert() {
    if (!data || !data.local.autoInsert) return;
    visibleEditors().forEach((ed) => {
      if (seenEditors.has(ed)) return;
      seenEditors.add(ed);
      setTimeout(() => {
        const ex = existingSignature(ed);
        if (ex && ex.getAttribute(SIG_ATTR)) return;
        const prevEditor = lastEditor;
        const prevRange = lastRange;
        lastEditor = ed;
        lastRange = null;
        insertDefault();
        lastEditor = prevEditor || ed;
        lastRange = prevRange;
      }, 700);
    });
  }

  let scheduled = false;
  function tick() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      if (!data) return;
      injectButtons();
      autoInsert();
    });
  }
  new MutationObserver(tick).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('resize', tick);
  refresh().then(tick);

  /* ---------- popup et raccourci clavier ---------- */
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg) return;
    refresh().then(() => {
      if (msg.type === 'insert') sendResponse({ ok: choose(msg.templateId, msg.personId) });
      else if (msg.type === 'insert-default') sendResponse({ ok: insertDefault() });
      else if (msg.type === 'remove') sendResponse({ ok: removeSignature(currentEditor()) });
      else sendResponse({ ok: true, editor: !!currentEditor() });
    });
    return true;
  });
})();
