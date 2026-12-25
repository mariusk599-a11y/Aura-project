// Extraction du texte des fichiers déposés et découpage en passages pour la recherche.
// Formats : texte, Markdown, CSV, JSON, HTML, PDF (texte), Word .docx.
import { extractText, getDocumentProxy } from "npm:unpdf@3.1.0";
import { unzipSync } from "npm:fflate@0.8.4";

export const ALLOWED_MIME = new Set([
  "text/plain", "text/markdown", "text/csv", "application/json", "text/html", "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_CHARS = 400_000;

export function mimeFromName(name: string, declared: string): string {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  const byExt: Record<string, string> = { txt: "text/plain", md: "text/markdown", csv: "text/csv", json: "application/json", html: "text/html", htm: "text/html", pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
  return byExt[ext] ?? declared;
}

// Vérifie la signature binaire : un fichier renommé en .pdf ou .docx est refusé.
export function sniffOk(bytes: Uint8Array, mime: string): boolean {
  const head = (n: number) => [...bytes.slice(0, n)];
  if (mime === "application/pdf") return String.fromCharCode(...head(5)) === "%PDF-";
  if (mime.includes("wordprocessingml")) return bytes[0] === 0x50 && bytes[1] === 0x4b; // ZIP
  // Fichiers texte : refuse les octets nuls (binaire déguisé).
  return !bytes.slice(0, 4096).includes(0);
}

export function htmlToText(html: string): string {
  return html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|h[1-6]|li|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

// Un .docx est une archive ZIP : le texte se trouve dans word/document.xml (paragraphes <w:p>, texte <w:t>).
export function docxToText(bytes: Uint8Array): string {
  let files: Record<string, Uint8Array>;
  try { files = unzipSync(bytes, { filter: (f) => f.name === "word/document.xml" && f.originalSize < 50 * 1024 * 1024 }); } catch { throw new Error("Document Word illisible ou endommagé."); }
  const xml = files["word/document.xml"];
  if (!xml) throw new Error("Document Word sans contenu texte.");
  return new TextDecoder().decode(xml)
    .replace(/<w:tab\/>/g, "\t").replace(/<w:br[^>]*\/>/g, "\n").replace(/<\/w:p>/g, "\n\n")
    .replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

export async function extractFileText(bytes: Uint8Array, mime: string): Promise<string> {
  let text: string;
  if (mime === "application/pdf") {
    const pdf = await getDocumentProxy(bytes);
    const r = await extractText(pdf, { mergePages: false });
    text = (r.text as string[]).map((p, i) => `[Page ${i + 1}]\n${p}`).join("\n\n");
  } else if (mime.includes("wordprocessingml")) {
    text = docxToText(bytes);
  } else {
    text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    if (mime === "text/html") text = htmlToText(text);
  }
  return text.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/[ \t]{2,}/g, " ").replace(/[ \t]*\n[ \t]*/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_CHARS);
}

/** Début d'un PDF trouvé en ligne : on s'arrête dès que la place est prise, pour rester léger. */
export async function debutPdf(bytes: Uint8Array, maxChars: number, maxPages = 12): Promise<string> {
  const pdf = await getDocumentProxy(bytes); let t = "";
  for (let i = 1; i <= Math.min(maxPages, pdf.numPages) && t.length < maxChars; i++) {
    const c = await (await pdf.getPage(i)).getTextContent();
    t += `[Page ${i}]\n${c.items.map((x) => "str" in x ? x.str + (x.hasEOL ? "\n" : " ") : "").join("").replace(/[ \t]{2,}/g, " ").trim()}\n\n`;
  }
  return t.replace(/\[Page \d+\]\s*/g, "").trim() ? t.trim() : "";
}

export { chunkText } from "./chunk.ts";
