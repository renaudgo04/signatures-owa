/* Vérifie que les exemples du guide pour IA (extension/guide-ia.md) restent valides : npm test */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
globalThis.self = globalThis;
globalThis.chrome = {};
require('../extension/common.js');
const S = globalThis.SigOWA;

const md = fs.readFileSync(path.join(__dirname, '..', 'extension', 'guide-ia.md'), 'utf8');
const blocks = Array.from(md.matchAll(/```json\n([\s\S]*?)```/g)).map((m) => m[1]);

test('les blocs JSON du guide sont valides', () => {
  assert.ok(blocks.length >= 2);
  blocks.forEach((b) => assert.doesNotThrow(() => JSON.parse(b)));
});

test("l'exemple complet n'utilise que des balises connues", () => {
  const ex = JSON.parse(blocks[blocks.length - 1]);
  assert.equal(ex.defaultTemplateId, ex.templates[0].id);
  ex.people.forEach((p) => {
    ex.templates.forEach((t) => {
      const html = S.resolveImages(S.fill(t.html, p, ex.globals), [{ id: 'x', code: 'logo', data: 'data:image/png;base64,AA==' }]);
      assert.doesNotMatch(html, /\{\{/, 'balise non remplie dans « ' + t.name + ' » pour ' + p.prenom);
    });
  });
});
