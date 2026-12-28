const $ = (s) => document.querySelector(s);
// Étapes du travail d'Aura, si la personne les a demandées dans ses réglages : seulement ce que le serveur annonce vraiment. Une étape non annoncée reste « pas utilisée ».
const ETAPES = [['routing', 'Compréhension'], ['searching', 'Recherche'], ['thinking', 'Analyse'], ['writing', 'Rédaction']];
let vues = new Set();
export function etape(quoi, sources = 0) {
  const z = $('#etapes'); if (!z) return;
  if (quoi === null || quoi === 'debut') { vues = new Set(); z.hidden = true; z.innerHTML = ''; return; }
  const fin = quoi === 'fin', arret = quoi === 'arret'; if (!fin && !arret) { if (!ETAPES.some(([k]) => k === quoi)) return; vues.add(quoi); } else if (!vues.size) return;
  z.hidden = false;
  z.innerHTML = ETAPES.map(([k, n]) => { const e = !fin && !arret && k === quoi ? 'cours' : vues.has(k) ? 'fait' : 'non'; return `<li data-e="${e}">${n}<span class="sr-only">${{ cours: ', en cours', fait: ', fait', non: fin || arret ? ', pas utilisée' : ', pas commencée' }[e]}</span></li>`; }).join('')
    + `<li data-e="${fin ? 'fait' : 'non'}">${arret ? 'Interrompu' : `Résultat${fin && sources ? `, ${sources} source${sources > 1 ? 's' : ''}` : ''}`}</li>`;
}
