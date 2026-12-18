/* Animations des 12 exercices des séances A et B, reprises telles quelles du programme
   « Renfo coureur — Semi de Paris 2027 » : mêmes poses, mêmes accessoires, même rythme, mêmes couleurs.
   Hors connexion (SVG dessiné en JS). Usage : RenfoFig.box(id) renvoie le cadre HTML ; une boucle
   anime tous les cadres visibles. RenfoFig.speed = 1 (tempo réel) ou 0.5 (ralenti). */
(function (root) {
  "use strict";

  /* ---------- Moteur d'animation ---------- */
  const NEAR = "#1d2a3a", FAR = "#a3adba", ACC = "#e8572a";
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  function lerpPose(A, B, t) { const o = {}; for (const k in A) { const b = B[k] || A[k]; o[k] = [lerp(A[k][0], b[0], t), lerp(A[k][1], b[1], t)]; } return o; }
  const L = (a, b, c, w) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${c}" stroke-width="${w || 5}" stroke-linecap="round"/>`;
  function figure(P, opt = {}) {
    let s = "";
    const limb = (pts, c) => { for (let i = 0; i < pts.length - 1; i++) { if (P[pts[i]] && P[pts[i + 1]]) s += L(P[pts[i]], P[pts[i + 1]], c); } };
    limb(["neck", "e2", "h2"], FAR); limb(["hip", "k2", "f2", "t2"], FAR);
    if (opt.db && opt.db.includes("h2") && P.h2) s += `<circle cx="${P.h2[0]}" cy="${P.h2[1]}" r="5" fill="#c9cfd8"/>`;
    s += L(P.neck, P.hip, NEAR, 6);
    limb(["hip", "k1", "f1", "t1"], NEAR); limb(["neck", "e1", "h1"], NEAR);
    s += `<circle cx="${P.head[0]}" cy="${P.head[1]}" r="8.5" fill="${NEAR}"/>`;
    if (opt.db && opt.db.includes("h1") && P.h1) s += `<circle cx="${P.h1[0]}" cy="${P.h1[1]}" r="5.5" fill="${ACC}"/>`;
    return s;
  }
  const ground = `<line x1="0" y1="140" x2="200" y2="140" stroke="#d9d4c7" stroke-width="2"/>`;
  const mat = (x1, x2) => `<rect x="${x1}" y="139" width="${x2 - x1}" height="4" rx="2" fill="#7fa7c9" opacity=".55"/>`;
  // Banc de musculation plat (à la place de la chaise d'origine) : même hauteur d'assise que la chaise
  // pour garder les poses ; le banc se prolonge du côté où était le dossier (« back »), hors du bonhomme.
  function chair(x, w, seat, back) { // back: 'l' | 'r'
    const ext = 34, x1 = back === "l" ? x - ext : x, x2 = back === "l" ? x + w : x + w + ext;
    const top = seat - 4, leg1 = x1 + 9, leg2 = x2 - 9;
    const foot = lx => `<line x1="${lx - 9}" y1="139" x2="${lx + 9}" y2="139" stroke="#6f7884" stroke-width="3.5" stroke-linecap="round"/>`;
    return `<g stroke="#8b939e" stroke-width="3.5" stroke-linecap="round" fill="none">
  <line x1="${leg1}" y1="${top + 7}" x2="${leg1}" y2="139"/><line x1="${leg2}" y1="${top + 7}" x2="${leg2}" y2="139"/>
  <line x1="${leg1}" y1="${top + 10}" x2="${leg2}" y2="${top + 10}" stroke-width="3"/></g>${foot(leg1)}${foot(leg2)}
  <rect x="${x1}" y="${top}" width="${x2 - x1}" height="8" rx="3" fill="#3a4350"/>
  <rect x="${x1 + 2}" y="${top}" width="${x2 - x1 - 4}" height="2.5" rx="1.2" fill="#5a6574"/>`;
  }

  /* ---------- Poses de chaque exercice ---------- */
  const FIG = {
    bulgare: { db: ["h1", "h2"], props: () => ground + chair(14, 42, 108, "l"),
      poses: [
        { head: [102, 26], neck: [100, 38], hip: [96, 76], k1: [110, 104], f1: [116, 135], t1: [128, 140], k2: [80, 104], f2: [54, 100], t2: [42, 104], e1: [100, 58], h1: [99, 78], e2: [98, 58], h2: [97, 78] },
        { head: [101, 51], neck: [98, 62], hip: [90, 100], k1: [120, 108], f1: [116, 135], t1: [128, 140], k2: [76, 128], f2: [54, 100], t2: [42, 104], e1: [98, 82], h1: [97, 102], e2: [96, 82], h2: [95, 102] }],
      seq: [[0, 1, 3], [1, 1, 1], [1, 0, 1], [0, 0, .6]] },
    rdl: { db: ["h1"], props: () => ground,
      poses: [
        { head: [106, 26], neck: [105, 38], hip: [104, 78], k1: [106, 108], f1: [108, 135], t1: [119, 140], k2: [102, 108], f2: [98, 134], t2: [106, 137], e1: [106, 58], h1: [107, 80], e2: [104, 58], h2: [105, 80] },
        { head: [149, 70], neck: [138, 74], hip: [100, 82], k1: [106, 110], f1: [108, 135], t1: [119, 140], k2: [70, 84], f2: [40, 86], t2: [37, 95], e1: [136, 94], h1: [134, 114], e2: [134, 94], h2: [132, 114] }],
      seq: [[0, 1, 3], [1, 1, 1], [1, 0, 1], [0, 0, .6]] },
    mollet: { db: ["h2"], props: () => ground + `<rect x="100" y="128" width="42" height="12" rx="2" fill="#cfc8b8"/><line x1="160" y1="140" x2="160" y2="-12" stroke="#cfc8b8" stroke-width="4"/>`,
      poses: [
        { head: [98, 10], neck: [98, 22], hip: [98, 62], k1: [98, 94], f1: [98, 126], t1: [109, 128], k2: [103, 94], f2: [82, 104], t2: [77, 108], e1: [122, 36], h1: [156, 34], e2: [96, 42], h2: [95, 62] },
        { head: [100, -6], neck: [100, 6], hip: [100, 46], k1: [101, 78], f1: [102, 112], t1: [110, 128], k2: [105, 78], f2: [84, 88], t2: [79, 92], e1: [124, 22], h1: [156, 20], e2: [98, 26], h2: [97, 46] }],
      seq: [[0, 1, 1.2], [1, 1, 1], [1, 0, 2], [0, 0, 1]] },
    soleaire: { db: ["h1", "h2"], props: () => ground + chair(36, 44, 104, "l"),
      poses: [
        { head: [80, 50], neck: [78, 62], hip: [74, 100], k1: [106, 98], f1: [108, 131], t1: [122, 140], k2: [103, 99], f2: [105, 131], t2: [119, 140], e1: [92, 80], h1: [105, 93], e2: [90, 80], h2: [102, 93] },
        { head: [80, 50], neck: [78, 62], hip: [74, 100], k1: [107, 88], f1: [111, 121], t1: [122, 140], k2: [104, 89], f2: [108, 121], t2: [119, 140], e1: [92, 74], h1: [106, 84], e2: [90, 74], h2: [103, 84] }],
      seq: [[0, 1, 1], [1, 1, 1], [1, 0, 2], [0, 0, .6]] },
    planche: { db: [], props: () => ground + mat(30, 175),
      poses: [
        { head: [40, 112], neck: [52, 118], hip: [104, 136], k1: [130, 137], f1: [156, 138], t1: [161, 133], k2: [130, 138], f2: [156, 139], t2: [161, 134], e1: [70, 112], h1: [96, 130], e2: [52, 140], h2: [70, 140] },
        { head: [40, 109], neck: [52, 114], hip: [104, 126], k1: [130, 132], f1: [156, 138], t1: [161, 133], k2: [130, 133], f2: [156, 139], t2: [161, 134], e1: [70, 104], h1: [100, 120], e2: [52, 140], h2: [70, 140] }],
      seq: [[0, 1, 1], [1, 1, 3], [1, 0, 1], [0, 0, .8]], hold: true },
    pogo: { db: [], props: () => ground,
      poses: [
        { head: [104, 20], neck: [104, 32], hip: [104, 72], k1: [105, 104], f1: [104, 134], t1: [116, 140], k2: [103, 104], f2: [102, 134], t2: [114, 140], e1: [110, 52], h1: [124, 48], e2: [98, 52], h2: [110, 58] },
        { head: [104, 8], neck: [104, 20], hip: [104, 60], k1: [105, 92], f1: [104, 123], t1: [109, 134], k2: [103, 92], f2: [102, 123], t2: [107, 134], e1: [110, 40], h1: [124, 36], e2: [98, 40], h2: [110, 46] }],
      seq: [[0, 1, .2], [1, 0, .2], [0, 0, .04]] },
    stepup: { db: ["h1", "h2"], props: () => ground + chair(108, 40, 104, "r"),
      poses: [
        { head: [103, 29], neck: [100, 40], hip: [90, 78], k1: [121, 73], f1: [126, 100], t1: [138, 103], k2: [88, 108], f2: [86, 135], t2: [97, 140], e1: [100, 60], h1: [99, 80], e2: [98, 60], h2: [97, 80] },
        { head: [129, -10], neck: [128, 2], hip: [127, 40], k1: [127, 72], f1: [126, 100], t1: [138, 103], k2: [155, 52], f2: [152, 82], t2: [163, 84], e1: [128, 22], h1: [127, 42], e2: [126, 22], h2: [125, 42] }],
      seq: [[0, 1, 1.2], [1, 1, .6], [1, 0, 2.4], [0, 0, .6]] },
    pont: { db: [], props: () => ground + mat(18, 172),
      poses: [
        { head: [34, 130], neck: [46, 134], hip: [88, 136], k1: [110, 112], f1: [122, 135], t1: [131, 132], k2: [115, 121], f2: [143, 107], t2: [148, 99], e1: [62, 138], h1: [80, 138], e2: [60, 138], h2: [78, 138] },
        { head: [36, 128], neck: [48, 132], hip: [90, 112], k1: [116, 106], f1: [122, 135], t1: [131, 132], k2: [120, 104], f2: [150, 96], t2: [155, 88], e1: [64, 138], h1: [82, 138], e2: [62, 138], h2: [80, 138] }],
      seq: [[0, 1, 1], [1, 1, 2], [1, 0, 2], [0, 0, .5]] },
    eversion: { db: [], custom: true, props: () => ground + mat(20, 175),
      poses: [{ head: [73, 84], neck: [70, 96], hip: [60, 136], k1: [94, 134], f1: [128, 132], t1: [132, 121], k2: [93, 135], f2: [126, 134], t2: [130, 123], e1: [60, 116], h1: [50, 136], e2: [58, 116], h2: [48, 136] }],
      seq: [[0, 0, 1]],
      extra: p => { // vue de face du pied droit
        const a = -24 * p, cx = 150, cy = 34;
        const rot = (x, y) => { const r = a * Math.PI / 180; return [cx + (x) * Math.cos(r) - (y) * Math.sin(r), cy + (x) * Math.sin(r) + (y) * Math.cos(r)]; };
        const outer = rot(-16, 8);
        return `<rect x="104" y="-16" width="92" height="76" rx="10" fill="#fff" stroke="#e4e0d6"/>
      <text x="111" y="-4" font-size="8" fill="#5d6876" font-family="Figtree, sans-serif">vue de face · pied droit</text>
      <line x1="${cx}" y1="0" x2="${cx}" y2="${cy}" stroke="${NEAR}" stroke-width="9" stroke-linecap="round"/>
      <path d="M${rot(-18, 2)} L${rot(16, 2)} L${rot(14, 10)} L${rot(-16, 10)} Z" fill="${NEAR}" stroke="${NEAR}" stroke-width="3" stroke-linejoin="round"/>
      <line x1="${outer[0]}" y1="${outer[1]}" x2="188" y2="50" stroke="${ACC}" stroke-width="2.5"/>
      <circle cx="188" cy="50" r="3" fill="${ACC}"/>
      <text x="111" y="56" font-size="7.5" fill="${ACC}" font-family="Figtree, sans-serif">← extérieur</text>`;
      },
      customSeq: [[0, 1, 1], [1, 1, 1], [1, 0, 3], [0, 0, .4]] },
    copenhague: { db: [], props: () => ground + chair(116, 42, 108, "r") + mat(20, 112),
      poses: [
        { head: [30, 113], neck: [42, 118], hip: [90, 126], k1: [121, 104], f1: [149, 104], t1: [154, 98], k2: [112, 136], f2: [138, 139], t2: [143, 134], e1: [60, 110], h1: [86, 120], e2: [42, 140], h2: [60, 140] },
        { head: [30, 110], neck: [42, 115], hip: [88, 112], k1: [120, 104], f1: [148, 104], t1: [153, 98], k2: [114, 116], f2: [140, 122], t2: [145, 117], e1: [60, 104], h1: [84, 108], e2: [42, 140], h2: [60, 140] }],
      seq: [[0, 1, 1], [1, 1, 3], [1, 0, 1], [0, 0, 1]], hold: true },
    deadbug: { db: [], props: () => ground + mat(10, 172),
      poses: [
        { head: [32, 128], neck: [44, 132], hip: [88, 134], k1: [90, 104], f1: [118, 104], t1: [126, 99], k2: [89, 105], f2: [117, 105], t2: [125, 100], e1: [46, 112], h1: [48, 92], e2: [44, 112], h2: [46, 92] },
        { head: [32, 128], neck: [44, 132], hip: [88, 134], k1: [90, 104], f1: [118, 104], t1: [126, 99], k2: [118, 124], f2: [148, 130], t2: [154, 124], e1: [24, 126], h1: [6, 122], e2: [44, 112], h2: [46, 92] },
        { head: [32, 128], neck: [44, 132], hip: [88, 134], k1: [118, 124], f1: [148, 130], t1: [154, 124], k2: [89, 105], f2: [117, 105], t2: [125, 100], e1: [46, 112], h1: [48, 92], e2: [24, 126], h2: [6, 122] }],
      seq: [[0, 1, 2], [1, 1, 1], [1, 0, 1.2], [0, 0, .4], [0, 2, 2], [2, 2, 1], [2, 0, 1.2], [0, 0, .4]] },
    equilibre: { db: [], props: () => ground + `<rect x="84" y="133" width="44" height="7" rx="3" fill="#7fa7c9" opacity=".7"/>`,
      poses: [], seq: [[0, 1, 1.6], [1, 0, 1.6], [0, 2, 1.6], [2, 0, 1.6]] },
  };
  /* poses dynamiques pour l'équilibre */
  (function () {
    const base = dx => ({ head: [104 + dx * 1.4, 18], neck: [104 + dx, 30], hip: [104 + dx * .3, 70], k1: [104, 102], f1: [104, 131], t1: [115, 134], k2: [132, 80 + dx * .3], f2: [128, 108], t2: [138, 110], e1: [124 + dx, 36 + dx * .8], h1: [144 + dx, 40 + dx * 1.6], e2: [84 + dx, 36 - dx * .8], h2: [64 + dx, 40 - dx * 1.6] });
    FIG.equilibre.poses = [base(0), base(4), base(-4)];
  })();

  /* ---------- Routine cheville du matin (reprise telle quelle de « Cheville du matin ») ---------- */
  const cushion = `<ellipse cx="108" cy="133" rx="24" ry="6.5" fill="#5b8fc4"/><ellipse cx="108" cy="131" rx="22" ry="4" fill="#7fa7c9"/>`;
  const wall = x => `<line x1="${x}" y1="140" x2="${x}" y2="-14" stroke="#cfc8b8" stroke-width="4"/>`;
  const CH = {
    ch_cercles: { props: () => ground + chair(36, 44, 104, "l"),
      loop: { dur: 3.2, pose: p => { const a = p * 2 * Math.PI; return { head: [80, 50], neck: [78, 62], hip: [74, 100], k1: [105, 100], f1: [134, 106], t1: [134 + 11 * Math.cos(a), 106 + 9 * Math.sin(a) - 2], k2: [103, 99], f2: [105, 131], t2: [119, 140], e1: [90, 82], h1: [100, 97], e2: [88, 82], h2: [98, 97] }; }, label: "cercles lents" } },
    ch_genoumur: { props: () => ground + wall(162),
      poses: [
        { head: [122, 28], neck: [120, 40], hip: [118, 80], k1: [138, 104], f1: [140, 135], t1: [151, 140], k2: [104, 108], f2: [88, 134], t2: [98, 140], e1: [140, 52], h1: [158, 48], e2: [138, 54], h2: [156, 50] },
        { head: [137, 34], neck: [134, 46], hip: [130, 86], k1: [156, 108], f1: [140, 135], t1: [151, 140], k2: [110, 110], f2: [88, 134], t2: [98, 140], e1: [146, 60], h1: [158, 54], e2: [144, 62], h2: [156, 56] }],
      seq: [[0, 1, 1.5], [1, 1, 1.5], [1, 0, 1.5], [0, 0, .3]] },
    ch_tibial: { props: () => ground + wall(66),
      poses: [
        { head: [76, 28], neck: [76, 40], hip: [86, 82], k1: [96, 108], f1: [100, 134], t1: [112, 140], k2: [94, 108], f2: [98, 134], t2: [110, 140], e1: [78, 62], h1: [82, 82], e2: [76, 62], h2: [80, 82] },
        { head: [76, 28], neck: [76, 40], hip: [86, 82], k1: [96, 108], f1: [100, 134], t1: [110, 127], k2: [94, 108], f2: [98, 134], t2: [108, 127], e1: [78, 62], h1: [82, 82], e2: [76, 62], h2: [80, 82] }],
      seq: [[0, 1, .8], [1, 1, 1], [1, 0, 1.5], [0, 0, .3]] },
    ch_pointes: { props: () => ground + `<rect x="100" y="128" width="42" height="12" rx="2" fill="#cfc8b8"/>` + wall(160),
      poses: [
        { head: [98, 10], neck: [98, 22], hip: [98, 62], k1: [98, 94], f1: [98, 126], t1: [109, 128], k2: [96, 94], f2: [96, 126], t2: [107, 128], e1: [122, 36], h1: [156, 34], e2: [120, 38], h2: [154, 36] },
        { head: [100, -6], neck: [100, 6], hip: [100, 46], k1: [101, 78], f1: [102, 112], t1: [110, 128], k2: [99, 78], f2: [100, 112], t2: [108, 128], e1: [124, 22], h1: [156, 20], e2: [122, 24], h2: [154, 22] },
        { head: [100, -6], neck: [100, 6], hip: [100, 46], k1: [101, 78], f1: [102, 112], t1: [110, 128], k2: [105, 78], f2: [84, 88], t2: [79, 92], e1: [124, 22], h1: [156, 20], e2: [122, 24], h2: [154, 22] },
        { head: [98, 10], neck: [98, 22], hip: [98, 62], k1: [98, 94], f1: [98, 126], t1: [109, 128], k2: [103, 94], f2: [82, 104], t2: [77, 108], e1: [122, 36], h1: [156, 34], e2: [120, 38], h2: [154, 36] }],
      seq: [[0, 1, 1], [1, 2, .4], [2, 3, 3], [3, 0, .6]],
      lbls: ["monte à 2 pieds", "", "descente lente sur 1 pied (3 s)", ""] },
    ch_eversion: { props: () => ground + mat(20, 175), eversion: true,
      pose: { head: [73, 84], neck: [70, 96], hip: [60, 136], k1: [94, 134], f1: [128, 132], t1: [132, 121], k2: [93, 135], f2: [126, 134], t2: [130, 123], e1: [60, 116], h1: [50, 136], e2: [58, 116], h2: [48, 136] },
      seq: [[0, 1, 1], [1, 1, 1], [1, 0, 3], [0, 0, .4]],
      lbls: ["tourne vers l'extérieur", "tiens 1 s", "retour lent (3 s)", ""] },
    ch_coussin: { props: () => ground + cushion, bal: true,
      seq: [[0, 1, 1.4], [1, 0, 1.4], [0, 2, 1.4], [2, 0, 1.4]] },
    ch_etoile: { props: () => ground + cushion,
      poses: [
        { head: [100, 14], neck: [100, 26], hip: [102, 66], k1: [106, 96], f1: [104, 126], t1: [115, 128], k2: [110, 96], f2: [106, 121], t2: [114, 124], e1: [118, 38], h1: [134, 42], e2: [84, 38], h2: [68, 42] },
        { head: [90, 22], neck: [92, 34], hip: [98, 74], k1: [112, 100], f1: [104, 126], t1: [115, 128], k2: [122, 98], f2: [148, 124], t2: [158, 134], e1: [110, 40], h1: [128, 44], e2: [78, 44], h2: [62, 48] },
        { head: [130, 27], neck: [124, 38], hip: [106, 74], k1: [114, 102], f1: [104, 126], t1: [115, 128], k2: [88, 98], f2: [62, 120], t2: [54, 128], e1: [138, 48], h1: [154, 50], e2: [134, 52], h2: [150, 54] }],
      seq: [[0, 1, 1.2], [1, 1, .6], [1, 0, 1], [0, 0, .3], [0, 2, 1.2], [2, 2, .6], [2, 0, 1], [0, 0, .3]],
      lbls: ["touche devant", "", "", "", "touche derrière", "", "", ""] },
  };
  (function () {
    const e = CH.ch_coussin;
    const b = dx => ({ head: [104 + dx * 1.4, 12], neck: [104 + dx, 24], hip: [104 + dx * .3, 64], k1: [104, 96], f1: [104, 125], t1: [115, 128], k2: [132, 74 + dx * .3], f2: [128, 102], t2: [138, 104], e1: [124 + dx, 30 + dx * .8], h1: [144 + dx, 34 + dx * 1.6], e2: [84 + dx, 30 - dx * .8], h2: [64 + dx, 34 - dx * 1.6] });
    e.poses = [b(0), b(5), b(-5)]; e.lbls = ["corrige avec la cheville"];
  })();
  function frameCh(e, ms) {
    let svg = "", lab = "";
    if (e.loop) { const p = (ms / 1000 % e.loop.dur) / e.loop.dur; svg = figure(e.loop.pose(p)); lab = e.loop.label; }
    else {
      const seq = e.seq, tot = seq.reduce((s, x) => s + x[2], 0); let t = ms / 1000 % tot, i = 0;
      while (t > seq[i][2]) { t -= seq[i][2]; i++; }
      const [f, to, d] = seq[i], p = ease(Math.min(1, t / d));
      if (e.eversion) { const v = f === to ? f : lerp(f, to, p); svg = figure(e.pose) + FIG.eversion.extra(v); }
      else svg = figure(f === to ? e.poses[f] : lerpPose(e.poses[f], e.poses[to], p));
      lab = e.bal ? e.lbls[0] : e.lbls ? (e.lbls[i] || "") : (d >= 1.5 && f !== to ? "lent" : "");
    }
    return { svg, label: lab };
  }
  Object.assign(FIG, CH);

  /* ---------- Une image de l'animation ---------- */
  const api = { speed: 1 };
  function frame(id, time) {
    if (CH[id]) return frameCh(CH[id], time * api.speed);
    const e = FIG[id]; const seq = e.custom ? e.customSeq : e.seq;
    const total = seq.reduce((s, x) => s + x[2], 0);
    let t = (time / 1000 * api.speed) % total, i = 0;
    while (t > seq[i][2]) { t -= seq[i][2]; i++; }
    const [from, to, d] = seq[i]; const p = ease(Math.min(1, t / d));
    let svg = "", label = "";
    if (e.custom) {
      const val = from === to ? from : lerp(from, to, p);
      svg = figure(e.poses[0], { db: e.db }) + e.extra(val);
      label = from === to ? (from === 1 ? "tenir" : "") : (to === 1 ? "tourne vers l'extérieur" : "retour lent");
    } else {
      const P = from === to ? e.poses[from] : lerpPose(e.poses[from], e.poses[to], p);
      svg = figure(P, { db: e.db });
      if (e.hold && from === 1 && to === 1) label = "tenir";
      else if (from === to) label = "";
      else label = d >= 2 ? "lent (" + d + " s)" : "";
    }
    return { svg, label };
  }
  api.has = id => !!FIG[id];
  // Le cadre : accessoires fixes + figure animée + étiquette (« tenir », « lent (3 s) »…)
  api.box = (id, name) => FIG[id] ? `<div class="fig-box" data-fig="${id}"><svg viewBox="0 -20 200 170" aria-label="Animation : ${name || id}"><g>${FIG[id].props()}</g><g class="dyn">${frame(id, 0).svg}</g></svg><div class="lbl"></div></div>` : "";

  // Une seule boucle pour toutes les animations visibles à l'écran
  function loop(ts) {
    const h = root.innerHeight || 800;
    document.querySelectorAll(".fig-box").forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -100 || r.top > h + 100 || !r.width) return;
      const f = frame(el.dataset.fig, ts);
      el.querySelector(".dyn").innerHTML = f.svg;
      const lbl = el.querySelector(".lbl");
      if (lbl.textContent !== f.label) lbl.textContent = f.label;
    });
    root.requestAnimationFrame(loop);
  }
  if (typeof document !== "undefined") root.requestAnimationFrame(loop);

  root.RenfoFig = api;
})(window);
