import { File, Paths } from "expo-file-system";

/** Résultats de la page Limites, dans le dossier privé de l'application : ils survivent à une fermeture. Rien n'est envoyé. */
const file = new File(Paths.document, "limites.json");
export const readJournal = (): string => (file.exists ? file.textSync() : "");
export function writeJournal(text: string): void {
  if (!file.exists) file.create();
  file.write(text);
}
