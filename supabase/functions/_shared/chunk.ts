// Découpage de texte en passages (~1 200 caractères, chevauchement 150), sans dépendance.
export function chunkText(text: string, size = 1200, overlap = 150): string[] {
  const paras = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let cur = "";
  const push = () => { const c = cur.trim(); if (c) chunks.push(c); };
  for (const p of paras) {
    if (p.length > size) {
      push(); cur = "";
      for (let i = 0; i < p.length; i += size - overlap) chunks.push(p.slice(i, i + size));
      continue;
    }
    if ((cur + "\n\n" + p).length > size) {
      push();
      cur = (cur.length > overlap ? cur.slice(-overlap) + " " : "") + p;
    } else cur = cur ? `${cur}\n\n${p}` : p;
  }
  push();
  return chunks.filter((c) => c.length >= 1).slice(0, 400);
}

/** Fiche Markdown → passages titrés (une section « ## Titre » = un intertitre). */
export function chunkSheet(body: string): { heading: string | null; content: string }[] {
  const out: { heading: string | null; content: string }[] = [];
  for (const sec of body.replace(/\r\n?/g, "\n").split(/\n(?=## )/)) {
    const heading = /^## (.+)$/m.exec(sec)?.[1]?.trim() ?? null;
    for (const c of chunkText(sec.replace(/^## .+\n?/, ""))) if (c.length >= 20) out.push({ heading, content: c });
  }
  return out;
}
