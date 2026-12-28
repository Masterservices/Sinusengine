import { File, Paths } from "expo-file-system";

/** Résultats d'une page de mesure, dans le dossier privé de l'application : ils survivent à une fermeture. Rien n'est envoyé. */
const fileOf = (name: string) => new File(Paths.document, `${name}.json`);
export function readJournal(name = "limites"): string {
  const file = fileOf(name);
  return file.exists ? file.textSync() : "";
}
export function writeJournal(text: string, name = "limites"): void {
  const file = fileOf(name);
  if (!file.exists) file.create();
  file.write(text);
}
