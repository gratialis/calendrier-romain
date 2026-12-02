import { test } from "node:test";
import assert from "node:assert/strict";
import { lireCsv, lirePropre, appliquerPropre, slug } from "../src/propre.ts";

const ENTETE = "id,mois,jour,nom,rang,titre,couleur,statut,source\n";

test("lireCsv gère guillemets, virgules et guillemets doublés", () => {
  assert.deepEqual(lireCsv('a,b\n"x, y","il dit ""oui"""\n'), [["a", "b"], ["x, y", 'il dit "oui"']]);
});

test("lirePropre convertit rang + titre en préséance romcal", () => {
  const c = lirePropre(
    ENTETE +
      "vincent_ferrer_priest,5,5,,fête,,blanc,confirmé,\n" +
      ",7,26,Sainte Anne,fête,patron de la région,,à vérifier,\n" +
      ",3,3,Saint Test,mémoire,patron secondaire du diocèse,rouge,,\n" +
      ",6,1,Saint Facultatif,mémoire facultative,,,,\n",
  );
  assert.deepEqual(c.map((x) => x.precedence), [
    "PROPER_FEAST_8F",
    "PROPER_FEAST__PRINCIPAL_PATRON_OF_A_REGION_8C",
    "PROPER_MEMORIAL__SECOND_PATRON_11A",
    "OPTIONAL_MEMORIAL_12",
  ]);
  assert.equal(c[0]?.id, "vincent_ferrer_priest");
  assert.equal(c[0].nom, undefined);
  assert.equal(c[1]?.id, "sainte_anne");
  assert.equal(c[2]?.couleur, "RED");
  assert.equal(c[2].statut, "à vérifier");
});

test("lirePropre ignore les lignes commentées par #", () => {
  assert.equal(lirePropre(ENTETE + "# commentaire,,,,,,,,\n,1,2,Saint X,fête,,,,\n").length, 1);
});

test("lirePropre donne une erreur lisible avec le numéro de ligne", () => {
  assert.throws(() => lirePropre(ENTETE + ",13,1,Saint X,fête,,,,\n"), /ligne 2 : mois invalide/);
  assert.throws(() => lirePropre(ENTETE + ",1,1,Saint X,fete,,,,\n"), /rang « fete » inconnu/);
  assert.throws(() => lirePropre(ENTETE + ",1,1,Saint X,mémoire,patron de la région,,,\n"), /titre « patron de la région » impossible/);
  assert.throws(() => lirePropre(ENTETE + ",1,1,Saint X,fête,,jaune,,\n"), /couleur « jaune » inconnue/);
  assert.throws(() => lirePropre("id,mois\n"), /Colonne manquante/);
});

test("slug retire accents et ponctuation", () => {
  assert.equal(slug("Saint Patern, évêque de Vannes"), "saint_patern_eveque_de_vannes");
});

test("appliquerPropre ajoute une entrée sans muter le calendrier de base", () => {
  const base = { calendarName: "france", inputs: { x: [{ dateDef: { month: 4, date: 5 } }] }, i18n: { names: {} } };
  const cal = appliquerPropre(base, [{ id: "x", mois: 5, jour: 5, precedence: "PROPER_FEAST_8F", nom: "X" }], "france__vannes");
  assert.equal(base.inputs.x.length, 1);
  assert.equal(cal.inputs.x.length, 2);
  assert.deepEqual(cal.inputs.x[1]?.dateDef, { month: 5, date: 5 });
  assert.equal(cal.i18n.names.x, "X");
  assert.equal(cal.calendarName, "france__vannes");
});
