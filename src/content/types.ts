export interface LocalizedText {
  fr: string;
  en: string;
}

export type PoiKind = "fact" | "tradition";

/**
 * Narration sonore d'une fiche.
 * - `src` : fichiers enregistrés (production) par langue. Absent → le
 *   navigateur lit le texte (synthèse vocale), avec repli silencieux et
 *   sous-titres si aucune voix n'est disponible.
 * - `script` : texte lu, s'il diffère du texte court de la fiche.
 */
export interface Narration {
  src?: Partial<Record<"fr" | "en", string>>;
  script?: LocalizedText;
  /** Sous-titres WEBVTT de l'enregistrement (mêmes phrases, calées). */
  vtt?: Partial<Record<"fr" | "en", string>>;
}

export interface Poi {
  id: string;
  /** Position dans le repère local de la mosquée (m), qibla vers +Z. */
  anchor: [number, number, number];
  kinds: PoiKind[];
  title: LocalizedText;
  /** ≤ 80 mots (§7.3). */
  short: LocalizedText;
  long?: LocalizedText;
  source: LocalizedText;
  image?: string;
  narration?: Narration;
  /** Faits à recouper avant publication (§10, étape 5). */
  needsVerification?: boolean;
}

export interface SiteData {
  id: string;
  name: LocalizedText;
  lat: number;
  lon: number;
  /** Décalage UTC en heures (Mali : 0, pas d'heure d'été). */
  tzOffset: number;
  /** Azimut (degrés, depuis le nord) de la façade qibla — à confirmer sur photos. */
  qiblaAzimuth: number;
  pois: Poi[];
}
