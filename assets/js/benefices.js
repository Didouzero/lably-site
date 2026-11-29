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

/* Section contenants : onglets par catégorie ; sur chaque contenant, le packaging
   fini s'imprime par-dessus son gabarit à l'apparition (survol ou toucher = gabarit). */
(() => {
  const bloc = document.querySelector(".contenants");
  if (!bloc) return;
  const onglets = [...bloc.querySelectorAll('[role="tab"]')];
  const etageres = [...bloc.querySelectorAll(".etagere")];
  const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let vu = false;

  let minuteurs = [];
  const coller = (c) => { c.classList.add("imprime"); };
  const collerTout = (etagere) => {
    // Onglets changés très vite : on annule les impressions encore en attente de l'onglet précédent
    minuteurs.forEach(clearTimeout);
    const items = [...etagere.querySelectorAll(".contenant")];
    items.forEach((c) => c.classList.remove("imprime", "voir-gabarit"));
    // L'étagère réapparaît : on repart du gabarit sans rejouer la marche arrière
    items.forEach((c) => { c.style.transition = "none"; c.style.setProperty("--imp", "0"); });
    void etagere.offsetWidth;
    items.forEach((c) => { c.style.transition = ""; c.style.removeProperty("--imp"); });
    minuteurs = items.map((c, i) => setTimeout(() => coller(c), calme ? 0 : 300 + i * 320));
  };

  const choisir = (onglet, focus) => {
    onglets.forEach((o) => {
      const actif = o === onglet;
      o.setAttribute("aria-selected", actif);
      o.tabIndex = actif ? 0 : -1;
      document.getElementById(o.getAttribute("aria-controls")).hidden = !actif;
    });
    if (focus) onglet.focus();
    if (vu) collerTout(document.getElementById(onglet.getAttribute("aria-controls")));
    requestAnimationFrame(() => majPoints());
  };

  onglets.forEach((o, i) => {
    o.addEventListener("click", () => choisir(o));
    o.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) { e.preventDefault(); choisir(onglets[(i + d + onglets.length) % onglets.length], true); }
    });
  });
  // Toucher (écrans sans survol) : bascule entre le packaging fini et son gabarit
  const tactile = !window.matchMedia("(hover: hover)").matches;
  bloc.querySelectorAll(".contenant").forEach((c) => c.addEventListener("click", () => {
    if (tactile && c.classList.contains("imprime")) c.classList.toggle("voir-gabarit");
  }));

  // Mobile : points de pagination sous l'étagère visible (une carte = un point)
  const points = bloc.querySelector(".etagere-points");
  const majPoints = () => {
    const etagere = etageres.find((x) => !x.hidden);
    if (!points || !etagere) return;
    const cartes = [...etagere.querySelectorAll(".contenant")];
    if (points.children.length !== cartes.length) points.innerHTML = cartes.map(() => "<span></span>").join("");
    const pas = cartes.length > 1 ? cartes[1].offsetLeft - cartes[0].offsetLeft : 1;
    const fin = etagere.scrollLeft + etagere.clientWidth >= etagere.scrollWidth - 4;
    const i = fin ? cartes.length - 1 : Math.round(etagere.scrollLeft / pas);
    [...points.children].forEach((p, k) => p.classList.toggle("actif", k === i));
  };
  etageres.forEach((x) => x.addEventListener("scroll", majPoints, { passive: true }));
  majPoints();

  new IntersectionObserver(([e], obs) => {
    if (!e.isIntersecting) return;
    vu = true; obs.disconnect();
    collerTout(etageres.find((x) => !x.hidden));
  }, { threshold: 0.35 }).observe(bloc);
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

/* En attendant le paiement en ligne : les boutons « Choisir … » mènent à la liste d'attente. */
(() => {
  const form = document.getElementById("liste-attente");
  if (!form) return;
  const intro = form.querySelector(".final-email-intro");
  const champ = form.querySelector('input[type="email"]');
  const envoyer = form.querySelector('button[type="submit"]');
  document.querySelectorAll("[data-offre]").forEach((b) =>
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
