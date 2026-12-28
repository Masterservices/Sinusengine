/* ===== SON =====
   Des sons de jeu faits de quelques sinus, joués par le navigateur : aucun fichier audio.
   Son.joue("étoile"), Son.note(440), Son.cree("cloche", [[880, 0, .6]]) */
Sinus.module("Son", [], function (Sinus) {
"use strict";
const { M, cl } = Sinus;
/* une note = [fréquence, départ, durée, volume, fréquence d'arrivée] ; temps en secondes */
const SONS = {
  "saut": [[300, 0, .18, .09, 640]], "étoile": [[880, 0, .12, .08], [1318, .07, .24, .08]], "coup": [[220, 0, .14, .13, 80]], "mal": [[260, 0, .25, .14, 85]],
  "pouf": [[520, 0, .12, .10, 190], [760, .05, .14, .07, 300]], "gagné": [[523, 0, .2], [659, .12, .2], [784, .24, .2], [1047, .36, .6]], "perdu": [[392, 0, .25], [330, .2, .25], [262, .4, .5]],
  "juste": [[660, 0, .14, .12], [832, .12, .14, .12], [990, .24, .22, .12]], "faux": [[210, 0, .3, .16, 156]], "fin": [[392, 0, .5, .09], [494, .12, .5, .09], [587, .24, .5, .09], [784, .36, .55, .09]],
  "clic": [[900, 0, .05, .05]], "pas": [[83, 0, .06, .16]], "magie": [[523, 0, .1, .07], [784, .06, .1, .07], [1047, .12, .1, .07], [1568, .18, .3, .07]], "alerte": [[880, 0, .12, .09], [880, .2, .12, .09]]
};
let ac = null, muet = false, volume = 1;
const plat = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/* le navigateur n'autorise le son qu'après un premier geste : le contexte se réveille tout seul */
function sortie() { ac = ac || new (self.AudioContext || self.webkitAudioContext)(); if (ac.state == "suspended") ac.resume(); return ac; }
function notes(L, { hauteur = 1, retard = 0, fort = 1 } = {}) {
  if (muet) return;
  try {
    const c = sortie(), t = c.currentTime + retard;
    L.forEach(([f, d, l, v = .10, f2]) => {
      const o = c.createOscillator(), g = c.createGain();   // un oscillateur « sine » : le sinus du navigateur
      o.frequency.setValueAtTime(f * hauteur, t + d); if (f2) o.frequency.exponentialRampToValueAtTime(f2 * hauteur, t + d + l);
      g.gain.setValueAtTime(.0008, t + d); g.gain.linearRampToValueAtTime(M.max(.001, v * volume * fort), t + d + M.min(.012, l / 3)); g.gain.exponentialRampToValueAtTime(.0008, t + d + l);
      o.connect(g).connect(c.destination); o.start(t + d); o.stop(t + d + l + .03);
    });
  } catch (e) { /* pas de sortie audio : le jeu continue */ }
}
const nomDe = n => Object.keys(SONS).find(k => plat(k) == plat(n));
return {
  joue(nom, o) { const k = nomDe(nom); if (!k) throw Error(`Le son « ${nom} » n’existe pas. Choix : ${Object.keys(SONS).join(", ")}.`); notes(SONS[k], o); },
  note: (frequence, duree = .3, fort = .1) => notes([[frequence, 0, duree, fort]]),
  cree(nom, L) { SONS[nomDe(nom) || nom] = L; },
  get noms() { return Object.keys(SONS); },
  get muet() { return muet; }, set muet(v) { muet = !!v; },
  get volume() { return volume; }, set volume(v) { volume = cl(+v || 0, 0, 2); }
};
});
