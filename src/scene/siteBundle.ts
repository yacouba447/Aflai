import * as THREE from "three";
import type { SiteData } from "../content/types";
import type { WalkSpace } from "./walk";
import { buildDjenne } from "./djenne";
import { djenneWalk, indoors } from "./djenne/walk";
import type { SkyRig } from "./sky";
import { standalone } from "./device";
import type { PlanData } from "../ui/plan";
import { COURT, GALLERY_OUT, HALL, PLATFORM, STAIR_TOWERS, TOMB, TOWERS, type Pt } from "./djenne/plan";
import { PARCELS, STALLS, TREES } from "./djenne/town-plan";

/**
 * Faisceau de site : tout ce dont le Viewer a besoin pour construire et
 * visiter un monument — découplé de toute géométrie concrète.
 */
export interface SiteBundle {
  group: THREE.Group;
  occluders: THREE.Object3D[];
  /** Espace de marche du site (murs, sol, pentes). */
  walk: WalkSpace;
  /** Altitude du sol sous les pieds en (x, z) local — hauteur des yeux. */
  groundY: (x: number, z: number) => number;
  /** Chargement différé (modèle, textures) ; absent si tout est immédiat. */
  ready?: Promise<void>;
  /** Appelé à chaque changement d'heure. */
  onTime?: (sky: SkyRig, hours: number) => void;
  /** Animation du décor ; (x, z) = visiteur. Vrai : ombres à refaire. */
  update?: (dt: number, x: number, z: number) => boolean;
  /** 0 dehors → 1 au fond d'une salle : adaptation de l'œil à pied. */
  indoors?: (x: number, z: number) => number;
  /** Demi-côté de la zone d'ombres (m) ; défaut : échelle du site. */
  shadowReach?: number;
  /** Distance où la brume commence (m) ; défaut : échelle du site. */
  haze?: number;
  /**
   * Site immersif : on arrive par le ciel (`from`, regard `lookFrom`) et on
   * se pose à `walkStart`, tourné vers `look` ; la visite se fait à pied.
   */
  arrival?: Record<"from" | "lookFrom" | "look", [number, number, number]>;
  /** Plan du site vu du dessus (rondelle et grand plan). */
  plan: () => PlanData;
  /** Point de départ de la marche (repère local du site). */
  walkStart: [number, number];
  /** Yaw de départ : regard vers le site depuis walkStart. */
  walkYaw: number;
  /** Cible et distance de la vue orbitale par défaut. */
  orbit: {
    target: [number, number, number];
    r: number; phi: number; theta: number;
    minR: number; maxR: number; maxPolar: number;
  };
  /** Position de la vue aérienne par défaut. */
  aerial: { pos: [number, number, number]; target: [number, number, number] };
}

const box = (x0: number, z0: number, x1: number, z1: number): Pt[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** Le site de contenu (POIs, coordonnées) → bundle de scène. */
export type BundleFactory = (site: SiteData) => SiteBundle;

const registry: Record<string, BundleFactory> = {
  djenne: (site) => {
    const { group, occluders, ready, onTime, update } = buildDjenne(site.qiblaAzimuth);
    return {
      group,
      occluders,
      ready,
      onTime,
      update,
      indoors,
      shadowReach: 62,
      walk: djenneWalk,
      groundY: djenneWalk.groundY,
      haze: standalone ? 45 : 150,
      arrival: { from: [34, 30, 148], lookFrom: [0, 6, 20], look: [0, 4.5, 26] },
      walkStart: [5, 82],
      walkYaw: 0,
      plan: () => ({
        center: [0, 28], reach: 104,
        town: PARCELS.flatMap((p) => p.volumes.map((v) => v.q)),
        base: [PLATFORM],
        mass: [[HALL.ne, HALL.se, HALL.sw, HALL.nw], GALLERY_OUT, TOMB, ...STAIR_TOWERS.map((t) => t.pts), ...TOWERS.map((t) => box(t.x - t.w / 2, t.z0, t.x + t.w / 2, t.z1))],
        open: [COURT],
        dots: [...TREES.map((t): [number, number, number] => [t.x, t.z, 2.6 * t.s]), ...STALLS.map((t): [number, number, number] => [t.x, t.z, 1])],
      }),
      orbit: { target: [0, 5, 2], r: 105, phi: 1.24, theta: 1.75, minR: 34, maxR: 700, maxPolar: 1.53 },
      aerial: { pos: [60, 210, 100], target: [0, 0, 0] },
    };
  },
};

export function makeBundle(site: SiteData): SiteBundle {
  const f = registry[site.id];
  if (!f) throw new Error(`pas de bundle pour le site « ${site.id} »`);
  return f(site);
}
