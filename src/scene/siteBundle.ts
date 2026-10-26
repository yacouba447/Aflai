import * as THREE from "three";
import type { SiteData } from "../content/types";
import type { WalkSpace } from "./walk";
import { mosqueWalk, groundY as mosqueGroundY } from "./walk";
import { buildMosque } from "./mosque";
import { buildSankore, sankoreWalk, moveCityObstacles } from "./sankore";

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

/** Le site de contenu (POIs, coordonnées) → bundle de scène. */
export type BundleFactory = (site: SiteData) => SiteBundle;

const registry: Record<string, BundleFactory> = {
  djenne: () => {
    const { group, occluders } = buildMosque();
    return {
      group,
      occluders,
      walk: mosqueWalk,
      groundY: mosqueGroundY,
      walkStart: [0, 66],
      walkYaw: 0,
      orbit: { target: [0, 9, 10], r: 150, phi: 1.22, theta: 1.9, minR: 42, maxR: 700, maxPolar: 1.53 },
      aerial: { pos: [60, 260, 120], target: [0, 0, 0] },
    };
  },
  tombouctou: () => {
    const { group, occluders } = buildSankore();
    moveCityObstacles(sankoreWalk);
    return {
      group,
      occluders,
      walk: sankoreWalk,
      groundY: sankoreWalk.groundY,
      // rue au sud du portail (flanc −X), face au portail — convention walk :
      // yaw 0 = regard +X local (vérifié par captures diagA/B/start0/startpi)
      walkStart: [-44, 0.4],
      walkYaw: 0,
      orbit: { target: [-2, 7, -6], r: 95, phi: 1.24, theta: 1.9, minR: 30, maxR: 700, maxPolar: 1.53 },
      aerial: { pos: [80, 230, 120], target: [0, 0, -4] },
    };
  },
};

export function makeBundle(site: SiteData): SiteBundle {
  const f = registry[site.id];
  if (!f) throw new Error(`pas de bundle pour le site « ${site.id} »`);
  return f(site);
}
