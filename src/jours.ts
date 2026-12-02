// Génère les jours liturgiques avec romcal, corrigés, sous une forme lisible.
import { Romcal } from "romcal";
import type { LiturgicalCalendar, RomcalBundleObject } from "romcal";
import { chargerRomcal } from "./calendriers.ts";
import type { Calendrier, ReglagesRomcal } from "./calendriers.ts";
import { corrigerDefinitions, corrigerJours } from "./correctifs-romcal.ts";
import { retoucherNom } from "./noms.ts";

export interface Jour {
  nom: string;
  rang: string;
  couleurs: string[];
  temps: string;
  /** Semaine dans le temps liturgique ; 0 quand elle n'a pas de sens (après les Cendres). */
  semaine: number;
  /** Année des lectures du dimanche : A, B ou C. */
  annee: string;
  /** Semaine du psautier, de 1 à 4 ; 0 sans objet. */
  psautier: number;
  /** Vrai pour une célébration propre au diocèse, au sanctuaire ou au pays. */
  propre: boolean;
  /** Mémoires facultatives, et dédicace des églises dont la date est inconnue. */
  facultatives: string[];
}

/** What this module reads of a romcal celebration; optional where romcal may leave a field out. */
interface Celebration {
  name: string;
  rank: string;
  precedence: string;
  isOptional: boolean;
  fromCalendarId: string;
  colors?: readonly string[];
  seasons?: readonly string[];
  cycles?: { sundayCycle?: string; psalterWeek?: string };
  calendar?: { weekOfSeason?: number };
}

const RANGS: Record<string, string> = {
  SOLEMNITY: "solennité",
  FEAST: "fête",
  MEMORIAL: "mémoire",
  OPTIONAL_MEMORIAL: "mémoire facultative",
  SUNDAY: "dimanche",
  WEEKDAY: "férie",
};
const COULEURS: Record<string, string> = {
  GREEN: "vert",
  PURPLE: "violet",
  WHITE: "blanc",
  RED: "rouge",
  ROSE: "rose",
  BLACK: "noir",
  GOLD: "or",
};
const TEMPS: Record<string, string> = {
  ADVENT: "Avent",
  CHRISTMAS_TIME: "Noël",
  ORDINARY_TIME: "Temps ordinaire",
  LENT: "Carême",
  PASCHAL_TRIDUUM: "Triduum pascal",
  EASTER_TIME: "Temps pascal",
};

/** Le nom romcal corrigé, sans sa parenthèse finale « († 1419) », avec une majuscule. */
export function nomDuJour(brut: string): string {
  const nom = retoucherNom(brut)
    .replace(/\s*\(†[^)]*\)\s*$/, "")
    .trim();
  return nom.charAt(0).toUpperCase() + nom.slice(1);
}

/** Les jours de romcal, corrigés : date → [célébration retenue, ...autres célébrations]. */
export async function genererJours(
  bundle: RomcalBundleObject,
  annees: number[],
  reglages: ReglagesRomcal = {},
): Promise<LiturgicalCalendar> {
  const jours: LiturgicalCalendar = {};
  for (const annee of annees) {
    const romcal = new Romcal({ localizedCalendar: bundle, ...reglages });
    await corrigerDefinitions(romcal);
    const calendrier = await romcal.generateCalendar(annee);
    await corrigerJours(calendrier, romcal, bundle, annee);
    Object.assign(jours, calendrier);
  }
  return jours;
}

/** romcal classe le Vendredi et le Samedi saints en féries : ce sont des jours du Triduum. */
const rang = (c: Celebration) =>
  c.precedence === "TRIDUUM_1" && c.rank === "WEEKDAY" ? "triduum" : (RANGS[c.rank] ?? "férie");

export function jourLisible(celebrations: Celebration[], origines: string[]): Jour {
  const [principal, ...autres] = celebrations;
  if (!principal) throw new Error("Aucune célébration ce jour");
  const couleurs = (principal.colors ?? []).map((c) => COULEURS[c]).filter((c) => c !== undefined);
  return {
    nom: nomDuJour(principal.name),
    rang: rang(principal),
    // Seul le Samedi saint n'a pas de couleur dans romcal (pas de messe) : violet, celle de l'office.
    couleurs: couleurs.length ? couleurs : ["violet"],
    temps: TEMPS[principal.seasons?.[0] ?? ""] ?? "Temps ordinaire",
    semaine: principal.calendar?.weekOfSeason ?? 0,
    annee: (principal.cycles?.sundayCycle ?? "").replace("YEAR_", ""),
    psautier: Number((principal.cycles?.psalterWeek ?? "").replace("WEEK_", "")) || 0,
    propre: origines.includes(principal.fromCalendarId),
    facultatives: autres
      .filter((c) => c.rank === "OPTIONAL_MEMORIAL" || (c.rank === "SOLEMNITY" && c.isOptional))
      .map((c) => nomDuJour(c.name)),
  };
}

/** Les jours d'un calendrier, par date « 2026-12-25 ». */
export async function joursDe(calendrier: Calendrier, annees: number[]): Promise<Record<string, Jour>> {
  const jours = await genererJours(await chargerRomcal(calendrier), annees, calendrier.reglages);
  return Object.fromEntries(
    Object.keys(jours)
      .sort()
      .map((iso) => [iso, jourLisible(jours[iso] ?? [], calendrier.origines)]),
  );
}
