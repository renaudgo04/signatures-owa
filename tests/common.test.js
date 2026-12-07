/* Tests des fonctions pures de extension/common.js : npm test */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

globalThis.self = globalThis;
globalThis.chrome = {};
require('../extension/common.js');
const S = globalThis.SigOWA;

const camille = { prenom: 'Camille', nom: 'Martin', fonction: 'Chargée de clientèle', code: 'CM' };
const globals = [{ key: 'email_general', value: 'contact@entreprise.example' }];

test('remplit les balises de personne et les infos communes', () => {
  assert.equal(S.fill('{{prenom}} · {{ Fonction }} · {{email_general}}', camille, globals), 'Camille · Chargée de clientèle · contact@entreprise.example');
});

test('accepte les accents et la casse dans les balises', () => {
  assert.equal(S.fill('{{Prénom}}', camille), 'Camille');
});

test('échappe le HTML des valeurs', () => {
  assert.equal(S.fill('{{prenom}}', { prenom: '<b>x</b>' }), '&lt;b&gt;x&lt;/b&gt;');
});

test('laisse intactes les balises inconnues', () => {
  assert.equal(S.fill('{{inconnue}}', camille), '{{inconnue}}');
});

test('blocs conditionnels', () => {
  const tpl = '{{#telephone}}Tél. {{telephone}}{{/telephone}}{{^telephone}}sans tél{{/telephone}}';
  assert.equal(S.fill(tpl, camille), 'sans tél');
  assert.equal(S.fill(tpl, { ...camille, telephone: '0400' }), 'Tél. 0400');
});

test('initiales : raccourci en priorité, sinon calculées', () => {
  assert.equal(S.fill('{{initiales}}', camille), 'CM');
  assert.equal(S.fill('{{initiales}}', { prenom: 'Jean', nom: 'Dupont' }), 'JD');
});

test('détecte les modèles qui dépendent de la personne', () => {
  assert.equal(S.usesPerson('<b>{{prenom}}</b>'), true);
  assert.equal(S.usesPerson('{{#email}}x{{/email}}'), true);
  assert.equal(S.usesPerson('{{image:logo}} {{email_general}}'), false);
});

test('retrouve une personne par raccourci, initiales ou prénom', () => {
  const team = [camille, { prenom: 'Julie', nom: 'Lambert' }];
  assert.equal(S.personByCode(team, 'cm'), camille);
  assert.equal(S.personByCode(team, 'JL').prenom, 'Julie');
  assert.equal(S.personByCode(team, 'julie').prenom, 'Julie');
  assert.equal(S.personByCode(team, 'zz'), null);
});

test('remplace les images de l’extension', () => {
  const images = [{ id: 'i1', code: 'logo', data: 'data:image/png;base64,AAA' }];
  assert.equal(S.resolveImages('<img src="{{image:Logo}}">', images), '<img src="data:image/png;base64,AAA">');
  assert.equal(S.resolveImages('<img src="ext-img:i1">', images), '<img src="data:image/png;base64,AAA">');
});

test('code d’image lisible', () => {
  assert.equal(S.imageCode('Bannière Été 2026.PNG'), 'banniere-ete-2026');
});
