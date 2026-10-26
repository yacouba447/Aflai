import type { SiteData } from "./types";
import { djenne } from "./djenne";
import { tombouctou } from "./tombouctou";

/** Registre des sites visitables, ordre d'affichage dans la chip. */
export const SITES: SiteData[] = [djenne, tombouctou];
