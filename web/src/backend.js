// Couche de données de l'interface.
// RemoteBackend : Supabase (Auth anonyme puis compte e-mail, Postgres protégé par RLS, Storage privé, Edge Functions).
// LocalBackend : tout sur l'appareil (localStorage), avec les outils hors ligne de demo.js.
import { couperNotifications } from './notifications.js';
import { createClient } from '@supabase/supabase-js';
import { demoAnswer } from './demo.js';

const uuid = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();

/** Lit un flux SSE envoyé par le serveur et appelle onEvent(nom, données) pour chaque événement. */
export async function readSse(response, onEvent) {
  const reader = response.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, idx); buf = buf.slice(idx + 2);
      const ev = /^event: (.+)$/m.exec(block)?.[1];
      const data = /^data: (.*)$/m.exec(block)?.[1];
      if (ev && data !== undefined) { try { onEvent(ev, JSON.parse(data)); } catch { /* événement illisible ignoré */ } }
    }
  }
}

/** Navigateur sans écran qui photographie le site à chaque mise en ligne : il voit l'accueil, sans qu'un compte invité soit créé pour lui. */
const photographe = () => /HeadlessChrome/.test(navigator.userAgent) && location.protocol === 'https:';

export class RemoteBackend {
  constructor({ supabaseUrl, supabaseKey, supabaseRegion }) {
    this.region = supabaseRegion ? `?forceFunctionRegion=${encodeURIComponent(supabaseRegion)}` : '';   // réponses calculées à côté de la base
    this.kind = 'remote';
    this.url = supabaseUrl.replace(/\/$/, '');
    this.key = supabaseKey;
    this.db = createClient(this.url, supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  }
  async init() {
    // Lien reçu par e-mail (…/connexion?token_hash=…&type=…) : la connexion est validée ici, puis l'adresse est nettoyée.
    const q = new URLSearchParams(location.search);
    const tokenHash = q.get('token_hash'), type = q.get('type');
    if (tokenHash && /^(email|magiclink|signup|email_change|recovery|invite)$/.test(type ?? '')) {
      const { error } = await this.db.auth.verifyOtp({ token_hash: tokenHash, type });
      history.replaceState(null, '', '/' + location.hash);
      this.linkResult = error ? 'expire' : 'ok';
    }
    let { data: { session } } = await this.db.auth.getSession();
    if (!session && photographe()) { this.user = { id: '00000000-0000-0000-0000-000000000000', is_anonymous: true }; return { user: { id: this.user.id, email: null, anonymous: true } }; }
    if (!session) {
      const { data, error } = await this.db.auth.signInAnonymously();
      if (error) throw new Error('Connexion impossible : ' + error.message);
      session = data.session;
    }
    this.user = session.user;
    return { user: { id: this.user.id, email: this.user.email ?? null, anonymous: Boolean(this.user.is_anonymous) } };
  }
  /** Réglages publics fixés dans la console d'administration (bandeau, maintenance, quota gratuit). */
  async publicSettings() {
    const { data } = await this.db.from('app_settings').select('key,value');
    const out = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
    if (Number.isInteger(out.free_per_day)) this.freePerDay = out.free_per_day;
    return out;
  }
  /** Ciel du moment dans une ville, pour le décor « Météo réelle ». */
  async meteo(ville) {
    const r = await fetch(`${this.url}/functions/v1/aura-fiches${this.region}`, { method: 'POST', signal: AbortSignal.timeout(12000), headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await this.token()}`, apikey: this.key }, body: JSON.stringify({ meteo: ville }) });
    return r.ok ? (await r.json()).ciel ?? null : null;
  }
  /** Modèles proposés par l'administrateur (nom d'affichage et description seulement). */
  async models() {
    const { data } = await this.db.rpc('aura_models_public');
    return data ?? [];
  }
  /** Modèles du sélecteur : liste réglée dans la console. */
  async modelesLigne() {
    const r = await fetch(`${this.url}/functions/v1/aura-fiches${this.region ? `${this.region}&` : '?'}modeles=1`, { headers: { Authorization: `Bearer ${await this.token()}`, apikey: this.key } });
    if (r.status !== 200) return [];
    const { modeles = [], aura = [] } = await r.json(); return Object.assign([...modeles], { aura });
  }
  /**
   * Clé refusée par le serveur (401) alors que le téléphone la croit bonne : elle est renouvelée. Cas réel : la double vérification de la
   * console ferme les autres sessions du même compte. Rend « ok », « invite » (nouvelle session d'invité), « perdue » (il faut se reconnecter) ou « panne ».
   */
  renouveler() {
    return this.renouvellement ??= (async () => {
      const { data, error } = await this.db.auth.refreshSession().catch((e) => ({ data: {}, error: e }));
      if (data?.session) return 'ok';
      if (!error || error.name === 'AuthRetryableFetchError' || error.status >= 500 || error.status === 429) return 'panne';
      if (this.user && !this.user.is_anonymous) return 'perdue';   // jamais un compte invité à la place d'un vrai compte : ses conversations sembleraient effacées
      const neuf = await this.db.auth.signInAnonymously().catch(() => null);
      if (!neuf?.data?.session) return 'panne';
      this.user = neuf.data.session.user; return 'invite';
    })().finally(() => { this.renouvellement = null; });
  }
  async token() { const { data } = await this.db.auth.getSession(); return data.session?.access_token ?? ''; }
  /** Réveille les fonctions avant la première question (au plus toutes les 4 minutes) : aucun quota, aucun message. */
  async reveiller(...fonctions) {
    this.reveils ??= {};
    await Promise.all(fonctions.filter((f) => !(Date.now() - (this.reveils[f] ?? 0) < 240_000)).map(async (f) => {
      this.reveils[f] = Date.now();
      try { const r = await fetch(`${this.url}/functions/v1/${f}${this.region}`, { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await this.token()}`, apikey: this.key } }); if (r.status === 502 || r.status === 504) this.region = ''; } catch { this.reveils[f] = 0; }
    }));
  }
  /** Retour sur la conversation orale après une autre application : ce que le téléphone a coupé (durée, micro, piste). Aucun mot, aucun contenu. */
  async etatOral({ gel, micro, piste }) {
    try { await fetch(`${this.url}/functions/v1/aura-media${this.region ? `${this.region}&` : '?'}oral=gel${gel}-micro.${micro}-piste.${piste}`, { headers: { Authorization: `Bearer ${await this.token()}`, apikey: this.key } }); } catch { /* sans importance */ }
  }
  /** Fin d'une conversation orale : nombre de phrases lues ou muettes, d'échos et d'interruptions. Aucun mot. */
  async etatVoix({ lues, muettes, echos, coupures, sobre }) {
    try { await fetch(`${this.url}/functions/v1/aura-media${this.region ? `${this.region}&` : '?'}oral=voix-lues.${lues}-muettes.${muettes}-echos.${echos}-coupures.${coupures}-sobre.${sobre ? 1 : 0}`, { headers: { Authorization: `Bearer ${await this.token()}`, apikey: this.key } }); } catch { /* sans importance */ }
  }
  must({ data, error }) { if (error) throw new Error(error.message); return data; }

  // Profil et consentements
  async profile() { return this.must(await this.db.from('profiles').select('display_name,memory_enabled,proactive_enabled,private_docs_enabled,voice_enabled,is_anonymous,role,email_digest').eq('id', this.user.id).maybeSingle()) ?? {}; }
  async updateProfile(patch) { this.must(await this.db.from('profiles').update(patch).eq('id', this.user.id)); }
  async balance() {
    // Le solde est calculé par le serveur ; ici on le reconstitue en lecture seule à partir des tables visibles par l'utilisateur.
    const day = new Date().toISOString().slice(0, 10);
    const [ledger, usage] = await Promise.all([
      this.db.from('credit_ledger').select('delta,expires_at'),
      this.db.from('daily_usage').select('free_used').eq('day', day).maybeSingle(),
    ]);
    const paid = Math.max(0, (ledger.data ?? []).filter((l) => !l.expires_at || Date.parse(l.expires_at) > Date.now()).reduce((a, l) => a + l.delta, 0));
    const freePerDay = this.freePerDay ?? 3;
    return { paid, free_left: Math.max(0, freePerDay - (usage.data?.free_used ?? 0)), free_per_day: freePerDay };
  }
  async plans() { return this.must(await this.db.from('plans').select('code,name,kind,price_xof,credits,period_days').eq('active', true).order('sort_order')); }
  async buy(planCode, phone) {
    const { data, error } = await this.db.functions.invoke('aura-pay', { body: { action: 'init', plan_code: planCode, phone } });
    if (error) { const msg = await error.context?.json?.().then((j) => j.error).catch(() => null); throw new Error(msg || 'Paiement indisponible.'); }
    return data;
  }
  /** Démarches pas à pas : plan préparé par le serveur ; dossiers lus et cochés directement (protégés par la base). */
  async planDemarche(demande, pays) {
    const res = await fetch(`${this.url}/functions/v1/aura-demarches`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await this.token()}`, apikey: this.key }, body: JSON.stringify({ action: 'plan', demande, pays }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || 'Les démarches pas à pas sont indisponibles pour le moment.');
    return j;
  }
  async procedures() { return this.must(await this.db.from('procedures').select('id,titre,plan,checked,deadline,created_at').order('created_at', { ascending: false }).limit(50)); }
  async updateProcedure(id, patch) { this.must(await this.db.from('procedures').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)); }
  async deleteProcedure(id) { this.must(await this.db.from('procedures').delete().eq('id', id)); }
  /** Veille emploi : alertes et recherches (serveur) ; offres et profil lus directement (protégés par la base). */
  async emploi(payload) {
    const res = await fetch(`${this.url}/functions/v1/aura-emploi`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await this.token()}`, apikey: this.key }, body: JSON.stringify(payload) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || 'La veille emploi est indisponible pour le moment.');
    return j;
  }
  async candidature(offerId) { return this.emploi({ action: 'candidature', offer_id: offerId }); }
  async applications() { return this.must(await this.db.from('job_applications').select('id,offer_id,title,company,url,contact_email,status,applied_at,follow_up_at').order('applied_at', { ascending: false }).limit(200)); }
  async addApplication(row) { this.must(await this.db.from('job_applications').insert(row)); }
  async updateApplication(id, patch) { this.must(await this.db.from('job_applications').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)); }
  async deleteApplication(id) { this.must(await this.db.from('job_applications').delete().eq('id', id)); }
  async alertes() { return this.must(await this.db.from('job_alerts').select('id,metier,lieu,teletravail,last_run_at').order('created_at')); }
  async offres() { return this.must(await this.db.from('job_offers').select('id,title,company,location,url,source,snippet,posted_at,is_new,saved,created_at').order('created_at', { ascending: false }).limit(150)); }
  async newOffersCount() { const { count } = await this.db.from('job_offers').select('id', { count: 'exact', head: true }).eq('is_new', true); return count ?? 0; }
  async markOffers(ids) { this.must(await this.db.from('job_offers').update({ is_new: false }).in('id', ids)); }
  async saveOffer(id, saved) { this.must(await this.db.from('job_offers').update({ saved }).eq('id', id)); }
  async deleteOffer(id) { this.must(await this.db.from('job_offers').delete().eq('id', id)); }
  async setEmailDigest(on) { this.must(await this.db.from('profiles').update({ email_digest: Boolean(on) }).eq('id', this.user.id)); }
  async jobProfile() { return (this.must(await this.db.from('profiles').select('job_profile').eq('id', this.user.id).maybeSingle()))?.job_profile ?? ''; }
  async saveJobProfile(text) { this.must(await this.db.from('profiles').update({ job_profile: text || null }).eq('id', this.user.id)); }
  /** Mode Apprendre : leçon, révision ou enregistrement d'un résultat. */
  async apprendre(payload) {
    const res = await fetch(`${this.url}/functions/v1/aura-apprendre`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await this.token()}`, apikey: this.key }, body: JSON.stringify(payload) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || 'Le mode Apprendre est indisponible pour le moment.');
    return j;
  }
  async progres() { return this.must(await this.db.from('learning_progress').select('id,sujet,titre,niveau,score,total,revision,erreurs,created_at').order('created_at', { ascending: false }).limit(30)); }
  /** Aura Premium : état (« statut ») ou lien de paiement par carte (« carte »). */
  async premium(action = 'statut') {
    const { data, error } = await this.db.functions.invoke('aura-abonnement', { body: { action } });
    if (error) { const msg = await error.context?.json?.().then((j) => j.error).catch(() => null); throw new Error(msg || 'Abonnement indisponible pour le moment.'); }
    return data;
  }
  async payStatus() { const { data } = await this.db.functions.invoke('aura-pay', { body: { action: 'status' } }); return data ?? { configured: false }; }
  async checkPayment(reference) { const { data } = await this.db.functions.invoke('aura-pay', { body: { action: 'check', reference } }); return data; }

  // Compte : passage d'un compte invité à un compte e-mail (conserve conversations et crédits).
  async upgradeEmail(email) { this.must(await this.db.auth.updateUser({ email })); }
  /** Code reçu par e-mail (6 à 10 chiffres) : connexion, ou confirmation d'adresse pour un compte invité. */
  async verifyCode(email, code) {
    const token = String(code).replace(/\D/g, '');
    let last = null;
    for (const type of ['email', 'email_change']) {
      const { error } = await this.db.auth.verifyOtp({ email, token, type });
      if (!error) return;
      last = error;
    }
    throw new Error(/expired|invalid/i.test(last?.message ?? '') ? 'Code incorrect ou expiré. Vérifiez le dernier e-mail reçu.' : (last?.message ?? 'Code refusé.'));
  }
  async signInEmail(email) { this.must(await this.db.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.href.split('#')[0] } })); }
  async signOut() { await couperNotifications(this).catch(() => {}); await this.db.auth.signOut(); }
  async clePush() { return this.must(await this.db.rpc('aura_push_publique')); }
  async poserAppareil(adresse) { this.must(await this.db.rpc('aura_appareil_poser', { p_adresse: adresse })); }
  async retirerAppareil(adresse) { this.must(await this.db.rpc('aura_appareil_retirer', { p_adresse: adresse })); }

  // Projets
  async projects() { return this.must(await this.db.from('projects').select('id,name,description,instructions,updated_at').eq('archived', false).order('updated_at', { ascending: false })); }
  async saveProject(p) {
    const row = { name: p.name, description: p.description || null, instructions: p.instructions || null, updated_at: nowIso() };
    if (p.id) { this.must(await this.db.from('projects').update(row).eq('id', p.id)); return p.id; }
    return this.must(await this.db.from('projects').insert({ ...row, user_id: this.user.id }).select('id').single()).id;
  }
  async deleteProject(id) { this.must(await this.db.from('projects').delete().eq('id', id)); }
  // Tâches et décisions des projets.
  async elements() { return this.must(await this.db.from('projet_elements').select('id,project_id,genre,texte,echeance,fait,raison,condition,blocage,aide,created_at').order('created_at', { ascending: false }).limit(500)); }
  async addElement({ projectId, genre, texte, echeance = null, raison = null, condition = null }) { this.must(await this.db.from('projet_elements').insert({ user_id: this.user.id, project_id: projectId, genre, texte, echeance, raison, condition })); }
  async setElement(id, patch) { this.must(await this.db.from('projet_elements').update(patch).eq('id', id)); }
  async deleteElement(id) { this.must(await this.db.from('projet_elements').delete().eq('id', id)); }
  // Suivi d'exploitation : paramètres (avec leurs deux derniers relevés) et relevés.
  async parametres(projectId = null) {
    let q = this.db.from('exploitation_parametres').select('id,project_id,nom,repere,unite,mini,maxi,releves:exploitation_releves(valeur,mesure_le)').order('created_at').order('mesure_le', { referencedTable: 'releves', ascending: false }).limit(2, { referencedTable: 'releves' }).limit(300); if (projectId) q = q.eq('project_id', projectId);
    return this.must(await q);
  }
  async addParametre(p) { this.must(await this.db.from('exploitation_parametres').insert({ user_id: this.user.id, ...p })); }
  async setParametre(id, patch) { this.must(await this.db.from('exploitation_parametres').update(patch).eq('id', id)); }
  async deleteParametre(id) { this.must(await this.db.from('exploitation_parametres').delete().eq('id', id)); }
  async releves({ parametreId = null, projectId = null, de = null, a = null }) {
    let q = this.db.from('exploitation_releves').select(`id,parametre_id,valeur,mesure_le,note${projectId ? ',exploitation_parametres!inner(project_id)' : ''}`).order('mesure_le', { ascending: false }).limit(projectId ? 1000 : 500);
    if (parametreId) q = q.eq('parametre_id', parametreId); if (projectId) q = q.eq('exploitation_parametres.project_id', projectId); if (de) q = q.gte('mesure_le', de); if (a) q = q.lte('mesure_le', a);
    return this.must(await q);
  }
  /** Nombre de relevés vraiment enregistrés : un relevé déjà présent à la même minute n'est pas remplacé. */
  async addReleves(l) { return this.must(await this.db.from('exploitation_releves').upsert(l.map((r) => ({ user_id: this.user.id, ...r })), { onConflict: 'parametre_id,mesure_le', ignoreDuplicates: true }).select('id')).length; }
  async deleteReleve(id) { this.must(await this.db.from('exploitation_releves').delete().eq('id', id)); }
  /** Discussions où Aura a cherché sur internet, les plus récentes d'abord. */
  async recherches() {
    const l = this.must(await this.db.from('messages').select('conversation_id,created_at,conversations(title)').eq('user_id', this.user.id).eq('used_web', true).order('created_at', { ascending: false }).limit(30)), vues = new Map();
    for (const m of l) if (m.conversations && !vues.has(m.conversation_id)) vues.set(m.conversation_id, { id: m.conversation_id, title: m.conversations.title, le: m.created_at });
    return [...vues.values()];
  }

  // Conversations
  async conversations(projectId) {
    let q = this.db.from('conversations').select('id,title,project_id,updated_at').order('updated_at', { ascending: false }).limit(60);
    if (projectId) q = q.eq('project_id', projectId);
    return this.must(await q);
  }
  async messages(conversationId) {
    const rows = this.must(await this.db.from('messages').select('id,role,content,status,model,created_at,message_sources(position,source_type,url,title,publisher,snippet,cited)').eq('conversation_id', conversationId).order('created_at'));
    return rows.filter((m) => m.status !== 'streaming').map((m) => ({ id: m.id, role: m.role, content: m.content, modele: m.model, failed: m.status === 'failed', sources: (m.message_sources ?? []).sort((a, b) => a.position - b.position).map((s) => ({ n: s.position, type: s.source_type, url: s.url, title: s.title, publisher: s.publisher, snippet: s.snippet, cited: s.cited })) }));
  }
  async renameConversation(id, title) { this.must(await this.db.from('conversations').update({ title }).eq('id', id)); }
  async moveConversation(id, projectId) { this.must(await this.db.from('conversations').update({ project_id: projectId }).eq('id', id)); }
  /** Aura peut-elle relire les autres conversations de cette personne ? Oui, sauf si elle l'a arrêté (réglage suivi sur tous ses appareils). */
  /** Accord pour l'entraînement du modèle d'Aura : éteint au départ ; la date fixe ce qui peut servir (jamais ce qui a été écrit avant). */
  get accordEntrainement() { return Boolean(this.user?.user_metadata?.entrainement_depuis); }
  async setAccordEntrainement(oui) { const { data, error } = await this.db.auth.updateUser({ data: { entrainement_depuis: oui ? new Date().toISOString() : null } }); if (error) throw new Error('Réglage non enregistré : réessayez.'); this.user = data.user ?? this.user; }
  get rappel() { return this.user?.user_metadata?.rappel !== false; }
  async setRappel(oui) { const { data, error } = await this.db.auth.updateUser({ data: { rappel: oui } }); if (error) throw new Error('Réglage non enregistré : réessayez.'); this.user = data.user ?? this.user; }
  async deleteConversation(id) { this.must(await this.db.from('conversations').delete().eq('id', id)); }
  async feedback(messageId, rating, reason) { this.must(await this.db.from('feedback').upsert({ message_id: messageId, user_id: this.user.id, rating, reason: reason ?? null })); }

  /** Envoie une question ; les événements arrivent en direct. Renvoie une fonction d'annulation. */
  ask(payload, onEvent) {
    const ctrl = new AbortController();
    const call = async (fn) => fetch(`${this.url}/functions/v1/${fn}${this.region}`, { method: 'POST', signal: ctrl.signal, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await this.token()}`, apikey: this.key }, body: JSON.stringify({ ...payload, ...(this.rappel ? {} : { rappel: false }), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(localStorage.getItem('aura-voir-public') === 'oui' ? { as_public: true } : {}) }) });
    (async () => {
      let res = await call('aura-fiches');
      if (res.status === 401) {
        const r = await this.renouveler();
        if (r === 'perdue') return onEvent('error', { code: 'session', message: 'Votre connexion à Aura a pris fin sur cet appareil. Reconnectez-vous pour continuer : votre question est gardée.' });
        if (r === 'invite') payload = { ...payload, conversation_id: undefined, project_id: undefined };   // rattachés à l'ancienne session
        if (r !== 'panne') res = await call('aura-fiches');
      }
      if (this.region && (res.status === 502 || res.status === 504)) { this.region = ''; res = await call('aura-fiches'); }   // région en panne : la plus proche
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        onEvent('error', { code: j.code ?? 'http', message: j.error ?? `Le service a répondu ${res.status}.`, balance: j.balance });
        return;
      }
      await readSse(res, onEvent);
    })().catch((e) => { if (e.name !== 'AbortError') onEvent('error', { code: 'reseau', message: 'Connexion perdue. Vérifiez votre réseau et réessayez.' }); });
    return () => ctrl.abort();
  }

  /** Code dont l'essai a échoué : Aura le corrige et met à jour sa réponse. */
  async corrigerCode(messageId, bloc, erreur) {
    const res = await fetch(`${this.url}/functions/v1/aura-fiches`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await this.token()}`, apikey: this.key }, body: JSON.stringify({ correction: { message_id: messageId, bloc, erreur: erreur.slice(-2500) } }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.texte) throw new Error(j.error || 'Correction impossible pour le moment.');
    return j;
  }

  // Documents et code versionnés
  async documents(projectId) {
    let q = this.db.from('documents').select('id,title,kind,language,current_version,project_id,updated_at').order('updated_at', { ascending: false }).limit(100);
    if (projectId) q = q.eq('project_id', projectId);
    return this.must(await q);
  }
  async createDocument({ title, kind, language, projectId, conversationId, content, author = 'user', note }) {
    const id = this.must(await this.db.from('documents').insert({ user_id: this.user.id, title, kind, language: language || null, project_id: projectId || null, conversation_id: conversationId || null }).select('id').single()).id;
    await this.saveVersion(id, content, author, note);
    return id;
  }
  async saveVersion(docId, content, author = 'user', note = null) {
    this.must(await this.db.from('document_versions').insert({ document_id: docId, user_id: this.user.id, content, author, note, version: 1 }));
  }
  async versions(docId) { return this.must(await this.db.from('document_versions').select('version,author,note,created_at').eq('document_id', docId).order('version', { ascending: false })); }
  async version(docId, v) { return this.must(await this.db.from('document_versions').select('content').eq('document_id', docId).eq('version', v).single()).content; }
  async renameDocument(id, title) { this.must(await this.db.from('documents').update({ title }).eq('id', id)); }
  async deleteDocument(id) { this.must(await this.db.from('documents').delete().eq('id', id)); }

  // Fichiers privés
  async files() { return this.must(await this.db.from('files').select('id,name,mime_type,size_bytes,status,error,chunk_count,project_id,created_at').order('created_at', { ascending: false })); }
  async uploadFile(file, projectId) {
    const id = uuid();
    const name = file.name.replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 200);
    const up = await this.db.storage.from('aura-files').upload(`${this.user.id}/${id}/${name}`, file, { contentType: file.type || 'application/octet-stream', upsert: false });
    if (up.error) throw new Error(/mime|type/i.test(up.error.message) ? 'Format non accepté.' : /size|large/i.test(up.error.message) ? 'Fichier trop lourd (10 Mo maximum).' : up.error.message);
    const { data, error } = await this.db.functions.invoke('aura-ingest', { body: { file_id: id, name, project_id: projectId || null } });
    if (error) { const msg = await error.context?.json?.().then((j) => j.error).catch(() => null); throw new Error(msg || 'Import impossible.'); }
    return data;
  }
  /** Transcription d'un audio ou d'une vidéo (fonction aura-media) ; le fichier n'est pas conservé. */
  /** Production audiovisuelle : scénario (« scenario ») ou image d'une scène (« image »). */
  async production(payload) {
    const res = await fetch(`${this.url}/functions/v1/aura-production`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await this.token()}`, apikey: this.key }, body: JSON.stringify(payload) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(j.error || 'Production impossible pour le moment.'), { code: j.code, photos: j.photos === true });
    return j;
  }
  /** Extrait filmé pour une scène : { blob, id, auteur, page }. */
  async extrait(payload) {
    const res = await fetch(`${this.url}/functions/v1/aura-production`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await this.token()}`, apikey: this.key }, body: JSON.stringify({ ...payload, action: 'clip' }) });
    if (!res.ok) { const j = await res.json().catch(() => ({})); throw Object.assign(new Error(j.error || 'Extrait indisponible pour le moment.'), { code: j.code }); }
    return { ...JSON.parse(decodeURIComponent(res.headers.get('X-Aura-Clip') ?? '%7B%7D')), blob: await res.blob() };
  }
  /** Passages d'un document : traduire, corriger ou prendre des notes (fonction aura-document) ; rien n'est conservé. */
  async document(corps, signal) {
    let res; try { res = await fetch(`${this.url}/functions/v1/aura-document`, { method: 'POST', signal, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await this.token()}`, apikey: this.key }, body: JSON.stringify(corps) }); } catch { throw Object.assign(new Error(signal?.aborted ? 'Arrêté.' : 'Connexion interrompue.'), { code: signal?.aborted ? 'arret' : 'attendre' }); }
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(j.error || 'Service indisponible pour le moment.'), { code: j.code ?? (res.status >= 500 ? 'attendre' : null) });
    return j;
  }
  async transcribe(file, lang, mode, usuelles, contexte) {
    const form = new FormData(); form.append('file', file, file.name); if (lang) form.append('language', lang); if (mode) form.append('mode', mode); if (usuelles?.length) form.append('usuelles', usuelles.join(',')); if (contexte) form.append('contexte', contexte.slice(-400));
    const envoyer = async () => fetch(`${this.url}/functions/v1/aura-media${this.region}`, { method: 'POST', headers: { Authorization: `Bearer ${await this.token()}`, apikey: this.key }, body: form });
    let res = await envoyer(); if (res.status === 401 && ['ok', 'invite'].includes(await this.renouveler())) res = await envoyer();
    if (this.region && (res.status === 502 || res.status === 504)) { this.region = ''; res = await envoyer(); }
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || 'Transcription impossible.');
    return j;
  }
  /** Image privée (créée par Aura) : téléchargée avec la session de la personne, affichée en adresse locale (blob:). */
  async imageBlob(path) {
    const { data, error } = await this.db.storage.from('aura-files').download(path);
    if (error || !data) throw new Error('Image introuvable.');
    return data;
  }
  async imageUrl(path) { return URL.createObjectURL(await this.imageBlob(path)); }
  /** Documents envoyés dans les conversations (texte seul), visibles et effaçables par la personne seule. */
  async pieces() { return this.must(await this.db.from('pieces_jointes').select('id,nom,created_at').order('created_at', { ascending: false }).limit(100)); }
  async pieceDe(conversationId) { return this.must(await this.db.from('pieces_jointes').select('nom,texte').eq('conversation_id', conversationId).order('created_at', { ascending: false }).limit(1))[0] ?? null; }
  async deletePieces(ids) { this.must(await this.db.from('pieces_jointes').delete().in('id', ids)); }
  async deleteFile(f) {
    const path = this.must(await this.db.from('files').select('storage_path').eq('id', f.id).single()).storage_path;
    await this.db.storage.from('aura-files').remove([path]);
    this.must(await this.db.from('files').delete().eq('id', f.id));
  }

  // Mémoire et rappels
  async prompts() { return this.must(await this.db.from('prompts').select('id,titre,contenu,type').order('modifie_le', { ascending: false }).limit(200)); }
  async savePrompt({ id, titre, contenu, type }) {
    const l = { titre, contenu, type, modifie_le: new Date().toISOString() };
    this.must(await (id ? this.db.from('prompts').update(l).eq('id', id) : this.db.from('prompts').insert({ ...l, user_id: this.user.id })));
  }
  async deletePrompt(id) { this.must(await this.db.from('prompts').delete().eq('id', id)); }
  async conversationRole(id) { return this.must(await this.db.from('conversations').select('role_aura').eq('id', id).maybeSingle())?.role_aura ?? null; }
  async clearRole(id) { if (id) this.must(await this.db.from('conversations').update({ role_aura: null }).eq('id', id)); }
  async memories() { return this.must(await this.db.from('memories').select('id,content,origin,created_at').order('created_at', { ascending: false })); }
  async addMemory(content, origin = 'user') { this.must(await this.db.from('memories').insert({ user_id: this.user.id, content, origin })); }
  async updateMemory(id, content) { this.must(await this.db.from('memories').update({ content }).eq('id', id)); }
  async deleteMemory(id) { this.must(await this.db.from('memories').delete().eq('id', id)); }
  async taches() { return this.must(await this.db.from('taches').select('id,genre,titre,cadence,minutes,jour_semaine,prochaine,etat,derniere,resultat,conversation_id,donnees').order('created_at', { ascending: false }).limit(30)); }
  async pauseTache(id, pause) { this.must(await this.db.rpc('aura_tache_pause', { p_id: id, p_pause: pause })); }
  async supprimerTache(id) { this.must(await this.db.from('taches').delete().eq('id', id)); }
  async reminders() { return this.must(await this.db.from('reminders').select('id,title,due_at,status,origin').neq('status', 'dismissed').order('due_at')); }
  async addReminder(title, dueAt, origin = 'user') { this.must(await this.db.from('reminders').insert({ user_id: this.user.id, title, due_at: dueAt, origin })); }
  async setReminderStatus(id, status) { this.must(await this.db.from('reminders').update({ status }).eq('id', id)); }

  async deleteAllData() {
    await this.viderStockage();
    this.must(await this.db.rpc('aura_delete_my_data'));
  }
  /** Tous les fichiers de la personne : ceux qu'elle a envoyés et les images créées par Aura. */
  async viderStockage() {
    const seau = this.db.storage.from('aura-files');
    const lister = async (dossier) => {
      const trouves = [];
      for (let offset = 0; ; offset += 1000) {
        const page = this.must(await seau.list(dossier, { limit: 1000, offset }));
        for (const o of page) trouves.push(...(o.id ? [`${dossier}/${o.name}`] : await lister(`${dossier}/${o.name}`)));
        if (page.length < 1000) return trouves;
      }
    };
    const chemins = await lister(this.user.id);
    for (let i = 0; i < chemins.length; i += 500) this.must(await seau.remove(chemins.slice(i, i + 500)));
  }
  /** Supprime le compte ; « vide » quand une preuve d'achat oblige à le garder sans ses données. */
  async deleteAccount() {
    await this.viderStockage();
    const r = this.must(await this.db.rpc('aura_delete_my_account'));
    await this.db.auth.signOut({ scope: 'local' }).catch(() => {});
    return r;
  }
}

// ---------------------------------------------------------------- Hors ligne : tout reste sur l'appareil
const KEY = 'aura-local-v1';
export class LocalBackend {
  constructor() {
    this.kind = 'local';
    try { this.s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { this.s = null; }
    this.s ??= { profile: { display_name: null, memory_enabled: false, proactive_enabled: false, private_docs_enabled: true, voice_enabled: false }, projects: [], conversations: [], messages: [], documents: [], versions: [], memories: [], reminders: [] };
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* stockage plein : on continue en mémoire */ } }
  async init() { return { user: { id: 'local', email: null, anonymous: true } }; }
  async publicSettings() { return {}; }
  async models() { return []; }
  async profile() { return { ...this.s.profile }; }
  async updateProfile(p) { Object.assign(this.s.profile, p); this.save(); }
  async planDemarche() { throw new Error('Les démarches pas à pas nécessitent la connexion au serveur Aura.'); }
  async emploi() { throw new Error('La veille emploi nécessite la connexion au serveur Aura.'); }
  async newOffersCount() { return 0; }
  async apprendre() { throw new Error('Le mode Apprendre nécessite la connexion au serveur Aura.'); }
  async progres() { return []; }
  async premium() { throw new Error('Aura Premium nécessite la connexion au serveur Aura.'); }
  async payStatus() { return { configured: false }; }
  async balance() { return null; }
  async plans() { return []; }
  async buy() { throw new Error('Le paiement nécessite la connexion au serveur Aura.'); }
  async projects() { return [...this.s.projects].sort((a, b) => b.updated_at.localeCompare(a.updated_at)); }
  async saveProject(p) {
    if (p.id) { Object.assign(this.s.projects.find((x) => x.id === p.id), { ...p, updated_at: nowIso() }); this.save(); return p.id; }
    const id = uuid(); this.s.projects.push({ id, name: p.name, description: p.description || null, instructions: p.instructions || null, updated_at: nowIso() }); this.save(); return id;
  }
  async deleteProject(id) {
    this.s.projects = this.s.projects.filter((p) => p.id !== id);
    for (const c of this.s.conversations) if (c.project_id === id) c.project_id = null;
    for (const d of this.s.documents) if (d.project_id === id) d.project_id = null;
    this.s.elements = (this.s.elements ?? []).filter((e) => e.project_id !== id);
    this.save();
  }
  async elements() { return [...(this.s.elements ?? [])].reverse(); }
  async addElement({ projectId, genre, texte, echeance = null, raison = null, condition = null }) { (this.s.elements ??= []).push({ id: uuid(), project_id: projectId, genre, texte, echeance, raison, condition, blocage: null, aide: null, fait: false, created_at: nowIso() }); this.save(); }
  async setElement(id, patch) { Object.assign((this.s.elements ?? []).find((e) => e.id === id) ?? {}, patch); this.save(); }
  async deleteElement(id) { this.s.elements = (this.s.elements ?? []).filter((e) => e.id !== id); this.save(); }
  async recherches() { return []; }
  async conversations(projectId) { return this.s.conversations.filter((c) => !projectId || c.project_id === projectId).sort((a, b) => b.updated_at.localeCompare(a.updated_at)); }
  async messages(id) { return this.s.messages.filter((m) => m.conversation_id === id); }
  async renameConversation(id, title) { this.s.conversations.find((c) => c.id === id).title = title; this.save(); }
  async moveConversation(id, projectId) { this.s.conversations.find((c) => c.id === id).project_id = projectId; this.save(); }
  async deleteConversation(id) { this.s.conversations = this.s.conversations.filter((c) => c.id !== id); this.s.messages = this.s.messages.filter((m) => m.conversation_id !== id); this.save(); }
  async feedback() {}
  ask(payload, onEvent) {
    let cancelled = false;
    (async () => {
      let convId = payload.conversation_id;
      if (!convId) { convId = uuid(); this.s.conversations.push({ id: convId, title: payload.message.slice(0, 80), project_id: payload.project_id ?? null, updated_at: nowIso() }); }
      if (payload.modifie) { let n = 0; const fil = this.s.messages.filter((m) => m.conversation_id === convId), i = fil.findLastIndex((m) => m.role === 'user' && ++n === payload.modifie.rang), sortis = new Set(i < 0 ? [] : fil.slice(i)); this.s.messages = this.s.messages.filter((m) => !sortis.has(m)); }
      this.s.messages.push({ id: uuid(), conversation_id: convId, role: 'user', content: payload.message, sources: [] });
      onEvent('state', { state: 'routing' });
      await new Promise((r) => setTimeout(r, 180));
      const { text, sources } = demoAnswer(payload.message, payload.mode);
      if (sources.length) { onEvent('state', { state: 'searching' }); await new Promise((r) => setTimeout(r, 250)); }
      onEvent('sources', sources);
      onEvent('state', { state: 'writing' });
      const words = text.match(/\S+\s*/g) ?? [];
      for (let i = 0; i < words.length && !cancelled; i += 6) { onEvent('delta', { text: words.slice(i, i + 6).join('') }); await new Promise((r) => setTimeout(r, 12)); }
      if (cancelled) return;
      const id = uuid();
      this.s.messages.push({ id, conversation_id: convId, role: 'assistant', content: text, sources });
      const c = this.s.conversations.find((x) => x.id === convId); c.updated_at = nowIso();
      this.save();
      onEvent('done', { message_id: id, conversation_id: convId, charged: 0, balance: null, suggestions: {}, offline: true, cited: sources.map((s) => s.n) });
    })();
    return () => { cancelled = true; };
  }
  async documents(projectId) { return this.s.documents.filter((d) => !projectId || d.project_id === projectId).sort((a, b) => b.updated_at.localeCompare(a.updated_at)); }
  async createDocument({ title, kind, language, projectId, conversationId, content, author = 'user', note }) {
    const id = uuid();
    this.s.documents.push({ id, title, kind, language: language || null, project_id: projectId || null, conversation_id: conversationId || null, current_version: 0, updated_at: nowIso() });
    await this.saveVersion(id, content, author, note);
    return id;
  }
  async saveVersion(docId, content, author = 'user', note = null) {
    const d = this.s.documents.find((x) => x.id === docId);
    d.current_version += 1; d.updated_at = nowIso();
    this.s.versions.push({ document_id: docId, version: d.current_version, content, author, note, created_at: nowIso() });
    this.save();
  }
  async versions(docId) { return this.s.versions.filter((v) => v.document_id === docId).sort((a, b) => b.version - a.version).map(({ content: _c, ...v }) => v); }
  async version(docId, v) { return this.s.versions.find((x) => x.document_id === docId && x.version === v)?.content ?? ''; }
  async renameDocument(id, title) { this.s.documents.find((d) => d.id === id).title = title; this.save(); }
  async deleteDocument(id) { this.s.documents = this.s.documents.filter((d) => d.id !== id); this.s.versions = this.s.versions.filter((v) => v.document_id !== id); this.save(); }
  async files() { return []; }
  async pieces() { return []; }
  async pieceDe() { return null; }
  async deletePieces() {}
  async uploadFile() { throw new Error('L’import de fichiers nécessite la connexion au serveur Aura.'); }
  async deleteFile() {}
  async prompts() { return [...(this.s.prompts ?? [])]; }
  async savePrompt({ id, ...p }) { const l = (this.s.prompts ??= []); const x = l.find((y) => y.id === id); if (x) Object.assign(x, p); else l.unshift({ id: uuid(), ...p }); this.save(); }
  async deletePrompt(id) { this.s.prompts = (this.s.prompts ?? []).filter((x) => x.id !== id); this.save(); }
  async memories() { return [...this.s.memories]; }
  async addMemory(content, origin = 'user') { this.s.memories.unshift({ id: uuid(), content, origin, created_at: nowIso() }); this.save(); }
  async updateMemory(id, content) { const m = this.s.memories.find((x) => x.id === id); if (m) m.content = content; this.save(); }
  async deleteMemory(id) { this.s.memories = this.s.memories.filter((m) => m.id !== id); this.save(); }
  async reminders() { return this.s.reminders.filter((r) => r.status !== 'dismissed').sort((a, b) => a.due_at.localeCompare(b.due_at)); }
  async addReminder(title, dueAt, origin = 'user') { this.s.reminders.push({ id: uuid(), title, due_at: dueAt, status: 'active', origin }); this.save(); }
  async setReminderStatus(id, status) { this.s.reminders.find((r) => r.id === id).status = status; this.save(); }
  async deleteAllData() { localStorage.removeItem(KEY); this.s = new LocalBackend().s; }
  async upgradeEmail() { throw new Error('Disponible une fois Aura connectée à son serveur.'); }
  async signInEmail() { throw new Error('Disponible une fois Aura connectée à son serveur.'); }
  async verifyCode() { throw new Error('Disponible une fois Aura connectée à son serveur.'); }
}
