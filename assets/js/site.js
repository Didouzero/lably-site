// Lably — comportements communs (menu mobile, en-tête, apparitions, formulaire)
(function () {
  const entete = document.querySelector(".entete");

  // En-tête : liseré dès qu'on défile
  if (entete) {
    const maj = () => entete.classList.toggle("defile", window.scrollY > 8);
    maj();
    window.addEventListener("scroll", maj, { passive: true });

    // Menu mobile
    const bouton = entete.querySelector(".menu-btn");
    if (bouton) {
      bouton.addEventListener("click", () => {
        const ouvert = document.body.classList.toggle("menu-ouvert");
        bouton.setAttribute("aria-expanded", ouvert);
      });
      entete.querySelectorAll(".nav a").forEach((a) =>
        a.addEventListener("click", () => {
          document.body.classList.remove("menu-ouvert");
          bouton.setAttribute("aria-expanded", "false");
        })
      );
    }
  }

  // Apparitions au défilement
  const elements = document.querySelectorAll(".revele");
  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver(
      (entrees) =>
        entrees.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("visible");
            obs.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    elements.forEach((el) => obs.observe(el));
  } else {
    elements.forEach((el) => el.classList.add("visible"));
  }

  // Formulaire email → Brevo (liste « Liste d'attente lably.fr »)
  const FORM_ENDPOINT =
    "https://120165d5.sibforms.com/serve/MUIFAF7rs8nZZWLS1-VGyB2F4QbgDdfh9o1w4uMNZDNhEiRXirY3pfo6xv5_2xceo4n3uAFA11XMxEwq49hBn0S3TxjAvWrx6YL3L4fz5rvwgIXoXoSgwVnxVGGXojYYnT8_zmGIVpbiwEdBuSPZZyMcvqnpSsY0JopGlI1mgRHMwJqpg9RZ-c8B-uZU8Wrqby7iE4jwy6XWo5lltw==";

  document.querySelectorAll("form[data-brevo]").forEach((form) => {
    const input = form.querySelector('input[type="email"]');
    const bouton = form.querySelector("button");
    const message = form.querySelector(".message");
    const libelle = bouton.textContent;

    const afficher = (texte, type) => {
      message.textContent = texte;
      message.className = "message " + type;
    };

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (form.site_web && form.site_web.value) return; // robot

      const email = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        afficher("Cet email n'a pas l'air valide. Pouvez-vous vérifier ?", "erreur");
        input.focus();
        return;
      }
      bouton.disabled = true;
      bouton.textContent = "Envoi…";
      try {
        const d = new FormData();
        d.append("EMAIL", email);
        d.append("email_address_check", "");
        d.append("locale", "fr");
        d.append("html_type", "simple");
        await fetch(FORM_ENDPOINT, { method: "POST", body: d, mode: "no-cors" });
        form.classList.add("envoye");
        // Formulaire avec un message de réussite à lui (checklist) : on l'affiche ; sinon le message général
        const succes = form.querySelector(".succes");
        if (succes) succes.hidden = false;
        else afficher("C'est noté ✓ On vous écrit très vite.", "ok");
        // Prévient mesure.js (Lead pour Meta, « checklist-inscription » pour Umami)
        form.dispatchEvent(new CustomEvent("lably:inscription", { bubbles: true, detail: { source: form.dataset.source || "liste" } }));
      } catch (err) {
        afficher("Oups, ça n'est pas passé. Réessayez dans un instant.", "erreur");
        bouton.disabled = false;
        bouton.textContent = libelle;
      }
    });
  });
})();

/* Carrousel : on duplique la liste pour une boucle sans couture. */
(function () {
  var rail = document.querySelector(".carrousel-rail");
  if (!rail) return;
  var liste = rail.querySelector(".carrousel-liste");
  var copie = liste.cloneNode(true);
  copie.setAttribute("aria-hidden", "true");
  copie.querySelectorAll("img").forEach(function (i) { i.alt = ""; });
  rail.appendChild(copie);
  rail.style.setProperty("--duree", (liste.children.length * 7) + "s");
})();

/* Chat Brevo Conversations (gratuit), en bas à droite sur toutes les pages : le canal de contact principal.
   Coller l'identifiant du chat (Brevo → Conversations → Paramètres → Widget, valeur de BrevoConversationsID) entre les guillemets.
   - La bulle encre et corail du site reste le bouton du chat (option customWidgetButton : pas de bouton Brevo en plus).
   - Le script Brevo n'est chargé que quand le visiteur va s'en servir (survol, toucher ou clic sur la bulle ou un lien
     « dans le chat ») : aucun cookie ni requête vers Brevo chez les autres, et une page plus légère.
   - Tant que l'identifiant est vide, la bulle et les liens ouvrent un email à bonjour@lably.fr. */
(function (d, w, c) {
  var ID = "6b081efc60b39d8791066e3b"; // Brevo → Conversations → Paramètres → Widget de chat (installation manuelle)
  var MAIL = "mailto:bonjour@lably.fr?subject=Mon%20projet%20de%20packaging";
  var ICONE = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" fill="currentColor"/></svg>';

  var bulle;
  if (ID) {
    bulle = d.createElement("button");
    bulle.type = "button";
  } else {
    bulle = d.createElement("a");
    bulle.href = MAIL;
  }
  bulle.className = "chat-bulle";
  bulle.setAttribute("aria-label", "Discuter avec l'équipe Lably");
  bulle.innerHTML = ICONE;
  d.body.appendChild(bulle);
  // Mobile : la bulle se retire quand on descend, revient quand on remonte ou après 1,2 s sans défiler
  (function () {
    var dernier = window.scrollY, minuterie;
    window.addEventListener("scroll", function () {
      if (window.innerWidth > 560) return;
      var y = window.scrollY;
      if (y > dernier + 4 && y > 200) bulle.classList.add("cachee");
      else if (y < dernier - 4) bulle.classList.remove("cachee");
      dernier = y;
      clearTimeout(minuterie);
      minuterie = setTimeout(function () { bulle.classList.remove("cachee"); }, 1200);
    }, { passive: true });
  })();
  if (!ID) return; // sans identifiant : la bulle et les liens « dans le chat » restent des liens email

  // Chargement anticipé (10/12/2026) : le script Brevo part dès que le visiteur s'apprête à ouvrir le chat
  // (souris sur la bulle, doigt posé dessus, focus clavier), pas avant. La fenêtre est prête plus vite au clic,
  // et rien n'est chargé chez les visiteurs qui ne s'en approchent pas.
  var charge = false;
  function charger() {
    if (charge) return;
    charge = true;
    w.BrevoConversationsID = ID;
    w.BrevoConversationsSetup = {
      customWidgetButton: ".chat-bulle", // notre bulle sert de bouton, Brevo n'ajoute pas le sien
      language: "fr",
      zIndex: 70,
      // En-tête corail (couleur des boutons d'achat), texte blanc ; bulles : visiteur encre, Yanis pierre
      colors: { buttonText: "#FFFFFF", buttonBg: "#D1432A", visitorBubbleBg: "#111111", agentBubbleBg: "#E9E6E0" }
    };
    w[c] = w[c] || function () { (w[c].q = w[c].q || []).push(arguments); };
    var s = d.createElement("script");
    s.async = true;
    s.src = "https://conversations-widget.brevo.com/brevo-conversations.js";
    d.head.appendChild(s);
  }

  // Pendant que la fenêtre arrive, la bulle montre qu'elle a bien été touchée (anneau qui tourne)
  function attendreFenetre() {
    bulle.classList.add("ouverture");
    var debut = Date.now();
    (function verifier() {
      var f = d.getElementById("brevo-conversations");
      if ((f && f.classList.contains("brevo-conversations--expanded")) || Date.now() - debut > 6000) {
        bulle.classList.remove("ouverture");
        return;
      }
      setTimeout(verifier, 80);
    })();
  }

  function ouvrir() {
    charger();
    attendreFenetre();
    w[c]("openChat", true); // mis en file d'attente par Brevo tant que son script n'est pas prêt
  }

  ["pointerenter", "touchstart", "focus"].forEach(function (ev) {
    bulle.addEventListener(ev, charger, { once: true, passive: true });
  });
  // Premier clic sur la bulle : on charge le chat et on l'ouvre ; ensuite, Brevo gère la bulle lui-même
  bulle.addEventListener("click", ouvrir, { once: true });
  // Liens « Ouvrir le chat » / « dans le chat » : ouvrent le chat au lieu de l'email
  d.querySelectorAll("[data-ouvrir-chat]").forEach(function (lien) {
    ["pointerenter", "touchstart", "focus"].forEach(function (ev) {
      lien.addEventListener(ev, charger, { once: true, passive: true });
    });
    lien.addEventListener("click", function (e) { e.preventDefault(); ouvrir(); });
  });
})(document, window, "BrevoConversations");

/* Logo : au survol (ou au focus clavier), l'étiquette se balance une fois, jusqu'au bout.
   On ne relance pas tant que le balancement en cours n'est pas fini : pas d'à-coups si la souris va et vient. */
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll(".logo").forEach(function (logo) {
    var lancer = function () { logo.classList.add("balance"); };
    logo.addEventListener("mouseenter", lancer);
    logo.addEventListener("focus", function () { if (logo.matches(":focus-visible")) lancer(); });
    logo.addEventListener("animationend", function (e) {
      if (e.animationName === "logo-balance") logo.classList.remove("balance");
    });
  });
  // Logo du pied de page : même balancement, au survol de la souris ou au toucher
  document.querySelectorAll(".logo-pied").forEach(function (logo) {
    var lancer = function () { logo.classList.add("balance"); };
    logo.addEventListener("mouseenter", lancer);
    logo.addEventListener("click", lancer);
    logo.addEventListener("animationend", function (e) {
      if (e.animationName === "logo-balance") logo.classList.remove("balance");
    });
  });
})();
