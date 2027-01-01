export const fr = {
  lang: "fr",
  otherLangLabel: "English",
  brand: "Aflai",
  siteName: "Grande Mosquée de Djenné",
  titlecard: { sub: "Patrimoine du Mali · Visite immersive" },
  modes: { orbit: "Autour", walk: "Au sol", aerial: "Ciel" },
  hint: { stroll: "Touchez le sol pour y marcher", strollMouse: "Cliquez au sol pour y marcher · glissez pour regarder · ou flèches et ZQSD", orbit: "Glissez pour tourner autour du site · pincez pour approcher", walk: "Joystick pour avancer · glissez sur l'écran pour regarder", aerial: "Glissez pour survoler le site · pincez pour changer d'altitude" },
  time: { title: "Heure du jour", rise: "Lever", noon: "Midi", set: "Coucher", night: "Nuit", now: "Maintenant" },
  nav: { menu: "Monuments et réglages", height: "Hauteur de vue", plan: "Ouvrir le plan", where: "Où aller ?", planHint: "Touchez une étape, ou n'importe quel point du plan.", close: "Fermer", here: "Vous êtes ici", seen: (n: number, of: number) => (n ? `${n} étape${n > 1 ? "s" : ""} sur ${of}` : `${of} étapes à découvrir`) },
  fidelity: "Reconstruction à partir de photographies. Certains détails sont approximatifs.",
  sheet: { more: "Lire la suite", less: "Réduire", audio: "Écouter la narration" },
  tour: { start: "Commencer la visite", kicker: "Visite guidée", end: "Fin de la visite — vous pouvez continuer librement" },
  player: { play: "Lire", pause: "Pause", prev: "Station précédente", next: "Station suivante", close: "Arrêter la narration", narration: "Narration" },
  scene: { sound: "Son d'ambiance", full: "Plein écran", stick: "Joystick" },
  vr: {
    enter: "Entrer en VR",
    how: "Vous avez un casque VR ? Ouvrez cette page dans son navigateur : le bouton « Entrer en VR » y apparaît.",
    hint: "Visez le sol et relâchez la gâchette pour vous y rendre. La pastille à votre gauche ouvre le carnet.",
    board: "Carnet de visite", exit: "Quitter la VR", close: "Fermer", stop: "Arrêter", prev: "Précédente", next: "Suivante",
    failed: "Le casque n'a pas répondu. Vérifiez qu'il est connecté, puis réessayez.",
  },
  share: { button: "Partager", copied: "Lien copié — partagez-le sur WhatsApp", wa: "WhatsApp" },
  sites: { soon: "D'autres sites du patrimoine malien arrivent bientôt" },
  badges: { fact: "Fait documenté", tradition: "Tradition orale" },
  loadingPhrases: [
    "Bâtie en terre, entretenue par tous.",
    "Le banco garde la mémoire des mains qui l'ont posé.",
    "Chaque année, la ville entière remonte ses murs de lumière.",
  ],
  errors: { retry: "Connexion interrompue. Le chargement reprendra là où il s'est arrêté.", webgl: "Votre navigateur ne peut pas afficher la 3D. Essayez Chrome ou Safari récents, ou un autre appareil.", model: "Le monument n'a pas pu être chargé. Vérifiez la connexion, puis rechargez la page." },
};

export type UIStrings = typeof fr;
