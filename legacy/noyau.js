/* ===== NOYAU =====
   Une seule fonction trigonométrique pour tous les modules : Sinus.S(t, f, a, p) = a · sin(f·t + p).
   Le noyau branche aussi les modules entre eux et les fait travailler hors de la page. */
(function noyau(G) {
  if (G.Sinus && G.Sinus.S) return;

  /* ---------- le sinus et ce qui en découle ---------- */
  const M = Math, PI = M.PI, H = PI / 2, T = PI * 2;
  function S(t, f, a, p) { return a * M.sin(f * t + p); }
  const K = t => S(t, 1, 1, H), N = t => S(t, 1, 1, 0);   // cosinus et sinus simples
  const OR = T * (1 - 1 / S(PI, .3, 2, 0));               // angle d'or
  const hy = (x, y) => M.sqrt(x * x + y * y), cl = (x, a, b) => M.min(b, M.max(a, x));
  const Al = i => { const v = S(i + 1, 12.9898, 43758.5453, 78.2); return v - M.floor(v); };   // hasard qui se répète à l'identique
  const so = (L, t) => { let v = 0; for (let i = 0; i < L.length; i += 3) v += S(t, L[i], L[i + 1], L[i + 2]); return v; };   // série de sinus
  const hu = (h, l, s) => [0, 1, 2].map(i => (l + S(h / 256 + i / 3, T, s, 0)) / 255);   // couleur = trois sinus déphasés

  /* ---------- octets et images ---------- */
  const ub = s => Uint8Array.from(atob(s), x => x.charCodeAt());
  const b64 = u => { let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
  const flux = (b, C) => new Response(new Blob([b]).stream().pipeThrough(C)).arrayBuffer().then(x => new Uint8Array(x));
  const toile = (l, h = l) => { const c = document.createElement("canvas"); c.width = l; c.height = h; return c; };
  /* un fichier, une adresse, une <img>, un <canvas> ou des pixels deviennent une image que l'on peut dessiner */
  async function image(s) {
    const charge = (u, loin) => new Promise((o, n) => { const i = new Image; if (loin) i.crossOrigin = "anonymous"; i.onload = () => o(i); i.onerror = () => n(Error("image illisible")); i.src = u; });
    if (typeof s == "string") return charge(s, /^https?:/.test(s));
    if (s && s.data && s.width) { const c = toile(s.width, s.height); c.getContext("2d").putImageData(s, 0, 0); return c; }
    if (typeof Blob != "undefined" && s instanceof Blob) {
      const u = URL.createObjectURL(s);
      try { return await charge(u); } catch (e) { try { return await createImageBitmap(s); } catch (e) { throw Error("ce format d’image n’est pas lisible ici. Convertis-la en JPG ou PNG"); } } finally { setTimeout(() => URL.revokeObjectURL(u), 6e4); }
    }
    if (s && s.complete === false) await s.decode();
    return s;
  }
  const taille = i => [i.naturalWidth || i.width, i.naturalHeight || i.height];
  /* la même image en pixels, sur fond blanc, avec un plus grand côté limité */
  function pixels(i, max = 1100) {
    const [w, h] = taille(i), k = M.min(1, max / M.max(w, h)), c = toile(M.max(2, M.round(w * k)), M.max(2, M.round(h * k))), g = c.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(i, 0, 0, c.width, c.height);
    return g.getImageData(0, 0, c.width, c.height);
  }

  /* ---------- brancher les modules ----------
     Un module garde son propre texte : on peut le relancer hors de la page ou le recopier dans un autre fichier. */
  const textes = {};
  const Sinus = {
    version: "1.0.0", M, PI, H, T, S, K, N, OR, hy, cl, Al, so, hu, ub, b64, flux, toile, image, taille, pixels,
    module(nom, besoins, f) {
      if (Sinus[nom]) return Sinus[nom];
      besoins.forEach(b => { if (!Sinus[b]) throw Error(`Le module ${nom} a besoin de ${b} : charge ${b.toLowerCase()}.js avant lui.`); });
      textes[nom] = [besoins, String(f)];
      return Sinus[nom] = f(Sinus);
    },
    modules: () => Object.keys(textes),
    /* le texte du noyau et des modules demandés, avec tout ce dont ils ont besoin */
    source(noms) {
      const L = [], suit = k => { if (!textes[k]) throw Error(`Le module ${k} n’est pas chargé.`); textes[k][0].forEach(suit); if (!L.includes(k)) L.push(k); };
      noms.forEach(suit);
      return `(${noyau})(typeof globalThis != "undefined" ? globalThis : self);\n` + L.map(k => `Sinus.module(${JSON.stringify(k)}, ${JSON.stringify(textes[k][0])}, ${textes[k][1]});`).join("\n") + "\n";
    },
    /* un ouvrier exécute les fonctions d'un module hors de la page, une tâche à la fois.
       Si le navigateur refuse, il travaille dans la page. */
    ouvrier(nom) {
      let w, file = [], enCours = null, n = 0;
      const ici = q => setTimeout(async () => { try { q.o(await Sinus[nom][q.m](...q.a, q.avance)); } catch (x) { q.x(x); } if (enCours == q) suite(); }, 8);
      const suite = () => {
        enCours = null;
        if (!file.length) return;
        const q = enCours = file.shift();
        if (w === 0) return ici(q);
        if (!w) try {
          const boite = `onmessage = async e => { const { i, m, a } = e.data; try { postMessage({ i, r: await Sinus[${JSON.stringify(nom)}][m](...a, (v, t) => postMessage({ i, v, t })) }); } catch (x) { postMessage({ i, e: x.message || String(x) }); } };`;
          w = new Worker(URL.createObjectURL(new Blob([Sinus.source([nom]), boite], { type: "text/javascript" })));
          w.onmessage = e => {
            const d = e.data;
            if (!enCours || d.i != enCours.i) return;
            if ("v" in d) return enCours.avance(d.v, d.t);
            const q = enCours; "e" in d ? q.x(Error(d.e)) : q.o(d.r); suite();
          };
          w.onerror = e => { e.preventDefault(); w = 0; if (enCours) ici(enCours); };
        } catch (e) { w = 0; return ici(q); }
        w.postMessage({ i: q.i, m: q.m, a: q.a });
      };
      return {
        /* cle : une demande plus récente avec la même clé remplace celle qui attend encore ; l'ancienne répond alors null */
        fait: (m, a = [], { avance = () => {}, cle = null, urgent = false } = {}) => new Promise((o, x) => {
          if (cle != null) file = file.filter(q => q.cle !== cle || (q.o(null), false));
          const q = { i: ++n, m, a, avance, cle, o, x };
          urgent ? file.unshift(q) : file.push(q);
          if (!enCours) suite();
        }),
        arrete() { if (w) w.terminate(); w = undefined; file.forEach(q => q.o(null)); file = []; if (enCours) enCours.o(null); enCours = null; }
      };
    }
  };
  G.Sinus = G.Sinus ? Object.assign(Sinus, G.Sinus) : Sinus;
})(typeof globalThis != "undefined" ? globalThis : self);
