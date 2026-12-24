// Vrais fichiers à partir d'une réponse : bon nom, bonne extension, contrôle du format, archive ZIP. Tout se passe dans le navigateur.
import { zip } from '../../admin/zip.js';

const EXT = Object.fromEntries(`javascript js node|js;typescript ts|ts;jsx|jsx;tsx|tsx;python python3 py|py;html htm|html;css|css;scss|scss;sass|sass;less|less;json|json;jsonc|jsonc;json5|json5;jsonl ndjson|jsonl;geojson|geojson;
xml|xml;svg|svg;csv|csv;tsv|tsv;yaml yml|yaml;toml|toml;ini conf cfg|ini;env dotenv|env;properties|properties;sql sqlite mysql postgresql plpgsql|sql;graphql gql|graphql;proto protobuf|proto;markdown md|md;latex tex|tex;bibtex bib|bib;
c|c;h|h;cpp c++ cc|cpp;hpp|hpp;csharp cs c#|cs;fsharp f# fs|fs;vb vbnet vb.net|vb;vba|bas;java|java;kotlin kt|kt;scala|scala;groovy|groovy;clojure clj|clj;swift|swift;objective-c objc|m;dart|dart;go golang|go;rust rs|rs;zig|zig;nim|nim;d|d;v|v;crystal|cr;
php|php;ruby rb|rb;perl pl|pl;lua luau|lua;r|r;julia jl|jl;matlab octave|m;fortran f90|f90;pascal delphi|pas;ada|adb;cobol|cob;basic|bas;haskell hs|hs;ocaml ml|ml;elixir ex|ex;erlang erl|erl;elm|elm;lisp commonlisp|lisp;scheme|scm;racket|rkt;prolog|pro;
bash sh shell zsh|sh;powershell ps1|ps1;batch bat cmd|bat;fish|fish;awk|awk;sed|sed;vim viml|vim;dockerfile docker|dockerfile;makefile make|mk;cmake|cmake;terraform hcl tf|tf;nginx|conf;apache|conf;diff patch|patch;
asm assembly nasm|asm;verilog|v;systemverilog sv|sv;vhdl|vhd;arduino ino|ino;solidity sol|sol;move|move;wat wasm|wat;glsl|glsl;hlsl|hlsl;wgsl|wgsl;gdscript gd|gd;openscad scad|scad;gcode|gcode;stl|stl;obj|obj;dxf|dxf;ply|ply;
vue|vue;svelte|svelte;astro|astro;ejs|ejs;twig|twig;handlebars hbs|hbs;jinja jinja2|j2;pug|pug;mermaid mmd|mmd;plantuml puml|puml;dot graphviz|dot;ics ical icalendar|ics;vcard vcf|vcf;srt|srt;vtt|vtt;abc|abc;rst|rst;asciidoc adoc|adoc;http|http;regex|txt;scene3d|scene3d.json;partition|partition.json`
  .replace(/\n/g, '').split(';').flatMap((x) => { const [noms, e] = x.split('|'); return noms.split(' ').map((n) => [n, e]); }));
const SANS_EXTENSION = { dockerfile: 'Dockerfile', docker: 'Dockerfile', makefile: 'Makefile', make: 'Makefile', cmake: 'CMakeLists.txt', env: '.env.exemple', dotenv: '.env.exemple', nginx: 'nginx.conf', apache: 'apache.conf' };
const MIME = { html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', xml: 'application/xml', svg: 'image/svg+xml', csv: 'text/csv', ics: 'text/calendar', vcf: 'text/vcard', md: 'text/markdown' };
export const extension = (lang) => EXT[String(lang ?? '').toLowerCase()] ?? 'txt';

/** Nom sûr : ni dossier parent, ni chemin absolu, ni caractère refusé par Windows ou Android. */
export const nomSur = (n) => String(n).replace(/\\/g, '/').split('/').map((p) => p.replace(/[<>:"|?*\u0000-\u001f]/g, '').trim()).filter((p) => p && !/^\.+$/.test(p)).join('/').slice(0, 140);
const NOM = /(?:^|[\s`*"'«(])((?:[\w@.-]+\/){0,6}(?:[\w@-][\w@.-]*\.[a-z][a-z0-9]{0,11}|Dockerfile|Makefile|\.gitignore|\.env\.ex[ae]mple))(?=[\s`*"'»):,]|$)/i;
/** Nom donné par Aura (ligne juste avant le bloc, ou commentaire en première ligne), sinon un nom selon le langage. */
export function nomFichier(b, i = 0) {
  const ext = extension(b.lang), titre = /<title>([^<]{1,80})<\/title>/i.exec(b.code)?.[1], ligne1 = b.code.split('\n')[0];
  const candidat = [/^\s*(\/\/|#|--|;|%|\/\*|<!--|")/.test(ligne1) && ligne1.length < 100 ? ligne1.replace(/^\s*(\/\/|#+|--|;|%|\/\*|<!--|")\s*/, '').replace(/\s*(\*\/|-->)\s*$/, '') : '', String(b.avant ?? '').slice(0, 200)]
    .map((t) => NOM.exec(t)?.[1]).find((n) => n && !/^(node|vue|next|express|socket|chart|three|d3)\.js$/i.test(n) && !/\.(com|org|net|fr|io|ci)$/i.test(n));
  if (candidat) return nomSur(candidat);
  if (SANS_EXTENSION[b.lang]) return SANS_EXTENSION[b.lang];
  const base = titre ? nomSur(titre.replace(/\//g, '-')) : ext === 'html' ? 'index' : `fichier${i ? `-${i + 1}` : ''}`;
  return `${base || 'fichier'}.${ext}`;
}
export function tous(blocs) {
  const vus = new Set();
  return blocs.map((b, i) => {
    const voulu = nomFichier(b, i); let nom = voulu;
    for (let n = 2; vus.has(nom.toLowerCase()); n++) nom = voulu.replace(/(\.[^./]+)?$/, (e) => `-${n}${e}`);
    vus.add(nom.toLowerCase());
    return { nom, octets: new TextEncoder().encode(b.code.replace(/\s*$/, '\n')) };
  });
}
export const archive = (blocs) => zip(tous(blocs));
/** Nom simple pour l'enregistrement : certains navigateurs refusent les accents et les apostrophes courbes. */
export const nomSimple = (nom) => { const n = nom.split('/').pop(), e = /\.[a-z0-9.]{1,14}$/i.exec(n)?.[0] ?? '', b = n.slice(0, n.length - e.length).replace(/[œŒ]/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.@ -]+/g, ' ').replace(/\s+/g, ' ').trim(); return (/[a-z0-9]/i.test(b) ? b : e ? 'aura-document' : n) + e; };
export function donner(contenu, nom, type) {
  const blob = contenu instanceof Blob ? contenu : new Blob([contenu], { type: type ?? `${MIME[nom.split('.').pop().toLowerCase()] ?? 'text/plain'};charset=utf-8` });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: nomSimple(nom) });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/** Lignes d'un CSV, guillemets compris. null si un guillemet n'est pas fermé. */
export function lireCsv(t, sep) {
  const out = [[]]; let c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
    else if (x === '"' && !c) q = true;
    else if (x === sep) { out.at(-1).push(c); c = ''; }
    else if (x === '\n') { out.at(-1).push(c.replace(/\r$/, '')); c = ''; out.push([]); }
    else c += x;
  }
  out.at(-1).push(c.replace(/\r$/, ''));
  return q ? null : out.filter((l) => l.length > 1 || l[0] !== '');
}
export const separateur = (t) => { const l = t.split('\n')[0]; return [';', '\t', ','].map((s) => [l.split(s).length, s]).sort((a, b) => b[0] - a[0])[0][1]; };
const ligneDe = (code, e) => { const p = /position (\d+)/.exec(e.message); const l = /line (\d+)/.exec(e.message); return p ? ` (ligne ${code.slice(0, Number(p[1])).split('\n').length})` : l ? ` (ligne ${l[1]})` : ''; };
/** Contrôle réel du format. null : rien à contrôler pour ce langage. */
export function controler(lang, code) {
  const ext = extension(lang); if (!code.trim()) return null;
  if (['json', 'geojson'].includes(ext)) { try { JSON.parse(code); return { type: 'ok', titre: 'JSON contrôlé : le format est correct.' }; } catch (e) { return { type: 'ko', titre: `Ce JSON n’est pas valide${ligneDe(code, e)}.`, detail: e.message }; } }
  if (ext === 'jsonl') { const l = code.split('\n'); for (let i = 0; i < l.length; i++) if (l[i].trim()) try { JSON.parse(l[i]); } catch (e) { return { type: 'ko', titre: `La ligne ${i + 1} n’est pas un JSON valide.`, detail: e.message }; } return { type: 'ok', titre: 'JSON Lines contrôlé : chaque ligne est correcte.' }; }
  if (['csv', 'tsv'].includes(ext)) {
    const l = lireCsv(code.trim(), ext === 'tsv' ? '\t' : separateur(code)); if (!l) return { type: 'ko', titre: 'Ce CSV a un guillemet qui n’est pas fermé.' };
    const i = l.findIndex((x) => x.length !== l[0].length);
    return i < 0 ? { type: 'ok', titre: `${ext.toUpperCase()} contrôlé : ${l.length} lignes de ${l[0].length} colonnes.` } : { type: 'ko', titre: `La ligne ${i + 1} a ${l[i].length} colonnes au lieu de ${l[0].length}.` };
  }
  if (['xml', 'svg'].includes(ext) && typeof DOMParser !== 'undefined') { const e = new DOMParser().parseFromString(code.trim(), 'application/xml').querySelector('parsererror'); return e ? { type: 'ko', titre: `Ce ${ext.toUpperCase()} est mal formé.`, detail: e.textContent.slice(0, 300) } : { type: 'ok', titre: `${ext.toUpperCase()} contrôlé : le format est correct.` }; }
  return null;
}
/** Dessin vectoriel (SVG) vers une image PNG. */
export async function svgEnPng(code, cote = 2048) {
  const svg = new DOMParser().parseFromString(code.trim(), 'image/svg+xml').documentElement, vb = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
  const l = parseFloat(svg.getAttribute('width')) || vb[2] || 512, h = parseFloat(svg.getAttribute('height')) || vb[3] || 512, k = cote / Math.max(l, h);
  if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', `0 0 ${l} ${h}`);
  svg.setAttribute('width', Math.round(l * k)); svg.setAttribute('height', Math.round(h * k)); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
  try {
    const img = new Image(); await new Promise((ok, ko) => { img.onload = ok; img.onerror = () => ko(new Error('Ce dessin ne peut pas être converti.')); img.src = url; });
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(l * k), height: Math.round(h * k) }); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('Conversion impossible.'))), 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}
