/* Coach Théo : plan de course des jours demandés, tel que la page l'affiche (repris de PYL/routine/plan-jours.js).
   Utilisé par le coach (routine/coach-theo.md) pour ne jamais recopier le plan de travers.
   Usage : node routine/plan-jours.js AAAA-MM-JJ [nombre de jours, 1 par défaut]
   Les allures viennent de sport.json (run.test et run.objectif) du clone local de coach-theo-data, comme dans la page ;
   sans elles, « …/km » (aucune valeur de départ : c'est le coach qui les fixe au premier passage).
   L'EF est donnée en bpm à la cible précise (run.ef_bpm.cible) ; la plage ne sert qu'à la montre. Tout le reste à l'allure.
   Les chaussures sont celles de Théo (run.chaussures), sinon le rôle de la paire. */
"use strict";
const fs = require("fs");
const path = require("path");
const Run = require(path.join(__dirname, "..", "web", "run.js"));
const DATA = process.env.COACH_THEO_DATA || path.join(__dirname, "..", "..", "coach-theo-data");

const [start, n] = [process.argv[2], Number(process.argv[3] || 1)];
if (!/^\d{4}-\d{2}-\d{2}$/.test(start || "")) { console.error("Usage : node routine/plan-jours.js AAAA-MM-JJ [jours]"); process.exit(1); }

let coach = null;
try { coach = JSON.parse(fs.readFileSync(path.join(DATA, "data", "sport.json"), "utf8")).run || null; } catch (e) { /* pas de fichier */ }
if (coach) { Run.setShoes(coach.chaussures); Run.setPlanning(coach.planning); }   // ses paires et son planning (sorties par semaine, jours off)
const T = Run.pickTest(coach), d = T.d, t = T.t;
const R = Run.compute(d, t, T.g) || { P: {} };   // sans test du coach : pas d'allure
const efc = Run.efBpm(coach), ef = efc ? { ...efc, exact: true } : null; // l'EF au cœur, à la cible, comme dans la page

const out = [];
for (let i = 0; i < n; i++) {
  const date = Run.addDays(start, i), s = Run.sessionOn(date);
  if (!s) { out.push({ date, plan: null }); continue; }
  const w = Run.W[s.wi];
  out.push({
    date, semaine: s.week, theme: w.th, jour: s.dayName, type: s.typeName, lieu: s.loc,
    texte: Run.fill(s.text, R.P, null, ef).replace(/<[^>]+>/g, ""), km: s.km, chaussure: s.shoeName,
    note_semaine: i === 0 || s.day === 0 ? (w.note || "") : undefined,
  });
}
const allures = T.t ? { test: `${d} m en ${t}` + (T.src === "estimation" ? " (estimation)" : ""), objectif: T.g || "pas encore fixé", ...R.P }
  : { test: "aucun : le coach doit écrire run.test (voir routine/coach-theo.md, 6)", objectif: T.g || "pas encore fixé" };
allures.EF_bpm = ef ? Run.cibleText(ef) + " (plage montre " + Run.bpmText(ef) + ")" : "pas encore fixée : le coach doit écrire run.ef_bpm (6 bis)";
console.log(JSON.stringify({ allures, jours: out }, null, 2));
