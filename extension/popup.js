/* Signatures OWA — popup (Renaud Godefroid) */
'use strict';

const statusEl = document.getElementById('status');
function say(text, ok) { statusEl.textContent = text; statusEl.className = 'status ' + (ok ? 'ok' : 'err'); }

function send(msg) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    if (!tab) return say('Aucun onglet actif.', false);
    chrome.tabs.sendMessage(tab.id, msg, (res) => {
      if (chrome.runtime.lastError || !res) return say('Ouvrez le webmail (…mail.ovh.net) dans cet onglet, avec un message en rédaction.', false);
      if (!res.ok) return say(msg.type === 'remove' ? 'Aucune signature à retirer.' : "Ouvrez d'abord un message en rédaction.", false);
      say(msg.type === 'remove' ? 'Signature retirée.' : 'Signature insérée.', true);
      if (msg.type !== 'remove') setTimeout(() => window.close(), 700);
    });
  });
}

SigOWA.loadAll().then((d) => {
  const list = document.getElementById('list');
  const tpl = d.templates.find((t) => t.id === d.defaultTemplateId) || d.templates[0];
  if (!tpl) { list.innerHTML = '<p class="empty">Aucun modèle. Cliquez sur « Gérer les signatures ».</p>'; return; }
  const add = (label, sub, badge, msg) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pitem';
    const av = document.createElement('span'); av.className = 'avatar'; av.textContent = SigOWA.initials(label);
    const txt = document.createElement('span'); txt.className = 'ptxt';
    const n = document.createElement('b'); n.textContent = label; txt.appendChild(n);
    if (sub) { const s = document.createElement('small'); s.textContent = sub; txt.appendChild(s); }
    b.append(av, txt);
    if (badge) { const bd = document.createElement('span'); bd.className = 'badge'; bd.textContent = badge; b.appendChild(bd); }
    b.addEventListener('click', () => send(msg));
    list.appendChild(b);
  };
  document.getElementById('tplName').textContent = tpl.name;
  if (SigOWA.usesPerson(tpl.html) && d.people.length) {
    const mine = d.local.personId;
    d.people.slice().sort((a, b) => (b.id === mine) - (a.id === mine))
      .forEach((p) => add(p.prenom || 'Sans prénom', p.fonction, p.id === mine ? 'dernier utilisé' : '', { type: 'insert', templateId: tpl.id, personId: p.id }));
  } else {
    d.templates.forEach((t) => add(t.name || 'Sans nom', '', t.id === d.defaultTemplateId ? 'par défaut' : '', { type: 'insert', templateId: t.id }));
  }
});

document.getElementById('manage').addEventListener('click', () => chrome.runtime.openOptionsPage());
document.getElementById('remove').addEventListener('click', () => send({ type: 'remove' }));
