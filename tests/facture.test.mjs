// Devis et factures : calculs exacts, montants bien lus, texte de la personne sans effet sur la mise en forme.
import assert from 'node:assert/strict';
import { argent, calculer, nombre, rediger, texteSimple } from '../web/src/facture.js';
import { versDocx, versPdf } from '../web/src/creer/documents.js';
let n = 0; const t = async (nom, f) => { await f(); n++; console.log(`  ✓ ${nom}`); };
await t('nombres écrits à la française', () => {
  assert.equal(nombre('1 500', true), 1500); assert.equal(nombre('1.500', true), 1500); assert.equal(nombre('1.250.000', true), 1250000); assert.equal(nombre('12,50', true), 12.5); assert.equal(nombre('1.5'), 1.5);
  for (const x of ['', 'abc', '-5', '1e9', '5 kg']) assert.ok(Number.isNaN(nombre(x, true)), x);
});
await t('devis en FCFA avec remise, taxe et acompte', () => {
  const c = calculer({ lignes: [{ d: 'Carrelage', q: 25, p: 7500 }, { d: 'Pose', q: 1, p: 62500 }], devise: 'FCFA', remise: 10, taxe: 18, acompte: 50 });
  assert.deepEqual([c.sous, c.montantRemise, c.ht, c.montantTaxe, c.total, c.montantAcompte, c.reste], [250000, 25000, 225000, 40500, 265500, 132750, 132750]);
});
await t('centimes justes, les totaux se recoupent toujours', () => {
  assert.equal(calculer({ lignes: [{ q: 1, p: 1.005 }], devise: '€' }).total, 1.01); assert.equal(calculer({ lignes: [{ q: 3, p: 0.1 }], devise: '€' }).total, 0.3);
  for (let i = 1; i < 3000; i++) { const c = calculer({ lignes: [{ q: i % 7 + 0.5, p: i * 0.37 }, { q: 2, p: i }], devise: i % 2 ? '€' : 'FCFA', remise: i % 30, taxe: 18, acompte: i % 100 }), e = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${i}`);
    e(c.lignes.reduce((s, l) => s + l.total, 0), c.sous); e(c.sous - c.montantRemise, c.ht); e(c.ht + c.montantTaxe, c.total); e(c.montantAcompte + c.reste, c.total); }
});
await t('montants affichés', () => { assert.equal(argent(1250000, 'FCFA'), '1 250 000 FCFA'); assert.equal(argent(1234.5, '€'), '1 234,50 €'); assert.equal(argent(0, 'FCFA'), '0 FCFA'); });
const f = { type: 'devis', numero: 'DEV-2026-0001', date: '24/12/2026', validite: 30, devise: 'FCFA', vendeur: { nom: 'Koné | <b>BTP</b>', tel: '07 00 00 00 00' }, client: { nom: '# Awa\n| x |' }, lignes: [{ d: 'Porte *bois* | fer', q: 2, p: 45000 }], remise: 0, taxe: 0, acompte: 0, note: '' };
await t('un texte piégé ne casse ni le tableau ni la page', () => { const md = rediger(f); assert.match(md, /\| Porte bois fer \| 2 \| 45 000 \| 90 000 \|/); assert.ok(!/[<>]/.test(md)); assert.match(md, /Client :\*\* Awa x/); });
await t('« Non compris » : écrit seulement s’il est rempli, sans casser la page', () => { assert.ok(!/Non compris/.test(rediger(f))); assert.match(rediger({ ...f, exclu: 'transport | <b>peinture</b>' }), /\*\*Non compris :\*\* transport b peinture/); });
await t('PDF et Word fabriqués', async () => { const md = rediger(f); assert.equal(Buffer.from(versPdf(md)).toString('latin1', 0, 5), '%PDF-'); assert.equal(Buffer.from(await versDocx(md).arrayBuffer()).toString('latin1', 0, 2), 'PK'); });
await t('texte à partager : lisible, sans code de mise en forme', () => { const s = texteSimple('# Titre\n\nLe **total** est juste [1].\n\n| A | B |\n|---|---|\n| 1 | 2 |'); assert.equal(s, '*Titre*\n\nLe *total* est juste.\n\n- A · B\n- 1 · 2'); });
console.log(`${n} réussis, 0 en échec.`);
