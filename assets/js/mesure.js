/* Mesure des publicités Meta (pixel « lably.fr », 1148094511268016), avec accord préalable du visiteur.
   - Rien n'est chargé ni envoyé à Meta tant que le visiteur n'a pas cliqué sur « Accepter » dans le bandeau.
   - « Refuser » est aussi simple qu'« Accepter » ; le choix est gardé 6 mois, puis redemandé.
   - Le lien « Cookies » du pied de page rouvre le bandeau pour changer d'avis.
   - Événements envoyés : PageView (chaque page), ViewContent (le visiteur arrive aux offres),
     InitiateCheckout (clic sur « Choisir … », avec le montant), Contact (ouverture du chat),
     Purchase (arrivée sur le brief après un paiement Stripe, avec le montant, une seule fois par paiement).
   - En local (localhost), rien ne part chez Meta : les événements sont seulement écrits dans la console. */
(function (d, w) {
  var PIXEL = "1148094511268016";
  var CLE = "lably-consentement";
  var SIX_MOIS = 182 * 24 * 3600 * 1000;
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // Prix de base et prix d'une option (boîte ou produit en plus), comme sur les cartes d'offres
  var PRIX = { Solo: [490, 390], Gamme: [1290, 390], Signature: [2390, 590] };

  function lireChoix() {
    try {
      var v = JSON.parse(localStorage.getItem(CLE));
      if (v && Date.now() - v.date < SIX_MOIS) return v.choix;
    } catch (e) {}
    return null;
  }
  function garderChoix(choix) {
    try { localStorage.setItem(CLE, JSON.stringify({ choix: choix, date: Date.now() })); } catch (e) {}
  }

  var choix = lireChoix();
  var actif = false;
  var attente = []; // événements survenus avant la réponse au bandeau

  function envoyer(nom, params, options) {
    if (LOCAL) { console.info("[mesure]", nom, params || {}, options || {}); return; }
    w.fbq("track", nom, params || {}, options || {});
  }

  function demarrer() {
    if (actif) return;
    actif = true;
    if (!LOCAL) {
      /* Code officiel du pixel Meta */
      !function (f, b, e, v, n, t, s) {
        if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
        t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
      }(w, d, "script", "https://connect.facebook.net/en_US/fbevents.js");
      w.fbq("init", PIXEL);
    }
    envoyer("PageView");
    attente.forEach(function (e) { envoyer(e[0], e[1], e[2]); });
    attente = [];
  }

  // Point d'entrée unique pour les événements de la page
  function mesurer(nom, params, options) {
    if (actif) envoyer(nom, params, options);
    else if (choix === null) attente.push([nom, params, options]);
    // choix « non » : rien n'est envoyé ni gardé
  }
  w.lablyMesure = mesurer;

  /* ---------- Bandeau de consentement ---------- */
  var bandeau;
  function fermerBandeau() { if (bandeau) { bandeau.hidden = true; } }
  function decider(c) {
    choix = c;
    garderChoix(c);
    fermerBandeau();
    if (c === "oui") demarrer();
    else {
      attente = [];
      if (actif) {
        // Retrait de l'accord : on efface les cookies du pixel et on recharge la page sans lui
        ["_fbp", "_fbc"].forEach(function (n) {
          d.cookie = n + "=; Max-Age=0; path=/";
          d.cookie = n + "=; Max-Age=0; path=/; domain=." + location.hostname.replace(/^www\./, "");
        });
        location.reload();
      }
    }
  }
  function afficherBandeau() {
    if (!bandeau) {
      bandeau = d.createElement("div");
      bandeau.className = "consentement";
      bandeau.setAttribute("role", "dialog");
      bandeau.setAttribute("aria-label", "Cookies publicitaires de Meta");
      bandeau.innerHTML =
        '<p><strong>Un coup de pouce ?</strong> Si vous acceptez, Meta nous indique quelle publicité vous a amené ici. Ça nous aide à ne montrer nos pubs qu’aux personnes concernées. Rien n’est déposé si vous refusez. <a href="confidentialite.html#cookies">En savoir plus</a></p>' +
        '<div class="consentement-boutons">' +
        '<button type="button" class="consentement-btn" data-choix="non">Refuser</button>' +
        '<button type="button" class="consentement-btn" data-choix="oui">Accepter</button>' +
        "</div>";
      bandeau.addEventListener("click", function (e) {
        var b = e.target.closest("[data-choix]");
        if (b) decider(b.dataset.choix);
      });
      d.body.appendChild(bandeau);
    }
    bandeau.hidden = false;
  }

  // Lien « Cookies » du pied de page : rouvre le bandeau
  d.querySelectorAll("[data-cookies]").forEach(function (lien) {
    lien.addEventListener("click", function (e) { e.preventDefault(); afficherBandeau(); });
  });

  if (choix === "oui") demarrer();
  else if (choix === null) afficherBandeau();

  /* ---------- Événements ---------- */

  // ViewContent : le visiteur arrive aux offres et prix
  var offres = d.getElementById("offres");
  if (offres && "IntersectionObserver" in w) {
    var vu = new IntersectionObserver(function (entrees) {
      if (!entrees[0].isIntersecting) return;
      vu.disconnect();
      mesurer("ViewContent", { content_name: "Offres et prix", content_category: "Packaging" });
    }, { threshold: 0.2 });
    vu.observe(offres);
  }

  // InitiateCheckout : clic sur un bouton « Choisir … » qui mène à Stripe
  function nombreOptions(bouton) {
    var carte = bouton.closest(".offre");
    var sortie = carte && carte.querySelector(".offre-ajout output");
    return sortie ? Number(sortie.textContent) || 0 : 0;
  }
  d.querySelectorAll("a[data-offre]").forEach(function (b) {
    b.addEventListener("click", function (e) {
      if (b.dataset.paiement === undefined) return; // pas encore de lien de paiement
      var offre = b.dataset.offre, p = PRIX[offre];
      if (!p) return;
      var n = nombreOptions(b);
      var valeur = p[0] + n * p[1];
      try { localStorage.setItem("lably-panier", JSON.stringify({ offre: offre, valeur: valeur, date: Date.now() })); } catch (err) {}
      mesurer("InitiateCheckout", { value: valeur, currency: "EUR", content_name: offre, num_items: 1 + n });
      // Laisse 0,2 s au pixel pour partir avant de quitter la page pour Stripe
      if (actif && !LOCAL && !(e.metaKey || e.ctrlKey || e.shiftKey)) {
        e.preventDefault();
        setTimeout(function () { location.href = b.href; }, 200);
      }
    });
  });

  // Contact : ouverture du chat (bulle ou liens « dans le chat »)
  var contactEnvoye = false;
  function contact() { if (!contactEnvoye) { contactEnvoye = true; mesurer("Contact", { content_name: "Chat" }); } }
  d.addEventListener("click", function (e) {
    if (e.target.closest(".chat-bulle, [data-ouvrir-chat]")) contact();
  }, true);

  // Purchase : arrivée sur le brief après un paiement Stripe (une seule fois par paiement)
  var params = new URLSearchParams(location.search);
  var session = params.get("session") || "";
  if (/^cs_/.test(session) && /brief/.test(location.pathname)) {
    var offre = params.get("offre");
    var deja = [];
    try { deja = JSON.parse(localStorage.getItem("lably-achats")) || []; } catch (err) {}
    if (PRIX[offre] && deja.indexOf(session) === -1) {
      var valeur = PRIX[offre][0];
      try {
        var panier = JSON.parse(localStorage.getItem("lably-panier"));
        // Le montant avec options, si le visiteur vient de cliquer sur cette offre depuis ce navigateur
        if (panier && panier.offre === offre && Date.now() - panier.date < 6 * 3600 * 1000) valeur = panier.valeur;
      } catch (err) {}
      deja.push(session);
      try { localStorage.setItem("lably-achats", JSON.stringify(deja.slice(-20))); } catch (err) {}
      // eventID = identifiant du paiement Stripe : évite les doublons si l'achat est aussi envoyé côté serveur plus tard
      mesurer("Purchase", { value: valeur, currency: "EUR", content_name: offre }, { eventID: session });
    }
  }
})(document, window);
