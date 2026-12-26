// AURA — calculs exacts, sans modèle : opérations, pourcentages, conversions d'unités et parité euro / franc CFA.
// Rien n'est deviné : si la demande n'est pas un calcul reconnu sans ambiguïté, on renvoie null.

const fr = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 6 }).format(n).replace(/\u202f/g, " ");
const num = (s: string) => Number(s.replace(/[\s\u00a0\u202f]/g, "").replace(",", "."));

/** Évalue + - * / ^ et parenthèses sur des nombres, sans jamais exécuter de code. */
export function evaluate(expr: string): number | null {
  const src = expr.replace(/[×x]/g, "*").replace(/÷/g, "/").replace(/(\d)[\s\u00a0\u202f](?=\d{3}\b)/g, "$1").replace(/(\d),(\d)/g, "$1.$2");
  if (!/^[\d.+\-*/^()\s]+$/.test(src) || !/\d/.test(src)) return null;
  const toks = src.match(/\d+(?:\.\d+)?|[+\-*/^()]/g) ?? [];
  let i = 0;
  const peek = () => toks[i], next = () => toks[i++];
  const prim = (): number => {
    const t = next();
    if (t === "(") { const v = add(); if (next() !== ")") throw 0; return v; }
    if (t !== undefined && /^\d/.test(t)) return Number(t);
    throw 0;
  };
  // Le signe passe après la puissance : −3² vaut −9.
  const signe = (): number => peek() === "-" ? (next(), -signe()) : peek() === "+" ? (next(), signe()) : pow();
  const pow = (): number => { const b = prim(); if (peek() === "^") { next(); return b ** signe(); } return b; };
  const mul = (): number => { let v = signe(); while (peek() === "*" || peek() === "/") { const op = next(); const r = signe(); if (op === "/" && r === 0) throw 0; v = op === "*" ? v * r : v / r; } return v; };
  const add = (): number => { let v = mul(); while (peek() === "+" || peek() === "-") { const op = next(); const r = mul(); v = op === "+" ? v + r : v - r; } return v; };
  try { const v = add(); return i === toks.length && Number.isFinite(v) ? Math.round(v * 1e9) / 1e9 : null; } catch { return null; }
}

// Facteurs vers l'unité de base de chaque famille (valeurs exactes par définition, sauf mention).
const UNITS: Record<string, [string, number]> = {
  km: ["longueur", 1000], kilometre: ["longueur", 1000], kilometres: ["longueur", 1000], m: ["longueur", 1], metre: ["longueur", 1], metres: ["longueur", 1],
  cm: ["longueur", 0.01], mile: ["longueur", 1609.344], miles: ["longueur", 1609.344], pied: ["longueur", 0.3048], pieds: ["longueur", 0.3048], ft: ["longueur", 0.3048],
  pouce: ["longueur", 0.0254], pouces: ["longueur", 0.0254], kg: ["masse", 1], kilo: ["masse", 1], kilos: ["masse", 1], g: ["masse", 0.001], gramme: ["masse", 0.001], grammes: ["masse", 0.001],
  livre: ["masse", 0.45359237], livres: ["masse", 0.45359237], lb: ["masse", 0.45359237], tonne: ["masse", 1000], tonnes: ["masse", 1000],
  l: ["volume", 1], litre: ["volume", 1], litres: ["volume", 1], ml: ["volume", 0.001], gallon: ["volume", 3.785411784], gallons: ["volume", 3.785411784],
  ha: ["surface", 10000], hectare: ["surface", 10000], hectares: ["surface", 10000], m2: ["surface", 1], acre: ["surface", 4046.8564224], acres: ["surface", 4046.8564224],
};
const EUR_XOF = 655.957;   // parité fixe officielle du franc CFA (UEMOA) depuis 1999
const unitKey = (u: string) => u.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/²/g, "2").replace(/\.$/, "");

export type CalcAnswer = { text: string; sources: { n: number; type: "web"; title: string; url: string; publisher: string; snippet: string; date: null; trust: number }[] };

export function calculate(message: string): CalcAnswer | null {
  const q = message.trim().replace(/\s+/g, " ").replace(/[?!=]+\s*$/, "").trim();
  const N = "(-?\\d[\\d\\s\\u00a0\\u202f]*(?:[.,]\\d+)?)";

  // Pourcentage : « 15 % de 20 000 »
  let m = new RegExp(`(?:^|\\b)(?:calcule[rz]?\\s+|combien (?:font|fait)\\s+)?${N}\\s*%\\s*(?:de|sur)\\s+${N}\\s*(?:f\\s?cfa|fcfa|xof|francs?|€|euros?)?$`, "i").exec(q);
  if (m) { const p = num(m[1]), b = num(m[2]); if (Number.isFinite(p) && Number.isFinite(b)) return { text: `**${fr(p)} % de ${fr(b)} = ${fr(Math.round(p * b) / 100)}**\n\nCalcul : ${fr(b)} × ${fr(p)} ÷ 100.`, sources: [] }; }

  // Euro ↔ franc CFA (parité fixe)
  m = new RegExp(`^(?:convertis(?:sez)?|convertir|combien (?:font|fait|vaut|valent))?\\s*${N}\\s*(€|euros?|eur|f\\s?cfa|fcfa|xof|francs? cfa)\\s*(?:en|=|vers|→)\\s*(€|euros?|eur|f\\s?cfa|fcfa|xof|francs? cfa)$`, "i").exec(q);
  if (m) {
    const v = num(m[1]), from = /€|eur/i.test(m[2]) ? "EUR" : "XOF", to = /€|eur/i.test(m[3]) ? "EUR" : "XOF";
    if (from !== to && Number.isFinite(v)) {
      const r = from === "EUR" ? v * EUR_XOF : v / EUR_XOF;
      return {
        text: `**${fr(v)} ${from === "EUR" ? "€" : "F CFA"} = ${fr(Math.round(r * 100) / 100)} ${to === "EUR" ? "€" : "F CFA"}**\n\nParité fixe : 1 € = 655,957 F CFA [1].\n\n**Source :** [BCEAO](https://www.bceao.int) [1]`,
        sources: [{ n: 1, type: "web", title: "Banque centrale des États de l'Afrique de l'Ouest (BCEAO)", url: "https://www.bceao.int", publisher: "BCEAO", snippet: "Parité fixe entre l'euro et le franc CFA : 1 € = 655,957 F CFA.", date: null, trust: 5 }],
      };
    }
  }

  // Températures
  m = new RegExp(`^(?:convertis(?:sez)?|convertir|combien (?:font|fait))?\\s*${N}\\s*°?\\s*(c|celsius|f|fahrenheit)\\s*(?:en|=|vers)\\s*°?\\s*(c|celsius|f|fahrenheit)$`, "i").exec(q);
  if (m) {
    const v = num(m[1]), from = m[2][0].toLowerCase(), to = m[3][0].toLowerCase();
    if (from !== to) { const r = from === "c" ? v * 9 / 5 + 32 : (v - 32) * 5 / 9; return { text: `**${fr(v)} °${from.toUpperCase()} = ${fr(Math.round(r * 100) / 100)} °${to.toUpperCase()}**`, sources: [] }; }
  }

  // Unités
  m = new RegExp(`^(?:convertis(?:sez)?|convertir|combien (?:font|fait))?\\s*${N}\\s*([a-zéèêûô²2.]+)\\s*(?:en|=|vers)\\s*([a-zéèêûô²2.]+)$`, "i").exec(q);
  if (m) {
    const a = UNITS[unitKey(m[2])], b = UNITS[unitKey(m[3])], v = num(m[1]);
    if (a && b && a[0] === b[0] && Number.isFinite(v)) {
      const r = v * a[1] / b[1];
      return { text: `**${fr(v)} ${m[2]} = ${fr(Math.round(r * 1e4) / 1e4)} ${m[3]}**`, sources: [] };
    }
  }

  // Opération : « combien font 12 x 7 », « 2500 + 3400 », « calcule (3+4)*2 »
  const expr = q.replace(/^(calcule[rz]?|combien (font|fait)|quel est le r[ée]sultat de|r[ée]sous|r[ée]sultat de)\s*:?\s*/i, "");
  if (expr !== q || /^[\d\s.,()+\-*/×÷^x]+$/i.test(q)) {
    if (/\d\s*[+\-*/×÷^x]\s*[\d(]|\(/.test(expr)) {
      const v = evaluate(expr);
      if (v !== null) return { text: `**${expr.replace(/\*/g, "×").trim()} = ${fr(v)}**`, sources: [] };
    }
  }
  return null;
}
