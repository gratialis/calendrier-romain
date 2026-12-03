// Noms romcal disgracieux ou fautifs, corrigés par motif sur le nom localisé de chaque Célébration.
// Coquilles à signaler à romcal.
const RETOUCHES_NOMS_FR: [RegExp, string][] = [
  [/ and /g, " et "], // coquille romcal : « Saints Michel, Gabriel and Raphaël »
  [/\bNaziance\b/g, "Nazianze"],
  [/, (\(†)/, " $1"], // « Saint Ephrem, diacre et docteur de l’Église, († 373) »
  [/\bvierge Marie\b/g, "Vierge Marie"], // la Vierge Marie, pas une sainte vierge
  [/^(\d+) décembre$/, "$1 décembre, férie de l’Avent"], // féries privilégiées du 17 au 24 décembre
  [/^(\d+) janvier$/, "$1 janvier, temps de Noël"], // féries entre le 1er janvier et l'Épiphanie
  // Coquilles des propres diocésains de romcal.
  [/^Bienheureux\. /, "Bienheureux "],
  [/^Saint Brigide\b/, "Sainte Brigide"],
  [/Adélaîde/g, "Adélaïde"],
  [/^(Saint Chrysole, martyr) \(IIIe s\.\)$/, "$1"],
  [/^(Saint Donat, prêtre et ermite) \(† v\. 522\)(, et saint May)/, "$1$2"],
  // Coquilles du calendrier de Belgique.
  [/, Missionnaire, /, ", missionnaire, "],
  [/Jésuite Belge/, "jésuite belge"],
  [/religieuse Augustine/, "religieuse augustine"],
  [/et Missionnaire Picpus/, "et missionnaire de Picpus"],
];

export function retoucherNom(nom: string): string {
  return RETOUCHES_NOMS_FR.reduce((n, [motif, remplacement]) => n.replace(motif, remplacement), nom);
}
