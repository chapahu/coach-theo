/* Module Renfo : le programme « Renfo coureur — Semi de Paris 2027 » recopié mot pour mot (15 semaines,
   du 23 novembre 2026 au 7 mars 2027, séances A et B), plus la routine cheville de chaque matin (« Cheville du matin », tous les jours).
   Les jours des séances A et B viennent du plan de course (run.js, colonne renfo).
   Aucune dépendance à l'affichage, pour pouvoir le tester seul (app/src/test/js/renfo.test.js).
   Données enregistrées (renfo.json) :
   { version: 2, routine: {d: 3 | 5 | 8, l: 0 à 2}, log: [{date, id, s?}] }   (l'ancien champ tests n'est plus gardé)
   id = "routine", "A" ou "B" ; s = séance de la routine au chrono ("3a" … "8c", depuis le 14 décembre 2026).
   L'ancien routine.m (express → 5 min, full → 8 min) est relu. */
(function (root) {
  "use strict";

  const Run = typeof module !== "undefined" && module.exports ? require("./run.js") : root.Run;

  const START = "2026-11-23";          // lundi de S1
  const RACE = "2027-03-07";
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const addDays = Run.addDays, daysBetween = Run.daysBetween;

  /* ---------- Semaine par semaine (tableau du programme) ----------
     [semaine, début, phase, séances, séries × répétitions, RIR, note] */
  const WEEKS = [
    ["S1", "2026-11-23", "p1", "2", "2 × 12", "3–4", "Tests de départ. Charges légères, priorité à la technique."],
    ["S2", "2026-11-30", "p1", "2", "3 × 10–12", "3", "Ajoute une 3e série."],
    ["S3", "2026-12-07", "p1", "2", "3 × 12", "3", "Double progression : tu vises le haut de la fourchette."],
    ["S4", "2026-12-14", "p1", "2", "3 × 10–12", "2–3", "+1 cran de charge si tu as fait 3 × 12 la semaine précédente."],
    ["S5", "2026-12-21", "p1", "2", "3 × 10–12", "2", "Retest 1, au début de la séance B."],
    ["S6", "2026-12-28", "p1", "2", "2 × 10", "4", "Décharge (fêtes) : on entretient, sans forcer."],
    ["S7", "2027-01-04", "p2", "2", "3 × 8", "2", "Plus lourd, montée explosive. Les pogos arrivent en début de séance A."],
    ["S8", "2027-01-11", "p2", "2", "4 × 8", "2", "4e série."],
    ["S9", "2027-01-18", "p2", "2", "4 × 6–8", "2", "Retest 2."],
    ["S10", "2027-01-25", "p2", "2", "4 × 6", "1–2", "+1 cran de charge."],
    ["S11", "2027-02-01", "p2", "2", "4 × 6", "1–2", "Pic de force."],
    ["S12", "2027-02-08", "p2", "2", "3 × 6", "2", "Allégée : c'est la semaine des sorties longues les plus longues."],
    ["S13", "2027-02-15", "p3", "2", "2–3 × 6", "3", "Retest 3. Même charge, moins de séries."],
    ["S14", "2027-02-22", "p3", "1", "2 × 5", "3–4", "Séance A uniquement."],
    ["S15", "2027-03-01", "p3", "1 (mardi)", "1–2 × 5", "4", "Activation de 20 min mardi au plus tard, puis plus rien. Semi le dimanche 7 mars."],
  ];
  const PN = { p1: "Générale", p2: "Force", p3: "Affûtage" };

  function weekIndex(date) {
    const days = daysBetween(START, date);
    if (days < 0) return -1;
    return Math.min(WEEKS.length, Math.floor(days / 7));
  }
  // Où en est-on ? kind : before, plan, after
  function stage(date) {
    const wi = weekIndex(date);
    if (wi < 0) return { kind: "before" };
    if (date > RACE) return { kind: "after" };
    const w = WEEKS[wi];
    return { kind: "plan", wi, week: w[0], phase: w[2], phaseName: PN[w[2]], row: w };
  }
  // Phase à afficher par défaut pour les dosages
  function phaseOf(date) {
    if (date >= "2027-02-15") return "p3";
    if (date >= "2027-01-04") return "p2";
    return "p1";
  }

  /* ---------- Textes du programme (mot pour mot, HTML simple) ---------- */
  const TEXT = {
    kicker: "Programme de renforcement · maison",
    title: "Renfo coureur : objectif Semi de Paris, puis Nice-Cannes",
    intro: "15 semaines, du 23 novembre 2026 au 7 mars 2027. Deux séances par semaine (A : force, B : stabilité et cheville), avec seulement un tapis, des haltères, un élastique et un banc.",
    races: [["HOKA Semi de Paris", "Dim. 7 mars 2027 · sas 1h20–1h35"], ["Marathon Nice-Cannes 2027", "Début novembre 2027 (date officielle à confirmer)"]],
    start: { title: "Ce que j'ai pris comme point de départ", items: [
      "<b>Course (Garmin) :</b> 3 à 4 sorties par semaine en novembre, environ 25 km par semaine (sorties de 4 à 10 km).",
      "<b>Niveau :</b> prédiction Garmin au semi de 1h33. Je vise un objectif indicatif d'environ 1h30, cohérent avec ton sas.",
      "<b>Muscu :</b> je pars du principe que tu débutes avec les charges. La phase 1 sert donc aussi à apprendre les mouvements.",
      "<b>Haltères :</b> les charges sont données pour des haltères réglables. La bonne charge, c'est celle qui te laisse le <b>RIR</b> indiqué : si c'est trop facile, monte d'un cran.",
      "<b>Séances de qualité :</b> tes jours varient, alors adapte la semaine-type en gardant les règles de placement."] },
    ankle: { title: "Cheville droite", lead: "Les mollets, l'éversion à l'élastique et l'équilibre renforcent directement la zone sous la malléole externe. Si un jour elle tire un peu plus que d'habitude, prends simplement la version « plus facile » de ces exercices." },
    lexique: [
      "<b>RIR (répétitions en réserve)</b> : le nombre de répétitions que tu pourrais encore faire proprement à la fin de la série. Avec un RIR de 2, tu t'arrêtes 2 répétitions avant l'échec.",
      "<b>Tempo 3-1-1-0</b> : 3 s de descente, 1 s de pause en bas, 1 s de montée, 0 s de pause en haut. « X » veut dire montée explosive.",
      "<b>Double progression</b> : quand tu réussis toutes les séries en haut de la fourchette de répétitions avec le bon RIR, tu ajoutes 1 à 2 kg et tu repars du bas de la fourchette.",
      "<b>Échauffement (5 min, avant chaque séance)</b> : 1 min de montées de genoux sur place, 10 squats, 10 fentes arrière, 15 montées sur pointes, puis 10 cercles de cheville dans chaque sens."],
    warmup: "1 min de montées de genoux sur place, 10 squats, 10 fentes arrière, 15 montées sur pointes, puis 10 cercles de cheville dans chaque sens.",
    phases: [
      ["p1", "1 · Générale", "S1–S6 · 23 nov → 3 janv", ["2 séances par semaine, 35–40 min", "10–15 répétitions, RIR 3 → 2, tempo lent", "Apprendre les gestes et renforcer tendons et cheville", "S6 = semaine de décharge (fêtes)"]],
      ["p2", "2 · Spécifique (force)", "S7–S12 · 4 janv → 14 fév", ["2 séances par semaine, 40–45 min", "6–8 répétitions lourdes, RIR 2 → 1, montée explosive", "Pliométrie (pogo) en début de séance A", "S12 allégée, au moment où les sorties longues sont les plus longues"]],
      ["p3", "3 · Affûtage", "S13–S15 · 15 fév → 7 mars", ["2 → 1 séance par semaine", "Même charge, deux fois moins de séries", "Plus aucun renfo à partir de J-4"]]],
    placement: "<b>Règles de placement :</b> (1) on garde les jours durs vraiment durs : la séance A tombe le même jour que la qualité, après la course. (2) Jamais de renfo la veille d'une séance de qualité ou d'une sortie longue. (3) Laisse au moins 48 h entre la séance A et la séance de qualité suivante. Si tu n'as que 3 sorties, garde le même schéma et supprime simplement le samedi.",
    weeksNote: "La ligne de la semaine en cours est surlignée. Le détail exercice par exercice se trouve sur chaque carte, avec les dosages de la phase en cours.",
    sessions: {
      // Jours repris du plan de course (le programme d'origine plaçait B un jour de footing facile)
      A: { title: "Séance A · Force", sub: "≈ 40 min · mardi soir, après la qualité 1 (piste)" },
      B: { title: "Séance B · Stabilité & cheville", sub: "≈ 35 min · jeudi soir, après la qualité 2" },
    },
    refs: [
      "<b>Économie de course :</b> les revues de littérature sur les coureurs de fond (Blagrove et al., <i>Sports Medicine</i> 2018 ; Beattie et al., 2014) montrent que la force lourde et la pliométrie améliorent l'économie de course et la performance, sans prise de masse gênante. D'où la phase 2 : peu de répétitions, charge lourde, montée explosive.",
      "<b>Prévention des blessures :</b> dans la méta-analyse de Lauersen et al. (<i>BJSM</i> 2014), le renforcement est le type d'exercice qui réduit le plus les blessures sportives, nettement plus que les étirements. C'est pour ça qu'on garde 2 séances par semaine sur toute la prépa.",
      "<b>Mollets en priorité :</b> en course, le soléaire est le muscle qui produit le plus de force à chaque appui (Dorn et al., 2012). D'où les deux exercices de mollets : jambe tendue et genou fléchi.",
      "<b>Cheville :</b> le travail des péroniers (éversion) et l'équilibre unipodal font partie des protocoles qui réduisent les récidives à la cheville (Hupperets et al., <i>BMJ</i> 2009).",
      "<b>Unilatéral :</b> la course enchaîne les appuis sur une jambe. Le squat bulgare, le soulevé de terre sur une jambe, le step-up et le pont fessier unipodal travaillent ce schéma et révèlent les écarts entre la droite et la gauche.",
      "<b>Placement des séances :</b> mettre la force le même jour que la qualité limite l'interférence et préserve les jours faciles (principe « hard days hard, easy days easy »)."],
    foot: "Programme indicatif, je ne suis pas kiné. Les animations sont schématiques : fie-toi aux consignes d'exécution. Après le semi, fais 5 à 7 jours sans renfo, puis reprends en phase 1 pour le cycle Nice-Cannes.",
    cond: "À partir de la phase 2, en début de séance A, juste après l'échauffement.",
  };

  /* ---------- Les 12 exercices des séances A et B (mot pour mot) ----------
     rx = [Séries × rép., Charge, Tempo, RIR, Repos] par phase. Animations : renfo-fig.js. */
  const RX_LABELS = ["Séries × rép.", "Charge", "Tempo", "RIR", "Repos"];
  const EX = [
    { id: "bulgare", s: "A", nom: "Squat bulgare", zone: "Quadriceps · fessiers · stabilité du genou",
      rx: { p1: ["3 × 10–12 / jambe", "2 × 4–6 kg", "3-1-1-0", "3 → 2", "90 s"], p2: ["4 × 6–8 / jambe", "2 × 10–14 kg", "2-0-X-0", "2 → 1", "2 min"], p3: ["2 × 6 / jambe", "charge de S11", "2-0-X-0", "3", "2 min"] },
      exec: ["Dessus du pied arrière posé sur le banc. Le pied avant est assez loin pour que le tibia reste presque vertical en bas.", "Descends droit, le genou arrière vers le sol, jusqu'à ce que la cuisse avant soit parallèle au sol.", "Buste légèrement penché en avant, poids sur le milieu du pied avant.", "Remonte en poussant dans le talon avant."],
      err: ["Pied avant trop près : le genou part loin devant et le talon décolle.", "Genou avant qui rentre vers l'intérieur.", "Pousser avec la jambe arrière : elle sert juste d'appui."],
      why: "Il reproduit l'appui sur une jambe de la foulée, avec de la charge. C'est l'exercice le plus rentable pour la force des quadriceps et des fessiers, et pour le contrôle du genou en fin de course, quand la fatigue arrive.",
      easy: "Fente arrière au sol, au poids du corps, en tenant le dossier.", hard: "Haltères plus lourdes, ou 4 s de descente avec 2 s de pause en bas." },
    { id: "rdl", s: "A", nom: "Soulevé de terre sur une jambe", zone: "Ischios · fessiers · équilibre",
      rx: { p1: ["3 × 10 / jambe", "1 haltère 6–8 kg", "3-1-1-0", "3 → 2", "75 s"], p2: ["4 × 8 / jambe", "1 haltère 12–16 kg", "2-0-X-0", "2", "90 s"], p3: ["2 × 6 / jambe", "charge de S11", "2-0-X-0", "3", "90 s"] },
      exec: ["Debout sur une jambe, genou d'appui légèrement fléchi. Tiens l'haltère dans la main opposée.", "Bascule le buste vers l'avant en reculant les fesses. La jambe libre monte derrière et reste alignée avec le dos.", "Descends jusqu'à sentir l'étirement des ischios, en gardant le dos plat.", "Remonte en serrant le fessier de la jambe d'appui."],
      err: ["Arrondir le dos pour aller plus bas.", "Bassin qui s'ouvre sur le côté : la hanche de la jambe libre doit rester face au sol.", "Plier le genou d'appui comme pour un squat."],
      why: "Les ischios et les fessiers propulsent et freinent la jambe à chaque foulée. Cet exercice les renforce en allongement, ce qui protège des claquages, et il travaille en plus l'équilibre de la cheville.",
      easy: "Bout des doigts posé contre un mur, sans haltère.", hard: "Haltère plus lourde, ou pause de 2 s en bas." },
    { id: "mollet", s: "A", nom: "Montée sur pointes, une jambe (jambe tendue)", zone: "Gastrocnémiens · tendon d'Achille",
      rx: { p1: ["3 × 12–15 / jambe", "poids du corps → 4 kg", "2-1-1-1", "2", "60 s"], p2: ["4 × 8–10 / jambe", "1 haltère 10–16 kg", "2-1-X-1", "1–2", "90 s"], p3: ["2 × 8 / jambe", "charge de S11", "2-1-X-1", "3", "90 s"] },
      exec: ["Avant-pied sur le bord d'une marche (ou d'un gros livre), talon dans le vide. Une main au mur pour l'équilibre.", "Jambe tendue, descends le talon le plus bas possible et marque une pause d'1 s.", "Monte le plus haut possible sur les orteils et marque 1 s de pause en haut.", "Le poids passe par le gros orteil et le 2e orteil : ne laisse pas la cheville partir vers l'extérieur."],
      err: ["Rebondir en bas au lieu de marquer la pause.", "Demi-amplitude.", "Cheville qui roule vers l'extérieur : surveille-la à droite."],
      why: "Le mollet et le tendon d'Achille encaissent plusieurs fois ton poids de corps à chaque appui. Des mollets forts, c'est moins de blessures (Achille, tibias, cheville) et une foulée plus économique.",
      easy: "Sur les deux pieds au sol, sans marche.", hard: "Haltère plus lourde, ou 3 s de descente." },
    { id: "soleaire", s: "A", nom: "Mollets assis (soléaire)", zone: "Soléaire · cheville",
      rx: { p1: ["3 × 15", "2 × 8–10 kg sur les genoux", "2-0-1-1", "2", "60 s"], p2: ["4 × 10–12", "2 × 14 kg et plus (ou 1 jambe)", "2-0-X-1", "1–2", "75 s"], p3: ["2 × 10", "charge de S11", "2-0-X-1", "3", "75 s"] },
      exec: ["Assis au bord du banc, genoux à 90°, pieds à plat. Pose les haltères sur le bas des cuisses.", "Monte les talons le plus haut possible en poussant sur l'avant-pied.", "Tiens 1 s en haut, puis redescends en 2 s.", "Glisse un livre sous l'avant-pied pour gagner en amplitude."],
      err: ["Pousser avec les bras pour aider.", "Monter seulement de quelques centimètres."],
      why: "Genou plié, c'est le soléaire qui travaille. C'est le muscle qui produit le plus de force à chaque appui en course, et celui qui lâche le plus souvent en fin de semi.",
      easy: "Sans charge, sur les deux pieds.", hard: "Une jambe à la fois, avec les deux haltères sur la même cuisse." },
    { id: "planche", s: "A", nom: "Planche latérale", zone: "Obliques · moyen fessier",
      rx: { p1: ["3 × 30–45 s / côté", "—", "isométrique", "2", "45 s"], p2: ["3 × 45–60 s / côté", "jambe du dessus levée", "isométrique", "1–2", "45 s"], p3: ["2 × 30 s / côté", "—", "isométrique", "3", "45 s"] },
      exec: ["En appui sur l'avant-bras, coude sous l'épaule, pieds l'un sur l'autre.", "Monte le bassin jusqu'à ce que la tête, le bassin et les pieds soient alignés.", "Serre les fesses et respire normalement.", "Arrête la série dès que le bassin commence à descendre."],
      err: ["Bassin trop bas, ou fesses vers l'arrière.", "Épaule qui s'écrase : pousse le sol avec l'avant-bras."],
      why: "Elle empêche ton bassin de tomber à chaque appui. Si le bassin chute, le genou et la bandelette ilio-tibiale prennent cher, surtout en fin de course.",
      easy: "Genoux au sol, jambes pliées.", hard: "Lever la jambe du dessus, ou faire des montées et descentes du bassin (3 × 10)." },
    { id: "pogo", s: "A", nom: "Pogo jumps (phase 2)", zone: "Raideur de la cheville · réactivité", phase2: true,
      rx: { p1: ["—", "pas en phase 1", "—", "—", "—"], p2: ["3 × 20 contacts", "poids du corps", "contact très court", "—", "60 s"], p3: ["2 × 15 contacts", "poids du corps", "contact très court", "—", "60 s"] },
      exec: ["À faire au début de la séance A, juste après l'échauffement.", "Pieds écartés à largeur de hanches, jambes presque tendues : tu rebondis uniquement avec les chevilles.", "Reste sur l'avant-pied, avec un temps de contact au sol le plus court possible, comme sur un trampoline.", "Fais de petits sauts de 5 à 10 cm, rapides et silencieux."],
      err: ["Plier les genoux pour sauter plus haut.", "Retomber sur les talons."],
      why: "Il apprend au mollet et au tendon d'Achille à renvoyer l'énergie comme un ressort. C'est cette qualité qui améliore le plus l'économie de course après la force lourde.",
      easy: "Sauts à la corde très lents, ou marche rapide sur la pointe des pieds.", hard: "Pogos sur une jambe (3 × 10 par jambe)." },
    { id: "stepup", s: "B", nom: "Step-up sur banc", zone: "Quadriceps · fessiers · montée de genou",
      rx: { p1: ["3 × 10 / jambe", "poids du corps → 2 × 4 kg", "1-0-3 (descente lente)", "3 → 2", "75 s"], p2: ["3 × 8 / jambe", "2 × 8–12 kg", "X-1-3, genou monté", "2", "90 s"], p3: ["2 × 6 / jambe", "charge de S11", "X-1-3", "3", "90 s"] },
      exec: ["Banc stable, bien calé. Pose le pied entier dessus.", "Monte en poussant uniquement avec la jambe du haut. Le pied du bas ne sert pas d'élan.", "En haut, monte le genou de la jambe libre comme dans la foulée.", "Redescends lentement, en 3 s, en contrôlant avec la jambe du haut."],
      err: ["Pousser avec le pied resté au sol.", "Genou de la jambe d'appui qui rentre vers l'intérieur.", "Se laisser tomber à la descente."],
      why: "C'est le mouvement le plus proche de la course, et des côtes, avec de la charge. La descente lente renforce le quadriceps en excentrique, utile pour les descentes et la fatigue de fin de semi.",
      easy: "Marche plus basse, sans charge.", hard: "Haltères plus lourdes, ou 5 s de descente." },
    { id: "pont", s: "B", nom: "Pont fessier sur une jambe", zone: "Grand fessier · ischios",
      rx: { p1: ["3 × 12 / jambe", "poids du corps", "1-0-2, 2 s en haut", "2", "60 s"], p2: ["3 × 12 / jambe", "haltère 8–12 kg sur la hanche", "X-2-2", "2", "75 s"], p3: ["2 × 10 / jambe", "charge de S11", "X-2-2", "3", "75 s"] },
      exec: ["Allongé sur le dos, un pied à plat près des fesses, l'autre jambe tendue en l'air.", "Pousse dans le talon et monte le bassin jusqu'à aligner l'épaule, la hanche et le genou.", "Serre le fessier pendant 2 s en haut, sans cambrer le bas du dos.", "Le bassin reste horizontal : il ne doit pas pencher du côté de la jambe libre."],
      err: ["Cambrer les lombaires au lieu de monter avec les fesses.", "Bassin qui penche d'un côté."],
      why: "Un fessier fort, c'est une foulée plus puissante et un bassin stable. Quand il fatigue, ce sont les ischios et le bas du dos qui compensent.",
      easy: "Pont sur les deux jambes.", hard: "Épaules surélevées sur le banc (hip thrust sur une jambe)." },
    { id: "eversion", s: "B", nom: "Éversion à l'élastique", zone: "Péroniers · stabilité latérale de la cheville",
      rx: { p1: ["3 × 15 / pied (+1 série à droite)", "élastique moyen", "1-1-3", "2", "45 s"], p2: ["3 × 15 / pied + iso 3 × 30 s", "élastique fort ou plus tendu", "1-1-3", "1–2", "45 s"], p3: ["2 × 15 / pied", "même élastique", "1-1-3", "3", "45 s"] },
      exec: ["Assis au sol, jambe tendue. Passe l'élastique autour de l'avant-pied et attache-le à un pied de table, côté intérieur (vers l'autre jambe).", "Tourne la plante du pied vers l'extérieur, le petit orteil remonte, sans bouger le genou ni la hanche.", "Tiens 1 s, puis reviens lentement en 3 s.", "La version isométrique : tu tiens la position tournée vers l'extérieur contre l'élastique pendant 30 s."],
      err: ["Tourner toute la jambe depuis la hanche.", "Aller vite : c'est le retour lent qui compte."],
      why: "Les péroniers tiennent le côté externe de la cheville, pile sur la zone de ta cheville droite. C'est l'exercice de base des protocoles de prévention des entorses et des douleurs latérales.",
      easy: "Élastique plus léger, amplitude réduite.", hard: "Debout sur une jambe, élastique autour des deux pieds, pas latéraux." },
    { id: "copenhague", s: "B", nom: "Copenhagen plank (adducteurs)", zone: "Adducteurs · bassin",
      rx: { p1: ["3 × 15–20 s / côté", "genou sur le banc (version courte)", "isométrique", "2", "45 s"], p2: ["3 × 20–30 s / côté", "pied sur le banc (version longue)", "isométrique", "1–2", "60 s"], p3: ["2 × 20 s / côté", "version courte", "isométrique", "3", "45 s"] },
      exec: ["Planche latérale sur l'avant-bras, avec l'intérieur du genou du dessus posé sur le banc.", "Monte le bassin en serrant la jambe du dessus contre le banc : ce sont les adducteurs qui te portent.", "La jambe du dessous reste libre en dessous. En version difficile, elle monte toucher le banc.", "Corps aligné, respiration calme."],
      err: ["Bassin qui recule.", "Commencer directement par la version longue : c'est trop dur pour le genou."],
      why: "Les adducteurs stabilisent le bassin et le genou. Dans les études, le Copenhagen réduit nettement les blessures de l'aine et il complète la planche latérale : un côté de la hanche chacun.",
      easy: "Genou sur le banc, jambe du dessous en appui au sol.", hard: "Pied sur le banc, avec la jambe du dessous qui monte et descend." },
    { id: "deadbug", s: "B", nom: "Dead bug", zone: "Gainage profond · contrôle bras/jambes opposés",
      rx: { p1: ["3 × 8 / côté", "poids du corps", "2-1-1, expire en tendant", "2", "45 s"], p2: ["3 × 10 / côté", "haltère 2–4 kg dans les mains", "3-1-1", "2", "45 s"], p3: ["2 × 8 / côté", "poids du corps", "2-1-1", "3", "45 s"] },
      exec: ["Sur le dos, bras tendus vers le plafond, hanches et genoux à 90°.", "Plaque le bas du dos au sol et garde-le plaqué pendant toute la série.", "Tends lentement le bras et la jambe opposés en expirant, sans toucher le sol.", "Reviens au centre, puis change de côté."],
      err: ["Bas du dos qui décolle : réduis l'amplitude.", "Bloquer la respiration."],
      why: "Il apprend au tronc à rester stable pendant que les bras et les jambes bougent en opposition, exactement comme en courant. Une foulée gainée perd moins d'énergie.",
      easy: "Bouger seulement les jambes, en touchant le sol avec le talon.", hard: "Haltère plus lourde, ou élastique tenu entre les mains et un point fixe." },
    { id: "equilibre", s: "B", nom: "Équilibre sur une jambe", zone: "Proprioception de la cheville",
      rx: { p1: ["3 × 30 s / jambe", "pieds nus, au sol", "yeux ouverts → fermés (S3)", "—", "15 s"], p2: ["3 × 30 s / jambe", "tapis plié (instable), yeux fermés", "+ tourner la tête", "—", "15 s"], p3: ["2 × 30 s / jambe", "tapis plié", "yeux fermés", "—", "15 s"] },
      exec: ["Pieds nus, debout sur une jambe, genou très légèrement fléchi.", "Le pied « agrippe » le sol : orteils détendus, voûte plantaire active.", "Laisse la cheville corriger les petits déséquilibres, sans bloquer.", "À faire en fin de séance B, ou en te brossant les dents : ça compte aussi."],
      err: ["Hanche qui part sur le côté.", "Se raidir complètement."],
      why: "Après une douleur ou une entorse, les capteurs de la cheville réagissent moins bien. L'entraînement à l'équilibre restaure ces réflexes et réduit les risques de récidive.",
      easy: "Yeux ouverts, un doigt sur le mur.", hard: "Sur le tapis plié, yeux fermés, en lançant et rattrapant une balle." },
  ];
  const exercisesOf = s => EX.filter(e => e.s === s);

  /* ---------- Lecteur de séance : la séance A ou B découpée en étapes à suivre une par une ----------
     Lu depuis les dosages de la phase (rx[0] = séries × répétitions, rx[4] = repos). Une étape :
     { kind: "warmup" | "reps" | "time" | "switch" | "rest", ex (id), side ("D" | "G" | null), set, sets, amount, dur (s) }
     reps = on coche « Fait » ; time = minuteur (haut de la fourchette) ; switch = 5 s pour changer de côté ;
     rest = repos du programme. Les deux côtés ont chacun leur étape, la droite d'abord. */
  const SWITCH_S = 5;
  const secs = txt => { const m = String(txt).match(/(\d+)\s*(s|min)\b/); return m ? Number(m[1]) * (m[2] === "min" ? 60 : 1) : 0; };
  // « 3 × 10–12 / jambe », « 3 × 30–45 s / côté », « 3 × 20 contacts », « 3 × 15 / pied (+1 série à droite) », « 3 × 15 / pied + iso 3 × 30 s »
  function parseRx(txt) {
    const m = String(txt).match(/^(\d+)\s*×\s*(\d+(?:[–-]\d+)?)\s*(s|contacts)?\s*(?:\/\s*(jambe|côté|pied))?(.*)$/);
    if (!m) return null;
    const amount = m[2].replace("-", "–"), top = Number(amount.split("–").pop());
    const out = { sets: Number(m[1]), amount, top, time: m[3] === "s", unit: m[3] === "contacts" ? "contacts" : m[3] === "s" ? "s" : "rép.", per: m[4] || null, extraRight: 0, iso: null };
    const rest = m[5] || "";
    const x = rest.match(/\+\s*(\d+)\s*série[s]? à droite/); if (x) out.extraRight = Number(x[1]);
    const iso = rest.match(/\+\s*iso\s*(\d+)\s*×\s*(\d+)\s*s/); if (iso) out.iso = { sets: Number(iso[1]), dur: Number(iso[2]) };
    return out;
  }
  function sessionSteps(id, ph) {
    let list = exercisesOf(id);
    const first = list.filter(e => e.phase2);                 // pogos : juste après l'échauffement
    list = first.concat(list.filter(e => !e.phase2));
    const steps = [{ kind: "warmup", ex: null, side: null, dur: 300 }];
    const blocks = [];
    for (const e of list) {
      const rx = e.rx[ph], P = parseRx(rx[0]);
      if (!P) continue;                                        // « — » : pas dans cette phase
      const rest = secs(rx[4]);
      // On ne sépare les côtés que s'ils se font l'un après l'autre (le dead bug alterne dans la même série)
      const split = P.per === "jambe" || P.per === "pied" || (P.per === "côté" && P.time);
      const sides = split ? ["D", "G"] : [null];
      const sets = [];
      for (let k = 1; k <= P.sets; k++) sets.push({ sides, time: P.time, amount: P.amount, dur: P.time ? P.top : 0 });
      for (let k = 0; k < P.extraRight; k++) sets.push({ sides: ["D"], time: P.time, amount: P.amount, dur: P.time ? P.top : 0, extra: true });
      if (P.iso) for (let k = 0; k < P.iso.sets; k++) sets.push({ sides, time: true, amount: String(P.iso.dur), dur: P.iso.dur, iso: true });
      blocks.push({ e, P, rest, sets });
    }
    blocks.forEach((b, bi) => {
      b.sets.forEach((s, si) => {
        s.sides.forEach((side, k) => {
          if (k > 0 && s.time) steps.push({ kind: "switch", ex: b.e.id, side, dur: SWITCH_S });
          steps.push({ kind: s.time ? "time" : "reps", ex: b.e.id, side, set: si + 1, sets: b.sets.length, amount: s.amount, unit: s.time ? "s" : b.P.unit,
            per: b.P.per, dur: s.dur, extra: !!s.extra, iso: !!s.iso });
        });
        const last = bi === blocks.length - 1 && si === b.sets.length - 1;
        if (!last && b.rest) steps.push({ kind: "rest", ex: b.e.id, side: null, dur: b.rest });
      });
    });
    return steps;
  }
  const sideName = (per, side) => !side ? "" : per === "pied" ? (side === "D" ? "Pied droit" : "Pied gauche")
    : per === "côté" ? (side === "D" ? "Côté droit" : "Côté gauche") : (side === "D" ? "Jambe droite" : "Jambe gauche");

  /* ---------- Routine cheville du matin (mot pour mot, « Cheville du matin : 5 à 10 minutes ») ----------
     Chaque jour, en plus du programme, niveau 1 à 3. Depuis le 14 décembre 2026 elle se fait au chrono (voir RT_SESSIONS plus bas) :
     rx et dur restent ceux du document d'origine, pour mémoire. Animations : renfo-fig.js (ids préfixés « ch_ »). */
  const CHEVILLE = {
    kicker: "Routine quotidienne · pieds nus · au réveil",
    title: "Cheville du matin : 5 à 10 minutes",
    intro: "Une routine pour réveiller ta cheville droite au lever et la renforcer jour après jour : mobilité, tendons, péroniers et proprioception sur ton coussin d'équilibre. Tu fais les deux chevilles, et la droite en premier.",
    rulesTitle: "Repères",
    rules: [
      "Pieds nus, juste après le lever : pas besoin d'échauffement, les cercles en tiennent lieu.",
      "Fais la cheville droite en premier, puis la gauche.",
      "Change de niveau quand le niveau actuel devient facile, en général toutes les 2 semaines."],
    howto: [
      "<b>Tout au chrono</b> : choisis 3, 5 ou 8 minutes, puis une des 3 séances de cette durée. La séance recommandée tient compte de ton plan de course et de tes derniers jours.",
      "Un tap pour lancer, puis le téléphone enchaîne tout seul : chaque pied, chaque exercice, avec un bip à chaque changement et l'exercice suivant annoncé 5 s avant.",
      "Le niveau change la variante (marche, sac, élastique fort, yeux fermés), pas la durée. Il monte quand le précédent devient facile, en général toutes les 2 semaines."],
    why: [
      "<b>Mobilité du matin :</b> bouger la cheville en douceur dès le lever (cercles, genou au mur) la prépare avant la journée et avant le footing.",
      "<b>Péroniers (éversion) :</b> ces muscles tiennent le côté externe de la cheville, exactement sous la malléole. Les charger de façon progressive et régulière les rend plus solides.",
      "<b>Proprioception (coussin) :</b> l'entraînement à l'équilibre fait partie des programmes qui réduisent le plus les récidives à la cheville (Hupperets et al., <i>BMJ</i> 2009). C'est la régularité quotidienne qui compte, plus que l'intensité.",
      "<b>Excentrique (2 pieds en montée, 1 pied en descente) :</b> le tendon d'Achille et le mollet encaissent l'impact à chaque foulée. La descente lente renforce sans brusquer."],
    foot: "Routine indicative, je ne suis pas kiné. Elle complète tes séances renfo A et B et ton plan de course. Les animations sont schématiques : fie-toi aux consignes.",
    levels: ["Niveau 1 · sem. 1–2", "Niveau 2 · sem. 3–4", "Niveau 3 · sem. 5+"],
  };
  const ROUTINE = [
    { id: "cercles", nom: "Cercles et alphabet de cheville", zone: "Mobilité · réveil articulaire", dur: 60,
      rx: ["10 cercles dans chaque sens, par pied", "Alphabet A→Z avec le gros orteil", "Alphabet A→Z, amplitude max"],
      exec: ["Assis sur le bord du lit ou du banc, une jambe tendue, le pied dans le vide.", "Dessine de grands cercles lents avec le pied : c'est la cheville qui bouge, pas le genou.", "Va chercher l'amplitude maximale dans toutes les directions, surtout vers l'extérieur et vers le haut.", "Droite puis gauche."],
      err: ["Aller vite.", "Faire tourner toute la jambe depuis la hanche."],
      why: "Au réveil, les articulations et les tendons sont raides. Une minute de mobilité sans charge relance le liquide articulaire et réchauffe les tendons avant de leur demander un effort." },
    { id: "genoumur", nom: "Genou au mur", zone: "Dorsiflexion · mobilité", dur: 60,
      rx: ["2 × 10 / jambe, pied à 5 cm du mur", "2 × 10 / jambe + 3 s de tenue, pied à 8–10 cm", "2 × 10 / jambe, distance max sans décoller le talon"],
      exec: ["Face au mur, en fente : le pied avant à quelques centimètres du mur, les mains contre le mur.", "Avance le genou pour toucher le mur, sans décoller le talon.", "Le genou part dans l'axe du 2e orteil, sans rentrer vers l'intérieur.", "Recule, puis éloigne un peu le pied quand ça devient facile."],
      err: ["Talon qui se soulève.", "Genou qui part vers l'intérieur.", "Forcer dans la douleur."],
      why: "Une cheville qui manque de flexion fait compenser le pied, qui s'écrase ou part sur le côté. Ce sont souvent les structures externes, sous la malléole, qui encaissent. Gagner de l'amplitude soulage la zone à chaque foulée." },
    { id: "tibial", nom: "Relevés de pointes dos au mur", zone: "Tibial antérieur · contrôle de la pose du pied", dur: 45,
      rx: ["2 × 15", "2 × 20", "2 × 15 sur une jambe"],
      exec: ["Dos et fesses contre le mur, talons à 25–30 cm du mur, jambes tendues.", "Relève les pointes de pied le plus haut possible, en gardant les talons au sol.", "Tiens 1 s en haut, puis redescends en 1,5 s sans laisser tomber.", "Quand ça devient facile, passe sur une jambe."],
      err: ["Plier les genoux.", "Laisser retomber les pointes d'un coup."],
      why: "Le tibial antérieur freine la pose du pied à chaque appui et équilibre l'action du mollet. Il stabilise la cheville par l'avant et protège aussi des douleurs de tibias quand le volume augmente." },
    { id: "pointes", nom: "Montée sur 2 pieds, descente sur 1", zone: "Mollet · tendon d'Achille · cheville", dur: 75,
      rx: ["2 × 10 / jambe, au sol", "2 × 12 / jambe, sur une marche", "3 × 12 / jambe, sur une marche + sac à dos 5 kg"],
      exec: ["Sur l'avant-pied, au sol au niveau 1, puis au bord d'une marche (talons dans le vide), une main au mur.", "Monte sur les deux pieds, le plus haut possible.", "Lève un pied et redescends en 3 s sur l'autre jambe.", "Pose le 2e pied et recommence. Le poids reste sur le gros orteil : la cheville ne doit pas rouler vers l'extérieur."],
      err: ["Descendre vite.", "Cheville qui part en dehors, surtout à droite."],
      why: "La montée à deux pieds est facile, et la descente sur un pied charge le tendon et le mollet en excentrique, la forme de travail la mieux tolérée par un tendon sensible. C'est la base pour encaisser les kilomètres de ton plan." },
    { id: "eversion", nom: "Éversion à l'élastique", zone: "Péroniers · côté externe de la cheville", dur: 75,
      rx: ["2 × 15 / pied, élastique léger", "2 × 15 / pied + tenue de 20 s à la fin", "2 × 20 / pied, élastique fort"],
      exec: ["Assis au sol, jambe tendue, l'élastique autour de l'avant-pied et attaché côté intérieur (pied de table, ou ton autre pied).", "Tourne la plante du pied vers l'extérieur, le petit orteil remonte, sans bouger le genou.", "Tiens 1 s, puis reviens lentement en 3 s.", "Ajoute une série à droite."],
      err: ["Tourner toute la jambe depuis la hanche.", "Revenir sans contrôle."],
      why: "C'est l'exercice le plus ciblé sur ta zone sensible : les tendons des péroniers passent juste sous la malléole externe. Un renforcement progressif et quotidien est ce qui la rend solide." },
    { id: "coussin", nom: "Équilibre sur le coussin", zone: "Proprioception", dur: 90,
      rx: ["2 × 30 s / jambe, yeux ouverts", "2 × 45 s / jambe, en tournant la tête", "2 × 30 s / jambe, yeux fermés"],
      exec: ["Pieds nus, sur une jambe au centre du coussin, genou très légèrement fléchi.", "Regarde un point fixe et laisse la cheville corriger les petits déséquilibres.", "Niveau 2 : tourne la tête lentement à gauche et à droite. Niveau 3 : ferme les yeux.", "Si c'est trop dur au début, fais-le au sol pieds nus, puis passe au coussin."],
      err: ["Bloquer complètement la cheville.", "Hanche qui part sur le côté.", "Poser le pied à chaque déséquilibre : corrige d'abord avec la cheville."],
      why: "Après une gêne à la cheville, les réflexes de position sont souvent un peu moins vifs. Le coussin instable les relance, et c'est l'entraînement le mieux documenté contre les récidives." },
    { id: "etoile", nom: "Touches en étoile sur le coussin", zone: "Contrôle dynamique · genou-hanche-cheville", dur: 120,
      rx: ["1 × 5 tours / jambe, au sol (avant, côté, arrière)", "2 × 5 tours / jambe, sur le coussin", "2 × 8 tours / jambe, sur le coussin, plus loin"],
      exec: ["En appui sur une jambe (sur le coussin à partir du niveau 2), genou légèrement fléchi.", "Va toucher le sol du bout de l'autre pied : devant, sur le côté, puis derrière. Un tour = les trois directions.", "Le genou d'appui reste dans l'axe du pied, le bassin reste horizontal.", "Touche légèrement, sans te reposer sur le pied libre."],
      err: ["Genou d'appui qui rentre vers l'intérieur.", "S'appuyer sur le pied qui touche le sol."],
      why: "C'est de l'équilibre en mouvement, avec la cheville qui se plie sous charge, comme lors de l'appui de course. Ça fait le lien entre la stabilité statique et la foulée." },
  ];
  /* ---------- Routine au chrono (choix de Hugo, 14 décembre 2026) ----------
     Plus de répétitions ni de mode Express / Complète : Hugo choisit une durée (3, 5 ou 8 min), puis une séance parmi 3,
     et le lecteur enchaîne tout seul, sans toucher au téléphone. Les textes des exercices (exécution, erreurs, pourquoi)
     restent mot pour mot ; seul le dosage passe en temps. Les niveaux 1 à 3 changent la variante (var), pas la durée.
     Chaque séance tombe pile sur sa durée : RT_START pour s'installer, RT_SWITCH pour changer de pied, RT_CHANGE entre
     deux exercices (ordre assis → mur → coussin, pour bouger le moins possible). */
  const RT_START = 10, RT_SWITCH = 5, RT_CHANGE = 10;
  const RT_EX = {
    // per : un pied puis l'autre (null = les deux ensemble) ; cad : bip de cadence (s), selon le niveau ; mat : matériel par niveau
    cercles:  { court: "Cercles", per: "pied", cad: [0, 0, 0], mat: ["", "", ""],
      var: ["Grands cercles lents, dans un sens puis dans l'autre", "Alphabet A→Z avec le gros orteil", "Alphabet A→Z, amplitude max"] },
    genoumur: { court: "Genou au mur", per: "jambe", cad: [3, 5, 3], mat: ["", "", ""],
      var: ["Pied à 5 cm du mur", "Pied à 8–10 cm, 3 s de tenue au mur", "Distance max sans décoller le talon"] },
    tibial:   { court: "Relevés de pointes", per: null, cad: [3, 3, 3], mat: ["", "", ""],
      var: ["Deux pieds, 1 s en haut, 1,5 s pour redescendre", "Deux pieds, le plus haut possible", "Sur une jambe : change de jambe toutes les 5"] },
    pointes:  { court: "Montée-descente", per: "jambe", cad: [4, 4, 4], mat: ["", "marche", "marche + sac 5 kg"],
      var: ["Au sol : monte sur 2 pieds, descends en 3 s sur 1", "Au bord d'une marche, talons dans le vide", "Au bord d'une marche + sac à dos 5 kg"] },
    eversion: { court: "Éversion", per: "pied", cad: [5, 5, 5], mat: ["élastique", "élastique", "élastique fort"],
      var: ["Élastique léger : tourne, tiens 1 s, reviens en 3 s", "Élastique léger, 10 s de tenue à la fin", "Élastique fort"] },
    coussin:  { court: "Coussin", per: "jambe", cad: [0, 0, 0], mat: ["coussin", "coussin", "coussin"],
      var: ["Yeux ouverts", "En tournant la tête lentement", "Yeux fermés"] },
    etoile:   { court: "Étoile", per: "jambe", cad: [0, 0, 0], mat: ["", "coussin", "coussin"],
      var: ["Au sol : devant, sur le côté, derrière", "Sur le coussin", "Sur le coussin, plus loin"] },
  };
  // tag : mob (mobilité), force, equi (équilibre) ou mixte ; ex : [exercice, secondes par pied (ou en tout s'il se fait à deux pieds)]
  const RT_SESSIONS = [
    { id: "3a", min: 3, nom: "Réveil", tag: "mob", but: "Mobilité : délier la cheville", ex: [["cercles", 25], ["genoumur", 25], ["tibial", 40]] },
    { id: "3b", min: 3, nom: "Force cheville", tag: "force", but: "Péroniers et tendon d'Achille", ex: [["eversion", 35], ["pointes", 40]] },
    { id: "3c", min: 3, nom: "Équilibre", tag: "equi", but: "Proprioception sur le coussin", ex: [["coussin", 40], ["etoile", 35]] },
    { id: "5a", min: 5, nom: "Souplesse", tag: "mob", but: "Mobilité et pose du pied", ex: [["cercles", 30], ["genoumur", 35], ["tibial", 45], ["coussin", 35]] },
    { id: "5b", min: 5, nom: "L'essentiel", tag: "mixte", but: "Un peu de tout (l'ancienne Express)", ex: [["cercles", 25], ["eversion", 30], ["pointes", 35], ["coussin", 30]] },
    { id: "5c", min: 5, nom: "Force", tag: "force", but: "Péroniers, tibial et mollet", ex: [["eversion", 30], ["tibial", 45], ["pointes", 40], ["etoile", 30]] },
    { id: "8a", min: 8, nom: "Complète", tag: "mixte", but: "Les 7 exercices", ex: [["cercles", 25], ["eversion", 30], ["genoumur", 25], ["tibial", 40], ["pointes", 35], ["coussin", 30], ["etoile", 25]] },
    { id: "8b", min: 8, nom: "Force tendons", tag: "force", but: "Plus long sur les tendons", ex: [["eversion", 45], ["tibial", 50], ["pointes", 55], ["coussin", 40], ["etoile", 40]] },
    { id: "8c", min: 8, nom: "Mobilité & équilibre", tag: "mob", but: "Souplesse et proprioception", ex: [["cercles", 35], ["eversion", 30], ["genoumur", 40], ["tibial", 45], ["coussin", 40], ["etoile", 30]] },
  ];
  const DURATIONS = [3, 5, 8];
  const rtSession = id => RT_SESSIONS.find(s => s.id === id) || null;
  const rtSessions = min => RT_SESSIONS.filter(s => s.min === min);
  // Étapes du lecteur : tout au temps, avance seul. ready (s'installer), time (un pied, ou les deux), switch (changer de pied),
  // change (exercice suivant). Chaque étape porte l'exercice montré à l'écran.
  function routineSteps(sessionId, l) {
    const S = rtSession(sessionId) || rtSession("5b"), lv = [0, 1, 2].includes(l) ? l : 0, steps = [];
    S.ex.forEach(([id, sec], n) => {
      const x = RT_EX[id];
      steps.push(n === 0 ? { kind: "ready", ex: id, dur: RT_START } : { kind: "change", ex: id, dur: RT_CHANGE });
      const base = { kind: "time", ex: id, dur: sec, per: x.per, cad: x.cad[lv], note: x.var[lv] };
      if (x.per) steps.push({ ...base, side: "D" }, { kind: "switch", ex: id, side: "G", per: x.per, dur: RT_SWITCH }, { ...base, side: "G" });
      else steps.push({ ...base, side: null });
    });
    return steps;
  }
  const routineSeconds = sessionId => routineSteps(sessionId, 0).reduce((s, x) => s + x.dur, 0);
  // Matériel à préparer avant de lancer (selon le niveau)
  const routineGear = (sessionId, l) => [...new Set((rtSession(sessionId) || { ex: [] }).ex.map(([id]) => RT_EX[id].mat[l] || "").filter(Boolean)
    .flatMap(m => m.split(" + ")))];

  /* Séance recommandée pour une durée : d'après le plan de course et les 7 derniers jours.
     - Lendemain d'une qualité, d'un test, de côtes ou d'une sortie longue : mobilité, jamais de force.
     - Le jour d'une de ces séances : pas de force (les mollets restent frais pour le soir).
     - Jour de repos (ou sans course) : la force d'abord ; footing tranquille : force ou un peu de tout.
     - Jamais la même séance que la veille ; priorité aux exercices pas faits depuis longtemps, l'éversion et la
       montée-descente comptant double (c'est la zone sensible). Renvoie { id, why }. */
  const HARD = { Q: "séance de qualité", TEST: "test", COTE: "côtes", SL: "sortie longue", RACE: "course" };
  const KEY_EX = ["eversion", "pointes"];
  function lastDone(data, date) {   // jours depuis la dernière fois de chaque exercice (séances notées, 14 jours au plus)
    const since = {};
    for (const e of data.log) {
      if (e.id !== "routine" || e.date >= date) continue;
      const d = daysBetween(e.date, date), S = rtSession(e.s || "5b");   // avant le chrono : l'Express = les exercices de 5b
      if (!S || d > 14) continue;
      for (const [id] of S.ex) if (!(id in since) || d < since[id]) since[id] = d;
    }
    return since;
  }
  function routineReco(data, date, min) {
    const list = rtSessions(min);
    if (!list.length) return null;
    const today = Run.sessionOn(date), hier = Run.sessionOn(addDays(date, -1));
    const ctx = hier && HARD[hier.type] ? "recup" : today && HARD[today.type] ? "avant" : !today || today.type === "OFF" ? "repos" : "facile";
    const BONUS = { recup: { mob: 3, equi: 1, mixte: 1, force: -10 }, avant: { equi: 2, mob: 1, mixte: 0, force: -10 },
      repos: { force: 3, mixte: 1, mob: 0, equi: 0 }, facile: { force: 1, mixte: 1, mob: 0, equi: 0 } }[ctx];
    const since = lastDone(data, date), hier1 = data.log.find(e => e.id === "routine" && e.date === addDays(date, -1));
    const veille = hier1 ? hier1.s || "5b" : null;
    const age = id => Math.min(id in since ? since[id] : 4, 4) * (KEY_EX.includes(id) ? 2 : 1);
    const score = S => S.ex.reduce((a, [id]) => a + age(id), 0) / S.ex.length + (BONUS[S.tag] || 0) + (S.id === veille ? -20 : 0);
    let best = list[0];
    for (const S of list) if (score(S) > score(best) + 1e-9) best = S;
    const soir = d => ((new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7) >= 5 ? "aujourd'hui" : "ce soir";
    let why = ctx === "recup" ? `Hier : ${HARD[hier.type]}. Ce matin, on relâche.`
      : ctx === "avant" ? `${HARD[today.type][0].toUpperCase() + HARD[today.type].slice(1)} ${soir(date)} : pas de force ce matin, on garde les mollets frais.`
      : ctx === "repos" ? "Jour de repos : le bon moment pour la force."
      : "Footing tranquille aujourd'hui : on peut charger un peu.";
    const oublie = best.ex.map(([id]) => id).filter(id => KEY_EX.includes(id) && (!(id in since) || since[id] >= 3));
    if (oublie.length) why += ` ${oublie.map(id => RT_EX[id].court).join(" et ")} : pas ${oublie.length > 1 ? "faites" : "faite"} depuis ${Math.min(...oublie.map(id => id in since ? since[id] : 99)) > 14 ? "longtemps" : Math.min(...oublie.map(id => since[id])) + " jours"}.`;
    else if (veille && veille !== best.id && rtSession(veille) && rtSession(veille).min === min) why += " Pas la même qu'hier.";
    return { id: best.id, why };
  }
  // Série de jours d'affilée (aujourd'hui pas encore fait ne casse pas la série) et les 14 derniers jours
  function streak(data, date) {
    let s = 0;
    for (let i = 0; i < 400; i++) { const d = addDays(date, -i); if (doneOn(data, "routine", d)) s++; else if (i > 0) break; }
    return s;
  }
  const last14 = (data, date) => Array.from({ length: 14 }, (_, k) => { const d = addDays(date, k - 13); return { date: d, done: doneOn(data, "routine", d) }; });

  /* ---------- Séances A et B : jours du plan de course ---------- */
  // Séance prévue ce jour-là (« A », « B » ou null)
  function plannedOn(date) {
    if (date < START || date > RACE) return null;
    return Run.renfoOn(date);
  }
  // Toutes les séances prévues de la semaine qui contient cette date : [{id, date}]
  function plannedWeek(date) {
    const wi = Run.weekIndex(date);
    if (wi < 0 || wi >= Run.W.length) return [];
    return Run.weekSessions(wi).filter(s => s.renfo).map(s => ({ id: s.renfo, date: s.date }));
  }
  // Prochaine séance prévue après cette date
  function nextPlanned(date) {
    for (let k = 1; k <= 14; k++) { const d = addDays(date, k), id = plannedOn(d); if (id) return { id, date: d }; }
    return null;
  }

  /* ---------- Données ---------- */
  function emptyData() { return { version: 2, routine: { d: 5, l: 0 }, log: [] }; }
  const KNOWN = new Set(["routine", "A", "B"]);
  function normalize(raw) {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.log)) return null;
    const log = raw.log
      .filter(e => e && DATE_RE.test(e.date) && KNOWN.has(e.id))
      .map(e => ({ date: e.date, id: e.id, ...(e.id === "routine" && rtSession(e.s) ? { s: e.s } : {}) }))
      .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    const r = raw.routine && typeof raw.routine === "object" ? raw.routine : {};
    const routine = { d: DURATIONS.includes(r.d) ? r.d : r.m === "full" ? 8 : 5, l: [0, 1, 2].includes(r.l) ? r.l : 0 };
    return { version: 2, routine, log };
  }
  function doneOn(data, id, date) { return data.log.some(e => e.id === id && e.date === date); }
  // s : séance de la routine (« 5b »…) ; refaire une autre séance le même jour garde la dernière
  function mark(data, id, date, s) {
    const e = data.log.find(x => x.id === id && x.date === date);
    if (e) { if (s && rtSession(s)) e.s = s; }
    else { data.log.push({ date, id, ...(s && rtSession(s) ? { s } : {}) }); data.log.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0); }
    return data;
  }
  function undo(data, id, date) { data.log = data.log.filter(e => !(e.id === id && e.date === date)); return data; }
  // La séance A ou B de la semaine a-t-elle été faite (n'importe quel jour de la semaine) ?
  const doneInWeek = (data, id, date) => {
    const wi = Run.weekIndex(date);
    return data.log.some(e => e.id === id && Run.weekIndex(e.date) === wi);
  };
  // Séances de la semaine déjà passées et pas faites
  function missed(data, date) {
    return plannedWeek(date).filter(p => p.date < date && !doneInWeek(data, p.id, date));
  }

  const api = {
    START, RACE, WEEKS, PN, TEXT, RX_LABELS, EX, CHEVILLE, ROUTINE, RT_EX, RT_SESSIONS, DURATIONS, RT_START, RT_SWITCH, RT_CHANGE,
    addDays, weekIndex, stage, phaseOf, exercisesOf, parseRx, sessionSteps, routineSteps, sideName, streak, last14,
    rtSession, rtSessions, routineSeconds, routineGear, routineReco,
    plannedOn, plannedWeek, nextPlanned,
    emptyData, normalize, doneOn, mark, undo, doneInWeek, missed,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Renfo = api;
})(typeof window !== "undefined" ? window : globalThis);
