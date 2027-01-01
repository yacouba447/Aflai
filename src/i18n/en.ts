import type { UIStrings } from "./fr";

export const en: UIStrings = {
  lang: "en",
  otherLangLabel: "Français",
  brand: "Aflai",
  siteName: "Great Mosque of Djenné",
  titlecard: { sub: "Mali heritage · Immersive visit" },
  modes: { orbit: "Around", walk: "Ground", aerial: "Sky" },
  hint: {
    stroll: "Tap the ground to walk there", strollMouse: "Click the ground to walk there · drag to look around · or arrows and WASD", orbit: "Drag to circle the site · pinch to move closer",
    walk: "Joystick to move · drag the screen to look around",
    aerial: "Drag to fly over the site · pinch to change altitude",
  },
  time: { title: "Time of day", rise: "Sunrise", noon: "Noon", set: "Sunset", night: "Night", now: "Now" },
  nav: { menu: "Monuments and settings", height: "Viewing height", plan: "Open the map", where: "Where to?", planHint: "Tap a stop, or any point on the map.", close: "Close", here: "You are here", seen: (n: number, of: number) => (n ? `${n} of ${of} stops seen` : `${of} stops to discover`) },
  fidelity: "Reconstructed from photographs. Some details are approximate.",
  sheet: { more: "Read more", less: "Show less", audio: "Listen to narration" },
  tour: { start: "Start the tour", kicker: "Guided tour", end: "End of the tour — explore freely" },
  player: { play: "Play", pause: "Pause", prev: "Previous stop", next: "Next stop", close: "Stop narration", narration: "Narration" },
  scene: { sound: "Ambient sound", stick: "Joystick", full: "Full screen" },
  vr: {
    enter: "Enter VR",
    how: "Got a VR headset? Open this page in its browser: the “Enter VR” button appears there.",
    hint: "Aim at the ground and release the trigger to go there. The disc on your left opens the notebook.",
    board: "Visit notebook", exit: "Leave VR", close: "Close", stop: "Stop", prev: "Previous", next: "Next",
    failed: "The headset did not respond. Check that it is connected, then try again.",
  },
  share: { button: "Share", copied: "Link copied — share it on WhatsApp", wa: "WhatsApp" },
  sites: { soon: "More Malian heritage sites are coming soon" },
  badges: { fact: "Documented fact", tradition: "Oral tradition" },
  loadingPhrases: [
    "Built of earth, kept alive by a whole town.",
    "The banco holds the memory of the hands that laid it.",
    "Every year, the town rebuilds its walls of light.",
  ],
  errors: { retry: "Connection lost. Loading will resume where it stopped.", webgl: "Your browser cannot render 3D. Try a recent Chrome or Safari, or another device.", model: "The monument could not be loaded. Check your connection, then reload the page." },
};
