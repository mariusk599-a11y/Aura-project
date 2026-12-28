// Aperçu de l'Atelier des formats : la vraie page d'Aura, dans un cadre de la console, avec des données d'exemple.
// Aucune connexion, aucune question envoyée, rien d'enregistré. Le cadre n'obéit qu'à la console de ce même site.
import { LocalBackend } from './backend.js';

export const enCadre = (() => { try { return window.parent !== window && new URLSearchParams(location.search).has('cadre') && /^\/admin/.test(window.parent.location.pathname); } catch { return false; } })();
const le = '2026-01-01T09:00:00.000Z', msg = (id, role, content) => ({ id, conversation_id: 'ex1', role, content, sources: [] });
export function exemple() {
  const b = new LocalBackend(); b.save = () => {};
  b.s = { ...b.s, profile: { display_name: null }, documents: [], versions: [], memories: [], reminders: [], projects: [{ id: 'p1', name: 'Ma boutique', updated_at: le }, { id: 'p2', name: 'Formation', updated_at: le }],
    conversations: [['ex1', 'Devis pour un atelier'], ['ex2', 'Plan de formation'], ['ex3', 'Lettre au bailleur']].map(([id, title]) => ({ id, title, project_id: null, updated_at: le })),
    messages: [msg('m1', 'user', 'Prépare un devis pour l’installation électrique'), msg('m2', 'assistant', 'Voici un exemple de devis.\n\n| Travail | Prix |\n|---|---|\n| Installation | 85 000 F |\n| Câbles et prises | 42 500 F |\n| **Total** | **127 500 F** |\n\nDites-moi ce qu’il faut changer.'), msg('m3', 'user', 'Quel délai prévoir ?'), msg('m4', 'assistant', 'Comptez **deux jours** de travail pour cette liste, puis une demi-journée de contrôle avant la mise en service.')] };
  return b;
}
export function suivreConsole({ montrer, ouvrir }) {
  addEventListener('message', (e) => { if (e.origin === location.origin && e.source === window.parent && e.data?.type === 'aura-cadre') { montrer(e.data.valeur, e.data.theme); ouvrir(e.data.vue); } });
  window.parent.postMessage({ type: 'aura-cadre-pret' }, location.origin);
}
