/** Version pour navigateur : rien n'est gardé après la fermeture. */
const kept: { [name: string]: string } = {};
export const readJournal = (name = "limites"): string => kept[name] ?? "";
export const writeJournal = (text: string, name = "limites"): void => void (kept[name] = text);
