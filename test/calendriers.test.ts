import { test } from "node:test";
import assert from "node:assert/strict";
import { CALENDRIERS, joursDe } from "../src/index.ts";

const jours = async (id: string, annee = 2026) =>
  joursDe(CALENDRIERS.find((c) => c.id === id) ?? assert.fail(id), [annee]);

test("France : un jour a un nom, un rang, une couleur, un temps", async () => {
  assert.deepEqual((await jours("france"))["2026-07-11"], {
    nom: "Saint Benoît de Nursie, Patriarche des moines d’Occident, fondateur de l’ordre des Bénédictins et patron de l’Europe",
    rang: "fête",
    couleurs: ["blanc"],
    temps: "Temps ordinaire",
    semaine: 14,
    annee: "A",
    psautier: 2,
    propre: false,
    facultatives: [],
  });
});

test("Vannes : son Propre, saisi en CSV, s'empile sur la France", async () => {
  const vannes = await jours("vannes");
  assert.match(vannes["2026-05-21"]?.nom ?? "", /^Saint Patern/);
  assert.equal(vannes["2026-05-21"]?.rang, "fête");
  assert.equal(vannes["2026-05-21"]?.propre, true);
  assert.equal((await jours("france"))["2026-05-21"]?.propre, false);
});

test("Belgique, Luxembourg, Suisse : leurs célébrations", async () => {
  assert.equal((await jours("belgique"))["2026-11-03"]?.nom, "Saint Hubert, évêque");
  assert.equal((await jours("luxembourg"))["2026-05-02"]?.rang, "solennité");
  const suisse = await jours("suisse");
  assert.match(suisse["2026-09-25"]?.nom ?? "", /^Saint Nicolas de Flüe/);
  assert.equal(suisse["2026-01-04"]?.nom, "Épiphanie du Seigneur");
});

test("Europe : ses patrons en fête, la Fête-Dieu le dimanche", async () => {
  const europe = await jours("europe");
  assert.equal(europe["2026-07-11"]?.rang, "fête");
  assert.equal(europe["2026-07-11"]?.propre, true);
  assert.match(europe["2026-06-07"]?.nom ?? "", /Saint-Sacrement/);
});

test("chaque calendrier a tous les jours de l'année, sans trou", async () => {
  for (const c of CALENDRIERS) assert.equal(Object.keys(await joursDe(c, [2028])).length, 366, c.id);
});
