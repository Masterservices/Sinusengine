/* Lecture des journaux de la page Audit. Fonctions pures : rien n'est écrit ici. */

/** Un fichier du journal, tel que lu par Journal.kt. Le premier caractère de chaque ligne en donne la nature. */
export interface Session {
  readonly name: string;
  readonly size: number;
  /** Octets illisibles, laissés tels quels dans le fichier. */
  readonly damaged: number;
  readonly rows: readonly string[];
  /** Description des fichiers abîmés, vide sinon. */
  readonly about: string;
}
/** L : résultat. D : essai commencé, vide quand il est fini. R : début d'un nouveau groupe, le précédent est rangé. */
export type Kind = "L" | "D" | "R";

/** Début des lignes qui signalent un fichier abîmé : montrées aussi en haut de la page. */
export const DAMAGED = "JOURNAL ABÎMÉ";

/** Résultats, groupe par groupe. Le dernier est le groupe en cours. */
export function groups(sessions: readonly Session[]): string[][] {
  const all: string[][] = [[]];
  for (const s of sessions) {
    for (const row of s.rows) {
      if (row[0] === "R") all.push([]);
      if (row[0] !== "D" && row.length > 1) all[all.length - 1]!.push(row.slice(1));
    }
    if (s.damaged) all[all.length - 1]!.push(`${DAMAGED} : ${s.damaged} octets illisibles sur ${s.size} ; ${s.rows.length} lignes récupérées ; fichier gardé tel quel. ${s.about}`);
  }
  return all;
}

/** Essai resté ouvert dans un fichier : l'application s'est fermée pendant cet essai. */
export function unfinished(session: Session | undefined): string {
  return session?.rows.findLast((r) => r[0] === "D")?.slice(1) ?? "";
}

/** Journal d'une version précédente : ses lignes s'il est lisible, sinon tout ce qu'on peut en dire. */
export function oldLines(text: string, about: string): string[] {
  try {
    const value = JSON.parse(text) as { lines?: string[] } | string[];
    const lines = Array.isArray(value) ? value : value.lines;
    if (Array.isArray(lines)) return [...lines];
  } catch {
    // Décrit ci-dessous, et le fichier reste en place.
  }
  // Même coupé, le texte garde ses résultats : ils sont rendus lisibles sans rien inventer.
  return [`${DAMAGED}, gardé tel quel : ${about}`, ...text.replaceAll("\0", "").split('","').map((l) => l.replaceAll('\\"', '"')).filter(Boolean)];
}

/** Partage : au-delà d'environ un million d'octets, Android refuse et l'application se ferme. */
export function parts(lines: readonly string[], most = 150_000): string[] {
  const out: string[] = [];
  for (const line of lines) {
    const tail = out[out.length - 1];
    if (tail !== undefined && tail.length + line.length < most) out[out.length - 1] = `${tail}\n${line}`;
    else for (let i = 0; i === 0 || i < line.length; i += most) out.push(line.slice(i, i + most));
  }
  return out;
}
