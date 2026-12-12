/* Page « Votre commande » (12/12/2026) : entre le clic sur « Choisir » et le paiement Stripe.
   Adresse : commande.html?offre=Solo|Gamme|Signature&options=0…3
   1. Affiche l'offre, ses options (modifiables) et le total.
   2. Le visiteur laisse son email → liste Brevo « Commandes commencées lably.fr » (#8, sans email automatique) :
      s'il ne paie pas, Yanis peut le relancer personnellement.
   3. Départ vers le lien de paiement Stripe de l'offre, email déjà rempli (paramètre prefilled_email).
   Mesure : « commande-vue » et « commande-email » (Umami), Lead « Commande » (Meta, avec accord). */
(() => {
  const OFFRES = {
    Solo: {
      pour: "Vous avez un produit à lancer ou à refaire.",
      prix: 490, option: 390, max: 1,
      optionNom: (n) => "Boîte assortie", optionPrix: "+ 390 €",
    },
    Gamme: {
      pour: "Vous avez 3 produits, ou 1 produit en 3 tailles.",
      prix: 1290, option: 390, max: 3,
      optionNom: () => "Boîtes assorties", optionPrix: "+ 390 € l'une",
    },
    Signature: {
      pour: "Une gamme prête pour la boutique et les pubs.",
      prix: 2390, option: 590, max: 3,
      optionNom: () => "Produits en plus", optionPrix: "+ 590 € l'un, avec sa boîte",
    },
  };

  /* Liens de paiement Stripe (déplacés de benefices.js le 12/12/2026).
     « test » ne sert qu'en local (localhost) ; « enLigne » : liens réels, options déjà dans le panier (« Offre+n »).
     Un lien absent reprend le lien de base de l'offre. */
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
  // Formulaire Brevo « Commande lably.fr (avant Stripe) » → liste #8, sans email de confirmation
  const BREVO =
    "https://120165d5.sibforms.com/serve/MUIFAAr9D-sq8paTNTCISya5XhU9exe0P2TmC9VNfpfxCRSbMHk4j0o0E3TcEP9eCmp4i9ETwQe_aGSRwd7sZzwsaIXhvf5FzIhPhs7IweaE23KKu3wOkA33iXv1p0aXGuBsUiIx1_dg6CpNudkF_TCHty0fvxw1WYYjGCnQvFh8xEIOqZ1cCEkIn-37tvteKbv4H1aQMeQafLRz5g==";

  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const liens = local ? PAIEMENT.test : PAIEMENT.enLigne;
  const lien = (offre, n) => (n && liens[`${offre}+${n}`]) || liens[offre];
  const euros = (x) => x.toLocaleString("fr-FR").replace(/\s/g, " ");
  const stat = (nom, d) => window.lablyStat && window.lablyStat(nom, d);
  const meta = (nom, d) => window.lablyMesure && window.lablyMesure(nom, d);

  const p = new URLSearchParams(location.search);
  const offre = OFFRES[p.get("offre")] ? p.get("offre") : "Solo";
  const O = OFFRES[offre];
  let n = Math.min(O.max, Math.max(0, parseInt(p.get("options"), 10) || 0));

  const $ = (s) => document.querySelector(s);
  const pluriel = (k, un, plusieurs) => (k > 1 ? plusieurs : un);

  // Ce que comprend l'offre, avec les options choisies
  function compris() {
    const l = [];
    if (offre === "Solo") {
      l.push("<strong>1</strong> étiquette face + dos");
      if (n) l.push("<strong>1</strong> boîte assortie");
      l.push("<strong>3</strong> photos produit");
    } else if (offre === "Gamme") {
      l.push("<strong>3</strong> étiquettes face + dos");
      if (n) l.push(`<strong>${n}</strong> ${pluriel(n, "boîte assortie", "boîtes assorties")}`);
      l.push("<strong>6</strong> photos produit");
    } else {
      l.push(`<strong>${3 + n}</strong> étiquettes face + dos`);
      l.push(`<strong>${3 + n}</strong> boîtes assorties`);
      l.push("<strong>6</strong> photos produit");
      l.push("<strong>4</strong> photos d'ambiance");
    }
    l.push("Rendu 3D", "Fichiers pour l'imprimeur", "2 séries de corrections", "Guide d'impression");
    if (offre === "Signature") l.push("Discussion prioritaire avec Camille");
    return l.map((t) => `<li>${t}</li>`).join("");
  }

  const total = () => O.prix + n * O.option;
  const bloc = $("[data-option]");
  const sortie = bloc.querySelector("output");
  const moins = bloc.querySelector(".ajout-moins");
  const plus = bloc.querySelector(".ajout-plus");

  function maj() {
    $("[data-nom]").textContent = offre;
    $("[data-pour]").textContent = O.pour;
    $("[data-total]").textContent = euros(total());
    $("[data-compris]").innerHTML = compris();
    sortie.textContent = n;
    moins.disabled = n === 0;
    plus.disabled = n === O.max;
    bloc.classList.toggle("actif", n > 0);
    $("[data-conseil]").hidden = !(offre === "Gamme" && n === O.max);
    // Pour le montant du Purchase sur le brief (mesure.js), comme au clic sur « Choisir »
    try { localStorage.setItem("lably-panier", JSON.stringify({ offre, valeur: total(), date: Date.now() })); } catch (e) {}
    // L'adresse garde le choix (retour arrière, rechargement)
    const u = new URL(location.href);
    u.searchParams.set("offre", offre);
    if (n) u.searchParams.set("options", n); else u.searchParams.delete("options");
    history.replaceState(null, "", u.pathname + u.search);
  }

  $("[data-option-nom]").textContent = O.optionNom(n);
  $("[data-option-prix]").textContent = O.optionPrix;
  bloc.querySelector("[data-option-groupe]").setAttribute("aria-label", O.optionNom(n));
  moins.setAttribute("aria-label", offre === "Signature" ? "Retirer un produit" : "Retirer une boîte");
  plus.setAttribute("aria-label", offre === "Signature" ? "Ajouter un produit" : "Ajouter une boîte");
  bloc.hidden = false;
  moins.addEventListener("click", () => { if (n > 0) { n--; maj(); } });
  plus.addEventListener("click", () => { if (n < O.max) { n++; maj(); } });
  document.title = `Votre commande ${offre} — Lably`;
  maj();
  stat("commande-vue", { offre, montant: total() });

  // L'email, puis Stripe
  const form = $(".commande-form");
  const champ = form.querySelector('input[type="email"]');
  const bouton = form.querySelector("button[type=submit]");
  const texte = bouton.querySelector(".btn-texte");
  const message = form.querySelector(".message");
  let parti = false;

  champ.addEventListener("input", () => { champ.removeAttribute("aria-invalid"); message.className = "message"; });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (parti) return;
    if (form.site_web && form.site_web.value) return; // robot
    const email = champ.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      champ.setAttribute("aria-invalid", "true");
      message.textContent = "Cet email n'a pas l'air valide. Pouvez-vous vérifier ?";
      message.className = "message erreur";
      champ.focus();
      return;
    }
    parti = true;
    bouton.disabled = true;
    texte.textContent = "Ouverture du paiement…";
    stat("commande-email", { offre, montant: total() });
    meta("Lead", { content_name: "Commande", value: total(), currency: "EUR" });

    // Envoi à Brevo : on n'attend pas plus de 1,5 s (le paiement passe avant tout)
    if (!local) {
      const d = new FormData();
      d.append("EMAIL", email);
      d.append("email_address_check", "");
      d.append("locale", "fr");
      d.append("html_type", "simple");
      await Promise.race([
        fetch(BREVO, { method: "POST", body: d, mode: "no-cors", keepalive: true }).catch(() => {}),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
    } else {
      console.info("[commande] email envoyé à Brevo (simulation en local) :", email);
    }
    const url = new URL(lien(offre, n));
    url.searchParams.set("prefilled_email", email);
    location.href = url.href;
  });

  // Retour depuis Stripe (bouton « Précédent ») : on réactive le bouton
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) { parti = false; bouton.disabled = false; texte.textContent = "Continuer vers le paiement"; }
  });
})();
