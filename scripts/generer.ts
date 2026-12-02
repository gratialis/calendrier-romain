// Écrit donnees/<calendrier>/<année>.json. Usage : pnpm generer [--de 2026] [--a 2035]
import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { CALENDRIERS, joursDe } from "../src/index.ts";

const { values } = parseArgs({ options: { de: { type: "string" }, a: { type: "string" } } });
const de = Number(values.de ?? 2026);
const a = Number(values.a ?? 2035);

for (const calendrier of CALENDRIERS) {
  const dossier = new URL(`../donnees/${calendrier.id}/`, import.meta.url);
  mkdirSync(dossier, { recursive: true });
  for (let annee = de; annee <= a; annee++) {
    const jours = Object.entries(await joursDe(calendrier, [annee]));
    const lignes = jours.map(([iso, jour]) => `${JSON.stringify(iso)}: ${JSON.stringify(jour)}`);
    writeFileSync(new URL(`${annee}.json`, dossier), `{\n${lignes.join(",\n")}\n}\n`);
  }
  console.log(`${calendrier.id} : ${de} à ${a}`);
}
