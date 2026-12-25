// Flux « Server-Sent Events » envoyé au navigateur (lu avec fetch + ReadableStream, car EventSource ne sait pas faire de POST).
export type AuraEvent =
  | { event: "state"; data: { state: "routing" | "searching" | "thinking" | "writing" } }
  | { event: "route"; data: Record<string, unknown> }
  | { event: "sources"; data: PublicSource[] }
  | { event: "delta"; data: { text: string } }
  | { event: "texte"; data: { text: string } }   // réponse complète, envoyée avant son enregistrement (conversation orale)
  | { event: "replace"; data: { text: string; seul?: boolean } }
  | { event: "notice"; data: { text: string } }
  | { event: "done"; data: Record<string, unknown> }
  | { event: "error"; data: { code: string; message: string } };

export interface PublicSource { n: number; type: "web" | "local" | "file"; title: string; url: string | null; publisher: string | null; snippet: string; date?: string | null; trust?: number | null; suspicious?: boolean }

export function sseStream() {
  const enc = new TextEncoder();
  let ctrl!: ReadableStreamDefaultController<Uint8Array>;
  let closed = false;
  const gone = new AbortController();   // déclenché quand le navigateur ferme la connexion
  const stream = new ReadableStream<Uint8Array>({ start(c) { ctrl = c; }, cancel() { closed = true; gone.abort(); } });
  return {
    stream,
    get closed() { return closed; },
    /** Annulé quand l'utilisateur quitte : sert à arrêter une génération en cours. */
    signal: gone.signal,
    send(e: AuraEvent) {
      if (closed) return;
      try { ctrl.enqueue(enc.encode(`event: ${e.event}\ndata: ${JSON.stringify(e.data)}\n\n`)); } catch { closed = true; }
    },
    close() { if (!closed) { closed = true; try { ctrl.close(); } catch { /* déjà fermé */ } } },
  };
}

export function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    // Sans cette ligne, le navigateur redemande l'autorisation avant chaque message (0,2 à 0,3 s perdues à chaque fois).
    "Access-Control-Max-Age": "7200",
    "Vary": "Origin",
  };
}
export const json = (body: unknown, status: number, cors: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });
