/* Coach Théo : séances de course à programmer dans le Garmin Connect de Théo pour la semaine en cours
   (routine/coach-theo.md). Repris de PYL/routine/garmin-semaine.js, sans Google Agenda ; séances nommées « COACH … ».
   Les données sont dans le clone local du dépôt privé coach-theo-data (dossier voisin de ce projet, ou COACH_THEO_DATA).
   Usage :
     node routine/garmin-semaine.js [AAAA-MM-JJ] [--soir] → ce qu'il faut envoyer, de ce jour (Paris par défaut) à dimanche ;
                                                         le dimanche à partir de 21h (ou avec --soir), toute la semaine suivante
     node routine/garmin-semaine.js --nettoye AAAA-MM-JJ → retient que les séances COACH de la semaine finie ce dimanche-là sont retirées
     node routine/garmin-semaine.js --note AAAA-MM-JJ '{"nom":…,"signature":…,"workout_id":…}'   → retient ce qui a été envoyé
     node routine/garmin-semaine.js --note AAAA-MM-JJ null                                       → retient qu'il n'y a plus rien ce jour-là
     node routine/garmin-semaine.js --texte "Footing 30 min à 4:58–5:28/km"                     → teste la lecture d'un texte
   La séance d'un jour = le changement du coach (data/sport.json → run.seances[date].garmin, sinon .changement) s'il y en a un,
   sinon le texte du plan (web/run.js, allures calculées comme dans la page). Toutes les séances envoyées ont un nom qui commence
   par « COACH » : le coach ne touche jamais aux autres (celles que Théo crée lui-même).
   Le dimanche soir, la semaine qui se termine est à nettoyer (champ « nettoyer ») : toutes ses séances COACH sont retirées du calendrier.
   Sans test ni estimation du coach (run.test), pas d'allure : rien n'est envoyé (champ « attente »).
   État local (pas dans Git) : routine/garmin-etat-theo.json = { "AAAA-MM-JJ": { nom, signature, workout_id }, "_nettoye": "AAAA-MM-JJ" }. */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ROOT = path.join(__dirname, "..");
const Run = require(path.join(ROOT, "web", "run.js"));
const DATA = process.env.COACH_THEO_DATA || path.join(ROOT, "..", "coach-theo-data");   // clone local du dépôt privé
const ETAT = path.join(__dirname, "garmin-etat-theo.json");
const PREFIXE = "COACH ";

/* ---------- allures ---------- */
const sec = (p) => { const [m, s] = p.split(":").map(Number); return m * 60 + s; };
const mps = (s) => Math.round((1000 / s) * 10000) / 10000; // m/s pour Garmin
const fmt = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
// Fourchette d'allure : lent → targetValueOne, rapide → targetValueTwo (vérifié sur Garmin Connect).
const pace = (lent, rapide) => ({ lent, rapide });
const autour = (p, marge = 5) => pace(sec(p) + marge, sec(p) - marge);

/* ---------- lecture du texte ---------- */
const P = "(\\d{1,2}:\\d{2})";
const RANGE = P + "[–-]" + P;
// L'EF peut être écrite à l'allure du plan (« à 4:58–5:28/km ») ou au cœur, dans un changement du coach : à la cible
// de l'appli (« à 142 bpm ») ou en plage (« à 130–155 bpm »). Sur la montre, c'est toujours la plage de run.ef_bpm.
const EFV = "(?:" + RANGE + "\\/km|\\d{2,3}(?:[–-]\\d{2,3})? ?bpm)";
const num = (x) => Number(String(x).replace(",", "."));

function recup(txt) { // "1'30 en trottinant", "2'", "200 m en marchant", "1 km EF", "retour en trottinant"
  if (!txt) return { fin: "lap" };
  let m = txt.match(/^(?:récup\.?\s*)?(\d+)\s*['’](\d{2})?/);
  if (m) return { fin: "time", v: Number(m[1]) * 60 + Number(m[2] || 0) };
  m = txt.match(/^(?:récup\.?\s*)?([\d,]+)\s*(m|km)\b/);
  if (m) return { fin: "distance", v: num(m[1]) * (m[2] === "km" ? 1000 : 1) };
  m = txt.match(/^(?:récup\.?\s*)?(\d+)\s*s\b/);
  if (m) return { fin: "time", v: Number(m[1]) };
  return { fin: "lap" };
}

// Un « atome » = un morceau entre « · » ou « + ». Renvoie une liste d'étapes, [] si l'atome est ignoré, null s'il n'est pas compris.
function atome(a, E) {
  let rec = null;
  a = a.replace(/\(([^)]*)\)/g, (_, inner) => { if (/^(récup|retour)/.test(inner.trim())) rec = inner.trim(); return ""; })
       .replace(/\s+/g, " ").trim().replace(/[.,;]$/, "");
  // ef : étape en endurance fondamentale → cible en bpm sur la montre (les récups n'en ont jamais).
  const easy = (fin, v, label) => [{ kind: "run", fin, v, cible: E, ef: true, label: label || "EF" }];
  let m;
  if (!a || /^(gammes|renfo d['’]activation|et on accélère)/i.test(a)) return [];
  if (/^repos/i.test(a)) return [{ kind: "repos" }];
  if ((m = a.match(/^(\d+)?\s*(lignes droites|accélérations)(?: à (?:\d+ % de )?(?:VMA|[^ ]*) ?)?(?: à ?)?(?:(\d{1,2}:\d{2})\/km)?$/i))) {
    if (!m[1]) return []; // nombre non précisé : laissé à la description
    const n = Number(m[1]);
    return [{ kind: "repeat", n, steps: [
      { kind: "run", fin: "distance", v: 100, cible: m[3] ? autour(m[3]) : null, label: m[2].toLowerCase() === "accélérations" ? "accélération" : "ligne droite" },
      { kind: "rec", fin: "lap", label: "retour en marchant" }] }];
  }
  if ((m = a.match(new RegExp("^([\\d,]+) km (?:EF(?: aller)?|retour EF|EF retour|(?:à )?" + EFV + ")$")))) return easy("distance", num(m[1]) * 1000);
  if ((m = a.match(new RegExp("^(\\d+) min (?:EF|(?:à )?" + EFV + ")$")))) return easy("time", Number(m[1]) * 60);
  if ((m = a.match(new RegExp("^(?:Footing|Déblocage :?) (\\d+) min(?: EF)?(?: à " + EFV + ")?(?: EF)?$", "i")))) return easy("time", Number(m[1]) * 60, "footing");
  if ((m = a.match(new RegExp("^Sortie longue ([\\d,]+) km(?: EF)?(?: à " + EFV + ")?(?:, dont (?:les )?([\\d,]+) (?:derniers )?km à " + P + "\\/km)?$", "i")))) {
    const tot = num(m[1]) * 1000;
    if (!m[4]) return easy("distance", tot, "sortie longue");
    const v = num(m[4]) * 1000, vite = { kind: "run", fin: "distance", v, cible: autour(m[5]), label: "allure " + m[5] };
    const ef = (d) => ({ kind: "run", fin: "distance", v: d, cible: E, ef: true, label: "EF" });
    if (/derniers/.test(a)) return [ef(tot - v), vite];
    return [ef(tot - v - 2000), vite, ef(2000)];
  }
  if ((m = a.match(new RegExp("^(\\d+) × ([\\d,]+) ?(m|km|min|s)\\b(.*)$")))) {
    const n = Number(m[1]), q = num(m[2]), u = m[3], reste = m[4].trim();
    const fin = u === "m" || u === "km" ? "distance" : "time";
    const v = u === "km" ? q * 1000 : u === "min" ? q * 60 : q;
    let cible = null, label;
    const p = reste.match(new RegExp("^(?:à|au seuil) " + P + "\\/km$"));
    if (p) { cible = autour(p[1]); label = (/seuil/.test(reste) ? "seuil " : "") + p[1] + "/km"; }
    else if (/^en côte/.test(reste)) label = reste.replace(/,.*$/, "");
    else if (reste) return null;
    const r = recup(rec);
    return [{ kind: "repeat", n, steps: [{ kind: "run", fin, v, cible, label, txt: m[2] + " " + u }, { kind: "rec", fin: r.fin, v: r.v, label: rec ? rec.replace(/^récup\.?\s*/, "récup. ") : "récup." }] }];
  }
  if ((m = a.match(new RegExp("^([\\d,]+) km (?:continus )?à " + P + "\\/km$")))) return [{ kind: "run", fin: "distance", v: num(m[1]) * 1000, cible: autour(m[2]), label: m[2] + "/km" }];
  if ((m = a.match(/^TEST ([\d,]+) km/i))) return [{ kind: "run", fin: "distance", v: num(m[1]) * 1000, cible: null, label: "TEST " + m[1] + " km à fond" }];
  return null;
}

// Texte d'une séance → { etapes } ou { erreur }.
function lire(texte, R) {
  const E = (() => { const m = String(R.E).match(/(\d:\d{2})[–-](\d:\d{2})/); return pace(sec(m[2]), sec(m[1])); })();
  let t = String(texte).replace(/<[^>]+>/g, "").replace(/\*\*/g, "");
  t = t.split(/\s*(?:→|Pourquoi\s*:)/)[0];                 // « → entre le temps… », « Pourquoi : … »
  t = t.replace(/\s+(au lieu|à la place)\b[^·+]*$/i, ""); // « … au lieu du test. »
  t = t.replace(/\s*\(([^)]*)\)/g, (all, inner) => /^\s*(récup|retour)/.test(inner) ? all : ""); // « (24/12) », « (ou en double : …) »
  if (/ : /.test(t) && !/^Déblocage/i.test(t)) t = t.slice(t.lastIndexOf(" : ") + 3);
  if (/^HOKA SEMI/i.test(t)) { // jour de course
    const as = (t.match(/puis (\d:\d{2})\/km/) || [])[1] || R.AS;
    return { etapes: [
      { kind: "run", fin: "distance", v: 1000, cible: autour(fmt(sec(as) + 5)), label: "1er km, +5 s/km" },
      { kind: "run", fin: "distance", v: 17000, cible: autour(as), label: "allure semi " + as + "/km" },
      { kind: "run", fin: "distance", v: 3100, cible: null, label: "on accélère si tout va bien" }] };
  }
  const etapes = [];
  for (const seg of t.split(/\s+·\s+|\s+\+\s+/)) {
    const r = atome(seg.trim(), E);
    if (r === null) return { erreur: "Morceau pas compris : « " + seg.trim() + " »" };
    etapes.push(...r);
  }
  if (etapes.some((e) => e.kind === "repos")) return { repos: true, etapes: [] };
  if (!etapes.length) return { erreur: "Aucune étape lue" };
  return { etapes };
}

/* ---------- nom court ---------- */
function etiquette(etapes, type) {
  if (type === "RACE") return "Semi de Paris";
  const d = (e) => e.fin === "distance" ? e.v : 0;
  const total = (st) => st.reduce((a, e) => a + (e.kind === "repeat" ? e.n * d(e.steps[0]) + (e.n - 1) * d(e.steps[1]) : d(e)), 0);
  if (type === "SL") {
    const km = (total(etapes) / 1000).toString().replace(".", ",");
    const r = etapes.find((e) => e.kind === "repeat"), runs = etapes.filter((e) => e.kind === "run");
    const v = runs.find((e) => e.cible && runs[0].cible && e.cible.rapide !== runs[0].cible.rapide);
    if (r) return "Sortie longue " + km + " km dont " + r.n + "x" + (r.steps[0].txt || r.steps[0].v / 1000 + " km");
    if (v) return "Sortie longue " + km + " km dont " + v.v / 1000 + " km à " + fmt(Math.round((v.cible.lent + v.cible.rapide) / 2));
    return "Sortie longue " + km + " km";
  }
  const rep = etapes.find((e) => e.kind === "repeat" && e.steps[0].label !== "ligne droite" && e.steps[0].label !== "accélération");
  const unit = (s) => s.fin === "distance" ? (s.v >= 1000 && s.v % 1000 === 0 ? s.v / 1000 + " km" : s.v + " m") : (s.v >= 60 ? s.v / 60 + " min" : s.v + " s");
  const test = etapes.find((e) => e.kind === "run" && /^TEST/.test(e.label));
  if (test) return "Test " + test.v / 1000 + " km";
  if (rep) {
    const s = rep.steps[0], txt = rep.n + "x" + (s.txt || unit(s));
    if (/côte/.test(s.label || "")) return "Côtes " + txt;
    return txt + (/seuil/.test(s.label || "") ? " seuil" : "");
  }
  const runs = etapes.filter((e) => e.kind === "run");
  const vite = runs.find((e) => e.cible && e.cible.rapide !== runs[0].cible?.rapide);
  const dist = runs.every((e) => e.fin === "distance") ? runs.reduce((a, e) => a + e.v, 0) / 1000 : null;
  if (runs.length === 1 && runs[0].fin === "time") return "Footing " + runs[0].v / 60 + " min";
  if (vite && dist) return (dist >= 16 ? "Sortie longue " : "") + dist.toString().replace(".", ",") + " km dont " + vite.v / 1000 + " km à " + fmt(Math.round((vite.cible.lent + vite.cible.rapide) / 2));
  if (vite) return vite.v / 1000 + " km à " + fmt(Math.round((vite.cible.lent + vite.cible.rapide) / 2));
  if (dist) return (dist >= 10 ? "Sortie longue " : "Footing ") + dist.toString().replace(".", ",") + " km";
  const min = runs.reduce((a, e) => a + (e.fin === "time" ? e.v : 0), 0);
  return "Footing " + Math.round(min / 60) + " min";
}

/* ---------- JSON Garmin ---------- */
// opts.piste : séance sur la piste (échauffement au bouton Lap) ; opts.ef : plage EF { bas, haut } en bpm (Run.efBpm).
function garmin(nom, description, etapes, opts = {}) {
  let order = 0;
  const TYPES = { warmup: [1, "warmup"], cooldown: [2, "cooldown"], interval: [3, "interval"], recovery: [4, "recovery"] };
  const FIN = { lap: [1, "lap.button"], time: [2, "time"], distance: [3, "distance"] };
  const runs = etapes.filter((e) => e.kind === "run");
  const step = (e, role) => {
    const t = TYPES[role], f = FIN[e.fin];
    const o = { type: "ExecutableStepDTO", stepOrder: ++order, stepType: { stepTypeId: t[0], stepTypeKey: t[1] },
      endCondition: { conditionTypeId: f[0], conditionTypeKey: f[1] }, description: e.label || undefined };
    if (e.fin !== "lap") o.endConditionValue = e.v;
    if (e.fin === "distance") o.preferredEndConditionUnit = { unitKey: e.v % 1000 === 0 ? "kilometer" : "meter" };
    // EF : plage de bpm personnalisée (heart.rate.zone + targetValueOne/Two en bpm, sans zoneNumber) ; le reste : allure.
    if (e.ef && opts.ef) Object.assign(o, { targetType: { workoutTargetTypeId: 4, workoutTargetTypeKey: "heart.rate.zone" }, targetValueOne: opts.ef.bas, targetValueTwo: opts.ef.haut });
    else if (e.cible) Object.assign(o, { targetType: { workoutTargetTypeId: 6, workoutTargetTypeKey: "pace.zone" }, targetValueOne: mps(e.cible.lent), targetValueTwo: mps(e.cible.rapide) });
    else o.targetType = { workoutTargetTypeId: 1, workoutTargetTypeKey: "no.target" };
    return o;
  };
  const steps = etapes.map((e, i) => {
    if (e.kind === "repeat") {
      const g = { type: "RepeatGroupDTO", stepOrder: ++order, stepType: { stepTypeId: 6, stepTypeKey: "repeat" }, numberOfIterations: e.n,
        endCondition: { conditionTypeId: 7, conditionTypeKey: "iterations" }, endConditionValue: e.n, smartRepeat: false,
        skipLastRestStep: e.steps[1].fin !== "lap" }; // pas de récup. après la dernière répétition
      g.workoutSteps = e.steps.map((s) => step(s, s.kind === "rec" ? "recovery" : "interval"));
      return g;
    }
    const facile = e.label === "EF";
    const role = etapes.length > 1 && facile && i === 0 ? "warmup" : etapes.length > 1 && facile && i === etapes.length - 1 ? "cooldown" : "interval";
    // Séance sur piste : l'échauffement est le trajet jusqu'à la piste, sans distance imposée ; Théo appuie sur Lap
    // quand il commence la séance (comme pour Hugo). Ailleurs, il finit seul à la durée ou à la distance écrite.
    if (role === "warmup" && opts.piste) {
      const km = e.fin === "distance" ? String(e.v / 1000).replace(".", ",") + " km" : e.fin === "time" ? Math.round(e.v / 60) + " min" : "";
      return step({ ...e, fin: "lap", label: "EF" + (km ? " (~" + km + ")" : "") + " · Lap pour commencer" }, role);
    }
    return step(e, role);
  });
  return { workoutName: nom, description: description.slice(0, 1000), sportType: { sportTypeId: 1, sportTypeKey: "running" },
    workoutSegments: [{ segmentOrder: 1, sportType: { sportTypeId: 1, sportTypeKey: "running" }, workoutSteps: steps }] };
}

/* ---------- semaine ---------- */
function parisToday() { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date()); }
function lireJSON(f, def) { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return def; } }

function allures() {
  const sport = lireJSON(path.join(DATA, "data", "sport.json"), {}) || {};
  const coach = sport.run || null;
  if (coach) { Run.setShoes(coach.chaussures); Run.setPlanning(coach.planning); }   // ses paires et son planning
  const T = Run.pickTest(coach), C = Run.compute(T.d, T.t, T.g);
  return { coach, R: C ? C.P : null };   // R null : le coach n'a pas encore fixé les allures de Théo
}

function seance(date, R, coach) {
  const s = Run.sessionOn(date);
  if (!s) return null;
  const ch = coach && coach.seances && coach.seances[date] || {};
  const src = ch.garmin ? "changement" : ch.changement ? "changement" : "plan";
  const ef = Run.efBpm(coach);
  // Plan : lu avec l'EF à l'allure (comme avant), affiché (description, agenda) avec l'EF en bpm comme dans l'appli.
  const lu = ch.garmin || ch.changement || Run.fill(s.text, R).replace(/<[^>]+>/g, "");
  const texte = src === "plan" ? Run.fill(s.text, R, null, ef).replace(/<[^>]+>/g, "") : lu;
  const base = { date, semaine: String(s.week).replace(/^S?/, "S"), jour: s.dayName, source: src, texte };
  if (src === "plan" && s.type === "OFF") return { ...base, repos: true };
  const L = lire(lu, R);
  if (L.repos || (src === "plan" && /^Repos/i.test(texte))) return { ...base, repos: true };
  if (L.erreur) return { ...base, erreur: L.erreur + (src === "changement" ? " → ajoute run.seances[\"" + date + "\"].garmin au format du plan" : "") };
  const lab = etiquette(L.etapes, src === "plan" ? s.type : null);
  const nom = PREFIXE + base.semaine + " " + s.dayName + " - " + (s.loc === "Piste" && src === "plan" && /x/.test(lab) ? "Piste " : "") + lab + (src === "changement" ? " (modif)" : "");
  const desc = (src === "changement" ? "Changement du coach : " : "Plan " + base.semaine + " : ") + texte + " — envoyé par Coach Théo.";
  // Piste : lieu du plan, ou un changement qui garde le trajet « 3 km EF aller » (séance de piste déplacée).
  const piste = (src === "plan" && s.loc === "Piste") || /\bEF aller\b/.test(texte);
  const workout = garmin(nom, desc, L.etapes, { piste, ef });
  const signature = crypto.createHash("sha1").update(JSON.stringify(workout)).digest("hex").slice(0, 12);
  return { ...base, nom, signature, workout };
}

function parisHour() { return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(new Date())); }

// soir = dimanche à partir de 21h : on programme la semaine suivante et on nettoie celle qui se termine.
function semaine(today, soir) {
  const { R, coach } = allures();
  if (!R) return { aujourdhui: today, a_faire: 0, nettoyer: null, seances: [], attente: "Pas encore d'allures (run.test dans sport.json) : rien à envoyer sur la montre." };
  const dow = (new Date(today + "T12:00:00Z").getUTCDay() + 6) % 7; // 0 = lundi
  const dimSoir = dow === 6 && !!soir;
  const debut = dimSoir ? Run.addDays(today, 1) : today;
  const nb = dimSoir ? 7 : 7 - dow;
  const etat = lireJSON(ETAT, {});
  // Semaine à nettoyer : celle qui finit ce soir (dimanche soir), sinon celle qui a fini dimanche dernier (passage du dimanche raté).
  const finie = dimSoir ? today : Run.addDays(today, -dow - 1);
  const nettoyer = etat._nettoye === finie ? null : { du: Run.addDays(finie, -6), au: finie };
  const out = [];
  for (let i = 0; i < nb; i++) {
    const date = Run.addDays(debut, i), s = seance(date, R, coach);
    const envoyee = etat[date] || null;
    if (!s) { if (envoyee) out.push({ date, action: "retirer", envoyee }); continue; }
    if (s.erreur) { out.push({ ...s, action: "erreur", envoyee }); continue; }
    if (s.repos) { out.push({ date, semaine: s.semaine, jour: s.jour, source: s.source, texte: s.texte, action: envoyee ? "retirer" : "rien", envoyee }); continue; }
    const ok = envoyee && envoyee.signature === s.signature;
    out.push({ ...s, action: ok ? "rien" : envoyee ? "remplacer" : "envoyer", envoyee, workout: ok ? undefined : s.workout });
  }
  const aFaire = out.filter((x) => x.action !== "rien").length;
  return { aujourdhui: today, semaine_suivante: dimSoir, allures: R, a_faire: aFaire + (nettoyer ? 1 : 0), nettoyer, seances: out };
}

/* ---------- ligne de commande ---------- */
if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === "--note") {
    const etat = lireJSON(ETAT, {});
    const v = JSON.parse(a[2] || "null");
    if (v) etat[a[1]] = { nom: v.nom, signature: v.signature, workout_id: v.workout_id, envoye_le: new Date().toISOString() };
    else delete etat[a[1]];
    const lim = Run.addDays(parisToday(), -14); // on oublie les jours passés depuis plus de 2 semaines
    for (const k of Object.keys(etat)) if (k[0] !== "_" && k < lim) delete etat[k];
    fs.writeFileSync(ETAT, JSON.stringify(etat, null, 2) + "\n");
    console.log("Noté : " + a[1]);
  } else if (a[0] === "--nettoye") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a[1] || "")) { console.error("Usage : node routine/garmin-semaine.js --nettoye AAAA-MM-JJ (le dimanche)"); process.exit(1); }
    const etat = lireJSON(ETAT, {}), du = Run.addDays(a[1], -6);
    for (const k of Object.keys(etat)) if (k >= du && k <= a[1]) delete etat[k];
    etat._nettoye = a[1];
    fs.writeFileSync(ETAT, JSON.stringify(etat, null, 2) + "\n");
    console.log("Semaine du " + du + " au " + a[1] + " nettoyée.");
  } else if (a[0] === "--texte") {
    const { R } = allures();
    if (!R) { console.log(JSON.stringify({ erreur: "Pas encore d'allures (run.test) : impossible de lire une séance." })); process.exit(0); }
    const L = lire(a[1], R);
    console.log(JSON.stringify(L.erreur ? L : { nom: L.repos ? "repos" : etiquette(L.etapes), etapes: L.etapes }, null, 2));
  } else {
    const soir = a.includes("--soir"), arg = a.find((x) => x !== "--soir");
    const d = arg || parisToday();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { console.error("Usage : node routine/garmin-semaine.js [AAAA-MM-JJ] [--soir]"); process.exit(1); }
    console.log(JSON.stringify(semaine(d, soir || (!arg && parisHour() >= 21)), null, 2));
  }
}
module.exports = { lire, etiquette, garmin, seance, semaine, PREFIXE };
