// Maquettes d'écran : le modèle décrit le contenu (JSON court), ce fichier dessine les écrans.
// Pourquoi : un petit modèle gratuit mélange les styles et oublie des propositions. Ici, chaque style est dessiné et testé
// une fois pour toutes, le nombre demandé est toujours respecté, et la réponse coûte trois fois moins de texte.

type Chiffre = { libelle: string; valeur: string; note: string };
type Ligne = { titre: string; detail: string; etat: string };
export type Maquette = {
  titre: string; soustitre: string; initiales: string; langue: string;
  chiffres: Chiffre[]; graphique: { titre: string; points: { nom: string; valeur: number }[] };
  liste: { titre: string; lignes: Ligne[] }; champ: string; boutons: string[]; navigation: string[];
  styles: { base: string; nom: string; accent: string | null }[];
};

/** Les styles dessinés : couleurs, police, formes et disposition propres à chacun. */
export const STYLES: Record<string, { nom: string; vars: string; css: (s: string) => string }> = {
  clair: { nom: "Clair", vars: "--fond:#f4f6fa;--surface:#fff;--texte:#141a26;--doux:#566075;--trait:#dfe4ee;--accent:#2757d6;--sur:#fff;--r:18px;--police:system-ui,sans-serif",
    css: (s) => `${s} .kpi{box-shadow:0 1px 2px #141a2612,0 8px 24px #141a260d;border-color:transparent}${s} .kpi:first-child{grid-column:1/-1}` },
  nuit: { nom: "Nuit", vars: "--fond:#0c1019;--surface:#161c29;--texte:#eef2fb;--doux:#a3aec4;--trait:#283145;--accent:#8fb4ff;--sur:#0c1019;--r:14px;--police:system-ui,sans-serif",
    css: (s) => `${s} .kpis{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -20px;padding:0 20px 6px}${s} .kpi{flex:0 0 62%;scroll-snap-align:center;background:linear-gradient(160deg,#1e2740,#161c29)}${s} .bas{left:16px;right:16px;bottom:14px;border:1px solid var(--trait);border-radius:999px}` },
  editorial: { nom: "Éditorial", vars: "--fond:#fff;--surface:#fff;--texte:#17140f;--doux:#645d52;--trait:#17140f;--accent:#a3271b;--sur:#fff;--r:0px;--police:Georgia,'Times New Roman',serif",
    css: (s) => `${s} h1{font-size:2.3rem;line-height:1.05;font-weight:400}${s} .kpis{display:block;border-top:2px solid}${s} .kpi{display:grid;grid-template-columns:1fr auto;align-items:baseline;border:0;border-bottom:1px solid #d9d4ca;padding:14px 0}${s} .kpi small{grid-column:1/-1}${s} .bloc{border:0;border-top:2px solid;padding:18px 0}${s} .av{border-radius:0}` },
  aurore: { nom: "Aurore", vars: "--fond:#eaf4f4;--surface:#ffffffd9;--texte:#12302f;--doux:#44615f;--trait:#ffffff;--accent:#0b6e69;--sur:#fff;--r:28px;--police:ui-rounded,'Trebuchet MS',system-ui,sans-serif",
    css: (s) => `${s}{background:linear-gradient(170deg,#ffe3cf 0,#eaf4f4 42%,#d3e9f2 100%) fixed}${s} .tete{flex-direction:column-reverse;align-items:center;text-align:center}${s} .av{width:72px;height:72px;font-size:1.4rem}${s} .kpi{text-align:center}${s} .kpi:last-child:nth-child(odd){grid-column:1/-1}${s} .btn{border-radius:999px}${s} .bas{background:#fff}` },
  atelier: { nom: "Atelier", vars: "--fond:#e9ebe6;--surface:#f6f7f3;--texte:#1d211b;--doux:#51584c;--trait:#1d211b;--accent:#d9f26b;--sur:#1d211b;--r:4px;--police:ui-monospace,Menlo,Consolas,monospace",
    css: (s) => `${s} h1{text-transform:uppercase;font-size:1.35rem}${s} .kpis{gap:0;border:1px solid;background:var(--surface)}${s} .kpi{border:0;border-radius:0;border-right:1px solid;padding:14px 10px}${s} .kpi:nth-child(even){border-right:0}${s} .kpi strong{font-size:1.35rem}${s} .etat{border:1px solid;background:none}` },
  corail: { nom: "Corail", vars: "--fond:#fff;--surface:#fdf0ec;--texte:#2c1512;--doux:#74524c;--trait:#f4d9d1;--accent:#b93a22;--sur:#fff;--r:22px;--police:'Avenir Next','Segoe UI',system-ui,sans-serif",
    css: (s) => `${s} .tete{background:var(--accent);color:#fff;margin:-20px -20px 0;padding:30px 20px 64px;border-radius:0 0 30px 30px}${s} .tete p{color:#fff}${s} .av{background:#fff;color:var(--accent)}${s} .kpis{margin-top:-50px}${s} .kpi:last-child:nth-child(odd){grid-column:1/-1}${s} .kpi{background:#fff;box-shadow:0 10px 26px #2c15121f}` },
};
const ORDRE = Object.keys(STYLES);
const MOTS: [RegExp, string][] = [[/nuit|sombre|dark|noir|night/i, "nuit"], [/[ée]ditor|magazine|classi|serif|[ée]l[ée]gan/i, "editorial"], [/aurore|douce?|pastel|nature|zen|calm/i, "aurore"], [/atelier|mono|tech|brut|terminal/i, "atelier"], [/corail|chaud|vif|color|dynami|warm/i, "corail"], [/clair|[ée]pur|light|minimal|simple|moderne/i, "clair"]];

export const consigneMaquette = (nombre: number, avant: string) => `La personne veut VOIR des écrans. L'application les dessine elle-même à partir de ta description : n'écris ni HTML ni CSS.
Réponds par UN SEUL bloc \`\`\`maquette contenant ce JSON strict, et rien d'autre :
{"titre":"","soustitre":"une phrase d'accueil","initiales":"AB","chiffres":[{"libelle":"","valeur":"","note":"évolution courte"}],"graphique":{"titre":"","points":[{"nom":"Lun","valeur":12}]},"liste":{"titre":"","lignes":[{"titre":"","detail":"","etat":"un mot"}]},"champ":"texte d'aide du champ","boutons":["action principale","action secondaire"],"navigation":["","",""],"styles":[{"base":"clair","nom":"nom évocateur","accent":null}]}
Exactement ${nombre} style${nombre > 1 ? "s, tous de base différente" : ""}. Bases : clair (épuré), nuit (sombre), editorial (magazine), aurore (doux, arrondi), atelier (technique), corail (chaleureux). "accent" : une couleur #rrggbb seulement si la personne en demande une, sinon null.
3 à 5 chiffres, 5 à 7 points, 4 lignes, 3 ou 4 entrées de navigation. Textes courts, réalistes, sur le sujet exact de la conversation, dans la langue de la personne ; données fictives, aucun nom de personne réelle.${avant ? `\nDescription actuelle, à renvoyer entière avec seulement les changements demandés :\n${avant}` : ""}`;

const texte = (v: unknown, max: number, defaut = "") => (typeof v === "string" || typeof v === "number" ? String(v).replace(/\s+/g, " ").trim().slice(0, max) : "") || defaut;
const liste = (v: unknown): Record<string, unknown>[] => Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : [];
const mots = (v: unknown, max: number): string[] => Array.isArray(v) ? v.map((x) => texte(x, max)).filter(Boolean) : [];

/** Lit la description écrite par le modèle ; null si elle est inutilisable. */
export function lireMaquette(reponse: string, nombre: number): Maquette | null {
  const i = reponse.indexOf("{"), j = reponse.lastIndexOf("}");
  if (i < 0 || j <= i) return null;
  let o: Record<string, unknown>;
  try { o = JSON.parse(reponse.slice(i, j + 1).replace(/,\s*([}\]])/g, "$1")); } catch { return null; }
  const g = (o.graphique ?? {}) as Record<string, unknown>, l = (o.liste ?? {}) as Record<string, unknown>;
  const chiffres = liste(o.chiffres).slice(0, 6).map((c) => ({ libelle: texte(c.libelle, 40), valeur: texte(c.valeur, 16), note: texte(c.note, 40) })).filter((c) => c.libelle && c.valeur);
  const titre = texte(o.titre, 60);
  if (!titre || !chiffres.length) return null;
  const pris = new Set<string>(), styles: Maquette["styles"] = [];
  for (const s of liste(o.styles)) {
    if (styles.length >= nombre) break;
    const dit = `${texte(s.base, 30)} ${texte(s.nom, 30)}`, base = STYLES[texte(s.base, 30)] ? texte(s.base, 30) : MOTS.find(([re]) => re.test(dit))?.[1];
    if (!base || pris.has(base)) continue;
    pris.add(base); styles.push({ base, nom: texte(s.nom, 24, STYLES[base].nom), accent: /^#[0-9a-f]{6}$/i.test(texte(s.accent, 9)) ? texte(s.accent, 7) : null });
  }
  // Le nombre demandé est toujours respecté : les styles oubliés sont complétés.
  for (const base of ORDRE) if (styles.length < nombre && !pris.has(base)) { pris.add(base); styles.push({ base, nom: STYLES[base].nom, accent: null }); }
  return {
    titre, soustitre: texte(o.soustitre, 140), initiales: texte(o.initiales, 3, titre.slice(0, 1)).toUpperCase(), langue: /^[a-z]{2}$/.test(String(o.langue)) ? String(o.langue) : "fr", chiffres,
    graphique: { titre: texte(g.titre, 60), points: liste(g.points).slice(0, 8).map((p) => ({ nom: texte(p.nom, 8), valeur: Math.max(0, Number(p.valeur) || 0) })) },
    liste: { titre: texte(l.titre, 60), lignes: liste(l.lignes).slice(0, 6).map((x) => ({ titre: texte(x.titre, 60), detail: texte(x.detail, 80), etat: texte(x.etat, 18) })).filter((x) => x.titre) },
    champ: texte(o.champ, 50), boutons: mots(o.boutons, 28).slice(0, 2), navigation: mots(o.navigation, 14).slice(0, 4), styles,
  };
}

const e = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Noir ou blanc, selon ce qui se lit le mieux sur la couleur choisie. */
function luminance(h: string): number {
  const [r, v, b] = [1, 3, 5].map((i) => { const x = parseInt(h.slice(i, i + 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}

export function dessinerMaquette(m: Maquette): string {
  const max = Math.max(1, ...m.graphique.points.map((p) => p.valeur));
  const css = m.styles.map((s, i) => {
    const sel = `body[data-style="${i + 1}"]`, st = STYLES[s.base], l = s.accent ? luminance(s.accent) : 0;
    return `${sel}{${st.vars}${s.accent ? `;--accent:${s.accent};--sur:${l > 0.179 ? "#000" : "#fff"}` : ""}}\n${st.css(sel)}${s.accent && s.base === "corail" ? `${sel} .tete,${sel} .tete p{color:var(--sur)}` : ""}`;
  }).join("\n");
  const une = m.styles.length === 1;
  return `<!DOCTYPE html>
<html lang="${m.langue}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(m.titre)} · maquette</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:var(--fond);color:var(--texte);font:16px/1.5 var(--police);overflow-wrap:anywhere}
h1,h2,p{margin:0}h1{font-size:1.7rem;line-height:1.2}h2{font-size:1.05rem;margin-bottom:12px}
button,input{font:inherit;min-height:44px}
.choix{position:sticky;top:0;z-index:3;display:flex;gap:6px;padding:8px;background:#10131a;font-family:system-ui,sans-serif}
.choix button{flex:1;min-width:0;padding:4px;border:0;border-radius:10px;background:none;color:#d6dbe6;font-size:.86rem}
.choix button[aria-pressed=true]{background:#fff;color:#10131a;font-weight:600}
main{max-width:1000px;margin:auto;padding:20px 20px 110px;display:grid;gap:20px}
main>*{min-width:0}
.tete{display:flex;justify-content:space-between;align-items:center;gap:14px}
.tete p,small,.detail{color:var(--doux)}
.av{flex:none;width:48px;height:48px;display:grid;place-items:center;border-radius:50%;background:var(--accent);color:var(--sur);font-weight:600}
.kpis{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.kpi,.bloc{background:var(--surface);border:1px solid var(--trait);border-radius:var(--r);padding:16px}
.kpi span,.kpi small{display:block;font-size:.88rem}.kpi strong{font-size:1.6rem;line-height:1.3;font-variant-numeric:tabular-nums}
.barres{display:flex;gap:8px;height:150px}
.barres div{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;text-align:center;font-size:.75rem}
.barres i{display:block;background:var(--accent);border-radius:calc(var(--r)/3) calc(var(--r)/3) 0 0;min-height:3px}
ul{list-style:none;margin:0;padding:0}
li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:11px 0;border-top:1px solid var(--trait)}li:first-child{border:0}
li b,li .detail{display:block}.detail{font-size:.88rem}
.etat{flex:none;max-width:45%;font-size:.8rem;padding:3px 10px;border-radius:999px;background:var(--fond);border:1px solid var(--trait)}
.actions{display:flex;flex-wrap:wrap;gap:10px}
.actions input{flex:1 1 100%;min-width:0;padding:0 14px;border:1px solid var(--doux);border-radius:var(--r);background:var(--surface);color:inherit}
.btn{flex:1;padding:8px 16px;border-radius:var(--r);border:1px solid var(--texte);background:none;color:inherit}
.btn:first-of-type{background:var(--accent);border-color:var(--accent);color:var(--sur);font-weight:600}
button:active{transform:scale(.98)}button:hover{filter:brightness(.94)}:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.bas{position:fixed;z-index:2;left:0;right:0;bottom:0;display:flex;background:var(--surface);border-top:1px solid var(--trait)}
.bas button{flex:1;min-width:0;padding:12px 2px;border:0;background:none;color:var(--doux);font-size:.8rem}
.bas button[aria-current]{color:var(--texte);font-weight:700;text-decoration:underline;text-decoration-color:var(--accent);text-decoration-thickness:3px;text-underline-offset:6px}
@media(min-width:760px){.kpis{grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}}
${css}
</style>
</head>
<body data-style="1">
${une ? "" : `<nav class="choix">${m.styles.map((s, i) => `<button data-s="${i + 1}" aria-pressed="${i === 0}">${i + 1} · ${e(s.nom)}</button>`).join("")}</nav>\n`}<main>
<header class="tete"><div><h1>${e(m.titre)}</h1>${m.soustitre ? `<p>${e(m.soustitre)}</p>` : ""}</div><div class="av">${e(m.initiales)}</div></header>
<section class="kpis">
${m.chiffres.map((c) => `<div class="kpi"><span>${e(c.libelle)}</span><strong>${e(c.valeur)}</strong>${c.note ? `<small>${e(c.note)}</small>` : ""}</div>`).join("\n")}
</section>
${m.graphique.points.length ? `<section class="bloc"><h2>${e(m.graphique.titre)}</h2><div class="barres">${m.graphique.points.map((p) => `<div><i style="height:${Math.round(p.valeur / max * 100)}%"></i>${e(p.nom)}</div>`).join("")}</div></section>\n` : ""}${m.liste.lignes.length ? `<section class="bloc"><h2>${e(m.liste.titre)}</h2><ul>
${m.liste.lignes.map((x) => `<li><div><b>${e(x.titre)}</b><span class="detail">${e(x.detail)}</span></div>${x.etat ? `<span class="etat">${e(x.etat)}</span>` : ""}</li>`).join("\n")}
</ul></section>\n` : ""}<section class="actions">${m.champ ? `<input aria-label="${e(m.champ)}" placeholder="${e(m.champ)}">` : ""}${m.boutons.map((b) => `<button class="btn">${e(b)}</button>`).join("")}</section>
</main>
${m.navigation.length ? `<nav class="bas">${m.navigation.map((n, i) => `<button${i ? "" : ' aria-current="page"'}>${e(n)}</button>`).join("")}</nav>\n` : ""}<script type="application/json" id="maquette">${JSON.stringify(m).replace(/</g, "\\u003c")}</script>
<script>
document.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{document.body.dataset.style=b.dataset.s;document.querySelectorAll("[data-s]").forEach(x=>x.setAttribute("aria-pressed",x===b));scrollTo(0,0)});
document.querySelectorAll(".bas button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".bas button").forEach(x=>x.removeAttribute("aria-current"));b.setAttribute("aria-current","page")});
</script>
</body>
</html>`;
}

/** La description gardée dans une maquette déjà donnée, pour la modifier sans tout réinventer. */
export function descriptionMaquette(reponse: string): string {
  return /<script type="application\/json" id="maquette">(.+?)<\/script>/.exec(reponse)?.[1].replace(/\\u003c/g, "<") ?? "";
}

/** Réponse complète : une phrase, le fichier, puis le choix. */
export function reponseMaquette(m: Maquette): string {
  const n = m.styles.length, noms = m.styles.map((s, i) => `**${i + 1}. ${s.nom}**`).join(", ");
  return `${n > 1 ? `Voici vos ${n} maquettes, dans un seul fichier : ${noms}.` : `Voici votre maquette : **${m.styles[0].nom}**.`} Touchez **Aperçu** pour ${n > 1 ? "les voir, puis changez de style avec les boutons du haut" : "la voir"}. Les données affichées sont des exemples.\n\n\`\`\`html\n${dessinerMaquette(m)}\n\`\`\`\n\n${n > 1 ? "Laquelle choisissez-vous ? Donnez-moi son numéro" : "Cela vous convient-il ? Dites-le-moi"}, ou ce que vous voulez changer.`;
}
