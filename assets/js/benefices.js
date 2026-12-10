/* Mobile : bandes de cartes qui défilent au doigt (bénéfices, contenants).
   Un point par carte sous la bande ; le point actif suit le défilement. */
function lablyPoints(bande, points) {
  if (!bande || !points) return;
  const cartes = [...bande.children];
  if (points.children.length !== cartes.length) points.innerHTML = cartes.map(() => "<span></span>").join("");
  const pas = (cartes.length > 1 ? cartes[1].offsetLeft - cartes[0].offsetLeft : 0) || 1;
  const defile = bande.scrollWidth > bande.clientWidth + 4;
  const fin = defile && bande.scrollLeft + bande.clientWidth >= bande.scrollWidth - 4;
  const i = !defile ? 0 : fin ? cartes.length - 1 : Math.round(bande.scrollLeft / pas);
  [...points.children].forEach((p, k) => p.classList.toggle("actif", k === i));
}

/* Bénéfices sur mobile : les tuiles défilent au doigt, avec leurs points. */
(() => {
  const bande = document.querySelector(".bento");
  const points = document.querySelector(".bento-points");
  if (!bande || !points) return;
  const maj = () => lablyPoints(bande, points);
  bande.addEventListener("scroll", maj, { passive: true });
  window.addEventListener("resize", maj, { passive: true });
  maj();
})();

/* Section « Ce que vous y gagnez », tuile 02 :
   l'étiquette « à peu près » d'une image générée devient un plan exact, cotes au millimètre. */
(() => {
  const tuile = document.querySelector(".tuile-ia");
  if (!tuile) return;
  const compteurs = [...tuile.querySelectorAll(".compteur")];
  const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const approx = () => { tuile.classList.remove("exact"); compteurs.forEach((c) => (c.textContent = "≈ ?")); };
  const exact = () => {
    tuile.classList.add("exact");
    const debut = performance.now();
    const pas = (t) => {
      const k = Math.min(1, (t - debut) / 800), e = 1 - Math.pow(1 - k, 3);
      compteurs.forEach((c) => (c.textContent = (c.dataset.val * e).toFixed(1).replace(".", ",")));
      if (k < 1) requestAnimationFrame(pas);
      else compteurs.forEach((c) => (c.textContent = c.dataset.val + ",0"));
    };
    requestAnimationFrame(pas);
  };
  if (calme) { tuile.classList.add("exact"); compteurs.forEach((c) => (c.textContent = c.dataset.val + ",0")); return; }

  let visible = false, minuteur = null;
  const attendre = (ms) => new Promise((r) => (minuteur = setTimeout(r, ms)));
  const boucle = async () => {
    while (visible) {
      approx();
      await attendre(2000);
      if (!visible) return;
      exact();
      await attendre(3800);
    }
  };
  approx();
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !visible) { visible = true; boucle(); }
    else if (!e.isIntersecting && visible) { visible = false; clearTimeout(minuteur); }
  }, { threshold: 0.4 }).observe(tuile);
})();

/* Section contenants : onglets par catégorie ; sur chaque contenant, le packaging fini s'imprime
   par-dessus son gabarit quand la carte arrive à l'écran, puis l'animation se rejoue toute seule
   (packaging fini ~3 s, gabarit ~1,7 s) tant que la carte est visible, pour qu'on comprenne qu'il y a
   un gabarit dessous (07/12/2026 : sur mobile, on arrivait sur des cartes déjà imprimées sans rien voir).
   Survol ou toucher : le visiteur prend la main et la boucle s'arrête pour cette carte. */
(() => {
  const bloc = document.querySelector(".contenants");
  if (!bloc) return;
  const onglets = [...bloc.querySelectorAll('[role="tab"]')];
  const etageres = [...bloc.querySelectorAll(".etagere")];
  const cartes = [...bloc.querySelectorAll(".contenant")];
  const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tactile = !window.matchMedia("(hover: hover)").matches;
  const etat = new Map(); // carte -> { visible, minuteur, main (le visiteur a pris la main) }
  cartes.forEach((c) => etat.set(c, { visible: false, minuteur: 0, main: false }));

  const remettreAuGabarit = (c) => {
    const e = etat.get(c);
    clearTimeout(e.minuteur);
    c.classList.remove("imprime", "voir-gabarit");
    c.style.transition = "none"; c.style.setProperty("--imp", "0");
    void c.offsetWidth;
    c.style.transition = ""; c.style.removeProperty("--imp");
  };
  // Boucle d'une carte : imprimer, laisser voir, revenir au gabarit, recommencer
  const boucle = (c, delai) => {
    const e = etat.get(c);
    clearTimeout(e.minuteur);
    if (!e.visible || e.main) return;
    e.minuteur = setTimeout(() => {
      if (!e.visible || e.main) return;
      if (!c.classList.contains("imprime")) { c.classList.add("imprime"); c.classList.remove("voir-gabarit"); boucle(c, 1300 + 3000); return; }
      if (calme) return; // mouvement réduit : on imprime une fois, sans boucle
      if (c.classList.contains("voir-gabarit")) { c.classList.remove("voir-gabarit"); boucle(c, 1300 + 3000); }
      else { c.classList.add("voir-gabarit"); boucle(c, 1300 + 1700); }
    }, delai);
  };

  const vue = new IntersectionObserver((entrees) => {
    entrees.forEach(({ target: c, isIntersecting }) => {
      const e = etat.get(c);
      e.visible = isIntersecting;
      if (isIntersecting) boucle(c, c.classList.contains("imprime") ? 1500 : 350);
      else clearTimeout(e.minuteur);
    });
  }, { threshold: 0.6 });
  cartes.forEach((c) => vue.observe(c));

  const choisir = (onglet, focus) => {
    onglets.forEach((o) => {
      const actif = o === onglet;
      o.setAttribute("aria-selected", actif);
      o.tabIndex = actif ? 0 : -1;
      document.getElementById(o.getAttribute("aria-controls")).hidden = !actif;
    });
    if (focus) onglet.focus();
    // Nouvel onglet : ses cartes repartent du gabarit et s'impriment à leur tour
    const etagere = document.getElementById(onglet.getAttribute("aria-controls"));
    etagere.querySelectorAll(".contenant").forEach((c, i) => { remettreAuGabarit(c); etat.get(c).main = false; });
    requestAnimationFrame(() => majPoints());
  };
  onglets.forEach((o, i) => {
    o.addEventListener("click", () => choisir(o));
    o.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) { e.preventDefault(); choisir(onglets[(i + d + onglets.length) % onglets.length], true); }
    });
  });

  cartes.forEach((c) => {
    // Le visiteur prend la main : plus de boucle automatique sur cette carte
    const prendreLaMain = () => { const e = etat.get(c); e.main = true; clearTimeout(e.minuteur); };
    c.addEventListener("click", () => {
      prendreLaMain();
      if (!c.classList.contains("imprime")) { c.classList.add("imprime"); return; }
      if (tactile) c.classList.toggle("voir-gabarit");
    });
    c.addEventListener("mouseenter", () => { if (!tactile) { prendreLaMain(); c.classList.add("imprime"); c.classList.remove("voir-gabarit"); } });
  });

  // Mobile : points de pagination sous l'étagère visible (une carte = un point)
  const points = bloc.querySelector(".etagere-points");
  const majPoints = () => lablyPoints(etageres.find((x) => !x.hidden), points);
  etageres.forEach((x) => x.addEventListener("scroll", majPoints, { passive: true }));
  window.addEventListener("resize", majPoints, { passive: true });
  majPoints();
})();

/* FAQ : chaque réponse s'ouvre et se referme en douceur (hauteur + fondu),
   et une seule question reste ouverte à la fois. */
(() => {
  const items = [...document.querySelectorAll(".faq details")];
  if (!items.length) return;
  const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE = "cubic-bezier(.2,.7,.2,1)";
  const enCours = new Map();

  const animer = (d, ouvrir) => {
    const s = d.querySelector("summary");
    const r = d.querySelector(".reponse");
    const depart = d.getBoundingClientRect().height;
    // Clic pendant une animation : la réponse repart de son opacité actuelle (pas de flash)
    const opaciteDepart = enCours.has(d) ? +getComputedStyle(r).opacity : (ouvrir ? 0 : 1);
    (enCours.get(d) || []).forEach((a) => a.cancel());
    enCours.delete(d);
    d.classList.toggle("ferme", !ouvrir);
    if (ouvrir) d.open = true;
    if (calme) { if (!ouvrir) { d.open = false; d.classList.remove("ferme"); } return; }
    const fin = ouvrir ? s.offsetHeight + r.offsetHeight : s.offsetHeight;
    d.style.overflow = "hidden";
    const h = d.animate({ height: [depart + "px", fin + "px"] }, { duration: ouvrir ? 520 : 380, easing: EASE });
    const f = r.animate(
      ouvrir ? { opacity: [opaciteDepart, 1], transform: ["translateY(-8px)", "none"] } : { opacity: [opaciteDepart, 0], transform: ["none", "translateY(-4px)"] },
      { duration: ouvrir ? 420 : 220, delay: ouvrir && !opaciteDepart ? 90 : 0, easing: EASE, fill: "both" }
    );
    enCours.set(d, [h, f]);
    h.onfinish = () => {
      if (!ouvrir) { d.open = false; d.classList.remove("ferme"); }
      d.style.overflow = "";
      f.cancel();
      enCours.delete(d);
    };
  };

  items.forEach((d) => {
    d.querySelector("summary").addEventListener("click", (e) => {
      e.preventDefault();
      const ouvrir = !d.open || d.classList.contains("ferme");
      if (ouvrir) items.forEach((x) => { if (x !== d && x.open && !x.classList.contains("ferme")) animer(x, false); });
      animer(d, ouvrir);
    });
  });
})();

/* FAQ : les premières questions (6) sont visibles ; « Voir les … autres questions » affiche la suite d'un clic.
   Le masquage est fait ici : sans JavaScript, toutes les questions restent affichées et le bouton reste caché. */
(() => {
  const bouton = document.querySelector(".faq-toutes");
  if (!bouton) return;
  const suite = [...document.querySelectorAll(".faq details")].slice(+bouton.dataset.visibles || 6);
  if (!suite.length) return;
  const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  suite.forEach((d) => (d.hidden = true));
  bouton.firstChild.textContent = `Voir les ${suite.length} autres questions `;
  bouton.hidden = false;
  bouton.addEventListener("click", () => {
    suite.forEach((d) => (d.hidden = false));
    // Le bouton disparaît : le focus passe à la première question affichée (clavier, lecteur d'écran)
    suite[0].querySelector("summary").focus({ preventScroll: true });
    bouton.remove();
    if (calme) return;
    suite.forEach((d, i) => d.animate(
      { opacity: [0, 1], transform: ["translateY(12px)", "none"] },
      { duration: 480, delay: i * 45, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" }
    ));
  });
})();

/* Offres sur mobile et tablette : sélecteur collant Solo · Gamme · Signature.
   Un toucher amène à la carte ; le segment actif suit le défilement (la dernière carte dont le haut
   a passé le milieu de l'écran). Sur ordi, le sélecteur est caché et rien ne se passe. */
(() => {
  const nav = document.querySelector(".offres-choix");
  if (!nav) return;
  const liens = [...nav.querySelectorAll("a")];
  const cartes = liens.map((a) => document.querySelector(a.getAttribute("href")));
  if (cartes.some((c) => !c)) return;
  const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let verrou = 0; // pendant le défilement lancé par un toucher, on garde le segment choisi

  const activer = (i) => liens.forEach((a, k) => a.setAttribute("aria-current", k === i ? "true" : "false"));
  const maj = () => {
    if (!nav.offsetParent) return;
    // Après la carte Signature, le sélecteur s'efface (il ne concerne plus ce qu'on lit) ; il revient en remontant
    const derniere = cartes[cartes.length - 1].getBoundingClientRect().bottom;
    nav.classList.toggle("fini", derniere < nav.getBoundingClientRect().bottom + 24);
    if (Date.now() < verrou) return;
    const ligne = window.innerHeight * 0.5;
    let i = 0;
    cartes.forEach((c, k) => { if (c.getBoundingClientRect().top <= ligne) i = k; });
    activer(i);
  };

  liens.forEach((a, i) => a.addEventListener("click", (e) => {
    e.preventDefault(); // pas d'ancre dans l'adresse ni dans l'historique
    activer(i);
    verrou = Date.now() + 1000;
    cartes[i].scrollIntoView({ behavior: calme ? "auto" : "smooth", block: "start" });
  }));

  let attente = false;
  window.addEventListener("scroll", () => {
    if (attente) return;
    attente = true;
    requestAnimationFrame(() => { attente = false; maj(); });
  }, { passive: true });
  window.addEventListener("scrollend", () => { verrou = 0; maj(); });
  maj();
})();

/* Liens de paiement Stripe des boutons « Choisir … » (cartes d'offres et appel final).
   « test » ne sert qu'en local (localhost), pour essayer le parcours sans rien encaisser.
   « enLigne » : liens réels (compte Stripe vérifié le 29/11/2026), utilisés sur lably.fr.
   Les clés « Offre+n » sont les liens où les options sont déjà dans le panier :
   n boîtes assorties (Solo, Gamme) ou n produits en plus (Signature), choisis avec le compteur de la carte.
   Un lien absent reprend le lien de base de l'offre ; si le lien de base est vidé, le bouton reprend la liste d'attente. */
(() => {
  const PAIEMENT = {
    test: {
      Solo: "https://buy.stripe.com/test_5kQdR86lr2kL0pW0a8bsc00",
      Gamme: "https://buy.stripe.com/test_8x24gyh053oPfkQ2igbsc01",
      Signature: "https://buy.stripe.com/test_28E7sKdNT2kL4Gc2igbsc02",
    },
    enLigne: {
      Solo: "https://buy.stripe.com/5kQdR86lr2kL0pW0a8bsc00",
      "Solo+1": "https://buy.stripe.com/4gM6oGeRX8J9a0we0Ybsc03",
      Gamme: "https://buy.stripe.com/8x24gyh053oPfkQ2igbsc01",
      "Gamme+1": "https://buy.stripe.com/bJe5kCh055wXfkQe0Ybsc04",
      "Gamme+2": "https://buy.stripe.com/4gM4gycJP3oP5Kgf52bsc05",
      "Gamme+3": "https://buy.stripe.com/bJe3cubFLbVl3C8f52bsc06",
      Signature: "https://buy.stripe.com/28E7sKdNT2kL4Gc2igbsc02",
      "Signature+1": "https://buy.stripe.com/bJe3cudNT0cDdcI4qobsc07",
      "Signature+2": "https://buy.stripe.com/3cI8wO7pv0cD6OkaOMbsc08",
      "Signature+3": "https://buy.stripe.com/4gM6oG4dj9Nd4Gc2igbsc09",
    },
  };
  // [prix de l'offre, prix d'une option] : pour le total affiché dans le bouton
  const PRIX = { Solo: [490, 390], Gamme: [1290, 390], Signature: [2390, 590] };

  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const liens = local ? PAIEMENT.test : PAIEMENT.enLigne;
  const lien = (offre, n) => (n && liens[`${offre}+${n}`]) || liens[offre];
  const euros = (x) => x.toLocaleString("fr-FR").replace(/\s/g, "\u00a0") + "\u00a0€";

  document.querySelectorAll("[data-offre]").forEach((b) => {
    const url = lien(b.dataset.offre, 0);
    if (url) { b.href = url; b.dataset.paiement = ""; }
  });

  // Compteurs des cartes d'offres
  document.querySelectorAll(".offre-ajout").forEach((bloc) => {
    const carte = bloc.closest(".offre");
    const bouton = carte.querySelector(".btn[data-offre]");
    const offre = bouton.dataset.offre;
    const texte = bouton.querySelector(".btn-texte");
    const libelle = texte.textContent;
    const sortie = bloc.querySelector("output");
    const moins = bloc.querySelector(".ajout-moins");
    const plus = bloc.querySelector(".ajout-plus");
    const conseil = carte.querySelector(".ajout-conseil");
    const max = Number(bloc.dataset.max);
    let n = 0;
    const maj = () => {
      sortie.textContent = n;
      moins.disabled = n === 0;
      plus.disabled = n === max;
      bloc.classList.toggle("actif", n > 0);
      const [base, option] = PRIX[offre];
      texte.textContent = n ? `${libelle} · ${euros(base + n * option)}` : libelle;
      const url = lien(offre, n);
      if (url && bouton.dataset.paiement !== undefined) bouton.href = url;
      if (conseil) conseil.hidden = n < max;
    };
    moins.addEventListener("click", () => { if (n > 0) { n--; maj(); } });
    plus.addEventListener("click", () => { if (n < max) { n++; maj(); } });
  });
})();

/* En attendant le paiement en ligne : les boutons « Choisir … » sans lien Stripe mènent à la liste d'attente. */
(() => {
  const form = document.getElementById("liste-attente");
  if (!form) return;
  const intro = form.querySelector(".final-email-intro");
  const champ = form.querySelector('input[type="email"]');
  const envoyer = form.querySelector('button[type="submit"]');
  document.querySelectorAll("[data-offre]:not([data-paiement])").forEach((b) =>
    b.addEventListener("click", () => {
      // Le formulaire (caché par défaut) remplace le bloc « Parlons de votre projet » avant que le lien n'y fasse défiler
      form.hidden = false;
      const parler = document.querySelector(".final-parler");
      if (parler) parler.hidden = true;
      intro.innerHTML = `<strong>L'offre ${b.dataset.offre} ouvre très bientôt.</strong> Laissez votre email : vous serez prévenu en premier.`;
      if (!envoyer.disabled) envoyer.textContent = "Me prévenir";
      setTimeout(() => champ.focus({ preventScroll: true }), 700);
    })
  );
})();

/* Bulles d'aide « ? » (10/12/2026) : ouvertes au toucher (focus), elles se ferment au toucher en dehors
   ou dès que la page a défilé d'environ 80 px depuis l'ouverture (la bulle ne traîne plus sur la suite). */
(() => {
  let ouverte = null, depart = 0;
  document.addEventListener("focusin", (e) => {
    if (e.target.classList && e.target.classList.contains("aide")) { ouverte = e.target; depart = window.scrollY; }
  });
  document.addEventListener("focusout", (e) => { if (e.target === ouverte) ouverte = null; });
  window.addEventListener("scroll", () => {
    if (ouverte && Math.abs(window.scrollY - depart) > 80) { ouverte.blur(); ouverte = null; }
  }, { passive: true });
})();

/* Livret du mini-guide sur téléphone (10/12/2026) : un toucher l'ouvre une seconde, puis il se referme seul
   (sur ordinateur, c'est le survol de la souris qui l'ouvre, en CSS). */
(() => {
  const carte = document.getElementById("checklist");
  const livret = carte && carte.querySelector(".checklist-apercu");
  if (!livret || window.matchMedia("(hover: hover)").matches) return;
  let minuterie;
  livret.addEventListener("click", () => {
    carte.classList.add("ouvert-tactile");
    clearTimeout(minuterie);
    minuterie = setTimeout(() => carte.classList.remove("ouvert-tactile"), 1100);
  });
})();
