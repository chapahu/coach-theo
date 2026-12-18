/* Coach Théo : la page Course de PYL (PYL/app/src/main/assets/index.html : renderRun, fonctions cx…,
   pop-ups runSheetHTML / cxPop), seule, sans le reste de Win. (brief, habitudes, renfo…).
   Différences avec PYL :
   - les données : data/sport.json du dépôt privé chapahu/coach-theo-data, lu par l'API GitHub avec un jeton
     fine-grained (ce seul dépôt, Contents: Read and write) que Théo colle une fois ; gardé dans localStorage,
     jamais dans le code. La dernière version reçue est gardée pour la lecture hors connexion.
   - la note pour le coach : écrite dans data/coach-note.json par la même API (au lieu du pont Kotlin).
   - pas de renfo, pas d'agenda, pas de valeurs de départ de Hugo (voir run.js).
   - ?demo : lit exemple/sport.json (données inventées) pour tester sans jeton. */
"use strict";

const REPO = "chapahu/coach-theo-data";
const API = `https://api.github.com/repos/${REPO}/contents/`;
const TOKEN_KEY = "ct-token", SPORT_KEY = "ct-sport", THEME_KEY = "ct-theme";
const DEMO = new URLSearchParams(location.search).has("demo");
const HOURS = "7h05, 10h05, 13h05, 16h05, 19h05, 22h05";

/* ---------- Petits outils, tolérants aux champs manquants (repris de PYL) ---------- */
const arr = x => Array.isArray(x) ? x : [];
const obj = x => (x && typeof x === "object" && !Array.isArray(x)) ? x : {};
const str = x => (x === null || x === undefined) ? "" : String(x);
const esc = s => str(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeJSON = s => { try { return JSON.parse(s); } catch (e) { return null; } };
const store = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } },
  del: k => { try { localStorage.removeItem(k); } catch (e) { /* stockage indisponible */ } },
};

const icon = name => `<svg class="ico" viewBox="0 0 24 24">${{
  back: '<path d="M15 6l-6 6 6 6"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/>',
}[name]}</svg>`;
// Icônes des maquettes 2027 (traits de 1,8), celles de la page Course
const MQ = {
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  shoe: '<path d="M3 16h18v2H3zM3 16c0-3 1-7 3-9l3 3 3-1 3 3c3 0 6 1 6 4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  gauge: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/>',
};
const mq = (name, size = 16, sw = 1.8) => `<svg class="mq" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${MQ[name] || ""}</svg>`;

// Markdown léger : **gras**, *italique*, listes "- ", paragraphes
function md(text) {
  const blocks = str(text).replace(/\r/g, "").split(/\n{2,}/);
  return blocks.map(block => {
    const lines = block.split("\n");
    let html = "", list = [];
    const flush = () => { if (list.length) { html += "<ul>" + list.map(l => "<li>" + inline(l) + "</li>").join("") + "</ul>"; list = []; } };
    let para = [];
    const flushP = () => { if (para.length) { html += "<p>" + para.map(inline).join("<br>") + "</p>"; para = []; } };
    for (const line of lines) {
      const m = line.match(/^\s*[-•*]\s+(.*)$/);
      if (m) { flushP(); list.push(m[1]); } else if (line.trim()) { flush(); para.push(line); }
    }
    flushP(); flush();
    return html;
  }).join("");
}
function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1<em>$2</em>");
}

// Date du jour en heure de Paris (AAAA-MM-JJ)
const todayISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
function shortDate(iso) {
  const d = new Date(str(iso) + "T12:00:00");
  if (isNaN(d)) return "";
  const s = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ---------- Nuit et jour (bouton soleil / lune) ---------- */
let theme = store.get(THEME_KEY) === "jour" ? "jour" : "nuit";
function applyTheme() {
  const h = document.documentElement;
  if (theme === "jour") h.dataset.skin = "jour"; else delete h.dataset.skin;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = theme === "jour" ? "#2C3B72" : "#050914";
}
function toggleTheme() { theme = theme === "jour" ? "nuit" : "jour"; store.set(THEME_KEY, theme); applyTheme(); render(); }
function themeButton() {
  const day = theme === "jour";
  return `<button class="sky-btn" onclick="toggleTheme()" aria-label="Passer en mode ${day ? "nuit" : "jour"}">${mq(day ? "moon" : "sun", 16)}</button>`;
}

/* ---------- Le ciel (design 2027 « Montagne »), repris tel quel de PYL ---------- */
function skySVG(h, uid, withHouse, vb) {
  const day = theme === "jour", w = 390, sy = 186;
  let sky, glow, m1, snow, m2, m3, sun, stars = "";
  if (day) {
    sky = '<stop offset="0" stop-color="#2C3B72"/><stop offset=".42" stop-color="#7C6596"/><stop offset=".72" stop-color="#EE9566"/><stop offset="1" stop-color="#FFD08A"/>';
    glow = "#FFC27A"; [m1, snow, m2, m3] = ["#6E5680", "#FBE1CF", "#463657", "#2C2338"];
    sun = `<circle cx="246" cy="${sy - 50}" r="110" fill="url(#gl${uid})" opacity=".7"/><circle cx="246" cy="${sy - 50}" r="24" fill="#FFE6B0"/>`;
  } else {
    sky = '<stop offset="0" stop-color="#050914"/><stop offset=".6" stop-color="#14224A"/><stop offset="1" stop-color="#3D4F86"/>';
    glow = "#9CC4FF"; [m1, snow, m2, m3] = ["#1B2747", "#BFD3F5", "#0E1630", "#0A1020"];
    sun = `<circle cx="292" cy="${sy - 60}" r="130" fill="url(#gl${uid})" opacity=".5"/><circle cx="292" cy="${sy - 38}" r="30" fill="#9CC4FF" opacity=".9"/>`;
    stars = [[30, 40, 1], [90, 120, 1.2], [160, 30, 1], [210, 90, .8], [330, 60, 1.2], [370, 140, 1], [60, 170, .8], [250, 20, 1]]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFFFFF" opacity=".75"/>`).join("");
  }
  return `<svg class="sky-svg" aria-hidden="true" width="100%" height="${h}" viewBox="${vb || "0 0 390 300"}" preserveAspectRatio="xMidYMax slice">
<defs><linearGradient id="sk${uid}" x1="0" y1="0" x2="0" y2="1">${sky}</linearGradient>
<radialGradient id="gl${uid}"><stop offset="0" stop-color="${glow}" stop-opacity="1"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs>
<rect x="-200" width="800" height="300" fill="url(#sk${uid})"/>${stars}${sun}
<path d="M-200 ${sy + 20} L0 ${sy - 10} L60 ${sy - 70} L110 ${sy - 40} L180 ${sy - 92} L238 ${sy - 52} L292 ${sy - 86} L340 ${sy - 50} L${w} ${sy - 72} L600 ${sy - 30} L600 300 L-200 300Z" fill="${m1}"/>
<path d="M292 ${sy - 86} L306 ${sy - 68} L296 ${sy - 66} L290 ${sy - 74} L282 ${sy - 70}Z" fill="${snow}" opacity=".85"/>
<path d="M-200 ${sy + 40} L0 ${sy + 24} L70 ${sy - 12} L140 ${sy + 20} L220 ${sy + 30} L${w} ${sy + 18} L600 ${sy + 24} L600 300 L-200 300Z" fill="${m2}"/>
<path d="M-200 ${sy + 90} L0 ${sy + 80} C30 ${sy + 50} 60 ${sy + 58} 80 ${sy + 42} C100 ${sy + 28} 115 ${sy + 50} 130 ${sy + 44} L130 300 L-200 300Z" fill="${m3}"/>
<rect x="-200" y="268" width="800" height="40" style="fill:var(--bg)"/>
</svg>`;
}
const skyDate = () => { const s = new Date(todayISO() + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); return s.charAt(0).toUpperCase() + s.slice(1); };

/* ---------- Les données : sport.json du dépôt privé, par l'API GitHub ---------- */
let sport = safeJSON(store.get(SPORT_KEY));   // la dernière version reçue (lecture hors connexion)
let loadState = "", loadErr = "";             // "" | "loading" | "ok" | "offline" | "auth" | "error"
const token = () => DEMO ? "" : str(store.get(TOKEN_KEY)).trim();
const ghHeaders = accept => ({ Authorization: `Bearer ${token()}`, Accept: accept, "X-GitHub-Api-Version": "2022-11-28" });

async function loadSport() {
  if (!DEMO && !token()) return;
  loadState = "loading"; render();
  try {
    const r = DEMO ? await fetch("exemple/sport.json", { cache: "no-store" })
      : await fetch(API + "data/sport.json", { headers: ghHeaders("application/vnd.github.raw+json"), cache: "no-store" });
    if (r.status === 401 || r.status === 403 || r.status === 404) { loadState = "auth"; loadErr = `GitHub a répondu ${r.status}`; render(); return; }
    if (!r.ok) throw new Error(`GitHub a répondu ${r.status}`);
    const s = await r.json();
    sport = obj(s);
    if (!DEMO) store.set(SPORT_KEY, JSON.stringify(sport));
    loadState = "ok"; loadErr = "";
  } catch (e) {
    loadState = navigator.onLine === false ? "offline" : "error";
    loadErr = str(e && e.message);
  }
  runRerender();
}

/* Le jeton : collé une fois par Théo (écran d'accueil), gardé dans ce téléphone seulement */
function saveToken() {
  const el = document.getElementById("tok"), v = el ? el.value.trim() : "";
  if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(v)) { setupErr = "Ce n'est pas un jeton GitHub (il commence par github_pat_)."; render(); return; }
  store.set(TOKEN_KEY, v); setupErr = ""; askToken = false;
  loadSport();
}
function forgetToken() {
  if (!confirm("Retirer le jeton de ce téléphone ? Il faudra le coller de nouveau.")) return;
  store.del(TOKEN_KEY); store.del(SPORT_KEY); sport = null; loadState = ""; askToken = true; render();
}
let setupErr = "", askToken = false;
function setupHTML() {
  const standalone = window.navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  return `<header class="sky sp">${skySVG(230, "st", false)}<div class="sky-fade"></div>
    <div class="sky-in"><div class="sky-row"><span class="sky-date">${esc(skyDate())}</span>${themeButton()}</div>
      <h1 class="sky-h">Coach <b>Théo</b></h1><p class="sky-m sp">Semi de Paris · dimanche 7 mars 2027</p></div></header>
    <div class="cx-flow"><div class="cx-card ct-setup">
      ${standalone ? "" : `<div class="cx-box k-warn" style="margin:0 0 14px"><b>D'abord, l'écran d'accueil</b><p>Dans Safari : bouton Partager, puis « Sur l'écran d'accueil ». Ouvre ensuite Coach Théo depuis son icône, et colle le jeton là-bas : Safari et l'icône ne partagent pas leur mémoire.</p></div>`}
      <div class="cx-lbl">Ton jeton</div>
      <p class="cx-help">Hugo t'a envoyé un jeton (il commence par <b>github_pat_</b>). Colle-le ici une seule fois : il reste dans ce téléphone et sert seulement à lire ton plan et à envoyer tes notes au coach.</p>
      <input id="tok" class="ct-input" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…">
      ${setupErr ? `<p class="coach-st ko" style="margin-top:8px">${esc(setupErr)}</p>` : ""}
      <button class="coach-send ct-save" onclick="saveToken()">Enregistrer</button></div></div>`;
}

/* ---------- Module : Run (repris de PYL) ---------- */
const num = x => x !== undefined && x !== null && x !== "" && Number.isFinite(Number(x)) ? Number(x) : null;
const fmtNum = (x, d = 1) => Number(x).toLocaleString("fr-FR", { maximumFractionDigits: d });
const runData = () => obj(obj(sport).run);
const runAgent = date => obj(obj(runData().seances)[date]);
const stripTags = s => str(s).replace(/<[^>]+>/g, "");
const dayMonth = iso => new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

// Test et objectif qui fixent les allures : seulement ce que le coach a lu sur le Garmin de Théo (Run.pickTest)
function runTest() { return Run.pickTest(runData()); }
// Sans test du coach : pas d'allure (« …/km »), jamais celles de Hugo
const NO_PACES = { V: null, gV: null, hm: "", P: {}, verdict: "" };
function runPaces() { const t = runTest(); return Run.compute(t.d, t.t, t.g) || NO_PACES; }
// EF au cœur : la cible précise dans la page, la plage seulement sur la montre ; null tant que le coach ne l'a pas fixée
function runEf() { const e = Run.efBpm(runData()); return e ? { ...e, exact: true } : null; }
const runFill = (text, P) => Run.fill(text, P.P, v => `<span class="pv">${esc(v)}</span>`, runEf());

/* Note pour le coach : Théo écrit ce qu'il veut (sensations, contraintes de planning), l'envoie, la page la dépose
   dans data/coach-note.json du dépôt privé. Le coach l'applique au passage suivant, écrit sport.json → run.reponse
   (avec note_id = id de la note) et vide le fichier ; la page vide alors l'encadré. */
const COACH_KEY = "ct-coach-note";
let coachSending = false, coachErr = "", runDirty = false;
function coachState() {
  const s = obj(safeJSON(store.get(COACH_KEY)));
  return { texte: str(s.texte), sentId: str(s.sentId), sentAt: str(s.sentAt), sentTexte: str(s.sentTexte) };
}
function coachSave(s) { store.set(COACH_KEY, JSON.stringify(s)); }
// Le coach a répondu à la note envoyée : on vide l'encadré (sauf si Théo l'a modifiée depuis)
function coachSync() {
  const s = coachState(), rep = obj(runData().reponse);
  if (!s.sentId || str(rep.note_id) !== s.sentId) return s;
  const n = { texte: s.texte === s.sentTexte ? "" : s.texte, sentId: "", sentAt: "", sentTexte: "" };
  coachSave(n);
  return n;
}
function coachStatus(s) {
  if (coachSending) return ["", "Envoi…"];
  if (coachErr) return ["ko", coachErr];
  if (s.sentId && s.texte === s.sentTexte) {
    const t = new Date(s.sentAt);
    return ["ok", `Envoyée${isNaN(t) ? "" : " à " + t.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} · le coach l'applique à son prochain passage (${HOURS}).`];
  }
  if (s.sentId) return ["", "Modifiée depuis l'envoi : renvoie-la pour que le coach lise la nouvelle version."];
  return ["", "Sensations, fatigue, contraintes (« mardi je ne peux pas courir »)… Le coach adapte les séances."];
}
function coachNoteHTML() {
  const s = coachSync(), [cls, msg] = coachStatus(s);
  const pending = s.sentId && s.texte === s.sentTexte;
  return `<div class="coach">
    <textarea id="coach-txt" rows="3" maxlength="3000" placeholder="Comment tu te sens, ce qui coince dans ton planning…"
      oninput="coachInput(this.value)" onblur="coachBlur()">${esc(s.texte)}</textarea>
    <div class="coach-foot"><p id="coach-st" class="coach-st ${cls}">${esc(msg)}</p>
      <button id="coach-btn" class="coach-send" onclick="coachSend()" ${coachSending || pending || !s.texte.trim() ? "disabled" : ""}>${s.sentId && !pending ? "Renvoyer" : "Envoyer"}</button></div></div>`;
}
function coachInput(v) {
  const s = coachState();
  s.texte = v; coachErr = "";
  coachSave(s);
  const [cls, msg] = coachStatus(s), st = document.getElementById("coach-st"), b = document.getElementById("coach-btn");
  if (st) { st.className = "coach-st " + cls; st.textContent = msg; }
  if (b) {
    const pending = s.sentId && s.texte === s.sentTexte;
    b.disabled = coachSending || pending || !v.trim();
    b.textContent = s.sentId && !pending ? "Renvoyer" : "Envoyer";
  }
}
const typing = () => { const a = document.activeElement; return !!a && (a.id === "coach-txt" || a.classList.contains("ct-q")); };
function coachBlur() { if (runDirty) { runDirty = false; setTimeout(() => { if (!typing()) render(); }, 0); } }
// Rendu de la page sans casser une saisie en cours (la note, ou les questions du coach)
function runRerender() { if (typing()) runDirty = true; else render(); }
// Texte UTF-8 → base64 (l'API GitHub veut le contenu en base64)
const b64 = text => { const b = new TextEncoder().encode(text); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
async function putCoachNote(payload) {
  const url = API + "data/coach-note.json";
  const cur = await fetch(url, { headers: ghHeaders("application/vnd.github+json"), cache: "no-store" });
  if (cur.status === 401 || cur.status === 403) throw new Error("Jeton refusé par GitHub.");
  const sha = cur.ok ? str(obj(await cur.json()).sha) : "";
  const r = await fetch(url, {
    method: "PUT", headers: { ...ghHeaders("application/vnd.github+json"), "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Note de Théo pour le coach", content: b64(payload), ...(sha ? { sha } : {}) }),
  });
  if (!r.ok) throw new Error(r.status === 409 ? "Conflit avec le coach, réessaie dans une minute." : `GitHub a répondu ${r.status}.`);
}
function coachSend() {
  const s = coachState(), texte = s.texte.trim();
  if (!texte || coachSending) return;
  const id = new Date().toISOString();
  const payload = JSON.stringify({ id, texte, envoye_le: id }, null, 2) + "\n";
  coachSending = true; coachErr = "";
  coachPending = { id, texte: s.texte };
  render();
  if (DEMO) { setTimeout(() => onCoachNoteSent(true, ""), 300); return; }   // démo : envoi simulé
  putCoachNote(payload).then(() => onCoachNoteSent(true, ""), e => onCoachNoteSent(false, navigator.onLine === false ? "Pas de connexion : réessaie plus tard." : str(e && e.message)));
}
let coachPending = null;
function onCoachNoteSent(ok, msg) {
  coachSending = false;
  if (ok && coachPending) {
    const s = coachState();
    coachSave({ texte: s.texte, sentId: coachPending.id, sentAt: coachPending.id, sentTexte: coachPending.texte });
  } else coachErr = msg || "Envoi impossible, réessaie.";
  coachPending = null;
  runRerender();
}
const fmtWhen = iso => { const t = new Date(iso); return isNaN(t) ? "" : `${t.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} · ${t.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`; };

/* ---------- Les questions du coach (première fois) ----------
   Théo y répond dans la page ; ses réponses partent au coach comme une note (data/coach-note.json). Le coach les garde
   dans le dépôt privé (data/profil.md), s'en sert pour adapter le plan, et répond dans son mot. La carte disparaît une
   fois les réponses envoyées (ct-questions-envoyees) ou quand le coach les a reçues (run.profil). */
const QUESTIONS = [
  ["Ton niveau aujourd'hui", "Depuis quand tu cours ? Combien de sorties et de km par semaine ces dernières semaines ?"],
  ["Tes chronos", "Tes meilleurs temps récents (5 km, 10 km, semi…) et quand ?"],
  ["Ton objectif", "Un temps en tête pour le semi, ou tu laisses le coach le fixer ?"],
  ["Blessures", "Une blessure, ou une douleur qui revient ? Où, depuis quand ?"],
  ["Ton planning", "Combien de sorties par semaine tu peux faire (le plan en prévoit 6) ? Des jours où tu ne peux jamais courir ?"],
  ["Où tu cours", "Tu as accès à une piste ? À des côtes ? Tu cours plutôt sur route, en parc, sur tapis ?"],
  ["Tes chaussures", "Quels modèles, et environ combien de km chacune ? Des carbones ? Elles sont enregistrées dans Garmin Connect ?"],
  ["Le ton du coach", "Comme celui de Hugo (un coach qui chambre, à la Philippe Lucas), plus doux, ou plus sec ?"],
  ["Autre chose", "Travail, sommeil, voyages ou courses prévus d'ici mars, ce que tu veux que le coach sache."],
];
const Q_KEY = "ct-questions", Q_SENT = "ct-questions-envoyees";
const qDraft = () => { const a = safeJSON(store.get(Q_KEY)); return Array.isArray(a) ? a.map(str) : []; };
function qInput(i, v) { const a = qDraft(); a[i] = v; store.set(Q_KEY, JSON.stringify(a)); const b = document.getElementById("q-send"); if (b) b.disabled = !a.some(x => x.trim()); }
const qDone = () => !!store.get(Q_SENT) || !!obj(runData().profil).recu_le;
function qSend() {
  const a = qDraft();
  if (!a.some(x => x.trim()) || coachSending) return;
  const texte = "Mes réponses aux questions du coach :\n\n" + QUESTIONS.map(([t, q], i) => `${i + 1}. ${t} : ${q}\n→ ${a[i] && a[i].trim() ? a[i].trim() : "(pas de réponse)"}`).join("\n\n");
  coachSave({ ...coachState(), texte });
  store.set(Q_SENT, new Date().toISOString());
  runPop = null; document.documentElement.classList.remove("rs-lock");
  coachSend();
}
function qBody() {
  const a = qDraft();
  return `<p class="cx-help">Le coach a besoin de te connaître pour adapter le plan. Réponds comme tu veux, en quelques mots : tout part d'un coup, et il te répond dans son mot.</p>
    ${QUESTIONS.map(([t, q], i) => `<label class="ct-ql"><b>${i + 1}. ${esc(t)}</b><span>${esc(q)}</span>
      <textarea class="ct-q" rows="2" oninput="qInput(${i}, this.value)" onblur="coachBlur()">${esc(a[i] || "")}</textarea></label>`).join("")}
    <button id="q-send" class="coach-send ct-save" onclick="qSend()" ${a.some(x => x.trim()) ? "" : "disabled"}>Envoyer au coach</button>`;
}
// Ouvre la case pour écrire au coach (depuis son mot)
function replyCoach() {
  goBack();
  const t = document.getElementById("coach-txt");
  if (t) { t.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => t.focus(), 350); }
}

/* ---------- Course : une page qu'on lit de haut en bas ----------
   Les détails s'ouvrent dans des pop-ups par le bas (runPop) : "conseil", "coach", "eff:AAAA-MM-JJ" (une séance
   analysée) ou une date (la fiche du jour). Tap à côté ou × : fermés (goBack). Une séance changée par le coach
   s'affiche directement à la place de celle du plan (Run.actual). */
let runPop = null;
function runPopSet(v) {
  runPop = v || null;
  document.documentElement.classList.toggle("rs-lock", !!runPop);
  runDirty = false;
  render();
}
function runOpen(v) { if (v === "plan") runOpenWeeks = null; navTo({ runView: v }); }

const runDay = date => Run.actual(Run.sessionOn(date), runAgent(date));   // la séance réelle du jour
const runIsRun = e => !/v[ée]lo|natation|nage|marche|rando|muscu|renfo/i.test(str(e.sport));
const runEfforts = () => arr(obj(sport).efforts).map(obj).filter(e => e.date && runIsRun(e)).sort((a, b) => a.date < b.date ? 1 : -1);
const runEffortOn = date => runEfforts().find(e => e.date === date) || null;
const runRel = iso => { const t = todayISO(); return iso === t ? "Aujourd'hui" : iso === Run.addDays(t, -1) ? "Hier" : shortDate(iso); };
// Texte d'une séance : celui du plan, ou la nouvelle séance du coach (allures écrites en clair mises en avant)
const runHi = h => h.replace(/(^|[^>\d:–-])(\d{1,2}:\d{2}(?:[–-]\d{1,2}:\d{2})?\s?\/km)/g, '$1<span class="pv">$2</span>');
function runHTML(v, P) {
  if (!v.changed) return runFill(v.text, P);
  return runHi(Run.fill(inline(v.text), P.P, x => `<span class="pv">${esc(x)}</span>`, runEf()));
}
// Une fourchette d'allure EF dans un texte du coach : la cible au cœur
const runEfIn = t => { const ef = runEf(); return inline(Run.efPlaceholder(t)).replace(/\{E\}/g, ef ? ef.cible + " bpm" : "EF"); };
function runCible(v, P) {
  const t = stripTags(runHTML(v, P)), m = t.match(/(\d{1,2}:\d{2}(?:[–-]\d{1,2}:\d{2})?)\s?\/km/);
  if (m) return m[1] + "/km";
  const b = t.match(/(\d{2,3}(?:[–-]\d{2,3})?) bpm/);
  return b ? b[1] + " bpm" : "";
}
function runStatus(date) {
  const a = runAgent(date);
  if (a.statut === "partiel") return "part";
  if (a.statut === "manqué") return "miss";
  return a.statut === "fait" || runEffortOn(date) ? "ok" : "";
}
const runStIcon = st => st === "ok" ? `<span class="cx-st ok" aria-label="Faite">✓</span>` : st === "part" ? `<span class="cx-st part" aria-label="En partie">½</span>`
  : st === "miss" ? `<span class="cx-st miss" aria-label="Manquée">✕</span>` : "";
// km courus un jour : la séance lue sur Garmin, sinon le début de « realise » (« 9,4 km · … »)
function runDoneKm(date) {
  const e = runEffortOn(date);
  if (e && num(e.distance_km) !== null) return Number(e.distance_km);
  const a = runAgent(date);
  if (a.statut !== "fait" && a.statut !== "partiel") return 0;
  const m = str(a.realise).match(/(\d+(?:,\d+)?)\s?km/);
  return m ? Number(m[1].replace(",", ".")) : 0;
}

// Les chiffres d'une séance courue ; la FC en vert si elle est dans la plage EF un jour d'EF
function runKpis(e, cls) {
  const fc = Run.effortFc(e), v = runDay(e.date), ef = runEf();
  const fcK = fc && ef && v && (v.type === "EF" || v.type === "SL") ? (fc >= ef.bas && fc <= ef.haut ? "ok" : "warn") : "";
  const al = str(e.allure);
  const k = [[e.distance_km !== undefined ? fmtNum(e.distance_km) : "–", "km", ""], [str(e.duree) || "–", "durée", ""],
    [al.replace(/\/km$/, "") || "–", /km\/h/.test(al) ? "vitesse" : "min/km", ""],
    fc ? [fc, "bpm moy.", fcK] : [num(e.denivele) !== null ? "+" + e.denivele : "–", "m D+", ""]];
  return `<div class="${cls}">${k.map(([x, l, c]) => `<div class="${c}"><b>${esc(x)}</b><small>${l}</small></div>`).join("")}</div>`;
}
// Allure km par km : plus c'est rapide, plus la barre est haute ; les km bien plus lents (côte, retour) en gris
function runSplitsSVG(v, type) {
  const W = 330, H = 112, n = v.length, gap = n > 14 ? 3 : 5, bw = (W - gap * (n - 1)) / n, base = H - 16;
  const lo = Math.min(...v) - 15, hi = Math.max(...v) + 5, y = s => 16 + (s - lo) / (hi - lo) * (base - 24);
  const med = [...v].sort((a, b) => a - b)[Math.floor(n / 2)], mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const bars = v.map((s, i) => {
    const x = i * (bw + gap), t = y(s), slow = s > med + 20;
    return `<rect x="${x.toFixed(1)}" y="${t.toFixed(1)}" width="${bw.toFixed(1)}" height="${(base - t).toFixed(1)}" rx="4" fill="${slow ? "#55555C" : "var(--c)"}"/>`
      + (n <= 14 ? `<text x="${(x + bw / 2).toFixed(1)}" y="${(t - 5).toFixed(1)}" text-anchor="middle" fill="var(--ink)" style="font:600 10px Outfit,sans-serif">${mmss(s)}</text>` : "")
      + `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 3}" text-anchor="middle" fill="var(--muted)" style="font:500 9.5px Outfit,sans-serif">${i + 1}</text>`;
  }).join("");
  return `<svg class="cx-splits c-${type || "EF"}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Allure km par km">${bars}</svg>`;
}
// L'analyse du coach : le km par km, puis son texte en paragraphes
function runReport(e, withKpi) {
  const sp = Run.effortSplits(e), v = runDay(e.date);
  let h = (withKpi ? runKpis(e, "cx-kpis") : "") + `<div class="cx-card">`;
  if (sp) h += `<div class="cx-lbl">Allure km par km</div>${runSplitsSVG(sp, v ? v.type : "EF")}`;
  const txt = str(e.analyse).trim() || str(e.resume).trim();
  return h + `<div class="cx-cbody" style="margin-top:12px">${txt ? cxProse(txt) : "<p>Le coach n'a pas encore analysé cette séance.</p>"}</div></div>`;
}
// Une ligne courte par jour (plan des 15 semaines) ; un tap ouvre la fiche complète du jour
function runRow(v, today, P) {
  const st = runStatus(v.date), off = v.type === "OFF", tap = !off || v.changed || !!runAgent(v.date).realise;
  const sub = [off ? "" : esc(v.typeName), v.km ? fmtNum(v.km) + " km" : "", v.changed ? `<span class="cx-m">↻ Changée</span>` : ""].filter(Boolean).join(" · ");
  const tag = tap ? `button onclick="runPopSet('${v.date}')"` : "div";
  return `<${tag} class="cx-row c-${v.type}${v.date === today ? " now" : ""}${off ? " off" : ""}">
    <span class="cx-d"><b>${new Date(v.date + "T12:00:00").getDate()}</b><small>${v.date === today ? "auj." : esc(v.dayName)}</small></span><span class="cx-ln"></span>
    <span class="cx-rt"><span class="cx-rx">${runHTML(v, P)}</span>${sub ? `<span class="cx-rs">${sub}</span>` : ""}</span>
    ${runStIcon(st) || (tap ? `<span class="cx-chev">›</span>` : "<span></span>")}</${tap ? "button" : "div"}>`;
}
function runWeekNotes(i) {
  const w = Run.W[i], agent = str(obj(runData().semaines)[w.n]);
  return (agent ? `<div class="cx-wnote"><span class="cx-av">C</span><span>${runEfIn(agent)}</span></div>` : "")
    + (w.note ? `<div class="cx-wnote plan"><span class="ic">✎</span><span>${esc(w.note)}</span></div>` : "");
}
function runVo2() {
  const pts = arr(obj(sport).vo2max).map(obj).filter(x => num(x.valeur) !== null && x.date).sort((a, b) => a.date < b.date ? -1 : 1);
  const last = pts.length ? Number(pts[pts.length - 1].valeur) : null;
  const ref = pts.filter(p => p.date <= Run.addDays(todayISO(), -30)).pop() || pts[0];
  return { pts, last, diff: ref && last !== null ? last - Number(ref.valeur) : 0 };
}
const runCourses = () => new Set(arr(obj(sport).courses).map(str));
function runFooter() {
  const s = obj(sport), up = s.updated_at ? new Date(s.updated_at) : null;
  const state = loadState === "loading" ? "Mise à jour…" : loadState === "offline" ? "Hors connexion : dernière version reçue."
    : loadState === "error" ? `Mise à jour impossible (${esc(loadErr)}) : dernière version reçue.` : "";
  const tools = DEMO ? `<b>Démo</b> : données inventées.` : `<button class="ct-link" onclick="loadSport()">Actualiser</button> · <button class="ct-link" onclick="forgetToken()">Changer de jeton</button>`;
  let h = "";
  if (up && !isNaN(up)) {
    const hours = (Date.now() - up) / 3600000;
    h = `${hours > 24 ? "⚠ " : ""}Données Garmin du ${esc(up.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }))} à ${esc(up.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }))}.
      ${hours > 24 ? "Le coach tourne sur le PC de Hugo : si ça dure, préviens-le." : ""}`;
  } else h = "Pas encore de données Garmin : le coach les écrit à chaque passage (" + HOURS + ").";
  return `<p class="cx-foot">${h}${state ? "<br>" + state : ""}<br>${tools}</p>`;
}

/* ---------- Le ciel Course de 230 px, sans la maison ---------- */
function sportHero(title, sub, extra) {
  return `<header class="sky sp">${skySVG(230, "co", false)}<div class="sky-fade"></div>
    <div class="sky-in"><div class="sky-row"><span class="sky-date">${esc(skyDate())}</span>${themeButton()}</div>
      <h1 class="sky-h">${title}</h1><p class="sky-m sp">${sub}</p>${extra || ""}</div></header>`;
}

/* ---------- Course (design 2027 « Montagne ») ---------- */
const CX_TN = { EF: "Footing", Q: "Qualité", SL: "Sortie longue", TEST: "Test", COTE: "Côtes", OFF: "Repos", RACE: "Course" };
const cxPill = (type, label) => `<span class="tp c-${type}">${esc(label || CX_TN[type] || type)}</span>`;
const cxChev = n => `<span class="cx-ch">${mq("chev", n || 13)}</span>`;
const cxHead = (t, n) => `<div class="hhead"><span>${t}</span>${n ? `<small>${esc(n)}</small>` : ""}</div>`;
const cxEfb = h => h.replace(/(\d{2,3}(?:[–-]\d{2,3})?\s?bpm)/g, '<span class="efb">$1</span>');
const cxDayShort = iso => { const s = new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" }).replace(".", ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const cxClock = iso => { const t = new Date(iso); return isNaN(t) ? "" : `${t.getHours()}h${String(t.getMinutes()).padStart(2, "0")}`; };
const cxType = e => { const v = runDay(e.date); return v && v.type !== "OFF" ? v.type : /longue/i.test(str(e.titre)) ? "SL" : /seuil|fraction|piste|×|côte/i.test(str(e.titre)) ? "Q" : "EF"; };
const dot = t => /[.!?…]$/.test(t) ? t : t + ".";   // une phrase du coach, finie par un point
const goalText = g => str(g).replace(/:00$/, "").replace(/^(\d):(\d\d)$/, "$1h$2");   // « 1:35:00 » → « 1h35 »

// Une séance en deux morceaux : son cœur en titre, le reste en détail (déjà échappés)
function cxSplit(v, P) {
  const ef = runEf();
  const plain = v.changed ? stripTags(Run.fill(inline(v.text), P.P, x => esc(x), ef)) : esc(Run.fill(v.text, P.P, x => x, ef));
  const segs = plain.split(/\s+·\s+/).map(x => x.trim()).filter(Boolean);
  let i = segs.findIndex(x => /\d\s?[×x]\s?\d/.test(x) || !/\bEF\b|bpm|footing|retour|échauff|gammes/i.test(x));
  if (i < 0 || segs.length < 2) i = 0;
  return { main: segs[i] || plain, detail: segs.filter((_, k) => k !== i).join(" · ") };
}
// « 10 × 200 m à 3:33/km » : l'allure en maigre
function cxTitle(main) {
  const m = /^(.+?)(\s(?:à|en|au)\s.*(?:\/km|bpm).*)$/.exec(main);
  return m ? `${cxEfb(m[1])}<span class="w3">${cxEfb(m[2])}</span>` : cxEfb(main);
}
// Barres km par km : plus c'est rapide, plus c'est haut ; les km bien plus lents estompés
function cxBars(sp, hmax, labels) {
  if (!sp || sp.length < 2) return "";
  const lo = Math.min(...sp), hi = Math.max(...sp), med = [...sp].sort((a, b) => a - b)[Math.floor(sp.length / 2)];
  return `<div class="cx-bars" style="height:${hmax + (labels ? 16 : 0)}px">${sp.map((s, i) => `<div><i style="height:${Math.round(18 + (hi - s) / (hi - lo + .001) * (hmax - 18))}px;opacity:${s > med + 20 ? .35 : .9}"></i>${labels ? `<small>${i + 1}</small>` : ""}</div>`).join("")}</div>`;
}
// Le début de l'analyse, sinon le résumé : 2 phrases au plus
function cxBref(e) {
  const parts = Run.analysisParts(e.analyse), lead = parts.find(p => /en bref/i.test(p.t)) || parts[0];
  const t = lead ? str(lead.x).trim() : str(e.resume).trim();
  return (t.match(/[^.!?]+[.!?]+(\s|$)/g) || [t]).slice(0, 2).join("").trim();
}
// Un texte du coach en paragraphes, sans rubriques ni puces
function cxProse(text) {
  const paras = [];
  let cur = [];
  const flush = () => { if (cur.length) paras.push(cur.join(" ")); cur = []; };
  for (const raw of str(text).replace(/\r/g, "").split("\n")) {
    let line = raw.trim();
    if (!line) { flush(); continue; }
    const t = /^(?:#+\s*)?\*\*(.+?)\*\*\s*:?\s*(.*)$/.exec(line) || /^#+\s*(.+)$/.exec(line);
    if (t) { flush(); line = (t[2] || "").trim(); if (!line) continue; }
    line = line.replace(/^[-•*]\s+/, "");
    cur.push(/[.!?:…»)]$/.test(line) ? line : line + ".");
  }
  flush();
  return paras.map(x => `<p>${runEfIn(x)}</p>`).join("");
}
const cxTitre = e => { const t = str(e.titre).replace(/^[^,]{1,30},\s*/, ""); return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Séance"; };

// 1. La séance du jour
function cxToday(today, P, wi) {
  const v = runDay(today);
  if (!v) {
    const msg = wi < 0 ? `Le plan démarre le 23 novembre.` : esc(Run.TEXT.after);
    return `<div class="cx-today c-OFF"><div class="cx-trow">${cxPill("OFF", wi < 0 ? "Bientôt" : "Plan terminé")}</div><div class="cx-ttl">${wi < 0 ? "Le plan démarre bientôt" : "Plan terminé"}</div><div class="cx-tdet">${msg}</div></div>`;
  }
  const a = runAgent(today), e = runEffortOn(today), st = runStatus(today), off = v.type === "OFF";
  const { main, detail } = off ? { main: "Repos", detail: esc(Run.fill(v.text, P.P, x => x, runEf())) } : cxSplit(v, P);
  const stp = st === "ok" ? `<span class="cx-stp ok">✓ Faite</span>` : st === "part" ? `<span class="cx-stp part">En partie</span>` : st === "miss" ? `<span class="cx-stp miss">Manquée</span>` : "";
  const fact = (ic, t) => `<span class="cx-fact">${mq(ic, 13)}${t}</span>`;
  const facts = [v.loc ? fact("pin", esc(v.loc)) : "", v.shoeName ? fact("shoe", esc(v.shoeName)) : ""].filter(Boolean).join("");
  let h = `<div class="cx-today c-${v.type}"><div class="cx-trow">${cxPill(v.type, v.typeName)}<span class="cx-tw">Aujourd'hui</span>${stp || (v.km ? `<span class="cx-tw r">${fmtNum(v.km)} km</span>` : "")}</div>
    <div class="cx-ttl">${cxTitle(main)}</div>${detail && detail !== main ? `<div class="cx-tdet">${cxEfb(detail)}</div>` : ""}
    ${facts ? `<div class="cx-facts">${facts}</div>` : ""}
    ${v.changed && v.why ? `<div class="cx-chgl"><b>↻ Changée par le coach</b> · ${inline(v.why)}</div>` : ""}`;
  if (e) h += runKpis(e, "cx-kpis in");
  else if (a.realise) h += `<div class="cx-done-box"><b>${st === "miss" ? "Pas faite" : st === "part" ? "Faite en partie" : "Faite"}</b> · ${inline(a.realise)}</div>`;
  else if (a.conseil || a.conseil_detail) {
    const first = str(a.conseil || "").split(/\n{2,}/)[0].replace(/\n/g, " ");
    h += `<button class="cx-cons" onclick="runPopSet('conseil')"><span class="cx-ck">Le conseil du coach</span>${first ? " · " + inline(first) : ""}
      <span class="cx-cgo">Comment la réussir${mq("chev", 12)}</span></button>`;
  }
  return h + `</div>`;
}

// 2. Le mot du coach : l'accroche (sinon les 2 premières phrases), le texte entier en pop-up
function cxCoachText() {
  const R = runData(), c = obj(R.coach);
  const txt = str(c.texte).trim();
  const hook = txt ? str(c.accroche).trim() : "";
  const short = hook || (txt.replace(/\*\*/g, "").match(/[^.!?]+[.!?]+(\s|$)/g) || [txt]).slice(0, 2).join("").trim();
  return { txt, hook, short, at: str(c.ecrit_le) };
}
const coachReplyHas = r => !!(r.note || arr(r.changements).length || r.message);
function cxCoach() {
  const c = cxCoachText();
  if (!c.txt) return "";
  const t = cxClock(c.at), d = str(c.at).slice(0, 10), when = t ? (d === todayISO() ? t : `${runRel(d).toLowerCase()}, ${t}`) : "";
  return `<button class="cx-card cx-coach" onclick="runPopSet('coach')"><span class="cx-crow"><span class="cx-q">“</span><span class="cx-tw">Le mot du coach${when ? " · " + esc(when) : ""}</span></span>
    <span class="cx-short">${inline(c.short)}</span>
    <span class="cx-link t-SL">Lire tout ${mq("chev", 13)}</span></button>`;
}

// 3. Mes dernières séances : les 5 dernières, en cartes qui défilent de côté
function cxCarousel() {
  const list = runEfforts().slice(0, 5);
  if (!list.length) return "";
  return cxHead("Mes dernières séances", list.length > 1 ? `${list.length} dernières` : "") + `<div class="cx-car">${list.map(e => {
    const type = cxType(e), fc = Run.effortFc(e), bref = cxBref(e), al = str(e.allure);
    const mini = [[e.distance_km !== undefined ? fmtNum(e.distance_km) : "", "km"], [al.replace(/\/km$/, "").replace(/ au 1000$/, ""), /km\/h/.test(al) ? "km/h" : "/km"], [fc ? String(fc) : "", "bpm"]];
    return `<button class="cx-cc c-${type}" onclick="runPopSet('eff:${e.date}')"><span class="cx-trow">${cxPill(type)}<span class="cx-cd">${esc(cxDayShort(e.date))}</span></span>
      <span class="cx-ct">${esc(cxTitre(e))}</span><span class="cx-cm">${mini.map(([v, l]) => `<span><b>${esc(v || "–")}</b><small>${l}</small></span>`).join("")}</span>
      <span class="cx-cb">${cxBars(Run.effortSplits(e), 34, false)}</span>${bref ? `<span class="cx-cq">« ${inline(bref)} »</span>` : ""}</button>`;
  }).join("")}</div>`;
}

// 4. Ta semaine : le volume en couleurs, une ligne par jour (un tap ouvre la fiche du jour)
function cxWeek(today, P, wi) {
  if (wi >= Run.W.length) return "";
  const i = Math.max(0, wi), w = Run.W[i], days = Run.weekSessions(i).map(s => runDay(s.date));
  const total = days.reduce((t, v) => t + (Number(v.km) || 0), 0), done = days.reduce((t, v) => t + runDoneKm(v.date), 0);
  const vol = ["EF", "Q", "COTE", "TEST", "SL", "RACE"].map(t => [t, days.filter(v => v.type === t).reduce((n, v) => n + (Number(v.km) || 0), 0)]).filter(x => x[1] > 0);
  const th = w.th.replace(/\s*\(.*\)$/, "").toLowerCase();
  const rows = days.map(v => {
    const st = runStatus(v.date), past = v.date < today, now = v.date === today, off = v.type === "OFF";
    const tap = !off || v.changed || !!runAgent(v.date).realise;
    const mark = st === "ok" ? " ✓" : st === "part" ? " ½" : st === "miss" ? " ✕" : "";
    const km = runDoneKm(v.date) || Number(v.km) || 0;
    const inner = `<span class="cx-wd">${esc(v.dayName)}</span><span class="cx-wdot c-${v.type}"></span>
      <span class="cx-wt">${off ? "Repos" : cxSplit(v, P).main}${v.changed ? ` <span class="cx-m">↻</span>` : ""}</span><span class="cx-wk">${km ? fmtNum(km) + " km" : ""}${mark}</span>`;
    return tap ? `<button class="cx-wr${now ? " now" : ""}${past && !now ? " past" : ""}" onclick="runPopSet('${v.date}')">${inner}</button>`
      : `<div class="cx-wr${now ? " now" : ""}${past && !now ? " past" : ""}">${inner}</div>`;
  }).join("");
  const agent = str(obj(runData().semaines)[w.n]);
  return cxHead(wi < 0 ? "Ta première semaine" : "Ta semaine", `Semaine ${i + 1} sur 15`)
    + `<div class="cx-card cx-week"><div class="cx-wsum"><span class="cx-wbig">${fmtNum(done)}</span><span class="cx-tw">km sur ${fmtNum(total, 0)} · ${esc(th)}</span></div>
      <div class="cx-vol">${vol.map(([t, k]) => `<span class="c-${t}" style="flex:${k}"></span>`).join("")}</div>
      <div class="cx-leg">${vol.map(([t]) => `<span><i class="c-${t}"></i>${CX_TN[t]}</span>`).join("")}</div>
      <div class="cx-wrows">${rows}</div>${agent ? `<div class="cx-wn">${runEfIn(agent)}</div>` : ""}</div>`;
}

// 5. Ta forme : semi prédit (écart à l'objectif), VO2 max, régularité
function cxForme(today) {
  const p = obj(obj(sport).prediction), t = runTest(), v = runVo2(), runs = runCourses();
  const goal = Run.parseT(t.g), pred = Run.parseT(p.semi), gap = goal !== null && pred !== null ? pred - goal : null;
  let plan = 0, ok = 0;
  const weeks = [0, 0, 0, 0];
  for (let k = 0; k < 28; k++) {
    const d = Run.addDays(today, -27 + k), s = runDay(d), did = runs.has(d) || ["ok", "part"].includes(runStatus(d));
    if (s && s.type !== "OFF" && (d < today || did)) { plan++; if (did) ok++; }
    if (did) weeks[Math.floor(k / 7)]++;
  }
  const mx = Math.max(1, ...weeks), reg = plan ? Math.round(ok / plan * 100) : null;
  let spark = "";
  if (v.pts.length > 1) {
    const vals = v.pts.map(x => Number(x.valeur)), lo = Math.min(...vals), hi = Math.max(...vals), n = v.pts.length;
    const pts = v.pts.map((x, i) => `${(i / (n - 1) * 100).toFixed(1)},${(30 - (Number(x.valeur) - lo) / (hi - lo || 1) * 26).toFixed(1)}`).join(" ");
    spark = `<svg aria-hidden="true" width="100%" height="30" viewBox="0 0 100 34" preserveAspectRatio="none" style="display:block;margin-top:6px"><polyline points="${pts}" fill="none" stroke="var(--tSL)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }
  return cxHead("Ta forme") + `<div class="cx-fm3">
    <button class="cx-ft" onclick="runOpen('forme')"><span class="l">Semi prédit</span><b>${esc(p.semi) || "–"}</b>${gap !== null ? `<span class="s">${gap > 0 ? "+" : "−"}${Run.fmtT(Math.abs(gap))} sur ${esc(goalText(t.g))}</span>` : ""}</button>
    <button class="cx-ft" onclick="runOpen('forme')"><span class="l">VO2 max</span><b>${v.last !== null ? fmtNum(v.last) : "–"}</b>${spark}</button>
    <button class="cx-ft" onclick="runOpen('forme')"><span class="l">Régularité</span><b>${reg !== null ? reg + " %" : "–"}</b><span class="cx-rb">${weeks.map(n => `<i style="height:${Math.max(3, Math.round(n / mx * 18))}px"></i>`).join("")}</span></button></div>`;
}

// 6. Le programme : des pages à part (runView)
function cxProg(wi) {
  const P = runPaces(), w = Run.W[Math.max(0, Math.min(wi, Run.W.length - 1))];
  const li = (v, ic, t, s, c) => `<button class="cx-pl" onclick="runOpen('${v}')"><span class="t-${c}">${mq(ic, 15)}</span><span class="t">${t}</span><span class="s">${esc(s)}</span>${cxChev(14)}</button>`;
  return cxHead("Le programme") + `<div class="cx-card cx-prog">
    ${li("plan", "cal", "Plan des 15 semaines", `${w.n} · ${w.th.replace(/\s*\(.*\)$/, "").toLowerCase()}`, "Q")}
    ${li("allures", "gauge", "Tes allures", P.V ? `VDOT ${Math.round(P.V)}` : "bientôt", "EF")}
    ${li("infos", "info", "Infos et conseils", "", "SL")}</div>`;
}

// 7. Une note pour le coach, tout en bas (sa réponse à la dernière note juste au-dessus)
function cxNote() {
  const r = obj(runData().reponse);
  let h = "";
  if (coachReplyHas(r)) {
    const ch = arr(r.changements).map(str).filter(Boolean);
    h += cxHead("Sa réponse à ta note", fmtWhen(r.ecrit_le)) + `<div class="cx-card">
      ${r.note ? `<p class="cx-qn">Toi : <b>« ${esc(r.note)} »</b></p>` : ""}
      ${ch.length ? `<ul class="cx-chg">${ch.map(x => { const m = x.match(/^(\S+ \d{1,2}\/\d{1,2})\s*:\s*([\s\S]*)$/);
        return `<li>${m ? `<span class="cx-dchip">${esc(m[1])}</span><span>${runEfIn(m[2])}</span>` : `<span>${runEfIn(x)}</span>`}</li>`; }).join("")}</ul>` : ""}
      ${r.message ? `<div class="cx-msg">${md(r.message)}</div>` : ""}</div>`;
  }
  return h + cxHead("Écrire au coach") + `<div class="cx-card cx-write"><p class="cx-help">Une séance à bouger, une contrainte, une sensation : écris-le ici. Le coach adapte tes séances et te répond dans son mot, au prochain passage.</p>${coachNoteHTML()}</div>`;
}

// Le coach n'est pas encore passé : on le dit en haut, plutôt que des allures vides sans explication
function cxWaiting() {
  if (!qDone()) return `<div class="cx-card ct-wait ct-hello"><div class="cx-lbl">Bienvenue Théo</div><p>Avant de démarrer, ton coach a quelques questions : ton niveau, tes chaussures, tes contraintes… Il s'en sert pour fixer ton objectif et adapter le plan.</p>
    <button class="coach-send ct-save" onclick="runPopSet('questions')">Répondre aux questions du coach</button></div>`;
  if (runTest().src) return "";
  return `<div class="cx-card ct-wait"><div class="cx-lbl">Bientôt</div><p>Le coach n'a pas encore lu ton Garmin. À son premier passage, il fixe ton objectif pour le semi, tes allures et ta zone d'endurance au cœur : les « …/km » se remplissent tout seuls.</p></div>`;
}

function renderRun() {
  const P = runPaces();
  if (runView) return runPage(runView, P) + runSheetHTML(P);
  const today = todayISO(), wi = Run.weekIndex(today), t = runTest();
  const days = Math.ceil((new Date(Run.RACE + "T09:00:00") - new Date()) / 864e5), w = Run.W[Math.max(0, Math.min(wi, Run.W.length - 1))];
  const sub = wi < 0 ? "Le plan démarre le 23 novembre" : wi >= Run.W.length ? "Plan terminé"
    : `Semaine ${wi + 1} sur 15 · ${esc(w.th.replace(/\s*\(.*\)$/, "").toLowerCase())}${days > 0 ? ` · J-${days} avant le semi` : ""}${t.goalSrc ? ` · objectif ${esc(goalText(t.g))}` : ""}`;
  const seg = `<div class="sp-seg">${Run.W.map((x, k) => `<i class="${k < wi ? "done" : k === wi ? "now" : ""}"></i>`).join("")}</div>`;
  return `<div class="cx">${sportHero("Course", sub, seg)}<div class="cx-flow">${cxWaiting()}${cxToday(today, P, wi)}${cxCoach()}${cxCarousel()}
    ${cxWeek(today, P, wi)}${cxForme(today)}${cxProg(wi)}${cxNote()}${runFooter()}</div></div>` + runSheetHTML(P);
}

/* Les pop-ups par le bas : 80 % de haut au plus, poignée, sous-titre, titre et ×, le contenu défile */
function cxPop(sub, title, body) {
  return `<div class="cxp" onclick="if(event.target===this)goBack()"><div class="cxp-in" role="dialog" aria-label="${esc(stripTags(title))}">
    <div class="cxp-grab"></div><div class="cxp-h"><div class="grow"><div class="cxp-sub">${sub}</div><div class="cxp-t">${title}</div></div>
    <button class="cxp-x" onclick="goBack()" aria-label="Fermer">${mq("x", 15)}</button></div><div class="cxp-b">${body}</div></div></div>`;
}
function cxConsBlocks(a) {
  return `<div class="cx-cbody cx-txt">${cxProse(a.conseil_detail || a.conseil)}</div>`;
}
// Une séance analysée : 4 chiffres, le graphique, puis l'analyse en un seul texte
function cxEffortBody(e) {
  const type = cxType(e), fc = Run.effortFc(e), al = str(e.allure), sp = Run.effortSplits(e);
  const st = [[e.distance_km !== undefined ? fmtNum(e.distance_km) + " km" : "–", "distance"], [str(e.duree) || "–", "durée"],
    [al.replace(/\/km$/, "").replace(/ au 1000$/, "") || "–", /km\/h/.test(al) ? "km/h" : "allure"], [fc ? String(fc) : num(e.denivele) !== null ? "+" + e.denivele : "–", fc ? "bpm" : "m D+"]];
  const txt = str(e.analyse).trim() || str(e.resume).trim();
  return `<div class="cx-trow" style="margin-bottom:12px">${cxPill(type)}</div>
    <div class="cx-st4">${st.map(([v, l]) => `<div><b>${esc(v)}</b><small>${l}</small></div>`).join("")}</div>
    ${sp ? `<div class="c-${type}" style="margin-top:16px">${cxBars(sp, 60, true)}</div>` : ""}
    <div class="cx-cbody cx-txt">${txt ? cxProse(txt) : "<p>Le coach n'a pas encore analysé cette séance.</p>"}</div>`;
}
function runSheetHTML(P) {
  if (!runPop) return "";
  const today = todayISO();
  if (runPop === "coach") {
    const c = cxCoachText(), t = cxClock(c.at), d = str(c.at).slice(0, 10);
    const when = t ? (d === today ? (new Date(c.at).getHours() < 12 ? "ce matin, " : "aujourd'hui, ") + t : `${runRel(d).toLowerCase()}, ${t}`) : "";
    return cxPop(`Le mot du coach${when ? " · " + esc(when) : ""}`, c.hook ? `« ${inline(c.hook)} »` : "Le mot du coach", `<div class="cx-cbody">${md(c.txt)}</div>
      <button class="coach-send ct-save" onclick="replyCoach()">Répondre au coach</button>`);
  }
  if (runPop === "questions") return cxPop("Ton coach · première fois", "Ses questions", qBody());
  if (runPop === "conseil") {
    const v = runDay(today), a = runAgent(today);
    return cxPop(`Le conseil du coach · aujourd'hui`, v ? cxSplit(v, P).main : "Le conseil du coach", cxConsBlocks(a));
  }
  if (runPop.startsWith("eff:")) {
    const e = runEffortOn(runPop.slice(4));
    return e ? cxPop(`${esc(cxDayShort(e.date))} · analysé par le coach`, esc(cxTitre(e)), cxEffortBody(e)) : "";
  }
  // La fiche d'un jour : la séance (celle du coach si elle a changé), ses repères, le conseil, ce qui a été fait, l'analyse
  const d = runPop, v = runDay(d);
  if (!v) return "";
  const a = runAgent(d), e = runEffortOn(d), st = runStatus(d), off = v.type === "OFF", c = off ? "" : runCible(v, P);
  const parts = off ? null : cxSplit(v, P);
  const spec = off ? [] : [c ? ["Cible", esc(c)] : null, v.km ? ["Distance", fmtNum(v.km) + " km"] : null, v.loc ? ["Lieu", esc(v.loc)] : null, v.shoeName ? ["Chaussures", esc(v.shoeName)] : null].filter(Boolean);
  const body = `<div class="cx-trow">${cxPill(v.type, v.typeName)}</div>
    ${parts && parts.detail ? `<div class="cx-tdet" style="margin-top:10px">${cxEfb(parts.detail)}</div>` : off ? `<div class="cx-tdet" style="margin-top:10px">${runHTML(v, P)}</div>` : ""}
    ${spec.length ? `<dl class="cx-spec">${spec.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join("")}</dl>` : ""}
    ${v.changed && v.why ? `<div class="cx-box k-warn"><b>Changée par le coach</b><p>${inline(v.why)}</p></div>` : ""}
    ${(a.conseil || a.conseil_detail) && st !== "ok" && d >= today ? `<div class="cx-lbl" style="margin:16px 2px 0">Le conseil du coach</div>${cxConsBlocks(a)}` : ""}
    ${a.realise ? `<div class="cx-box ${st === "miss" ? "k-warn" : "k-ok"}"><b>${st === "miss" ? "Pas faite" : st === "part" ? "Faite en partie" : "Faite"}</b><p>${inline(a.realise)}</p></div>` : ""}
    ${e ? `<div class="cx-lbl" style="margin:20px 2px 10px">L'analyse du coach</div>${cxEffortBody(e)}` : ""}`;
  return cxPop(`${esc(shortDate(d))} · ${esc(v.week)}`, off ? "Repos" : cxTitle(parts.main), body);
}

/* ---------- Les pages du programme et de la forme (runView), fermées par ‹ ---------- */
let runView = null;        // null = la page Course, sinon "plan", "allures", "infos" ou "forme"
let runOpenWeeks = null;   // semaines dépliées dans le plan
function runPage(v, P) {
  const titles = { plan: "Le plan des 15 semaines", allures: "Tes allures", infos: "Infos et conseils", forme: "Ta forme" };
  const today = todayISO(), wi = Run.weekIndex(today);
  const body = v === "plan" ? runPlanPage(today, P, wi) : v === "allures" ? runPacesPage() : v === "infos" ? runInfosPage() : runFormePage(today);
  return `<div class="cx"><div class="cx-subh"><button class="icon-btn small" onclick="goBack()" aria-label="Retour">${icon("back")}</button>
    <div><div class="cx-lbl">Course</div><h1>${titles[v] || "Course"}</h1></div></div>${body}</div>`;
}
const runWeekKm = i => Run.weekSessions(i).reduce((t, s) => t + (Number(runDay(s.date).km) || 0), 0);   // avec les séances changées
function runOpenWeek(i) {
  if (runOpenWeeks === null) runOpenWeeks = new Set();
  runOpenWeeks.add(i); render();
  const el = document.getElementById("rw" + i);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}
function runToggleWeek(i, open) { if (runOpenWeeks) { if (open) runOpenWeeks.add(i); else runOpenWeeks.delete(i); } }
function runAllWeeks(open) { runOpenWeeks = new Set(open ? Run.W.map((w, i) => i) : []); render(); }

function runPlanPage(today, P, wi) {
  if (runOpenWeeks === null) runOpenWeeks = new Set([Math.max(0, Math.min(wi, Run.W.length - 1))]);
  const kms = Run.W.map((w, i) => runWeekKm(i)), max = Math.max(...kms), col = { p1: "var(--p1)", p2: "var(--p2)", p3: "var(--p3)" };
  let html = `<p class="cx-intro">${esc(Run.TEXT.intro)}</p>
    <div class="phb">${Run.TEXT.phases.map(([k, t, d]) => `<div style="background:${col[k]}"><b>${t}</b>${esc(d)}</div>`).join("")}</div>
    <div class="cx-card"><div class="cx-lbl">Volume par semaine (km)</div><div class="vol">${Run.W.map((w, i) => { const k = kms[i];
      return `<div class="c${i === wi ? " now" : ""}" onclick="runOpenWeek(${i})"><div class="t">${Math.round(k)}</div><div class="b" style="height:${(k / max * 96).toFixed(0)}px;background:${col[w.ph]};opacity:${w.rec ? .45 : 1}"></div><div class="n">${w.n}</div></div>`; }).join("")}</div>
      <p class="note" style="margin:8px 0 0">${esc(Run.TEXT.volNote)}</p></div>
    <div class="sec-t">Semaine par semaine</div><div class="btns"><button onclick="runAllWeeks(true)">Tout ouvrir</button><button onclick="runAllWeeks(false)">Tout fermer</button></div>`;
  html += Run.W.map((w, i) => `<details class="wk${i === wi ? " now" : ""}${i < wi ? " past" : ""}" id="rw${i}" ${runOpenWeeks.has(i) ? "open" : ""} ontoggle="runToggleWeek(${i}, this.open)">
    <summary><span class="wn">${esc(w.n)}</span><div><div class="wt">${esc(w.th)}</div>
      <div class="wd">${esc(dayMonth(w.d))} → ${esc(dayMonth(Run.addDays(w.d, 6)))} · <span class="tag ${w.rec ? "rec" : w.ph}">${w.rec ? "Récupération" : esc(Run.PHN[w.ph])}</span>${i === wi ? ' <span class="tag now">Cette semaine</span>' : ""}</div></div>
      <span class="wkm">${fmtNum(kms[i], 0)} km</span></summary>
    <div class="wbody">${runOpenWeeks.has(i) ? Run.weekSessions(i).map(s => runRow(runDay(s.date), today, P)).join("") + runWeekNotes(i) : ""}</div></details>`).join("");
  return html;
}

function runPacesPage() {
  const t = runTest(), ef = runEf(), R = runPaces();
  const efNote = ef ? `<p class="note">${ef.src === "coach" ? `✓ Cible EF fixée par le coach${ef.date ? " le " + esc(dayMonth(ef.date)) : ""}${ef.why ? " : " + esc(dot(ef.why)) : "."}` : ""} L'EF se court au cœur, à cause des côtes et du vent ; le reste à l'allure. Sur la montre, une plage de ${ef.bas} à ${ef.haut} bpm autour de la cible, pour qu'elle ne bipe pas sans arrêt.</p>`
    : `<p class="note">Ta zone d'endurance au cœur arrive avec le premier passage du coach, d'après ta fréquence cardiaque Garmin.</p>`;
  if (!R.V) return `<div class="cx-card"><p class="note" style="margin-top:0">Le coach n'a pas encore lu ton Garmin. À son premier passage, il estime ton niveau (prédictions, VO2 max, meilleurs temps récents) et toutes tes allures apparaissent ici. Rien à saisir.</p>${efNote}</div>`;
  const dist = (Run.DISTANCES.find(([v]) => Number(v) === Number(t.d)) || [0, fmtNum(t.d / 1000, 1) + " km"])[1];
  return `<div class="cx-card"><div class="calc ro">
      <div><small>${t.src === "estimation" ? "Estimation" : "Test"}</small><b>${esc(dist)}</b></div>
      <div><small>Temps</small><b>${esc(t.t)}</b></div>
      <div><small>Objectif semi</small><b>${esc(t.g) || "–"}</b></div></div>
    <p class="note">${t.src === "garmin" ? `✓ Temps lu sur ta Garmin${t.date ? " (test du " + esc(dayMonth(t.date)) + ")" : ""}.`
      : `✓ Allures estimées par le coach${t.date ? " le " + esc(dayMonth(t.date)) : ""}${t.why ? " : " + esc(dot(t.why)) : "."}`} Après chaque test (S6, S10), le coach lit ton temps sur Garmin et toutes les allures se recalculent toutes seules. Rien à saisir.</p>
    ${t.goalSrc === "coach" ? `<p class="note">✓ Objectif fixé par le coach${t.goalDate ? " le " + esc(dayMonth(t.goalDate)) : ""}${t.goalWhy ? " : " + esc(dot(t.goalWhy)) : "."}</p>` : ""}
    ${efNote}${runPacesHTML(R)}</div>`;
}
function runPacesHTML(R) {
  const t = runTest(), ef = runEf();
  // EF : la cible en bpm en grand (si le coach l'a fixée), la plage de la montre et l'allure seulement pour info
  const val = key => key === "E" && ef ? `${ef.cible}<small> bpm</small>` : esc(R.P[key]);
  const sub = key => key === "AS" ? `<br>forme actuelle : ${esc(R.P.AScur)}` : key === "E" && ef ? `<br>montre ${ef.bas}–${ef.haut} · ≈ ${esc(R.P.E)}/km` : "";
  return `<div class="res">VDOT <b>${R.V.toFixed(1)}</b> · semi équivalent aujourd'hui <b>${esc(R.hm)}</b>${t.g ? ` · objectif ${esc(t.g)} = VDOT ${R.gV.toFixed(1)} <span class="muted">(${R.verdict})</span>` : ""}</div>
    <div class="paces">${Run.PACE_DEFS.map(([k, key, d, c]) => `<div class="pace ${c}"><div class="k">${k}</div><div class="v">${val(key)}</div><div class="d">${esc(d)}${sub(key)}</div></div>`).join("")}</div>`;
}

function runInfosPage() {
  const T = Run.TEXT, t = runTest();
  return `<div class="card"><div class="eyebrow" style="color:var(--accent);margin-bottom:8px">${esc(T.kicker)}</div><h2>${esc(T.title)}</h2>
      <p style="font-size:14.5px;line-height:1.5;margin:8px 0 0">${esc(T.intro)}</p></div>
    <div class="card warn"><h3 style="margin-bottom:8px">${t.goalSrc ? `Ton objectif : ${esc(goalText(t.g))}` : "Ton objectif"}</h3><div style="font-size:14.5px;line-height:1.55">${t.goalSrc
      ? `<p>${esc(t.goalWhy) || "Fixé par le coach d'après ton Garmin."}</p><p>Le coach le revoit après le test 10 km de S10.</p>`
      : "<p>Le coach l'estime à son premier passage d'après ton Garmin (prédictions, VO2 max, meilleurs temps récents, volume des 4 dernières semaines), puis le revoit après le test 10 km de S10.</p>"}</div></div>
    <div class="sec-t">Semaine-type</div>
    <div class="card"><div class="wtype">${T.weekType.map(x => `<div>${x}</div>`).join("")}</div></div>
    <div class="sec-t">Chaussures</div>
    <div class="card"><ul class="tight">${T.shoes.map(x => `<li>${x}</li>`).join("")}</ul></div>
    <div class="sec-t">Lexique</div>
    <div class="card"><ul class="tight">${T.lexique.map(x => `<li>${x}</li>`).join("")}</ul></div>
    <div class="sec-t">Après le semi</div>
    <div class="card"><p style="margin:0;font-size:14.5px;line-height:1.55">${esc(T.after)}</p></div>
    <p class="note" style="margin:8px 4px 0">${esc(T.foot)}</p>`;
}

// Le détail de la forme : prédictions, courbe de la VO2 max, régularité sur 8 semaines, les 3 dernières séances analysées
function runVo2Chart(pts) {
  if (pts.length < 2) return `<p class="note" style="margin:0">Pas assez de mesures pour tracer la courbe.</p>`;
  const W = 320, H = 130, vals = pts.map(p => Number(p.valeur)), lo = Math.floor(Math.min(...vals) - .5), hi = Math.ceil(Math.max(...vals) + .5);
  const t0 = new Date(pts[0].date).getTime(), t1 = new Date(pts[pts.length - 1].date).getTime();
  const x = d => 4 + (new Date(d).getTime() - t0) / (t1 - t0 || 1) * (W - 8), y = v => H - 20 - (v - lo) / (hi - lo) * (H - 34);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)},${y(p.valeur).toFixed(1)}`).join(" "), last = pts[pts.length - 1];
  const lab = (tx, xx, yy, a) => `<text x="${xx}" y="${yy}" text-anchor="${a}" fill="var(--muted)" style="font:500 10px Outfit,sans-serif">${esc(tx)}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="VO2 max">
    <path d="${line} L${x(last.date).toFixed(1)},${H - 20} L${x(pts[0].date).toFixed(1)},${H - 20} Z" fill="var(--accent)" opacity=".15"/>
    <path d="${line}" fill="none" stroke="var(--cx-pv)" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="${x(last.date).toFixed(1)}" cy="${y(last.valeur).toFixed(1)}" r="4" fill="var(--cx-pv)"/>
    ${lab(dayMonth(pts[0].date), 4, H - 4, "start")}${lab(dayMonth(last.date), W - 4, H - 4, "end")}${lab(hi, W - 4, 12, "end")}${lab(lo, W - 4, H - 24, "end")}</svg>`;
}
function runFormePage(today) {
  const p = obj(obj(sport).prediction), t = runTest(), v = runVo2(), runs = runCourses();
  const mon = Run.addDays(today, -((new Date(today + "T12:00:00").getDay() + 6) % 7) - 49);   // le lundi d'il y a 7 semaines
  let n = 0, rows = "";
  for (let k = 0; k < 8; k++) {
    rows += `<span class="cx-rl">${esc(dayMonth(Run.addDays(mon, k * 7)))}</span>`;
    for (let j = 0; j < 7; j++) {
      const d = Run.addDays(mon, k * 7 + j), fut = d > today, on = !fut && runs.has(d);
      if (on) n++;
      rows += `<i class="${on ? "on" : ""}${fut ? " fut" : ""}${d === today ? " now" : ""}"></i>`;
    }
  }
  return `<div class="cx-lbl" style="margin:0 2px 10px">Prédictions de ta montre</div>
    <div class="cx-fm">${[["5 km", p["5k"]], ["10 km", p["10k"]], ["Semi", p.semi]].map(([k, x]) => `<div class="cx-fb"><span class="cx-lbl">${k}</span><span class="v">${esc(x) || "–"}</span></div>`).join("")}</div>
    <p class="note" style="margin:8px 4px 0">${t.g ? `Ton objectif : ${esc(t.g)}. ` : ""}La prédiction suit ta VO2 max et ta charge.</p>
    <div class="cx-lbl" style="margin:26px 2px 10px">VO2 max · ${v.last !== null ? fmtNum(v.last) : "–"} aujourd'hui</div>
    <div class="cx-card">${runVo2Chart(v.pts)}</div>
    <div class="cx-lbl" style="margin:26px 2px 10px">Régularité · ${n} sortie${n > 1 ? "s" : ""} en 8 semaines</div>
    <div class="cx-card"><div class="cx-cal"><span></span>${["L", "M", "M", "J", "V", "S", "D"].map(x => `<span class="cx-rl c">${x}</span>`).join("")}${rows}</div></div>
    <div class="cx-lbl" style="margin:26px 2px 0">Tes 3 dernières séances</div>
    ${runEfforts().slice(0, 3).map(e => `<h3 class="cx-h3">${esc(shortDate(e.date))}<span> · ${esc(e.titre)}</span></h3>${runReport(e, true)}`).join("") || `<p class="note">Pas encore de séance lue sur Garmin.</p>`}`;
}

/* ---------- Navigation et rendu ---------- */
function navTo(s) { runView = s.runView || null; render(); window.scrollTo(0, 0); }
function goBack() {
  if (runPop) { runPopSet(null); return; }
  if (runView) { runView = null; render(); }
}
function render() {
  const view = document.getElementById("view");
  Run.setShoes(runData().chaussures);   // ses paires (lues par le coach dans son matériel Garmin)
  const needToken = !DEMO && (askToken || !token() || loadState === "auth");
  let html;
  try {
    html = needToken ? setupHTML() + (loadState === "auth" ? `<p class="cx-foot">Jeton refusé (${esc(loadErr)}). Demande à Hugo un nouveau jeton.</p>` : "") : renderRun();
  } catch (e) { html = `<p class="cx-foot">Erreur d'affichage : ${esc(e.message)}</p>`; }
  view.className = "sp" + (needToken || !runView ? " flush" : "");
  view.innerHTML = html;
}
document.addEventListener("keydown", e => { if (e.key === "Escape") goBack(); });
// À chaque retour sur la page (appli rouverte depuis l'écran d'accueil) : on relit sport.json
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && loadState !== "loading") loadSport(); });
window.addEventListener("online", () => loadSport());

document.documentElement.dataset.theme = "dark";
document.documentElement.dataset.mod = "sp";
applyTheme();
render();
loadSport();
if ("serviceWorker" in navigator && !DEMO) navigator.serviceWorker.register("sw.js").catch(() => { /* hors connexion indisponible */ });
