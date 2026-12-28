/** Version pour navigateur : rien n'est gardé après la fermeture. */
let kept = "";
export const readJournal = (): string => kept;
export const writeJournal = (text: string): void => void (kept = text);
