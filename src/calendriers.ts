// Les calendriers du Missel actuel que ce dépôt sait produire.
import type { RomcalBundleObject } from "romcal";
import { appliquerPropre, chargerPropre } from "./propre.ts";

export interface ReglagesRomcal {
  epiphanyOnSunday?: boolean;
  corpusChristiOnSunday?: boolean;
}

export interface Calendrier {
  /** « france », « lyon », « belgique ». */
  id: string;
  nom: string;
  /** Paquet romcal : « france.lyon » pour `@romcal/calendar.france.lyon`. */
  paquet: string;
  /** Calendriers romcal dont les célébrations comptent comme propres. */
  origines: string[];
  /** Propre en CSV (propres/<propre>.csv), empilé sur le paquet, quand romcal n'a pas le diocèse. */
  propre?: string;
  reglages?: ReglagesRomcal;
}

/** « gap-embrun » → « france__gap_embrun », le nom du calendrier dans romcal. */
const romcal = (id: string) => `france__${id.replaceAll("-", "_")}`;

const DIOCESES: [string, string][] = [
  ["albi", "Archidiocèse d’Albi"],
  ["angers", "Diocèse d’Angers"],
  ["auch", "Archidiocèse d’Auch"],
  ["bayonne-lescar-oloron", "Diocèse de Bayonne, Lescar et Oloron"],
  ["beauvais", "Diocèse de Beauvais"],
  ["cahors", "Diocèse de Cahors"],
  ["carcassonne-narbonne", "Diocèse de Carcassonne et Narbonne"],
  ["coutances", "Diocèse de Coutances"],
  ["creteil", "Diocèse de Créteil"],
  ["gap-embrun", "Diocèse de Gap et d’Embrun"],
  ["laval", "Diocèse de Laval"],
  ["lille", "Archidiocèse de Lille"],
  ["lyon", "Archidiocèse de Lyon"],
  ["mende", "Diocèse de Mende"],
  ["montauban", "Diocèse de Montauban"],
  ["nanterre", "Diocèse de Nanterre"],
  ["nimes", "Diocèse de Nîmes"],
  ["pamiers", "Diocèse de Pamiers"],
  ["paris", "Archidiocèse de Paris"],
  ["perpignan-elne", "Diocèse de Perpignan-Elne"],
  ["rodez", "Diocèse de Rodez"],
  ["saint-denis", "Diocèse de Saint-Denis"],
  ["saint-flour", "Diocèse de Saint-Flour"],
  ["strasbourg", "Archidiocèse de Strasbourg"],
  ["tarbes-lourdes", "Diocèse de Tarbes et Lourdes"],
  ["toulouse", "Archidiocèse de Toulouse"],
  ["vannes", "Diocèse de Vannes"],
];

export const CALENDRIERS: readonly Calendrier[] = [
  { id: "france", nom: "France", paquet: "france", origines: [] },
  ...DIOCESES.map(
    ([id, nom]): Calendrier =>
      id === "vannes"
        ? { id, nom, paquet: "france", origines: [romcal(id)], propre: "vannes" }
        : { id, nom, paquet: `france.${id}`, origines: [romcal(id)] },
  ),
  {
    id: "lourdes-sanctuary",
    nom: "Sanctuaire Notre-Dame de Lourdes",
    paquet: "france.lourdes-sanctuary",
    origines: [romcal("tarbes-lourdes"), romcal("lourdes-sanctuary")],
  },
  { id: "belgique", nom: "Belgique", paquet: "belgium", origines: ["belgium"] },
  { id: "luxembourg", nom: "Luxembourg", paquet: "luxembourg", origines: ["luxembourg"] },
  // romcal met l'Épiphanie suisse au 6 janvier ; en Suisse francophone elle est fêtée le dimanche.
  { id: "suisse", nom: "Suisse", paquet: "switzerland", origines: ["switzerland"], reglages: { epiphanyOnSunday: true } },
  // Le calendrier général et les patrons de l'Europe, avec l'Épiphanie et la Fête-Dieu le dimanche.
  {
    id: "europe",
    nom: "Europe",
    paquet: "europe",
    origines: ["europe"],
    reglages: { epiphanyOnSunday: true, corpusChristiOnSunday: true },
  },
];

/** Le calendrier romcal, en français, d'un calendrier de ce dépôt. */
export async function chargerRomcal({ id, paquet, propre }: Calendrier): Promise<RomcalBundleObject> {
  // A calendar package of romcal: its exports are its localized calendars.
  const exportes = (await import(`@romcal/calendar.${paquet}`)) as Record<string, RomcalBundleObject>;
  const bundle = Object.entries(exportes).find(([nom]) => nom.endsWith("_Fr"))?.[1];
  if (!bundle) throw new Error(`@romcal/calendar.${paquet} : pas de calendrier en français`);
  return propre ? appliquerPropre(bundle, chargerPropre(propre), romcal(id)) : bundle;
}
