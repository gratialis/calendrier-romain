// Lecture d'un Propre diocésain saisi en CSV (propres/<diocese>.csv)
// et conversion en « inputs » romcal, pour surcharger le calendrier de France.

import { readFileSync } from "node:fs";

/** Une Célébration d'un Propre, telle que `lirePropre` la valide. */
export interface CelebrationPropre {
  id: string;
  mois: number;
  jour: number;
  nom?: string;
  /** Préséance romcal : « PROPER_FEAST_8F ». */
  precedence: string;
  /** Couleur romcal : « WHITE ». */
  couleur?: string;
  statut: string;
  source?: string;
}

/** What `appliquerPropre` reads and writes of a romcal calendar (France_Fr…). */
interface CalendrierEmpilable {
  calendarName: string;
  inputs: Record<string, object[]>;
  i18n: { names?: Record<string, string> };
}

const RANGS: Record<string, Record<string, string>> = {
  "solennité": {
    "patron principal du diocèse": "PROPER_SOLEMNITY__PRINCIPAL_PATRON_4A",
    "dédicace de la cathédrale": "PROPER_SOLEMNITY__DEDICATION_OF_THE_OWN_CHURCH_4B",
    "": "PROPER_SOLEMNITY__PRINCIPAL_PATRON_4A",
  },
  "fête": {
    "patron principal du diocèse": "PROPER_FEAST__PRINCIPAL_PATRON_OF_A_DIOCESE_8A",
    "dédicace de la cathédrale": "PROPER_FEAST__DEDICATION_OF_THE_CATHEDRAL_CHURCH_8B",
    "patron de la région": "PROPER_FEAST__PRINCIPAL_PATRON_OF_A_REGION_8C",
    "": "PROPER_FEAST_8F",
  },
  "mémoire": {
    "patron secondaire du diocèse": "PROPER_MEMORIAL__SECOND_PATRON_11A",
    "": "PROPER_MEMORIAL_11B",
  },
  "mémoire facultative": {
    "": "OPTIONAL_MEMORIAL_12",
  },
};

const COULEURS: Record<string, string> = { blanc: "WHITE", rouge: "RED", violet: "PURPLE", vert: "GREEN", rose: "ROSE" };

const COLONNES = ["id", "mois", "jour", "nom", "rang", "titre", "couleur", "statut", "source"] as const;

/** Découpe un CSV (séparateur virgule, champs entre guillemets autorisés). */
export function lireCsv(texte: string): string[][] {
  const lignes: string[][] = [];
  let champ = "";
  let ligne: string[] = [];
  let guillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guillemets) {
      if (c === '"' && texte[i + 1] === '"') { champ += '"'; i++; }
      else if (c === '"') guillemets = false;
      else champ += c;
    } else if (c === '"') guillemets = true;
    else if (c === ",") { ligne.push(champ); champ = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texte[i + 1] === "\n") i++;
      ligne.push(champ); champ = "";
      if (ligne.some((v) => v.trim() !== "")) lignes.push(ligne);
      ligne = [];
    } else champ += c;
  }
  ligne.push(champ);
  if (ligne.some((v) => v.trim() !== "")) lignes.push(ligne);
  return lignes;
}

export function slug(nom: string): string {
  return nom
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/**
 * Transforme le CSV d'un Propre en liste de Célébrations validées.
 * Lève une erreur lisible (numéro de ligne) dès qu'une ligne est invalide.
 */
export function lirePropre(texte: string): CelebrationPropre[] {
  const [entete, ...lignes] = lireCsv(texte.replace(/^\uFEFF/, ""));
  const cols = (entete ?? []).map((c) => c.trim().toLowerCase());
  for (const c of COLONNES) {
    if (!cols.includes(c)) throw new Error(`Colonne manquante dans le CSV : « ${c} »`);
  }
  return lignes
    .filter((l) => !(l[0] ?? "").trim().startsWith("#"))
    .map((l, i): CelebrationPropre => {
      // Parsed from the CSV: every column of COLONNES is there (checked above).
      const brut = Object.fromEntries(cols.map((c, j) => [c, (l[j] ?? "").trim()])) as Record<(typeof COLONNES)[number], string>;
      const ou = `ligne ${i + 2}`;
      const mois = Number(brut.mois);
      const jour = Number(brut.jour);
      if (!Number.isInteger(mois) || mois < 1 || mois > 12) throw new Error(`${ou} : mois invalide « ${brut.mois} »`);
      if (!Number.isInteger(jour) || jour < 1 || jour > 31) throw new Error(`${ou} : jour invalide « ${brut.jour} »`);
      if (!brut.nom && !brut.id) throw new Error(`${ou} : il faut au moins un nom ou un id`);
      const rang = brut.rang.toLowerCase();
      const titre = brut.titre.toLowerCase();
      if (!RANGS[rang]) throw new Error(`${ou} : rang « ${brut.rang} » inconnu (attendu : ${Object.keys(RANGS).join(", ")})`);
      const precedence = RANGS[rang][titre];
      if (!precedence) {
        throw new Error(`${ou} : titre « ${brut.titre} » impossible pour une ${rang} (possibles : ${Object.keys(RANGS[rang]).filter(Boolean).join(", ") || "aucun"})`);
      }
      const couleur = brut.couleur ? COULEURS[brut.couleur.toLowerCase()] : undefined;
      if (brut.couleur && !couleur) throw new Error(`${ou} : couleur « ${brut.couleur} » inconnue (attendu : ${Object.keys(COULEURS).join(", ")})`);
      return {
        id: brut.id || slug(brut.nom),
        mois,
        jour,
        nom: brut.nom || undefined,
        precedence,
        couleur,
        statut: brut.statut || "à vérifier",
        source: brut.source || undefined,
      };
    });
}

/** Les Célébrations de propres/<nom>.csv (ex. « vannes »). */
export function chargerPropre(nom: string): CelebrationPropre[] {
  return lirePropre(readFileSync(new URL(`../propres/${nom}.csv`, import.meta.url), "utf8"));
}

/**
 * Empile un Propre sur un calendrier romcal localisé (ex. France_Fr) :
 * ajoute les nouvelles Célébrations, déplace ou re-classe celles qui existent déjà.
 */
export function appliquerPropre<C extends CalendrierEmpilable>(calendrierBase: C, celebrations: Omit<CelebrationPropre, "statut">[], calendarName: string): C & CalendrierEmpilable {
  const copie = structuredClone(calendrierBase);
  const cal: CalendrierEmpilable = copie;
  cal.calendarName = calendarName;
  cal.i18n.names = { ...cal.i18n.names };
  for (const c of celebrations) {
    const entree = {
      dateDef: { month: c.mois, date: c.jour },
      precedence: c.precedence,
      ...(c.couleur ? { colors: c.couleur } : {}),
      fromCalendarId: calendarName,
    };
    cal.inputs[c.id] = [...(cal.inputs[c.id] ?? []), entree];
    if (c.nom) cal.i18n.names[c.id] = c.nom;
  }
  return copie;
}
