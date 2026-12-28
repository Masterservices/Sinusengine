/** Valeur que JSON sait représenter sans perte. */
export type JsonValue = string | number | boolean | null | readonly JsonValue[] | { readonly [key: string]: JsonValue };

/** Informations libres : titre, auteur, réglages d'un outil… Le Core les conserve sans les interpréter. */
export type Metadata = { readonly [key: string]: JsonValue };

const MAX_DEPTH = 32;

/** Refuse ce que JSON perdrait ou changerait en silence. */
export function assertMetadata(value: unknown): asserts value is Metadata {
  if (!isPlainObject(value)) throw new RangeError("les métadonnées doivent être un objet simple");
  check(value, 0);
}

function check(value: unknown, depth: number): void {
  if (depth > MAX_DEPTH) throw new RangeError("métadonnées trop imbriquées");
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number" && Number.isFinite(value) && !Object.is(value, -0)) return;
  if (Array.isArray(value)) {
    // Une case vide deviendrait null : l'index la rend visible.
    for (let i = 0; i < value.length; i++) check(value[i], depth + 1);
  } else if (isPlainObject(value)) {
    for (const item of Object.values(value)) check(item, depth + 1);
  } else {
    throw new RangeError("les métadonnées contiennent une valeur que JSON ne peut pas garder");
  }
}

function isPlainObject(value: unknown): value is object {
  if (typeof value !== "object" || value === null) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  // Object.prototype est le seul prototype sans parent : cela accepte aussi les objets d'une autre fenêtre.
  return prototype === null || Object.getPrototypeOf(prototype) === null;
}

/** JSON en ASCII pur : les autres caractères sont écrits \uXXXX. */
export function encodeMetadata(metadata: Metadata): Uint8Array {
  assertMetadata(metadata);
  const text = JSON.stringify(metadata).replace(/[\u007f-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  return Uint8Array.from(text, (c) => c.charCodeAt(0));
}

export function decodeMetadata(bytes: Uint8Array): Metadata {
  let text = "";
  for (const byte of bytes) {
    if (byte > 126) throw new RangeError("métadonnées illisibles");
    text += String.fromCharCode(byte);
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new RangeError("métadonnées illisibles");
  }
  assertMetadata(value);
  return value;
}
