/** Textes de l'essai de longueur. Taille choisie pour que tout reste visible dans le cadre de 800 × 450 : aucune lettre n'est coupée. */
const TEXT = "Au matin, la brume quitte lentement la baie. Les pêcheurs déplient leurs filets, vérifient les nœuds, puis poussent la barque vers le large. Où vont-ils ? Personne ne le demande : chacun connaît déjà la réponse. Le phare s’éteint, une cloche sonne sept fois, et les volets s’ouvrent un à un sur la place. Un enfant compte les mouettes ; il s’arrête à vingt-trois, hésite, recommence. Plus loin, près du quai, l’affiche du théâtre flotte au vent. Ce soir, dit-elle, on jouera une pièce ancienne, sans décor ni musique. ";

const cut = (length: number) => TEXT.repeat(Math.ceil(length / TEXT.length)).slice(0, length).trimEnd();

export const LONG_TEXTS = {
  "250 caractères": { text: cut(250), size: 41 },
  "500 caractères": { text: cut(500), size: 28 },
  "1 000 caractères": { text: cut(1000), size: 21 },
  "2 000 caractères": { text: cut(2000), size: 15 },
} as const;
export type LongName = keyof typeof LONG_TEXTS;
export const LONG_NAMES = Object.keys(LONG_TEXTS) as LongName[];
