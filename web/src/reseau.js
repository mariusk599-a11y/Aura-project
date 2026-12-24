// Adresses IP, appareils et réseaux : fonctions communes au serveur, à la console et au script de préparation.

/** Adresse IP → texte hexadécimal de longueur fixe (8 ou 32 caractères), comparable directement ; '' si invalide. */
export function hexa(ip) {
  const s = String(ip ?? '').trim().toLowerCase().replace(/\/\d+$/, '');
  const v4 = (x) => { const p = x.split('.'); return p.length === 4 && p.every((n) => /^\d{1,3}$/.test(n) && +n < 256) ? p.map((n) => (+n).toString(16).padStart(2, '0')).join('') : ''; };
  if (!s.includes(':')) return v4(s);
  if (/^::ffff:\d+\./.test(s)) return v4(s.slice(7));
  const cotes = s.split('::'); if (cotes.length > 2) return '';
  const [g, d] = cotes.map((c) => (c ? c.split(':') : [])), manque = 8 - g.length - (d?.length ?? 0);
  if (d ? manque < 1 : manque !== 0) return '';
  const tout = [...g, ...Array(d ? manque : 0).fill('0'), ...(d ?? [])];
  return tout.every((x) => /^[0-9a-f]{1,4}$/.test(x)) ? tout.map((x) => x.padStart(4, '0')).join('') : '';
}
/** L'inverse, pour l'enregistrement en base. */
export const adresse = (h) => (h.length === 8 ? h.match(/../g).map((x) => parseInt(x, 16)).join('.') : h.match(/.{4}/g).join(':'));
/** Nom du morceau qui contient l'adresse : deux caractères en IPv4, quatre en IPv6. */
export const morceau = (h) => h.slice(0, h.length === 8 ? 2 : 4);

/** Plage qui contient l'adresse, par dichotomie dans un morceau trié. */
export function trouver(lignes, h) {
  let a = 0, b = lignes.length - 1;
  while (a <= b) {
    const m = (a + b) >> 1, [debut, fin, asn, pays, nom] = lignes[m].split('\t');
    if (h < debut) b = m - 1; else if (h > fin) a = m + 1; else return { debut, fin, asn: Number(asn), pays: pays || null, nom: nom || null };
  }
  return null;
}

// Les réseaux où l'on trouve des serveurs, pas des abonnés : un particulier qui en sort passe presque toujours par un VPN ou un relais.
const VPN = /\b(M247|DATACAMP|CDN77|TEFINCOM|NORDVPN|SURFSHARK|PROTON|MULLVAD|EXPRESSVPN|CYBERGHOST|VPN\w*|PACKETHUB|CLOUVIDER|TZULO|31173|QUADRANET|PRIVATE.?RELAY|TOR.?EXIT)\b/i;
const SERVEUR = /(HOSTING|HOSTER|DATA.?CENT(ER|RE)|\bVPS\b|\bCLOUD|SERVER|\bCOLO|DIGITALOCEAN|HETZNER|\bOVH|LINODE|VULTR|CHOOPA|CONSTANT COMPANY|LEASEWEB|CONTABO|AMAZON|\bAWS\b|MICROSOFT-CORP|GOOGLE-CLOUD|\bGOOGLE\b|ORACLE-BMC|ALIBABA|TENCENT|AKAMAI|FASTLY|SCALEWAY|IONOS|HOSTWINDS|NAMECHEAP|PSYCHZ|VOXILITY|FLY.?IO|RACKSPACE)/i;
/** « vpn » (fournisseur connu), « serveur » (centre de données) ou « abonne » (opérateur ordinaire). */
export const natureReseau = (nom) => (!nom ? null : VPN.test(nom) ? 'vpn' : SERVEUR.test(nom) ? 'serveur' : 'abonne');

/** Appareil et navigateur annoncés par le navigateur lui-même (Chrome cache volontairement le modèle exact du téléphone). */
export function appareil(ua) {
  const s = String(ua ?? '');
  if (!s) return { type: 'inconnu', nom: 'Appareil inconnu', navigateur: '' };
  if (!/^Mozilla\//.test(s) || /Headless/i.test(s)) return { type: 'robot', nom: 'Programme automatique', navigateur: s.split(/[ /]/)[0].slice(0, 20) };
  const v = (r) => (r.exec(s)?.[1] ?? '').split('.')[0];
  const navigateur = /SamsungBrowser/.test(s) ? `Samsung Internet ${v(/SamsungBrowser\/([\d.]+)/)}` : /EdgA?\//.test(s) ? `Edge ${v(/EdgA?\/([\d.]+)/)}` : /OPR\//.test(s) ? `Opera ${v(/OPR\/([\d.]+)/)}` : /Firefox\/|FxiOS/.test(s) ? `Firefox ${v(/(?:Firefox|FxiOS)\/([\d.]+)/)}` : /CriOS|Chrome\//.test(s) ? `Chrome ${v(/(?:CriOS|Chrome)\/([\d.]+)/)}` : /Safari/.test(s) ? `Safari ${v(/Version\/([\d.]+)/)}` : 'Navigateur inconnu';
  if (/iPhone/.test(s)) return { type: 'telephone', nom: `iPhone (iOS ${(/OS (\d+)/.exec(s) ?? [])[1] ?? '?'})`, navigateur };
  if (/iPad/.test(s)) return { type: 'tablette', nom: 'iPad', navigateur };
  if (/Android/.test(s)) {
    const modele = /Android [\d.]+; ([^;)]+?)(?: Build\/[^)]*)?\)/.exec(s)?.[1]?.trim(), cache = !modele || modele === 'K' || /^(Mobile|Tablet|rv:.*)$/.test(modele);
    return { type: /Mobile/.test(s) ? 'telephone' : 'tablette', nom: cache ? 'Android (modèle caché par le navigateur)' : `Android, ${modele.slice(0, 40)}`, navigateur };
  }
  if (/Windows/.test(s)) return { type: 'ordinateur', nom: 'Ordinateur Windows', navigateur };
  if (/Macintosh/.test(s)) return { type: 'ordinateur', nom: 'Mac', navigateur };
  if (/CrOS/.test(s)) return { type: 'ordinateur', nom: 'Chromebook', navigateur };
  return { type: 'ordinateur', nom: 'Ordinateur Linux', navigateur };
}
