/**
 * Casque autonome (Quest, Pico…) : une puce de téléphone qui dessine deux
 * images. Le décor y est construit plus léger ; la mosquée reste la même.
 */
export const standalone = /OculusBrowser|Quest|Pico|VIVE|Wolvic/i.test(navigator.userAgent);
