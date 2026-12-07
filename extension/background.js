/* Signatures OWA — service worker (Renaud Godefroid) */
'use strict';
importScripts('common.js');

const STARTER = {
  id: 'modele',
  name: 'Signature d’équipe',
  html:
    '<p style="margin:0 0 10px 0;">Bien à vous,</p>' +
    '<p style="margin:0 0 10px 0;"><b>{{prenom}}</b>, <i>{{fonction}}</i></p>' +
    '<table cellpadding="0" cellspacing="0" border="0" style="font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#4a4f54;border-top:3px solid #2bb5b0;">' +
    '<tr><td style="padding-top:8px;">Tél. <b>000 00 00 00</b> · adresse@exemple.be</td></tr></table>'
};

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'update') { await SigOWA.migrateV1(); return; }
  if (details.reason !== 'install') return;
  // La synchronisation peut mettre quelques secondes à rapatrier les signatures d'un autre poste.
  setTimeout(async () => {
    if (await SigOWA.migrateV1()) return chrome.runtime.openOptionsPage();
    const state = await SigOWA.loadAll();
    if (!state.hasCfg) {
      state.templates = [STARTER];
      state.defaultTemplateId = STARTER.id;
      state.people = [{ id: 'p1', prenom: 'Prénom', fonction: 'Fonction' }];
      await SigOWA.saveAll(state);
    }
    chrome.runtime.openOptionsPage();
  }, 4000);
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'open-options') chrome.runtime.openOptionsPage();
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== 'insert-default') return;
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    if (tab) chrome.tabs.sendMessage(tab.id, { type: 'insert-default' }, () => void chrome.runtime.lastError);
  });
});
