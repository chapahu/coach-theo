/* Coach Théo : le « Plan course — Semi de Paris 2027 » de Hugo (PYL/app/src/main/assets/run.js), recopié
   mot pour mot, avec le calcul des allures (formule de Daniels / Gilbert) et le calendrier.
   Ce qui change pour Théo (choix du 18 décembre 2026) :
   - aucune valeur de départ de Hugo : test, objectif et EF en bpm viennent seulement du coach, qui les lit dans
     le Garmin de Théo (sport.json → run.test, run.objectif, run.ef_bpm). Sans eux, pas d'allure (« …/km »).
   - les chaussures : des rôles (footing, qualité, carbones), nommés par le coach d'après le matériel Garmin
     de Théo (sport.json → run.chaussures { B, N, C } ; H = l'ancienne paire de qualité de Hugo, lue comme N).
   - le renfo et la routine cheville sont ceux de Hugo, tels quels (renfo.js, onglet Renfo).
   - les textes autour du plan qui parlaient de Hugo (records, Garmin, chaussures, objectif 1h25, Nice-Cannes)
     sont retirés ou rendus neutres ; les séances, elles, sont mot pour mot.
   Les changements du coach ne modifient jamais ce plan : ils sont lus dans sport.json (bloc run). */
(function (root) {
  "use strict";

  const START = "2026-11-23";   // lundi de S1
  const RACE = "2027-03-07";

  /* ---------- Dates ---------- */
  function addDays(iso, n) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  }
  function daysBetween(a, b) {
    const t = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
    return Math.round((t(b) - t(a)) / 86400000);
  }

  /* ---------- VDOT (Daniels/Gilbert) ---------- */
  const vo2 = v => -4.60 + 0.182258 * v + 0.000104 * v * v;
  const pmax = t => 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
  const vdot = (d, tmin) => vo2(d / tmin) / pmax(tmin);
  function velAt(f, V) { const c = -4.60 - f * V; return (-0.182258 + Math.sqrt(0.182258 ** 2 - 4 * 0.000104 * c)) / (2 * 0.000104); }
  function thrV(V) { let lo = 3000, hi = 30000; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (vdot(m, 60) < V) lo = m; else hi = m; } return lo / 60; }
  function raceTime(d, V) { let lo = d / 500, hi = d / 80; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (vdot(d, m) > V) lo = m; else hi = m; } return (lo + hi) / 2; }
  const fmtP = v => { const s = 1000 / v * 60; let m = Math.floor(s / 60), r = Math.round(s - m * 60); if (r === 60) { m++; r = 0; } return m + ":" + String(r).padStart(2, "0"); };
  const fmtT = m => { const s = Math.round(m * 60), h = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60; return (h ? h + ":" + String(mm).padStart(2, "0") : mm) + ":" + String(ss).padStart(2, "0"); };
  const parseT = s => { const p = String(s || "").trim().split(":").map(Number); if (p.some(isNaN)) return null; return p.length === 3 ? p[0] * 60 + p[1] + p[2] / 60 : p.length === 2 ? p[0] + p[1] / 60 : null; };

  const DISTANCES = [["5000", "5 km"], ["10000", "10 km"], ["21097.5", "Semi"]];
  const DEFAULT_TEST = { d: "", t: "", g: "" };   // rien tant que le coach n'a pas lu le Garmin de Théo

  // Toutes les allures à partir d'un test (distance en m, temps « mm:ss » ou « h:mm:ss ») et d'un objectif semi
  function compute(d, time, goal) {
    const t = parseT(time), g = parseT(goal);
    if (!t || !g || !(+d > 0)) return null;
    const V = vdot(+d, t), gV = vdot(21097.5, g), hm = raceTime(21097.5, V);
    const P = {
      E: fmtP(velAt(0.70, V)) + "–" + fmtP(velAt(0.62, V)), M: fmtP(42195 / raceTime(42195, V)), AS: fmtP(21097.5 / g),
      T: fmtP(thrV(V)), I: fmtP(velAt(1.0, V)), R: fmtP(velAt(1.06, V)), AScur: fmtP(21097.5 / hm),
    };
    const gap = gV - V;
    return { V, gV, hm: fmtT(hm), P, verdict: gap > 3.5 ? "très ambitieux" : gap > 1.5 ? "ambitieux" : "réaliste" };
  }
  /* Test et objectif qui fixent toutes les allures : seulement ce que le coach a lu sur Garmin (aucune saisie à la main).
     coach = bloc run de sport.json : test { distance, temps, date, ecrit_le, source } et objectif { temps, date, ecrit_le, pourquoi }.
     Sans test du coach : rien (DEFAULT_TEST vide), compute() rend alors null. */
  function pickTest(coach) {
    const out = { ...DEFAULT_TEST, src: "", goalSrc: "" };
    const c = coach && typeof coach === "object" ? coach : {};
    const test = c.test || {}, goal = c.objectif || {};
    if (test.temps && parseT(test.temps) && Number(test.distance) > 0) {
      out.d = String(test.distance); out.t = String(test.temps); out.src = test.source === "estimation" ? "estimation" : "garmin"; out.date = test.date || ""; out.why = test.pourquoi || "";
    }
    if (goal.temps && parseT(goal.temps)) {
      out.g = String(goal.temps); out.goalSrc = "coach"; out.goalDate = goal.date || ""; out.goalWhy = goal.pourquoi || "";
    }
    return out;
  }

  const PACE_DEFS =[["EF", "E", "Footings, sortie longue", "ef"], ["AM", "M", "Allure marathon", "am"], ["AS", "AS", "Allure semi = objectif", "as"],
    ["Seuil", "T", "Tempo ~1 h de course", "seuil"], ["VMA / I", "I", "Fractions de 400 m à 1200 m", "vma"], ["R", "R", "200 m, lignes droites", "r"]];

  /* Plage de fréquence cardiaque de l'EF (l'EF se court au cœur, pas à l'allure, à cause des côtes et du vent ;
     tout le reste garde l'allure). Fixée et réajustée par le coach d'après la fréquence cardiaque de Théo dans
     sport.json → run.ef_bpm { bas, haut, cible, pourquoi, ecrit_le } ; sans elle, null : pas de valeur de départ.
     La plage va sur la montre (cible cardio de l'étape) ; l'appli donne la cible précise (choix de Hugo, 14 décembre 2026).
     cible : celle du coach si elle tombe dans la plage, sinon le milieu de la plage (arrondi en dessous). */
  const EF_BPM_DEFAULT = null;
  function efBpm(coach) {
    const e = coach && typeof coach === "object" && coach.ef_bpm && typeof coach.ef_bpm === "object" ? coach.ef_bpm : {};
    const bas = Math.round(Number(e.bas)), haut = Math.round(Number(e.haut));
    if (bas >= 90 && haut <= 200 && haut - bas >= 8 && haut - bas <= 40) {
      const c = Math.round(Number(e.cible));
      return { bas, haut, cible: c >= bas && c <= haut ? c : Math.floor((bas + haut) / 2), src: "coach", date: String(e.ecrit_le || "").slice(0, 10), why: String(e.pourquoi || "") };
    }
    return null;
  }
  const bpmText = ef => ef.bas + "–" + ef.haut + " bpm";       // la plage (montre)
  const cibleText = ef => (ef.cible || Math.floor((ef.bas + ef.haut) / 2)) + " bpm";   // la cible précise (appli)

  /* Remplace {E}, {AS}… par l'allure ; wrap(texte) permet d'habiller la valeur (couleur, gras).
     Avec ef (de efBpm) : l'EF passe en bpm, le texte du plan ne change pas autrement. {E} devient le bpm,
     « EF » (sauf dans une récup. entre parenthèses) et un « Footing 25 min » sans allure le reçoivent entre parenthèses.
     ef.exact (l'appli) : la cible précise (« 142 bpm ») ; sinon la plage (« 130–155 bpm », description de la montre). */
  function fill(text, P, wrap, ef) {
    const w = v => wrap ? wrap(v) : v;
    let t = String(text);
    if (ef && ef.bas) {
      const b = w(ef.exact ? cibleText(ef) : bpmText(ef));
      t = t.replace(/\([^()]*\)|[^()]+/g, part => part[0] === "(" ? part : part
        .replace(/\bEF( aller)?\b(?! \()/g, (m, aller) => "EF" + (aller || "") + " (" + b + ")")
        .replace(/\b(Footing \d+ min)(?! à \{E\}| EF| \()/g, "$1 (" + b + ")"))
        .replace(/(à )?\{E\}/g, (m, a) => a ? a + b : "EF (" + b + ")"); // « 10 km {E} » → « 10 km EF (130–155 bpm) »
    }
    return t.replace(/\{(E|M|AS|T|I|R)\}/g, (m, k) => w(((P || {})[k] || "…") + "/km"));   // « …/km » : allure pas encore fixée
  }

  /* ---------- Plan ---------- */
  // [jour(0=lun), type, lieu, texte, km, chaussure, renfo]
  const PL = "Piste", LG = "Longchamp", SU = "Côtes Suresnes";
  const ALLER = "3 km EF aller + gammes", RET = "3 km retour EF";
  const W = [
    { n: "S1", d: "2026-11-23", ph: "p1", th: "Reprise de la structure + test 5 km", s: [
      [0, "OFF", "", "Repos ou 20 min de mobilité", 0, ""],
      [1, "Q", PL, `${ALLER} · 8 × 400 m à {I} (récup. 1'30 en trottinant) · ${RET}`, 11, "H", "A"],
      [2, "EF", LG, "Footing 30 min à {E}", 6, "B"],
      [3, "TEST", LG, "2 km EF + 3 accélérations · <b>TEST 5 km à fond, en régulier</b> · 2 km EF → entre le temps dans le calculateur", 9, "H", "B"],
      [4, "OFF", "", "Repos", 0, ""],
      [5, "EF", LG, "Footing 30 min à {E} + 4 lignes droites à {R}", 6, "B"],
      [6, "SL", LG, "Sortie longue 10 km à {E}", 10, "B"]], note: "5 sorties en S1 et S2, la 6e arrive en S3. Tu passes de ~25 à ~40 km, dont 6 km de trajet facile vers la piste." },
    { n: "S2", d: "2026-11-30", ph: "p1", th: "VMA longue + côtes", s: [
      [0, "OFF", "", "Repos ou 20 min de mobilité", 0, ""],
      [1, "Q", PL, `${ALLER} · 6 × 800 m à {I} (récup. 2') · ${RET}`, 12, "H", "A"],
      [2, "EF", LG, "Footing 35 min à {E}", 7, "N"],
      [3, "COTE", SU, "20 min EF · 8 × 45 s en côte forte (retour en trottinant) · 15 min EF", 8, "N", "B"],
      [4, "OFF", "", "Repos", 0, ""],
      [5, "EF", LG, "Footing 35 min à {E} + 5 lignes droites", 7, "B"],
      [6, "SL", LG, "Sortie longue 13 km à {E}", 13, "B"]] },
    { n: "S3", d: "2026-12-07", ph: "p1", th: "6 sorties + premier seuil", s: [
      [0, "EF", LG, "Footing 30 min à {E}", 6, "B"],
      [1, "Q", PL, `${ALLER} · 5 × 1000 m à {I} (récup. 2'30) · ${RET}`, 13, "N", "A"],
      [2, "EF", LG, "Footing 30 min à {E}", 6, "B"],
      [3, "Q", LG, "15 min EF · 3 × 8 min au seuil {T} (récup. 2') · 10 min EF", 10, "N", "B"],
      [4, "OFF", "", "Repos", 0, ""],
      [5, "EF", LG, "Footing 30 min à {E} + 6 lignes droites", 6, "B"],
      [6, "SL", LG, "Sortie longue 14 km à {E}, dont les 3 derniers km à {M}", 14, "B"]] },
    { n: "S4", d: "2026-12-14", ph: "p1", rec: true, th: "Récupération (assimilation)", s: [
      [0, "EF", LG, "Footing 30 min à {E}", 6, "B"],
      [1, "Q", PL, `${ALLER} · 10 × 200 m à {R} (récup. 200 m en marchant) · ${RET}`, 9, "N", "A"],
      [2, "EF", LG, "Footing 30 min à {E}", 6, "B"],
      [3, "EF", LG, "Footing 35 min + 6 lignes droites", 7, "B", "B"],
      [4, "OFF", "", "Repos", 0, ""],
      [5, "EF", LG, "Footing 25 min à {E}", 5, "B"],
      [6, "SL", LG, "Sortie longue 12 km à {E}", 12, "B"]] },
    { n: "S5", d: "2026-12-21", ph: "p1", th: "Noël en Bretagne : on garde le rythme", s: [
      [0, "EF", "Route", "Footing 35 min à {E}", 7, "B"],
      [1, "Q", "Route plate", "15 min EF · 6 × 1000 m à {I} (récup. 2') · 10 min EF", 12, "N", "A"],
      [2, "EF", "Route", "Footing 30 min à {E}", 6, "B"],
      [3, "Q", "Route plate", "15 min EF · 2 × 12 min au seuil {T} (récup. 3') · 10 min EF (24/12)", 11, "N", "B"],
      [4, "OFF", "", "Repos (Noël)", 0, ""],
      [5, "EF", "Route", "Footing 35 min à {E} + 6 lignes droites", 7, "B"],
      [6, "SL", "Route", "Sortie longue 15 km à {E}", 15, "B"]], note: "Pas de piste en Bretagne : la route plate fait très bien l'affaire. Récupère les distances avec le tour automatique de la Garmin." },
    { n: "S6", d: "2026-12-28", ph: "p2", th: "Entrée en phase spécifique + test 5 km", s: [
      [0, "EF", "Route", "Footing 35 min à {E}", 7, "B"],
      [1, "Q", "Route plate", "15 min EF · 5 × 1200 m à {I} (récup. 2'30) · 10 min EF", 13, "N", "A"],
      [2, "EF", "Route", "Footing 35 min à {E}", 7, "B"],
      [3, "TEST", "Route plate", "20 min EF + 3 accélérations · <b>TEST 5 km</b> · 10 min EF (31/12) → mets à jour le calculateur", 10, "N", "B"],
      [4, "OFF", "", "Repos (1er janvier)", 0, ""],
      [5, "EF", LG, "Footing 35 min à {E} + lignes droites", 7, "B"],
      [6, "SL", LG, "Sortie longue 16 km à {E}", 16, "B"]] },
    { n: "S7", d: "2027-01-04", ph: "p2", th: "Seuil long + premières carbones", s: [
      [0, "EF", LG, "Footing 40 min à {E}", 8, "B"],
      [1, "Q", PL, `${ALLER} · 4 × 2000 m au seuil {T} (récup. 2') · ${RET}`, 15, "N", "A"],
      [2, "EF", LG, "Footing 35 min à {E}", 7, "B"],
      [3, "COTE", SU, "20 min EF · 10 × 1 min en côte forte (retour en trottinant) · 15 min EF", 10, "N", "B"],
      [4, "OFF", "", "Repos", 0, ""],
      [5, "EF", LG, "Footing 30 min à {E} + 6 lignes droites (premier essai des carbones)", 6, "C"],
      [6, "SL", LG, "Sortie longue 18 km à {E}, dont les 4 derniers km à {M}", 18, "B"]] },
    { n: "S8", d: "2027-01-11", ph: "p2", th: "Premiers blocs à allure semi", s: [
      [0, "EF", LG, "Footing 40 min à {E}", 8, "B"],
      [1, "Q", PL, `${ALLER} · 6 × 1000 m à {I} (récup. 2') + 4 × 200 m à {R} · ${RET}`, 14, "N", "A"],
      [2, "EF", LG, "Footing 40 min à {E} (ou en double : 25 min + 20 min)", 8, "B"],
      [3, "Q", LG, "3 km EF · <b>3 × 3 km à {AS}</b> (récup. 1 km EF) · 2 km EF", 14, "C", "B"],
      [4, "OFF", "", "Repos", 0, ""],
      [5, "EF", LG, "Footing 35 min à {E} + lignes droites", 7, "B"],
      [6, "SL", LG, "Sortie longue 18 km à {E}", 18, "B"]] },
    { n: "S9", d: "2027-01-18", ph: "p2", th: "Seuil long, sortie longue avec allure", s: [
      [0, "EF", LG, "Footing 40 min à {E}", 8, "B"],
      [1, "Q", PL, `${ALLER} · 3 × 3000 m au seuil {T} (récup. 3') · ${RET}`, 16, "N", "A"],
      [2, "EF", LG, "Footing 40 min à {E}", 8, "B"],
      [3, "COTE", SU, "20 min EF · 6 × 2 min en côte, effort seuil+ (retour en trottinant) · 15 min EF", 10, "N", "B"],
      [4, "OFF", "", "Repos", 0, ""],
      [5, "EF", LG, "Footing 35 min à {E} + lignes droites", 7, "B"],
      [6, "SL", LG, "Sortie longue 20 km : 10 km {E} + <b>2 × 4 km à {AS}</b> (récup. 1 km) + 1 km EF", 20, "C"]] },
    { n: "S10", d: "2027-01-25", ph: "p2", rec: true, th: "Récupération + test 10 km", s: [
      [0, "EF", LG, "Footing 35 min à {E}", 7, "B"],
      [1, "Q", PL, `${ALLER} · 8 × 400 m à {I} (récup. 1'30) · ${RET}`, 11, "N", "A"],
      [2, "EF", LG, "Footing 35 min à {E}", 7, "B"],
      [3, "EF", LG, "Footing 35 min + 6 lignes droites", 7, "B", "B"],
      [4, "OFF", "", "Repos", 0, ""],
      [5, "EF", LG, "Footing 25 min + 4 accélérations", 5, "B"],
      [6, "TEST", LG, "Dimanche 9 h, comme le jour de la course : 2 km EF · <b>TEST 10 km</b> sur l'anneau · 2 km EF → fixe l'allure du semi", 14, "C"]], note: "Le test 10 km fixe ton objectif : le coach le revoit juste après." },
    { n: "S11", d: "2027-02-01", ph: "p2", th: "Bloc spécifique", s: [
      [0, "EF", LG, "Footing 30 min à {E}", 6, "B"],
      [1, "Q", PL, `${ALLER} · 4 × 2000 m au seuil {T} (récup. 2') · ${RET}`, 15, "N", "A"],
      [2, "EF", LG, "Footing 40 min à {E}", 8, "B"],
      [3, "Q", LG, "3 km EF · <b>2 × 5 km à {AS}</b> (récup. 1 km EF) · 1 km EF", 15, "C", "B"],
      [4, "OFF", "", "Repos", 0, ""],
      [5, "EF", LG, "Footing 30 min à {E} + lignes droites", 6, "B"],
      [6, "SL", LG, "Sortie longue 20 km : 12 km {E} + <b>8 km à {M}</b>", 20, "B"]] },
    { n: "S12", d: "2027-02-08", ph: "p2", th: "Pic de volume", s: [
      [0, "EF", LG, "Footing 30 min à {E}", 6, "B"],
      [1, "Q", PL, `${ALLER} · 6 × 1000 m à {I} (récup. 2') · ${RET}`, 14, "N", "A"],
      [2, "EF", LG, "Footing 45 min à {E}", 9, "B"],
      [3, "Q", LG, "3 km EF · <b>8 km continus à {AS}</b> · 2 km EF", 13, "C", "B"],
      [4, "OFF", "", "Repos", 0, ""],
      [5, "EF", LG, "Footing 30 min à {E} + lignes droites", 6, "B"],
      [6, "SL", LG, "Sortie longue 22 km à {E} (la plus longue du plan)", 22, "B"]] },
    { n: "S13", d: "2027-02-15", ph: "p3", th: "Répétition générale", s: [
      [0, "EF", LG, "Footing 35 min à {E}", 7, "B"],
      [1, "Q", PL, `${ALLER} · 3 × 3000 m au seuil {T} (récup. 2'30) · ${RET}`, 16, "N", "A"],
      [2, "EF", LG, "Footing 35 min à {E}", 7, "B"],
      [3, "Q", LG, "15 min EF · 2 × 10 min au seuil {T} (récup. 2') · 10 min EF", 10, "N", "B"],
      [4, "OFF", "", "Repos", 0, ""],
      [5, "EF", LG, "Footing 25 min + 4 lignes droites", 5, "B"],
      [6, "SL", LG, "Dimanche 9 h, <b>répétition générale</b> avec la tenue et le petit-déjeuner de la course : 4 km EF + <b>10 km à {AS}</b> + 2 km EF", 16, "C"]], note: "Teste le petit-déjeuner, le gel, la tenue et les carbones. Si les 10 km à allure semi passent bien, l'objectif est confirmé." },
    { n: "S14", d: "2027-02-22", ph: "p3", th: "Affûtage −25 %", s: [
      [0, "EF", LG, "Footing 35 min à {E}", 7, "B"],
      [1, "Q", PL, `${ALLER} · 4 × 1000 m à {I} (récup. 2') · ${RET}`, 12, "N", "A"],
      [2, "EF", LG, "Footing 30 min à {E}", 6, "B"],
      [3, "Q", LG, "2 km EF · 2 × 3 km à {AS} (récup. 2') · 2 km EF", 10, "C"],
      [4, "OFF", "", "Repos", 0, ""],
      [5, "EF", LG, "Footing 30 min + 4 lignes droites", 6, "B"],
      [6, "SL", LG, "Sortie longue 12 km à {E}, dont 3 km à {AS}", 12, "B"]], note: "Renfo : séance A uniquement (allégée), pas de B." },
    { n: "S15", d: "2027-03-01", ph: "p3", th: "Semaine de course", s: [
      [0, "EF", LG, "Footing 30 min à {E}", 6, "B"],
      [1, "Q", PL, `${ALLER} · 3 × 1000 m à {AS} (récup. 2') · ${RET} + renfo d'activation de 20 min`, 10, "N", "A"],
      [2, "EF", LG, "Footing 30 min à {E}", 6, "B"],
      [3, "EF", LG, "Footing 25 min + 4 lignes droites", 5, "B"],
      [4, "OFF", "", "Repos", 0, ""],
      [5, "EF", LG, "Déblocage : 20 min EF + 3 lignes droites", 4, "C"],
      [6, "RACE", "Paris", "<b>HOKA SEMI DE PARIS</b>, départ à 9 h. 1er km à +5 s/km, puis {AS}, et on accélère à partir du 18e km si tout va bien", 21.1, "C"]], note: "La veille : pâtes ou riz, dossard épinglé, gel vers le 12e km. Pas de renfo après mardi." },
  ];
  const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
  const TYN = { EF: "Footing", Q: "Qualité", SL: "Sortie longue", TEST: "Test", OFF: "Repos", RACE: "Course", COTE: "Côtes" };
  /* Chaussures de Théo : 3 rôles du plan (B = footings et sorties longues, N = qualités, C = carbones ; H, l'ancienne
     paire de qualité de Hugo en S1–S2, devient N). setShoes(run.chaussures) met le nom de ses paires, lu par le coach
     dans son matériel Garmin ; sans nom, le rôle. */
  const SHOE_ROLES = { B: "Paire de footing", N: "Paire de qualité", H: "Paire de qualité", C: "Carbones" };
  const SHN = { ...SHOE_ROLES };
  function setShoes(map) {
    const m = map && typeof map === "object" ? map : {};
    for (const k of Object.keys(SHOE_ROLES)) SHN[k] = SHOE_ROLES[k];
    for (const k of ["B", "N", "C"]) if (typeof m[k] === "string" && m[k].trim()) SHN[k] = m[k].trim();
    SHN.H = SHN.N;
  }
  const PHN = { p1: "Base & VMA", p2: "Spécifique", p3: "Affûtage" };

  const weekKm = w => w.s.reduce((a, s) => a + s[4], 0);
  // Index de la semaine (0 = S1) ; -1 avant le plan, W.length après
  function weekIndex(date) {
    const days = daysBetween(START, date);
    if (days < 0) return -1;
    return Math.min(W.length, Math.floor(days / 7));
  }
  // Une séance du plan sous forme d'objet
  function session(wi, s) {
    const w = W[wi];
    return { week: w.n, wi, date: addDays(w.d, s[0]), day: s[0], dayName: DAYS[s[0]], type: s[1], typeName: TYN[s[1]], loc: s[2], text: s[3], km: s[4], shoe: s[5], shoeName: SHN[s[5]] || "", renfo: s[6] || "" };
  }
  /* ---------- Le planning de Théo (sport.json → run.planning, écrit par le coach) ----------
     Ses choix qui durent (nombre de sorties par semaine, jours où il ne court jamais) : son plan à lui, affiché
     comme le plan, sans « ↻ Changée ». Les changements d'un jour (fatigue, empêchement, séance manquée) restent
     dans run.seances. { seances: 2 à 6, jours_off: ["lun", …] ou [0 = lundi, …], depuis, jusqu_au?, pourquoi }
     - on garde, dans l'ordre : course, test, sortie longue, qualités (mardi puis jeudi), puis les footings les plus
       éloignés des séances dures ; les autres deviennent des repos (le renfo du jour reste) ;
     - une séance gardée sur un jour interdit glisse au jour libre le plus proche (pas collé à une séance dure si
       possible), avec son renfo ;
     - les jours avant depuis (et après jusqu_au) gardent le plan. Le texte des séances ne change jamais. */
  const DAYKEY = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  let PLANNING = null;
  function setPlanning(p) {
    PLANNING = null;
    if (!p || typeof p !== "object") return null;
    const n = Math.round(Number(p.seances));
    const off = [...new Set((Array.isArray(p.jours_off) ? p.jours_off : []).map(d => typeof d === "number" ? d
      : DAYKEY.indexOf(String(d).trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").slice(0, 3))))].filter(d => d >= 0 && d <= 6);
    const max = n >= 2 && n <= 6 ? n : 7;
    if (max === 7 && !off.length) return null;
    PLANNING = { seances: max < 7 ? max : null, off: off.sort(), depuis: ISO.test(p.depuis) ? p.depuis : START,
      jusqu: ISO.test(p.jusqu_au) ? p.jusqu_au : null, pourquoi: typeof p.pourquoi === "string" ? p.pourquoi : "" };
    return PLANNING;
  }
  const isHard = t => t !== "EF" && t !== "OFF";
  const PRIO = { RACE: 0, TEST: 1, SL: 2, Q: 3, COTE: 3, EF: 9 };
  function planWeek(wi) {
    const w = W[wi], P = PLANNING;
    const rows = w.s.map(r => r.slice());
    if (!P) return rows;
    const live = d => { const iso = addDays(w.d, d); return iso >= P.depuis && (!P.jusqu || iso <= P.jusqu); };
    if (![0, 1, 2, 3, 4, 5, 6].some(live)) return rows;
    const byDay = Array.from({ length: 7 }, (_, d) => rows.find(r => r[0] === d) || [d, "OFF", "", "Repos", 0, ""]);
    const rest = r => [r[0], "OFF", "", "Repos", 0, "", r[6] || undefined].filter((x, i) => i < 6 || x);
    // 1. Le nombre de sorties
    if (P.seances) {
      const runs = byDay.filter(r => r[1] !== "OFF");
      let budget = P.seances - runs.filter(r => !live(r[0])).length;
      const cand = runs.filter(r => live(r[0]));
      const hard = cand.filter(r => isHard(r[1])).sort((a, b) => PRIO[a[1]] - PRIO[b[1]] || a[0] - b[0]);
      const keep = new Set();
      for (const r of hard) if (budget > 0 || r[1] === "RACE") { keep.add(r[0]); budget--; }
      let easy = cand.filter(r => !isHard(r[1]));
      while (budget > 0 && easy.length) {
        const taken = [...keep, ...runs.filter(r => !live(r[0])).map(r => r[0])];
        const gap = d => taken.length ? Math.min(...taken.map(t => Math.abs(t - d))) : 7;
        easy.sort((a, b) => gap(b[0]) - gap(a[0]) || b[4] - a[4] || a[0] - b[0]);
        keep.add(easy[0][0]); budget--; easy = easy.slice(1);
      }
      for (const r of cand) if (!keep.has(r[0])) byDay[r[0]] = rest(r);
    }
    // 2. Les jours où il ne court jamais
    // Une séance dure peut prendre la place d'un footing, qui glisse à son tour (ou saute s'il n'y a plus de place).
    // La course ne bouge jamais.
    const put = (r, to) => { const renfo = r[6] || byDay[to][6]; byDay[to] = [to, r[1], r[2], r[3], r[4], r[5]].concat(renfo ? [renfo] : []); };
    function place(r, from) {
      const hard = isHard(r[1]);
      const nearHard = d => [d - 1, d + 1].some(x => x >= 0 && x <= 6 && x !== from && isHard(byDay[x][1]));
      const ok = d => d !== from && live(d) && !P.off.includes(d) && (byDay[d][1] === "OFF" || (hard && byDay[d][1] === "EF"));
      const score = d => Math.abs(d - from) + (byDay[d][1] === "EF" ? .5 : 0) + (hard && nearHard(d) ? 2 : 0) - d / 100;
      const to = [0, 1, 2, 3, 4, 5, 6].filter(ok).sort((a, b) => score(a) - score(b))[0];
      if (to === undefined) return;   // pas de jour libre : la séance saute
      const bumped = byDay[to][1] === "EF" ? byDay[to] : null;
      put(r, to);
      if (bumped) place(bumped, to);
    }
    const moving = byDay.filter(r => r[1] !== "OFF" && r[1] !== "RACE" && live(r[0]) && P.off.includes(r[0])).sort((a, b) => PRIO[a[1]] - PRIO[b[1]]);
    for (const r of moving) { byDay[r[0]] = [r[0], "OFF", "", "Repos", 0, ""]; place(r, r[0]); }   // le renfo part avec la séance
    return byDay.filter(r => w.s.some(o => o[0] === r[0]) || r[1] !== "OFF");
  }
  const weekSessions = wi => W[wi] ? planWeek(wi).map(s => session(wi, s)) : [];
  function sessionOn(date) {
    const wi = weekIndex(date);
    if (wi < 0 || wi >= W.length) return null;
    return weekSessions(wi).find(s => s.date === date) || null;
  }
  // Séance de renfo prévue ce jour-là (« A », « B » ou null), d'après le plan de course
  function renfoOn(date) { const s = sessionOn(date); return s && s.renfo ? s.renfo : null; }

  /* ---------- La séance réelle d'un jour ----------
     Quand le coach change une séance (sport.json → run.seances[date].changement), l'appli montre
     directement la nouvelle, sans l'ancienne (choix de Hugo, décembre 2026) : son texte (champ garmin,
     sinon le début de changement), son type, ses km, ses chaussures et la raison (« Pourquoi : … »).
     Le coach peut aussi écrire type, km et pourquoi lui-même. Le texte du plan (W), lui, ne change jamais. */
  const TYPES = ["EF", "Q", "SL", "TEST", "COTE", "OFF", "RACE"];
  const toSec = (m, s) => Number(m) * 60 + Number(s);
  // Une fourchette d'allure lente (EF, plus lente que 4:45/km) écrite par le coach devient {E} : l'EF se court au cœur
  const efPlaceholder = t => String(t).replace(/(\d):(\d{2})\s?[–-]\s?(\d):(\d{2})\s?\/km/g, (m, a, b) => toSec(a, b) >= 285 ? "{E}" : m);
  function guessType(t, fallback) {
    if (/^\s*repos\b/i.test(t)) return "OFF";
    if (/\btest\b/i.test(t)) return "TEST";
    if (/côte/i.test(t)) return "COTE";
    if (/sortie longue/i.test(t)) return "SL";
    if (/seuil|×|allure semi|\bAS\b|VMA/i.test(t)) return "Q";
    if (/footing|\bEF\b/i.test(t)) return "EF";
    return fallback;
  }
  // Distance d'une séance écrite en clair : km annoncés, répétitions (récup. comprise), minutes à ~5 min/km
  function guessKm(t, type, fallback) {
    if (type === "OFF") return 0;
    const sl = type === "SL" && String(t).match(/^[^·+]*?(\d+(?:[.,]\d+)?)\s?km\b/);   // « Sortie longue 14 km dont 3 km à… » : 14
    if (sl) return Number(sl[1].replace(",", "."));
    let km = 0, min = 0;
    const rest = String(t).replace(/(\d+)\s?×\s?(\d+)\s?m\b/g, (m, n, d) => { km += Number(n) * Number(d) * 2 / 1000; return ""; })
      .replace(/(?:(\d+)\s?×\s?)?(\d+)\s?min\b/g, (m, n, d) => { min += (Number(n) || 1) * Number(d); return ""; });
    rest.replace(/(\d+(?:[.,]\d+)?)\s?km\b/g, (m, d) => { km += Number(d.replace(",", ".")); return ""; });
    const total = Math.round(km + min / 5);
    return total > 0 ? total : fallback;
  }
  function shoeCode(t) {
    const low = String(t).toLowerCase();
    for (const k of ["N", "B", "C"]) if (SHN[k] !== SHOE_ROLES[k] && low.includes(SHN[k].toLowerCase())) return k;
    if (/carbone/i.test(t)) return "C";
    if (/qualit/i.test(t)) return "N";
    if (/footing/i.test(t)) return "B";
    return "";
  }
  function actual(s, a) {
    if (!s) return null;
    a = a && typeof a === "object" ? a : {};
    const ch = String(a.changement || "").trim();
    if (!ch) return { ...s, changed: false, why: "" };
    const m = ch.match(/^([\s\S]*?)\s*Pourquoi\s*:\s*([\s\S]*)$/i);
    // sans garmin : le début du changement, sans « au lieu de … » (l'ancienne séance ne s'affiche plus)
    let text = String(a.garmin || (m ? m[1] : ch).replace(/[,;]?\s*(au lieu d|à la place d)[\s\S]*$/i, "")).trim().replace(/[\s.]+$/, "");
    const type = TYPES.includes(a.type) ? a.type : guessType(text, s.type);
    if (type === "OFF") text = "Repos";
    const km = Number.isFinite(Number(a.km)) && a.km !== "" && a.km !== null ? Number(a.km) : guessKm(text, type, s.km);
    const shoe = type === "OFF" ? "" : shoeCode(String(a.chaussures || "")) || shoeCode(ch) || (type === s.type ? s.shoe : ["Q", "TEST", "COTE"].includes(type) ? "N" : "B");
    const what = m ? m[1] : ch, rm = what.match(/Renfo ([AB])\b/);   // le renfo du jour, pas celui dont parle la raison
    const renfo = /pas de renfo/i.test(what) ? "" : rm ? rm[1] : type === "OFF" ? "" : s.renfo;
    const why = String(a.pourquoi || (m ? m[2] : "")).trim().replace(/^./, c => c.toUpperCase());
    return { ...s, type, typeName: TYN[type] || s.typeName, text: efPlaceholder(text), km, shoe, shoeName: SHN[shoe] || "",
      loc: type === "OFF" ? "" : /piste/i.test(text) ? "Piste" : s.loc, renfo, changed: true, why };
  }

  /* ---------- Ce que le coach écrit sur une séance courue (efforts de sport.json) ---------- */
  // L'analyse en parties : « **En bref** … », « **Ce qui va bien** … » → [{ t, x }]
  function analysisParts(text) {
    return String(text || "").trim().split(/\n\s*\n/).filter(Boolean).map(p => {
      const m = p.match(/^\*\*(.+?)\*\*\s*:?\s*([\s\S]*)$/);
      return m ? { t: m[1].trim(), x: m[2].trim() } : { t: "", x: p.trim() };
    });
  }
  // Allures km par km, en secondes : champ splits (["5:27", …]) du coach, sinon lues dans la partie « Allure km par km »
  function effortSplits(e) {
    e = e || {};
    let v = Array.isArray(e.splits) ? e.splits.map(x => { const p = String(x).match(/^(\d{1,2}):(\d{2})$/); return p ? toSec(p[1], p[2]) : null; }).filter(x => x !== null) : [];
    if (!v.length) {
      const sec = analysisParts(e.analyse).find(p => /km par km/i.test(p.t));
      if (sec) v = [...sec.x.matchAll(/\b(\d{1,2}):(\d{2})\b/g)].map(m => toSec(m[1], m[2])).filter(x => x > 150 && x < 600)
        .slice(0, Math.round(Number(e.distance_km) || 0) + 1);
    }
    return v.length >= 3 ? v : null;
  }
  // FC moyenne : champ fc du coach, sinon « FC moyenne 147 » dans l'analyse
  function effortFc(e) {
    e = e || {};
    if (Number(e.fc) > 0) return Number(e.fc);
    const m = String(e.analyse || "").match(/FC moyenne (\d{2,3})/i);
    return m ? Number(m[1]) : null;
  }

  /* ---------- Textes du plan (mot pour mot, HTML simple) ---------- */
  const TEXT = {
    kicker: "Plan course à pied · Coach Théo",
    title: "Semi de Paris 2027 : 15 semaines",
    intro: "Du 23 novembre 2026 au dimanche 7 mars 2027. 6 sorties par semaine (repos le vendredi), avec la piste, l'anneau de Longchamp (1 km) et les côtes de Suresnes.",
    pacesNote: "Après chaque test (S1, S6, S10), le coach lit ton temps sur Garmin : toutes les allures du plan se recalculent (formule de Daniels).",
    phases: [
      ["p1", "1 · Base &amp; VMA", "S1–S5 · 23 nov → 27 déc · volume de 42 à 58 km, côtes, 400–1000 m"],
      ["p2", "2 · Seuil &amp; allure semi", "S6–S12 · 28 déc → 14 fév · jusqu'à 70 km, blocs longs à allure semi, sorties longues de 20–24 km"],
      ["p3", "3 · Affûtage", "S13–S15 · 15 fév → 7 mars · volume ↓, intensité gardée"]],
    volNote: "Volume en km par semaine, aller-retour piste compris. Clique sur une barre pour ouvrir la semaine. Les semaines plus courtes (S4, S10) sont des semaines de récupération.",
    weekType: [
      "<b>Lun</b> · Footing EF, Longchamp<br><b>Mar</b> · Qualité 1 sur la piste (VMA) + <span class=\"rf A\">Renfo A</span> le soir<br><b>Mer</b> · Footing EF",
      "<b>Jeu</b> · Qualité 2 : seuil ou allure semi à Longchamp, ou côtes + <span class=\"rf B\">Renfo B</span> le soir<br><b>Ven</b> · Repos complet",
      "<b>Sam</b> · Footing EF + lignes droites<br><b>Dim</b> · Sortie longue (avec des blocs à allure à partir de S7)"],
    weekTypeNote: "<b>Changement pour le renfo :</b> avec 2 séances de qualité et une sortie longue, chaque jour facile tombe la veille d'un jour dur. Le renfo B passe donc le jeudi, après la qualité 2. Les jours faciles restent faciles, et tu gardes 48 h avant la sortie longue.",
    shoes: [
      "Le coach lit tes paires dans ton matériel Garmin Connect : une <b>paire de footing</b> pour les footings et les sorties longues, une <b>paire de qualité</b> pour la piste, le seuil, les côtes et les tests, et des <b>carbones</b> si tu en as.",
      "<b>Carbones</b> : 1 séance par semaine au maximum, à partir de S7 : les blocs à allure semi du jeudi, puis les répétitions générales de S11 et S13, et la course.",
      "Arrive au jour J avec <b>au moins 50 km</b> dans les carbones, sans jamais faire de première sortie le jour de la course.",
      "Les plaques chargent davantage le mollet et la cheville. Change de paire progressivement, sans passer d'un drop à l'autre trop vite."],
    lexique: [
      "<b>EF</b> (endurance fondamentale) : tu peux parler en phrases complètes. Environ 80 % de ton volume se court à cette allure, sans exception.",
      "<b>AM</b> (allure marathon) et <b>AS</b> (allure semi, = objectif) : les allures spécifiques. <b>Seuil</b> : une allure que tu pourrais tenir environ 1 h en course, « confortablement dur ».",
      "<b>VMA / I</b> : fractions de 3 à 5 min au maximum, essoufflement fort. <b>R / lignes droites</b> : 80–100 m vite et relâché, avec la marche du retour comme récupération.",
      "<b>Piste</b> : les 3 km d'aller en EF servent d'échauffement (+ gammes : talons-fesses, montées de genoux, pas chassés), et les 3 km de retour de retour au calme. Ils sont comptés dans les km.",
      "<b>Côtes de Suresnes</b> (Mont-Valérien) : montée vite et gainée, descente en trottinant. Les marches peuvent remplacer les côtes."],
    after: "Prends 1 semaine en footings libres, puis 4 à 6 semaines de base (EF + côtes). Le chrono du semi fixera tes allures pour la suite.",
    foot: "Plan indicatif construit à partir de tes données Garmin et des principes de Daniels (allures VDOT), de Seiler (environ 80/20 entre intensité basse et haute) et de Pfitzinger (structure des sorties longues). Adapte-le à tes sensations et à ta fatigue.",
  };

  const api = {
    START, RACE, W, DAYS, TYN, SHN, SHOE_ROLES, setShoes, setPlanning, PHN, TEXT, DISTANCES, DEFAULT_TEST, PACE_DEFS,
    addDays, daysBetween, vdot, parseT, fmtT, fmtP, compute, fill, pickTest, EF_BPM_DEFAULT, efBpm, bpmText, cibleText,
    weekKm, weekIndex, weekSessions, sessionOn, renfoOn, actual, efPlaceholder, analysisParts, effortSplits, effortFc,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Run = api;
})(typeof window !== "undefined" ? window : globalThis);
