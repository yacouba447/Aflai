import type { SiteData } from "./types";

/**
 * Contenu du site pilote. Les textes courts font ≤ 80 mots.
 * `needsVerification: true` = chiffre ou détail à recouper (UNESCO / CNPM /
 * ouvrages de référence) avant le dépôt du dossier.
 */
export const djenne: SiteData = {
  id: "djenne",
  name: { fr: "Grande Mosquée de Djenné", en: "Great Mosque of Djenné" },
  lat: 13.9054,
  lon: -4.5554,
  tzOffset: 0,
  qiblaAzimuth: 71,
  pois: [
    {
      id: "tours",
      anchor: [0, 16.5, 25],
      kinds: ["fact", "tradition"],
      title: {
        fr: "Les trois tours",
        en: "The three towers",
      },
      short: {
        fr: "Trois minarets s'élèvent sur le pignon de la qibla, chacun perché sur une saillie à mihrab, une niche ogivale à sa base. Étagés et effilés, ils se terminent par un fuseau conique à traverses de bois, coiffé d'un œuf blanc — la barra. La tour centrale, plus haute, porte un cadran d'horloge.",
        en: "Three minarets crown the qibla gable, each perched on a mihrab projection with an ogival niche at its base. Tiered and tapering, they end in a conical spindle pierced by wooden crossbars, topped by a white egg — the barra. The taller central tower bears a clock face.",
      },
      long: {
        fr: "Selon une tradition rapportée localement, les œufs d'autruche (ou leurs copies en plâtre) posés au sommet des tours symboliseraient la fertilité et la prospérité. Cette lecture relève de la tradition orale et non d'un texte d'archive : les habitants eux-mêmes en discutent l'interprétation.",
        en: "According to a locally transmitted tradition, the ostrich eggs (or plaster copies) crowning the towers symbolize fertility and prosperity. This reading belongs to oral tradition rather than archival text: residents themselves debate its meaning.",
      },
      source: {
        fr: "Tradition orale recueillie à Djenné ; à recouper avec les publications du CNPM.",
        en: "Oral tradition gathered in Djenné; to be cross-checked with CNPM publications.",
      },
      needsVerification: true,
    },
    {
      id: "torons",
      anchor: [-21, 6, 23.6],
      kinds: ["fact"],
      title: {
        fr: "Les torons",
        en: "The torons",
      },
      short: {
        fr: "Des faisceaux de bois de palmier traversent les murs et ressortent en pointes régulières, sur les façades comme sur les tours. Ces torons servent d'échafaudage permanent : ils permettent de grimper pour entretenir l'enduit, et ils structurent le décor géométrique de la terre.",
        en: "Palm-wood bundles pierce the walls and protrude in regular rows, on the façades and the towers alike. These torons are permanent scaffolding: they let climbers maintain the plaster, and they draw the geometric ornament of the earth itself.",
      },
      source: {
        fr: "UNESCO, Vieille ville de Djenné (fiche 116) ; observations photographiques.",
        en: "UNESCO, Old Towns of Djenné (ref. 116); photographic observation.",
      },
    },
    {
      id: "qibla",
      anchor: [14.4, 7, 26.2],
      kinds: ["fact"],
      title: {
        fr: "Le mur de la qibla",
        en: "The qibla wall",
      },
      short: {
        fr: "Le mur orienté vers La Mecque — ici vers l'est-nord-est — porte trois niches de prière (mihrabs) qui percent la façade en saillies. C'est le cœur spirituel du bâtiment : la direction de la prière y est fixée depuis le XIIIᵉ siècle.",
        en: "The wall facing Mecca — here toward east-northeast — carries three prayer niches (mihrabs) that pierce the façade as protrusions. It is the spiritual core of the building: the direction of prayer has been set here since the 13th century.",
      },
      source: {
        fr: "Calcul de l'azimut de La Mecque depuis Djenné (~71°) ; orientation à confirmer sur plans.",
        en: "Computed bearing of Mecca from Djenné (~71°); orientation to confirm against plans.",
      },
      needsVerification: true,
    },
    {
      id: "place",
      anchor: [0, 0.5, 47],
      kinds: ["fact"],
      title: {
        fr: "La place et le marché",
        en: "The square and the market",
      },
      short: {
        fr: "Devant le pignon de la qibla s'étend la grande place de terre nue, où l'escalier monumental, encadré de gros bulbes, débouche sur la terrasse. Elle vit au rythme du marché — bâches sur perches, sacs de grains, nattes étalées. Le jour du crépissage, elle se couvre de milliers de porteurs d'eau.",
        en: "Before the qibla gable spreads the great bare earthen square, where the monumental stair, framed by huge earthen cones, climbs to the terrace. It lives by the rhythm of the market — tarps on poles, grain sacks, spread mats. On crépissage day it fills with thousands of water carriers.",
      },
      source: {
        fr: "UNESCO, Vieille ville de Djenné (fiche 116).",
        en: "UNESCO, Old Towns of Djenné (ref. 116).",
      },
    },
    {
      id: "crepissage",
      anchor: [-14, 10.5, 26],
      kinds: ["fact"],
      title: {
        fr: "Le crépissage annuel",
        en: "The annual replastering",
      },
      short: {
        fr: "Avant les pluies, la ville entière remonte l'enduit de banco qui protège les murs. La confrérie des maçons (barey ton) dirige le chantier, les quartiers rivalisent sur leurs pans de mur, et la fête rassemble familles et diaspora. Un monument vivant, jamais fini.",
        en: "Before the rains, the whole town reapplies the banco plaster that protects the walls. The masons' guild (barey ton) leads the worksite, neighbourhoods compete over their wall sections, and families and the diaspora gather for the festival. A living monument, never finished.",
      },
      source: {
        fr: "Tradition documentée ; date variable selon le calendrier. À recouper.",
        en: "Documented tradition; date varies with the calendar. To be verified.",
      },
      needsVerification: true,
    },
    {
      id: "murs",
      anchor: [27.2, 5, 18],
      kinds: ["fact"],
      title: {
        fr: "Les murs de banco",
        en: "The banco walls",
      },
      short: {
        fr: "Les murs sont en banco — un mélange de terre, d'eau et de fibres — montés en pente douce pour que la pluie ruisselle sans les ronger. Épais de plusieurs dizaines de centimètres, ils gardent l'intérieur frais sous un soleil de 40 °C.",
        en: "The walls are banco — earth, water and fibres — built with a gentle batter so rain runs off without eroding them. Dozens of centimetres thick, they keep the interior cool under 40 °C sun.",
      },
      source: {
        fr: "Principes de l'architecture de terre sahélienne ; littérature CNPM. Chiffres à préciser.",
        en: "Sahelian earth-architecture principles; CNPM literature. Figures to be specified.",
      },
      needsVerification: true,
    },
    {
      id: "piliers",
      anchor: [28.2, 3, 12.2],
      kinds: ["fact"],
      title: {
        fr: "La forêt de piliers",
        en: "The forest of pillars",
      },
      short: {
        fr: "Quatre-vingt-dix piliers de terre, en neuf rangées de dix, portent la toiture. De hautes ogives les relient et ouvrent de longues enfilades ; de petits évents percés dans le toit laissent entrer l'air et le jour. L'accès au lieu est réservé aux musulmans : cette reconstitution, tracée sur un relevé 3D, le donne à voir de loin, avec respect.",
        en: "Ninety earthen pillars, in nine rows of ten, carry the roof. Tall pointed arches link them and open long vistas; small vents pierced in the roof let in air and daylight. Access to the place itself is reserved for Muslims: this reconstruction, traced from a 3D survey, shows it from afar, with respect.",
      },
      source: {
        fr: "Relevé photogrammétrique (coupe horizontale) pour le plan des piliers ; photographies d'intérieur pour les arcs et le plafond. Hauteurs des arcs estimées.",
        en: "Photogrammetric survey (horizontal section) for the pillar plan; interior photographs for arches and ceiling. Arch heights estimated.",
      },
      needsVerification: true,
    },
    {
      id: "cour",
      anchor: [0, 3, -17],
      kinds: ["fact"],
      title: { fr: "La cour", en: "The courtyard" },
      short: {
        fr: "Derrière la salle s'ouvre une cour de terre battue, à ciel ouvert, d'environ 46 mètres sur 20. Des galeries la bordent sur trois côtés ; sur le quatrième, neuf baies en ogive donnent dans la salle, au droit des allées entre les piliers. Le plan n'est pas un rectangle parfait : les murs suivent le biais du terrain.",
        en: "Behind the hall opens a courtyard of beaten earth, about 46 by 20 metres, under the open sky. Galleries line three sides; on the fourth, nine pointed openings lead into the hall, in line with the aisles between the pillars. The plan is not a perfect rectangle: the walls follow the skew of the site.",
      },
      source: {
        fr: "Relevé photogrammétrique (vue en plan) ; dimensions mesurées sur le relevé. Nombre exact de baies à confirmer.",
        en: "Photogrammetric survey (plan view); dimensions measured on the survey. Exact number of openings to be confirmed.",
      },
      needsVerification: true,
    },
    {
      id: "histoire",
      anchor: [30, 4, 42],
      kinds: ["fact"],
      title: {
        fr: "Sept siècles d'histoire",
        en: "Seven centuries of history",
      },
      short: {
        fr: "Une première mosquée s'élève ici au XIIIᵉ siècle, sous le roi Koi Konboro. Délaissée puis détruite à la fin du XIXᵉ siècle, elle est reconstruite telle qu'on la voit, achevée vers 1907. La vieille ville de Djenné, avec le site voisin de Djenné-Djenno, est inscrite au patrimoine mondial en 1988.",
        en: "A first mosque rose here in the 13th century under king Koi Konboro. Abandoned, then destroyed at the end of the 19th century, it was rebuilt as we see it today, completed around 1907. The Old Towns of Djenné, including nearby Djenné-Djenno, were inscribed as World Heritage in 1988.",
      },
      source: {
        fr: "UNESCO, Vieille ville de Djenné (116, 1988) ; dates à figer avec une source académique.",
        en: "UNESCO, Old Towns of Djenné (116, 1988); dates to be fixed with an academic source.",
      },
      needsVerification: true,
    },
  ],
};
