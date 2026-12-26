// Notifications quand Aura est fermée : l'appareil s'abonne après un appui, et se désabonne de la même façon.
const possible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const abonnement = async () => { if (!possible()) return null; const r = await navigator.serviceWorker.getRegistration('/').catch(() => null); return await r?.pushManager.getSubscription().catch(() => null) ?? null; };
const octets = (b) => Uint8Array.from(atob(b.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
/** 'impossible' | 'refuse' | 'non' | 'oui' */
export async function etatNotifications() { return !possible() ? 'impossible' : Notification.permission === 'denied' ? 'refuse' : await abonnement() && localStorage.getItem('aura-push') ? 'oui' : 'non'; }
export const poussees = () => Boolean(localStorage.getItem('aura-push'));
export async function activerNotifications(backend) {
  if (!possible()) throw new Error('Ce navigateur ne permet pas les notifications.');
  if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications refusées. Vous pouvez les autoriser dans les réglages du navigateur.');
  const cle = await backend.clePush(); if (!cle) throw new Error('Les notifications ne sont pas encore prêtes. Réessayez plus tard.');
  await navigator.serviceWorker.register('/sw.js', { scope: '/' }); const r = await navigator.serviceWorker.ready;
  const s = await r.pushManager.getSubscription() ?? await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets(cle) }).catch(() => { throw new Error('Ce navigateur n’a pas pu activer les notifications.'); });
  try { await backend.poserAppareil(s.endpoint); } catch { await s.unsubscribe().catch(() => {}); throw new Error('Appareil non enregistré : réessayez.'); }
  localStorage.setItem('aura-push', '1');
}
export async function couperNotifications(backend) {
  const s = await abonnement(); localStorage.removeItem('aura-push'); if (!s) return;
  await backend.retirerAppareil(s.endpoint).catch(() => {}); await s.unsubscribe().catch(() => {});
}
