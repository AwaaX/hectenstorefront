import { defineRouting } from "next-intl/routing"
import { createNavigation } from "next-intl/navigation"

export const locales = [
  "es-es", // Spanish (Spain)
  "de-de", // German (Germany)
  "it-it", // Italian (Italy)
  "nl-nl", // Dutch (Netherlands)
  "sv-se", // Swedish (Sweden)
  "en-us", // English (United States)
  "fr-fr", // French (France)
  "pt-pt", // Portuguese (Portugal)
] as const

export const defaultLocale = "fr-fr"

export const pathnames = {
  // Home & Core Pages
  "/": "/",

  // Checkout & Order Management
  "/checkout": "/checkout",
  "/checkout/payment-return": "/checkout/payment-return",
  "/order/[id]/confirmed": "/order/[id]/confirmed",
  "/order/[id]/transfer/[token]": "/order/[id]/transfer/[token]",
  "/order/[id]/transfer/[token]/accept": "/order/[id]/transfer/[token]/accept",
  "/order/[id]/transfer/[token]/decline":
    "/order/[id]/transfer/[token]/decline",
  "/track-my-order": {
    "es-es": "/rastrear-mi-pedido",
    "de-de": "/meine-bestellung-verfolgen",
    "it-it": "/traccia-il-mio-ordine",
    "nl-nl": "/mijn-bestelling-volgen",
    "sv-se": "/spara-min-bestallning",
    "en-us": "/track-my-order",
    "fr-fr": "/suivre-ma-commande",
    "pt-pt": "/seguir-a-minha-encomenda",
  },

  // Shopping
  "/cart": {
    "es-es": "/carrito",
    "de-de": "/wagen",
    "it-it": "/carrello",
    "nl-nl": "/winkelwagen",
    "sv-se": "/varukorg",
    "en-us": "/cart",
    "fr-fr": "/panier",
    "pt-pt": "/carrinho",
  },
  "/search": {
    "es-es": "/buscar",
    "de-de": "/suche",
    "it-it": "/ricerca",
    "nl-nl": "/zoeken",
    "sv-se": "/sok",
    "en-us": "/search",
    "fr-fr": "/recherche",
    "pt-pt": "/pesquisa",
  },
  "/results/[query]": {
    "es-es": "/resultados/[query]",
    "de-de": "/ergebnisse/[query]",
    "it-it": "/risultati/[query]",
    "nl-nl": "/resultaten/[query]",
    "sv-se": "/resultat/[query]",
    "en-us": "/results/[query]",
    "fr-fr": "/resultats/[query]",
    "pt-pt": "/resultados/[query]",
  },
  "/products/[handle]": {
    "es-es": "/productos/[handle]",
    "de-de": "/produkte/[handle]",
    "it-it": "/prodotti/[handle]",
    "nl-nl": "/producten/[handle]",
    "sv-se": "/produkter/[handle]",
    "en-us": "/products/[handle]",
    "fr-fr": "/produits/[handle]",
    "pt-pt": "/produtos/[handle]",
  },

  // All products listing
  "/products": {
    "es-es": "/productos",
    "de-de": "/produkte",
    "it-it": "/prodotti",
    "nl-nl": "/producten",
    "sv-se": "/produkter",
    "fr-fr": "/produits",
    "pt-pt": "/produtos",
    "en-us": "/products",
  },
  // Category pages with dynamic hierarchy


  // Account & User Pages
  "/account": {
    "es-es": "/cuenta",
    "de-de": "/konto",
    "it-it": "/account",
    "nl-nl": "/account",
    "sv-se": "/konto",
    "en-us": "/account",
    "fr-fr": "/compte",
    "pt-pt": "/conta",
  },
  "/account/profile": {
    "es-es": "/cuenta/perfil",
    "de-de": "/konto/profil",
    "it-it": "/account/profilo",
    "nl-nl": "/account/profiel",
    "sv-se": "/konto/profil",
    "en-us": "/account/profile",
    "fr-fr": "/compte/profil",
    "pt-pt": "/conta/perfil",
  },
  "/account/addresses": {
    "es-es": "/cuenta/direcciones",
    "de-de": "/konto/adressen",
    "it-it": "/account/indirizzi",
    "nl-nl": "/account/adressen",
    "sv-se": "/konto/adresser",
    "en-us": "/account/addresses",
    "fr-fr": "/compte/adresses",
    "pt-pt": "/conta/moradas",
  },
  "/account/orders": {
    "es-es": "/cuenta/pedidos",
    "de-de": "/konto/bestellungen",
    "it-it": "/account/ordini",
    "nl-nl": "/account/bestellingen",
    "sv-se": "/konto/bestallningar",
    "en-us": "/account/orders",
    "fr-fr": "/compte/commandes",
    "pt-pt": "/conta/encomendas",
  },
  "/account/orders/details/[id]": {
    "es-es": "/cuenta/pedidos/detalles/[id]",
    "de-de": "/konto/bestellungen/details/[id]",
    "it-it": "/account/ordini/dettagli/[id]",
    "nl-nl": "/account/bestellingen/details/[id]",
    "sv-se": "/konto/bestallningar/detaljer/[id]",
    "en-us": "/account/orders/details/[id]",
    "fr-fr": "/compte/commandes/details/[id]",
    "pt-pt": "/conta/encomendas/detalhes/[id]",
  },
  "/account/wishlist": {
    "es-es": "/cuenta/lista-de-deseos",
    "de-de": "/konto/wunschliste",
    "it-it": "/account/lista-dei-desideri",
    "nl-nl": "/account/wensenlijst",
    "sv-se": "/konto/onskelista",
    "en-us": "/account/wishlist",
    "fr-fr": "/compte/liste-de-souhaits",
    "pt-pt": "/conta/lista-de-desejos",
  },
  "/wishlist/[token]": {
    "es-es": "/lista-de-deseos/[token]",
    "de-de": "/wunschliste/[token]",
    "it-it": "/lista-dei-desideri/[token]",
    "nl-nl": "/wensenlijst/[token]",
    "sv-se": "/onskelista/[token]",
    "en-us": "/wishlist/[token]",
    "fr-fr": "/liste-de-souhaits/[token]",
    "pt-pt": "/lista-de-desejos/[token]",
  },

  // Static Pages
  "/customer-service": {
    "es-es": "/servicio-al-cliente",
    "de-de": "/kundenservice",
    "it-it": "/servizio-clienti",
    "nl-nl": "/klantenservice",
    "sv-se": "/kundtjanst",
    "en-us": "/customer-service",
    "fr-fr": "/service-client",
    "pt-pt": "/apoio-ao-cliente",
  },
  "/privacy-policy": {
    "es-es": "/politica-de-privacidad",
    "de-de": "/datenschutzrichtlinie",
    "it-it": "/politica-sulla-privacy",
    "nl-nl": "/privacybeleid",
    "sv-se": "/integritetspolicy",
    "en-us": "/privacy-policy",
    "fr-fr": "/politique-confidentialite",
    "pt-pt": "/politica-de-privacidade",
  },
  "/legal-notice": {
    "es-es": "/menciones-legales",
    "de-de": "/rechtliche-hinweise",
    "it-it": "/avviso-legale",
    "nl-nl": "/legale-informatie",
    "sv-se": "/juridisk-information",
    "en-us": "/legal-notice",
    "fr-fr": "/mentions-legales",
    "pt-pt": "/informacao-legal",
  },
  "/general-terms-of-sale": {
    "es-es": "/condiciones-generales-de-venta",
    "de-de": "/allgemeine-verkaufsbedingungen",
    "it-it": "/termini-condizioni-vendita",
    "nl-nl": "/algemene-verkoopvoorwaarden",
    "sv-se": "/villkor-anvisningar-forsaljning",
    "en-us": "/general-terms-of-sale",
    "fr-fr": "/conditions-generales-vente",
    "pt-pt": "/termos-condicoes-de-venda",
  },
  "/terms-of-delivery": {
    "es-es": "/condiciones-de-entrega",
    "de-de": "/lieferbedingungen",
    "it-it": "/condizioni-di-consegna",
    "nl-nl": "/leveringsvoorwaarden",
    "sv-se": "/leveransvillkor",
    "en-us": "/terms-of-delivery",
    "fr-fr": "/conditions-livraison",
    "pt-pt": "/condicoes-de-entrega",
  },
  "/return-and-refund": {
    "es-es": "/devolucion-y-reembolso",
    "de-de": "/ruckgabe-und-erstattung",
    "it-it": "/restituzione-e-rimborso",
    "nl-nl": "/retourneren-en-terugbetalen",
    "sv-se": "/retur-och-aterbetalning",
    "en-us": "/return-and-refund",
    "fr-fr": "/retour-remboursement",
    "pt-pt": "/devolucao-e-reembolso",
  },
  "/measurement-guide": {
    "es-es": "/guia-tallas",
    "de-de": "/groessentabelle",
    "it-it": "/guida-taglie",
    "nl-nl": "/maattabel",
    "sv-se": "/storleksgard",
    "en-us": "/measurement-guide",
    "fr-fr": "/guide-tailles",
    "pt-pt": "/guia-de-tamanhos",
  },
  "/humanitarian-project": {
    "es-es": "/proyecto-humanitario",
    "de-de": "/humanitaeres-projekt",
    "it-it": "/progetto-umanitario",
    "nl-nl": "/humanitair-project",
    "sv-se": "/humanitaert-projekt",
    "en-us": "/humanitarian-project",
    "fr-fr": "/projet-humanitaire",
    "pt-pt": "/projeto-humanitario",
  },
    "/[...category]": {
    "es-es": "/[...category]",
    "de-de": "/[...category]",
    "it-it": "/[...category]",
    "nl-nl": "/[...category]",
    "sv-se": "/[...category]",
    "en-us": "/[...category]",
    "fr-fr": "/[...category]",
    "pt-pt": "/[...category]",
  }
}

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: [...locales],

  // Used when no locale matches
  defaultLocale,

  // The `pathnames` object holds pairs of internal and
  // external paths. Based on the locale, the external
  // paths are rewritten to the shared, internal ones.
  pathnames,
})

// Lightweight wrappers around Next.js' navigation APIs
// that will consider the routing configuration
export const {
  Link,
  redirect,
  usePathname,
  useRouter,
  permanentRedirect,
  getPathname,
} = createNavigation(routing)
