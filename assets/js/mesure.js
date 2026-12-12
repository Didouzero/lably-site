/* Mesure des publicités Meta (pixel « lably.fr », 1148094511268016), avec accord préalable du visiteur.
   - Rien n'est chargé ni envoyé à Meta tant que le visiteur n'a pas cliqué sur « Accepter » dans le bandeau.
   - « Refuser » est aussi simple qu'« Accepter » ; le choix est gardé 6 mois, puis redemandé.
   - Le lien « Cookies » du pied de page rouvre le bandeau pour changer d'avis.
   - Événements envoyés : PageView (chaque page), ViewContent (le visiteur arrive aux offres),
     InitiateCheckout (clic sur « Choisir … », avec le montant), Contact (ouverture du chat), Lead (inscription à la checklist,
     ou email laissé sur la page « Votre commande », content_name « Commande »),
     Purchase (arrivée sur le brief après un paiement Stripe, avec le montant, une seule fois par paiement).
   - En local (localhost), rien ne part chez Meta : les événements sont seulement écrits dans la console.

   Statistiques de visite Umami (sans cookie, sans donnée personnelle, exemptées de consentement par la CNIL
   quand elles servent seulement à mesurer l'audience du site) : elles comptent TOUS les visiteurs, même ceux
   qui refusent le bandeau. Pages vues (avec les utm_* des pubs) + événements : bandeau-affiche, bandeau-accepte,
   bandeau-refuse, offres-vues, choisir-offre, chat-ouvert, paiement-recu, checklist-vue, checklist-inscription, checklist-telechargee,
   commande-vue et commande-email (page « Votre commande », envoyés par commande.js).
   - UMAMI.site vide = rien n'est chargé. Identifiant et adresse du script : tableau de bord Umami → Websites.
   - fbclid, gclid et l'identifiant de paiement Stripe (session) sont retirés des adresses avant envoi.
   - « Ne plus être compté » (page Confidentialité) pose umami.disabled dans le navigateur. */
(function (d, w) {
  var UMAMI = { script: "https://cloud.umami.is/script.js", site: "147fbc98-5e56-4453-ac3b-a18575167cc6", hote: "" };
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

  /* ---------- Statistiques Umami (sans cookie) ---------- */
  var statsAttente = []; // événements survenus avant le chargement du script Umami
  // Pub d'origine (07/12/2026) : le utm_content de l'adresse d'arrivée (ex. « meme-produit »), gardé pour
  // toute la visite dans cet onglet (sessionStorage, effacé à la fermeture), y compris au retour de Stripe
  // sur le brief. Ajouté à chaque événement sous « pub » pour comparer le comportement des visiteurs pub par pub.
  // « aucune » = visiteur arrivé sans pub (direct, Instagram organique, Google…).
  var PUB = (function () {
    var cle = "lably-pub", v = null;
    try { v = new URLSearchParams(location.search).get("utm_content"); } catch (e) {}
    try {
      if (v) sessionStorage.setItem(cle, v);
      else v = sessionStorage.getItem(cle);
    } catch (e) {}
    return v ? String(v).slice(0, 40) : "aucune";
  })();
  function stat(nom, donnees) {
    donnees = donnees || {};
    donnees.pub = PUB;
    if (LOCAL) { console.info("[stats]", nom, donnees || {}); return; }
    if (!UMAMI.site) return;
    if (w.umami && w.umami.track) w.umami.track(nom, donnees);
    else if (statsAttente) statsAttente.push([nom, donnees]);
  }
  w.lablyStat = stat; // pour les autres scripts (page « Votre commande »)
  // Retire des adresses ce qui identifie une personne ou un paiement
  function nettoyer(adresse) {
    if (!adresse) return adresse;
    try {
      var u = new URL(adresse, location.origin);
      ["fbclid", "gclid", "session"].forEach(function (p) { u.searchParams.delete(p); });
      return /^https?:/.test(adresse) ? u.href : u.pathname + u.search + u.hash;
    } catch (e) { return adresse; }
  }
  w.lablyStatsAvantEnvoi = function (type, donnees) {
    if (donnees) { donnees.url = nettoyer(donnees.url); donnees.referrer = nettoyer(donnees.referrer); }
    return donnees;
  };
  if (!LOCAL && UMAMI.site) {
    var s = d.createElement("script");
    s.defer = true;
    s.src = UMAMI.script;
    s.setAttribute("data-website-id", UMAMI.site);
    s.setAttribute("data-domains", "lably.fr,www.lably.fr");
    s.setAttribute("data-before-send", "lablyStatsAvantEnvoi");
    if (UMAMI.hote) s.setAttribute("data-host-url", UMAMI.hote);
    s.onload = function () {
      var liste = statsAttente; statsAttente = null;
      if (w.umami && w.umami.track) liste.forEach(function (e) { w.umami.track(e[0], e[1]); });
    };
    d.head.appendChild(s);
  }
  // Repères de lecture (06/12/2026) : jusqu'où le visiteur descend (25/50/75/100 % de la page)
  // et combien de temps il reste, page visible seulement (15 s, 30 s, 1 min, 3 min). Une fois chacun par page.
  (function () {
    var paliers = [25, 50, 75, 100], vus = {};
    function defilement() {
      var h = d.documentElement.scrollHeight - w.innerHeight;
      var p = h > 0 ? (w.scrollY / h) * 100 : 100;
      paliers.forEach(function (n) {
        if (!vus[n] && p >= n - 1) { vus[n] = true; stat("defile-" + n); }
      });
    }
    w.addEventListener("scroll", defilement, { passive: true });
    var secondes = 0, reperes = { 15: "temps-15s", 30: "temps-30s", 60: "temps-1min", 180: "temps-3min" };
    var minuteur = setInterval(function () {
      if (d.visibilityState !== "visible") return;
      secondes++;
      if (reperes[secondes]) stat(reperes[secondes]);
      if (secondes >= 180) clearInterval(minuteur);
    }, 1000);
  })();

  // Bandes qui défilent au doigt sur mobile (07/12/2026) : jusqu'à quelle carte le visiteur glisse.
  // Envoie « glisse-benefices-2 », « -3 »… une seule fois par carte et par visite. Le carrousel du haut défile
  // tout seul : il n'est pas mesuré. Sur ordi, ces bandes ne défilent pas, donc rien n'est envoyé.
  (function () {
    var bandes = [["benefices", ".bento"], ["realisations", ".realisations-grille.etiquettes"], ["contenants", ".etagere"]];
    bandes.forEach(function (b) {
      var vus = {}; // partagé entre les 3 étagères des contenants (une par onglet)
      d.querySelectorAll(b[1]).forEach(function (bande) {
      var attente;
      bande.addEventListener("scroll", function () {
        clearTimeout(attente);
        attente = setTimeout(function () {
          var cartes = [].filter.call(bande.children, function (c) { return c.offsetWidth > 0; });
          if (cartes.length < 2) return;
          var pas = cartes[1].offsetLeft - cartes[0].offsetLeft;
          var n = Math.round(bande.scrollLeft / pas) + 1;
          if (bande.scrollLeft >= bande.scrollWidth - bande.clientWidth - 4) n = cartes.length;
          for (var i = 2; i <= Math.min(n, cartes.length); i++) {
            if (!vus[i]) { vus[i] = true; stat("glisse-" + b[0] + "-" + i); }
          }
        }, 250);
      }, { passive: true });
      });
    });
    // Onglets des contenants (Compléments, Cosmétiques, Épicerie)
    d.querySelectorAll('.onglets [role="tab"]').forEach(function (o) {
      o.addEventListener("click", function () { stat("contenants-onglet", { onglet: o.textContent.trim() }); });
    });
  })();

  // Lien « Ne plus être compté » (page Confidentialité)
  d.querySelectorAll("[data-ne-pas-compter]").forEach(function (lien) {
    function etat() {
      var exclu = false;
      try { exclu = !!localStorage.getItem("umami.disabled"); } catch (e) {}
      lien.textContent = exclu ? "Vous n’êtes plus compté sur ce navigateur. Être de nouveau compté" : "Ne plus être compté sur ce navigateur";
      return exclu;
    }
    etat();
    lien.addEventListener("click", function (e) {
      e.preventDefault();
      try {
        if (etat()) localStorage.removeItem("umami.disabled");
        else localStorage.setItem("umami.disabled", "1");
      } catch (err) {}
      etat();
    });
  });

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
  function fermerBandeau() { if (bandeau) { bandeau.hidden = true; d.documentElement.classList.remove("consentement-ouvert"); } }
  function decider(c) {
    stat(c === "oui" ? "bandeau-accepte" : "bandeau-refuse");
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
  // Fenêtre centrée (ordi) ou panneau en bas (mobile) sur un voile léger : le visiteur répond avant de
  // continuer. « Refuser » et « Accepter » restent strictement identiques (recommandation CNIL).
  function afficherBandeau() {
    if (!bandeau) {
      bandeau = d.createElement("div");
      bandeau.className = "consentement";
      bandeau.innerHTML =
        '<div class="consentement-carte" role="dialog" aria-modal="true" aria-labelledby="consentement-titre">' +
        '<p class="consentement-titre" id="consentement-titre">Un coup de pouce ?</p>' +
        '<p>Si vous acceptez, Meta nous indique quelle publicité vous a amené ici. Ça nous aide à ne montrer nos pubs qu’aux personnes concernées. Rien n’est déposé si vous refusez. <a href="confidentialite.html#cookies">En savoir plus</a></p>' +
        '<div class="consentement-boutons">' +
        '<button type="button" class="consentement-btn" data-choix="non">Refuser</button>' +
        '<button type="button" class="consentement-btn" data-choix="oui">Accepter</button>' +
        "</div></div>";
      bandeau.addEventListener("click", function (e) {
        var b = e.target.closest("[data-choix]");
        if (b) decider(b.dataset.choix);
      });
      d.body.appendChild(bandeau);
    }
    bandeau.hidden = false;
    d.documentElement.classList.add("consentement-ouvert");
    var premier = bandeau.querySelector(".consentement-btn");
    if (premier) premier.focus({ preventScroll: true });
  }

  // Lien « Cookies » du pied de page : rouvre le bandeau
  d.querySelectorAll("[data-cookies]").forEach(function (lien) {
    lien.addEventListener("click", function (e) { e.preventDefault(); afficherBandeau(); });
  });

  if (choix === "oui") demarrer();
  else if (choix === null) {
    // Petit délai : le visiteur voit d’abord le haut de page (logo, titre) avant la question
    setTimeout(function () { if (choix === null) { afficherBandeau(); stat("bandeau-affiche"); } }, 1200);
  }

  /* ---------- Événements ---------- */

  // ViewContent : le visiteur arrive aux offres et prix, c'est-à-dire quand le haut de la section passe
  // le milieu de l'écran (09/12/2026). Avant : 20 % de la section visible d'un coup, impossible sur un
  // téléphone standard depuis que la section fait ~3 800 px de haut (checklist comprise).
  var offres = d.getElementById("offres");
  if (offres && "IntersectionObserver" in w) {
    var vu = new IntersectionObserver(function (entrees) {
      if (!entrees[0].isIntersecting) return;
      vu.disconnect();
      stat("offres-vues");
      mesurer("ViewContent", { content_name: "Offres et prix", content_category: "Packaging" });
    }, { rootMargin: "0px 0px -50% 0px", threshold: 0 });
    vu.observe(offres);
  }

  // InitiateCheckout : clic sur un bouton « Choisir … » (qui mène à la page « Votre commande », puis à Stripe)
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
      stat("choisir-offre", { offre: offre, montant: valeur });
      mesurer("InitiateCheckout", { value: valeur, currency: "EUR", content_name: offre, num_items: 1 + n });
      // Laisse 0,2 s au pixel pour partir avant de quitter la page
      if (actif && !LOCAL && !(e.metaKey || e.ctrlKey || e.shiftKey)) {
        e.preventDefault();
        setTimeout(function () { location.href = b.href; }, 200);
      }
    });
  });

  // Aimant à emails (08/12/2026) : bloc de la checklist vu, inscription (Lead), téléchargement du PDF
  var checklist = d.getElementById("checklist");
  if (checklist && "IntersectionObserver" in w) {
    var vueChecklist = new IntersectionObserver(function (entrees) {
      if (!entrees[0].isIntersecting) return;
      vueChecklist.disconnect();
      stat("checklist-vue");
    }, { threshold: 0.5 });
    vueChecklist.observe(checklist);
  }
  d.addEventListener("lably:inscription", function (e) {
    var source = (e.detail && e.detail.source) || "liste";
    stat(source + "-inscription");
    mesurer("Lead", { content_name: source === "checklist" ? "Checklist étiquette" : "Liste" });
  });
  d.addEventListener("click", function (e) {
    if (e.target.closest("[data-telecharger]")) stat("checklist-telechargee");
  }, true);

  // Contact : ouverture du chat (bulle ou liens « dans le chat »)
  var contactEnvoye = false;
  function contact() { if (!contactEnvoye) { contactEnvoye = true; stat("chat-ouvert"); mesurer("Contact", { content_name: "Chat" }); } }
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
      stat("paiement-recu", { offre: offre, montant: valeur });
      // eventID = identifiant du paiement Stripe : évite les doublons si l'achat est aussi envoyé côté serveur plus tard
      mesurer("Purchase", { value: valeur, currency: "EUR", content_name: offre }, { eventID: session });
    }
  }
})(document, window);
