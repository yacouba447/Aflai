import type { SiteData } from "./types";

/**
 * Contenu du site « Grande Mosquée de Sankoré » (Tombouctou).
 * Textes courts ≤ 80 mots. Corpus photographique restreint (dossier
 * Toumbouctou, angles limités) : plusieurs détails restent à recouper.
 * `needsVerification: true` = chiffre ou détail à recouper (UNESCO n° 119 /
 * CNPM / ICOMOS) avant le dépôt.
 */
export const tombouctou: SiteData = {
  id: "tombouctou",
  name: { fr: "Grande Mosquée de Sankoré", en: "Great Mosque of Sankoré" },
  lat: 16.8097,
  lon: -3.0069,
  tzOffset: 0,
  qiblaAzimuth: 83,
  pois: [
    {
      id: "minaret",
      anchor: [17, 10, -33],
      kinds: ["fact"],
      title: {
        fr: "Le minaret pyramidal",
        en: "The pyramidal minaret",
      },
      short: {
        fr: "Une pyramide de banco s'élève droit du mur de la qibla : cinq niveaux décroissants, un couronnement de dômes pointus et un piton mince au sommet. Des faisceaux de bois (torons) la brodent de rangs serrés, en quinconce. C'est l'emblème de Sankoré — une silhouette unique au Sahel, plus massive et trapue que les tours effilées de Djenné.",
        en: "A pyramid of banco rises straight from the qibla wall: five tapering tiers, a crowning cluster of pointed domes and a thin spike on top. Rows of wooden bundles (torons) ornate it in dense staggered courses. It is the emblem of Sankoré — unique in the Sahel, far stockier than the slim towers of Djenné.",
      },
      source: {
        fr: "UNESCO, Tombouctou (fiche 119) ; observation photographique du corpus.",
        en: "UNESCO, Timbuktu (ref. 119); photographic observation.",
      },
      image: "assets/tombouctou/minaret-est.jpg",
    },
    {
      id: "universite",
      anchor: [2, 5, 5],
      kinds: ["fact", "tradition"],
      title: {
        fr: "Une université de terre et d'encres",
        en: "A university of earth and ink",
      },
      short: {
        fr: "Au XVe siècle, Sankoré devient la madrasa d'une université réputée : droit malikite, théologie, astronomie, médecine. Des cercles d'étudiants se forment autour de maîtres attitrés, diplômes en main. La tradition lui donne pour protectrice une femme riche, Sankoré, et pour éclat celui d'Ahmed Baba. Les chiffres exacts — milliers d'élèves, dizaines de milliers de manuscrits — restent débattus.",
        en: "In the 15th century Sankoré became the madrasa of a renowned university: Maliki law, theology, astronomy, medicine. Student circles clustered around appointed masters, diplomas in hand. Tradition credits a wealthy woman, Sankoré, as its patron, and Ahmed Baba as its glory. Exact figures — thousands of students, tens of thousands of manuscripts — remain debated.",
      },
      long: {
        fr: "La tradition orale rattache la fondation au règne de Kanga Moussa (Mansa Musa), puis à la prospérité de Tombouctou sous les Askia. La consacrer comme « université » au sens moderne est une lecture du XXe siècle ; les historiens préfèrent « consortium de savants ». Les deux s'accordent : ici, l'érudition était saharienne, transsaharienne et vivante.",
        en: "Oral tradition ties its founding to Kanga Moussa's (Mansa Musa) reign, then to Timbuktu's prosperity under the Askias. Calling it a 'university' in the modern sense is a 20th-century reading; historians prefer 'consortium of scholars'. Both agree: the learning here was Saharan, trans-Saharan, and alive.",
      },
      source: {
        fr: "UNESCO, Tombouctou (119) ; littérature historique — chiffres à recouper (IHERI-AB, Ahmed Baba Institute).",
        en: "UNESCO, Timbuktu (119); historical literature — figures to be verified (IHERI-AB, Ahmed Baba Institute).",
      },
      needsVerification: true,
      image: "assets/tombouctou/cour-mahdar.jpg",
    },
    {
      id: "murs",
      anchor: [-30, 3.5, -12],
      kinds: ["fact"],
      title: {
        fr: "Les murs à pains de sucre",
        en: "The 'sugarloaf' walls",
      },
      short: {
        fr: "Tous les murs de Sankoré portent, en haut, des bosses rondes et régulières : ce sont les sommets de contreforts alignés le long de l'enceinte, moitié structure — ils raidissent le mur de banco — moitié décor. Des poutres de palmier percent les faces pour l'échafaudage annuel. La porte cloutée des photos garde l'entrée de la cour.",
        en: "Every wall of Sankoré bears round, regular bosses along its top: the crowns of buttresses marched along the enclosure, half structure — they stiffen the banco walls — half ornament. Palm beams pierce the faces for the annual scaffolding. The studded door of the photos guards the courtyard gate.",
      },
      source: {
        fr: "Observation photographique du corpus (vues de rue) ; UNESCO, fiche 119.",
        en: "Photographic observation (street views); UNESCO, ref. 119.",
      },
      image: "assets/tombouctou/rue-nord.jpg",
    },
    {
      id: "qibla",
      anchor: [18, 5, 27.4],
      kinds: ["fact"],
      title: {
        fr: "La qibla de Sankoré",
        en: "The Sankoré qibla",
      },
      short: {
        fr: "Comme à Djenné, la prière s'adresse à l'est-nord-est : le mur de la qibla, épaulé par le minaret et une rangée de contreforts, ferme la salle au soleil levant. La direction exacte — calculée ici vers ~83° — varie d'une mosquée à l'autre dans la ville ; chaque édifice a son propre axe, héritage des chantiers successifs.",
        en: "As in Djenné, prayer faces east-northeast: the qibla wall, shouldered by the minaret and a line of buttresses, closes the hall toward the rising sun. The exact bearing — computed here at ~83° — differs from mosque to mosque in town; each building has its own axis, an inheritance from successive rebuilding campaigns.",
      },
      source: {
        fr: "Calcul de l'azimut de La Mecque depuis Tombouctou (~83°) ; à confirmer sur relevés.",
        en: "Computed bearing of Mecca from Timbuktu (~83°); to confirm against surveys.",
      },
      needsVerification: true,
      image: "assets/tombouctou/mur-rue.jpg",
    },
    {
      id: "crepissage",
      anchor: [-5, 2.5, 2],
      kinds: ["fact"],
      title: {
        fr: "Plâtre, pluie et communautés",
        en: "Plaster, rain and communities",
      },
      short: {
        fr: "Avant la saison des pluies, familles et compagnies de maçons remontent l'enduit : boue fraîche projetée à la main, surfaces ragréées, terrasses aplaties. À Sankoré comme dans toute la ville, la protection du monument est un acte religieux autant que technique — l'édifice vit parce que la communauté y revient.",
        en: "Before the rains, families and masons' crews repaint the earthen coat: fresh mud thrown by hand, surfaces smoothed, terraces levelled. At Sankoré as across the town, protecting the monument is a religious as much as a technical act — the building lives because the community keeps coming back.",
      },
      source: {
        fr: "UNESCO, Tombouctou (119) ; pratiques de conservation rapportées par le CNPM.",
        en: "UNESCO, Timbuktu (119); conservation practices reported by CNPM.",
      },
    },
    {
      id: "patrimoine",
      anchor: [-24, 3.5, 0],
      kinds: ["fact"],
      title: {
        fr: "Trois mosquées, seize mausolées",
        en: "Three mosques, sixteen mausoleums",
      },
      short: {
        fr: "Sankoré n'est qu'un pan d'un ensemble : Tombouctou est inscrite au patrimoine mondial depuis 1988 avec Djinguereber, Sidi Yahia et seize mausolées de saints — le souvenir des ermites et savants qui ont fait la ville. En 2012, les mausolées sont abattus ; ils sont relevés pierre à pierre, conformément aux règles de l'UNESCO, et restaurés dès 2016.",
        en: "Sankoré is only one piece of a whole: Timbuktu was inscribed as World Heritage in 1988 along with Djinguereber, Sidi Yahia and sixteen saints' mausoleums — the memory of the hermits and scholars who made the city. In 2012 the mausoleums were torn down; they were rebuilt stone by stone under UNESCO standards and restored by 2016.",
      },
      source: {
        fr: "UNESCO, Tombouctou (119, 1988) ; propositions d'urgence 2012–2013.",
        en: "UNESCO, Timbuktu (119, 1988); emergency actions 2012–2013.",
      },
      image: "assets/tombouctou/unesco.jpg",
    },
    {
      id: "manuscrits",
      anchor: [3, 3, 18.5],
      kinds: ["fact"],
      title: {
        fr: "Les manuscrits qui ont fui",
        en: "The manuscripts that fled",
      },
      short: {
        fr: "Pendant l'occupation de 2012, des dizaines de milliers de manuscrits ont quitté la ville, en pirogue et en camionnettes, dans des caisses de bois, à l'abri des destructions. Une partie du fond revient ; l'Institut Ahmed Baba continue l'inventaire. Cette bibliothèque sauvée du feu fait de la ville un vivier de savoir — et de résilience.",
        en: "During the 2012 occupation, tens of thousands of manuscripts left the city, by pirogue and pickup, in wooden crates, out of reach of the destruction. Part of the collection has returned; the Ahmed Baba Institute continues its inventory. This library saved from fire makes the town a reservoir of knowledge — and of resilience.",
      },
      long: {
        fr: "Les décomptes publiés varient fortement selon les sources (du millier au demi-million de manuscrits selon les fonds, publics ou familiaux) : le chiffre retenu ici est volontairement qualitatif. Les bibliothèques familiales — Mamma Haidara, Koukafa, Fondo Kati — ont chacune leur conserve, et l'inventaire n'est pas clos.",
        en: "Published counts vary widely across sources (from thousands to half a million manuscripts depending on the collections, public or family-owned): the figure used here is deliberately qualitative. Family libraries — Mamma Haidara, Koukafa, Fondo Kati — each hold their own cache, and the inventory is not closed.",
      },
      source: {
        fr: "Institut Ahmed Baba (IHERI-AB) ; correspondances de presse 2013 — chiffres à recouper.",
        en: "Ahmed Baba Institute (IHERI-AB); press accounts 2013 — figures to be verified.",
      },
      needsVerification: true,
      image: "assets/tombouctou/aerienne.jpg",
    },
  ],
};
