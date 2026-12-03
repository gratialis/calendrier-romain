import { before, test } from "node:test";
import assert from "node:assert/strict";
import { Romcal } from "romcal";
import type { LiturgicalCalendar, RomcalBundleObject } from "romcal";
import { France_Fr } from "@romcal/calendar.france";
import { CALENDRIERS, chargerRomcal } from "../src/calendriers.ts";
import { genererJours, jourLisible } from "../src/jours.ts";

// Solemnities that romcal (3.0.0-dev.140) drops instead of keeping or transferring them.
const ANNEES = Array.from({ length: 10 }, (_, i) => 2026 + i);

// France and the calendars stacked on it: the tests below are about them.
const calendriers: Record<string, RomcalBundleObject> = {};
const jours: Record<string, LiturgicalCalendar> = {};
before(async () => {
  for (const c of CALENDRIERS.filter((c) => c.paquet.startsWith("france"))) {
    const bundle = await chargerRomcal(c);
    calendriers[c.id] = bundle;
    jours[c.id] = await genererJours(bundle, ANNEES, c.reglages);
  }
});

const principal = (id: string, iso: string) => jours[id]?.[iso]?.[0] ?? assert.fail(`${id} ${iso}`);
const datesDe = (id: string, celebration: string, annee: number) =>
  Object.keys(jours[id] ?? assert.fail(id))
    .filter((iso) => iso.startsWith(`${annee}-`) && jours[id]?.[iso]?.some((c) => c.id === celebration))
    .sort();

test("every solemnity of every calendar is celebrated exactly once a year, 2026-2035", async () => {
  const manquantes: string[] = [];
  for (const [id, cal] of Object.entries(calendriers)) {
    const definitions = await new Romcal({ localizedCalendar: cal }).getAllDefinitions();
    // romcal's Rank enum is not exported: its values are compared as the strings they are.
    const solennites = Object.values(definitions).filter((d: { rank: string }) => d.rank === "SOLEMNITY");
    for (const annee of ANNEES) {
      for (const d of solennites) {
        // An optional solemnity (dedication of churches whose date is unknown) sits next to the day;
        // any other one must be the celebration of the day.
        const dates = Object.keys(jours[id] ?? assert.fail(id)).filter(
          (iso) =>
            iso.startsWith(`${annee}-`) &&
            (d.isOptional ? jours[id]?.[iso]?.some((c) => c.id === d.id) : jours[id]?.[iso]?.[0]?.id === d.id),
        );
        if (dates.length !== 1) manquantes.push(`${id} ${annee} ${d.id}: ${dates.join(", ") || "absent"}`);
      }
    }
  }
  assert.deepEqual(manquantes, []);
});

test("a memorial never removes a solemnity or a feast: John the Baptist 2028, Peter and Paul 2030, Lyon 2035", () => {
  for (const id of Object.keys(calendriers)) {
    assert.equal(principal(id, "2028-06-24").id, "nativity_of_john_the_baptist", id);
    assert.equal(principal(id, "2030-06-29").id, "peter_and_paul_apostles", id);
  }
  // The Immaculate Heart of Mary, a memorial, is not celebrated those years.
  assert.deepEqual(datesDe("france", "immaculate_heart_of_mary", 2028), []);
  assert.deepEqual(datesDe("france", "immaculate_heart_of_mary", 2030), []);
  assert.deepEqual(datesDe("france", "immaculate_heart_of_mary", 2027), ["2027-06-05"]);
  assert.deepEqual(datesDe("france", "immaculate_heart_of_mary", 2033), ["2033-06-25"]);
  // Lyon 2035: the feast of Saints Pothinus, Blandina and companions, not the memorial, on 2 June.
  const lyon = "pothinus_of_lyon_bishop_blandina_of_lyon_virgin_and_companions_martyrs";
  assert.equal(principal("lyon", "2035-06-02").id, lyon);
  assert.equal(principal("lyon", "2035-06-02").rank, "FEAST");
  assert.equal(principal("france", "2035-06-02").id, "immaculate_heart_of_mary");
});

test("2033: the Sacred Heart on 24 June, the Nativity of John the Baptist anticipated to Thursday 23 (as in 2022)", () => {
  for (const id of Object.keys(calendriers)) {
    assert.equal(principal(id, "2033-06-23").id, "nativity_of_john_the_baptist", id);
    assert.equal(principal(id, "2033-06-24").id, "most_sacred_heart_of_jesus", id);
    assert.equal(principal(id, "2033-06-25").id, "immaculate_heart_of_mary", id);
  }
  // Perpignan: John the Baptist is the principal patron, under his own name.
  assert.match(principal("perpignan-elne", "2033-06-23").name, /Perpignan/);
});

test("2035: Saint Joseph on Saturday 17 March, before Palm Sunday, since 19 March is Holy Monday", () => {
  for (const id of Object.keys(calendriers)) {
    assert.equal(principal(id, "2035-03-17").id, "joseph_spouse_of_mary", id);
    assert.equal(principal(id, "2035-03-19").id, "holy_monday", id);
  }
  // Other years stay as they were: Sunday of Lent → Monday 20 March.
  assert.deepEqual(datesDe("france", "joseph_spouse_of_mary", 2028), ["2028-03-20"]);
  assert.deepEqual(datesDe("france", "joseph_spouse_of_mary", 2034), ["2034-03-20"]);
  assert.deepEqual(datesDe("france", "joseph_spouse_of_mary", 2026), ["2026-03-19"]);
});

test("Vannes 2035: Saint Joseph takes 17 March; the dedication of the cathedral, a feast there, is omitted", () => {
  assert.equal(principal("vannes", "2035-03-17").id, "joseph_spouse_of_mary");
  assert.match(principal("vannes", "2034-03-17").name, /^Dédicace de la cathédrale/);
});

test("an impeded proper solemnity moves to the closest free day (universal norms, no. 60)", () => {
  // Lyon 2030: 28 June is the Sacred Heart, 29 Peter and Paul, 30 a Sunday: Thursday 27 is closer than Monday 1 July.
  assert.equal(principal("lyon", "2030-06-28").id, "most_sacred_heart_of_jesus");
  assert.deepEqual(datesDe("lyon", "irenaeus_of_lyon_bishop", 2030), ["2030-06-27"]);
  assert.equal(principal("lyon", "2030-06-27").id, "irenaeus_of_lyon_bishop");
  assert.deepEqual(datesDe("lyon", "irenaeus_of_lyon_bishop", 2031), ["2031-06-28"]);
  // Paris and Nanterre 2027: 3 January is the Epiphany. 2 and 4 are as close: the following day is kept.
  for (const id of ["paris", "nanterre"]) {
    assert.equal(principal(id, "2027-01-03").id, "epiphany_of_the_lord", id);
    assert.equal(principal(id, "2027-01-04").id, "genevieve_of_paris_virgin", id);
  }
  // Lourdes sanctuary: 11 February is Ash Wednesday in 2032, the 1st Sunday of Lent in 2035.
  assert.equal(principal("lourdes-sanctuary", "2032-02-11").id, "ash_wednesday");
  assert.equal(principal("lourdes-sanctuary", "2032-02-12").id, "our_lady_of_lourdes");
  // A Sunday of Lent: the following Monday (no. 5).
  assert.equal(principal("lourdes-sanctuary", "2035-02-11").id, "lent_1_sunday");
  assert.equal(principal("lourdes-sanctuary", "2035-02-12").id, "our_lady_of_lourdes");
});

test("the Immaculate Heart of Mary leaves the other memorial of the day as an optional one (Notification of 8 December 1998)", () => {
  const facultatives = (id: string, iso: string) => jourLisible(jours[id]?.[iso] ?? [], []).facultatives;
  for (const [iso, nom] of [["2026-06-13", /Saint Antoine/], ["2027-06-05", /Saint Boniface/], ["2031-06-21", /Saint Louis de Gonzague/]] as const) {
    assert.equal(principal("france", iso).id, "immaculate_heart_of_mary", iso);
    assert.equal(facultatives("france", iso).length, 1, iso);
    assert.match(facultatives("france", iso)[0] ?? "", nom, iso);
  }
  // A proper memorial too: Saint Émilie de Vialar in Albi; in Toulouse, Saint Aventin holds 13 June.
  assert.match(facultatives("albi", "2034-06-17").join(), /Vialar/);
  assert.match(facultatives("toulouse", "2026-06-13").join(), /^Saint Aventin[^;]*$/);
  assert.equal(facultatives("toulouse", "2026-06-13").length, 1);
});

test("an obligatory memorial on a weekday of Lent is an optional one (universal norms, no. 14)", () => {
  const jour = (iso: string) => jourLisible(jours.france?.[iso] ?? [], []);
  // 7 March 2026 and 23 February 2026 are weekdays of Lent.
  assert.equal(jour("2026-03-07").rang, "férie");
  assert.match(jour("2026-03-07").facultatives.join(), /Perpétue/);
  assert.match(jour("2026-02-23").facultatives.join(), /Polycarpe/);
  // Out of Lent, it stays the celebration of the day; on Ash Wednesday and in Holy Week, it is omitted.
  assert.equal(jour("2026-02-10").rang, "mémoire");
  for (const [iso, j] of Object.entries(jours.france ?? {})) {
    if (j[0]?.periods.some((p) => String(p) === "HOLY_WEEK") || j[0]?.id === "ash_wednesday") assert.deepEqual(jour(iso).facultatives, [], iso);
  }
});

test("a memorial never removes a Sunday (Toulouse, Saint Aventin, 13 June)", () => {
  for (const iso of ["2027-06-13", "2032-06-13"]) {
    assert.deepEqual(jourLisible(jours.toulouse?.[iso] ?? [], []), jourLisible(jours.france?.[iso] ?? [], []), iso);
    assert.equal(principal("toulouse", iso).rank, "SUNDAY", iso);
  }
  assert.equal(principal("toulouse", "2028-06-13").id, "aventin_of_larboust_martyr");
});

test("an optional solemnity on an Ordinary Sunday is kept next to it (Nîmes, dedication of churches, 14 November)", () => {
  for (const iso of ["2027-11-14", "2032-11-14"]) {
    assert.equal(principal("nimes", iso).rank, "SUNDAY", iso);
    assert.ok(jours.nimes?.[iso]?.some((c) => c.id === "dedication_of_consecrated_churches"), iso);
  }
});

test("past years agree with the AELF and the Dicastery (2008, 2017, 2019, 2022)", async () => {
  const passe = await genererJours(France_Fr, [2008, 2017, 2019, 2022]);
  const id = (iso: string) => passe[iso]?.[0]?.id;
  // 2008: 19 March on Holy Wednesday → Saturday 15; 25 March in the Easter octave → Monday 31.
  assert.equal(id("2008-03-15"), "joseph_spouse_of_mary");
  assert.equal(id("2008-03-18"), "holy_tuesday");
  assert.equal(id("2008-03-31"), "annunciation_of_the_lord");
  // The Immaculate Heart of Mary gives way to John the Baptist (2017) and to Peter and Paul (2019).
  assert.equal(id("2017-06-24"), "nativity_of_john_the_baptist");
  assert.equal(id("2019-06-29"), "peter_and_paul_apostles");
  // 2022: the Sacred Heart on 24 June, John the Baptist on Thursday 23.
  assert.equal(id("2022-06-23"), "nativity_of_john_the_baptist");
  assert.equal(id("2022-06-24"), "most_sacred_heart_of_jesus");
});

test("le Jeudi saint : blanc, Triduum pascal, comme le Vendredi saint", () => {
  for (const iso of ["2026-04-02", "2027-03-25", "2035-03-22"]) {
    const jour = jourLisible(jours.france?.[iso] ?? [], []);
    assert.deepEqual([jour.nom, jour.rang, jour.couleurs, jour.temps], ["Jeudi Saint", "triduum", ["blanc"], "Triduum pascal"], iso);
  }
});

test("saint Grégoire de Nazianze, pas « Naziance »", () => {
  assert.match(jourLisible(jours.france?.["2026-01-02"] ?? [], []).nom, /Nazianze/);
  assert.deepEqual(jourLisible(jours.france?.["2026-06-09"] ?? [], []).facultatives, ["Saint Ephrem, diacre et docteur de l’Église"]);
});
