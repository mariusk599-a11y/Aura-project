// Contrôle d'un fichier avant lecture, sur l'appareil. Aura n'exécute jamais rien ; ici elle refuse les programmes déguisés et prévient des pièges.
const PROGRAMME = /\.(exe|msi|msix|scr|com|pif|bat|cmd|ps1|vbs|vbe|jse|wsf|hta|cpl|jar|lnk|reg|apk|xapk|aab|dmg|pkg|deb|rpm|iso|img)$/i;
export const estProgramme = (nom) => PROGRAMME.test(String(nom ?? '').trim());
const commence = (o, ...x) => x.every((v, i) => o[i] === v);
const latin = (o) => new TextDecoder('latin1').decode(o);

/** Noms des fichiers d'une archive ZIP, sans rien ouvrir. */
export function nomsZip(o) {
  const v = new DataView(o.buffer, o.byteOffset, o.length); let f = o.length - 22; while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--;
  if (f < 0) return null;
  const noms = []; let p = v.getUint32(f + 16, true), secret = false;
  while (p + 46 <= o.length && v.getUint32(p, true) === 0x02014b50 && noms.length < 5000) {
    if (v.getUint16(p + 8, true) & 1) secret = true;
    const n = v.getUint16(p + 28, true); noms.push(new TextDecoder().decode(o.subarray(p + 46, p + 46 + n))); p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return { noms, secret };
}

/** Refuse (erreur) un programme ; sinon rend les avertissements à dire, en mots simples. */
export function controler(nom, o) {
  const n = String(nom ?? ''), alertes = [];
  if (/[\u202a-\u202e\u2066-\u2069]/.test(n)) throw new Error('le nom de ce fichier est truqué pour cacher ce qu’il est vraiment. Ne l’ouvrez pas.');
  const programme = commence(o, 0x4d, 0x5a) && latin(o.subarray(0, 1024)).includes('PE\0\0') || commence(o, 0x4d, 0x5a, 0x90) || commence(o, 0x7f, 0x45, 0x4c, 0x46) || commence(o, 0xcf, 0xfa, 0xed, 0xfe) || commence(o, 0x64, 0x65, 0x78, 0x0a) || commence(o, 0x4c, 0, 0, 0, 0x01, 0x14, 0x02, 0);
  if (estProgramme(n) || programme) throw new Error(estProgramme(n) && !/\.\w{2,5}\.\w+$/.test(n) ? 'c’est un programme. Aura ne l’ouvre pas. Ne l’installez que s’il vient d’une boutique ou d’un site officiel.' : 'c’est un programme déguisé en document. Ne l’ouvrez pas et supprimez-le.');
  if (commence(o, 0x50, 0x4b)) {
    const z = nomsZip(o);
    if (z?.noms.some((x) => /vbaProject\.bin$/i.test(x))) alertes.push('Ce document contient des macros (de petits programmes). Aura lit seulement son texte. N’activez pas les macros si vous n’attendiez pas ce fichier.');
    if (z?.noms.some((x) => estProgramme(x) || /embeddings\/.*\.bin$/i.test(x) && /\.docm?$/i.test(n))) alertes.push('Il contient un autre fichier qui peut être dangereux. Ne l’ouvrez pas si vous ne connaissez pas l’expéditeur.');
  }
  if (commence(o, 0x25, 0x50, 0x44, 0x46) && /\/(JavaScript|Launch)\b/.test(latin(o))) alertes.push('Ce PDF contient des actions automatiques. Aura lit seulement son texte. Méfiez-vous s’il vient d’un inconnu.');
  return alertes;
}
