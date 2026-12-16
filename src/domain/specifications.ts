/**
 * `specificationsJson` es un objeto JSON con atributos variables de un componente.
 * La interfaz lo edita como líneas "clave: valor"; al guardar, los valores se escriben como texto.
 */
export const EMPTY_SPECIFICATIONS = '{}';

export function isValidSpecifications(raw: string): boolean {
  try {
    const v: unknown = JSON.parse(raw);
    return typeof v === 'object' && v !== null && !Array.isArray(v);
  } catch {
    return false;
  }
}

/** Pares clave→valor; lista vacía si no es un objeto válido. Valores no textuales se muestran como JSON. */
export function decodeSpecifications(raw: string): Array<[string, string]> {
  if (!isValidSpecifications(raw)) return [];
  const obj = JSON.parse(raw) as Record<string, unknown>;
  return Object.entries(obj).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]);
}

export function encodeSpecifications(entries: Array<[string, string]>): string {
  return JSON.stringify(Object.fromEntries(entries));
}

export function specificationsToLines(raw: string): string {
  return decodeSpecifications(raw)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');
}

/** Interpreta "clave: valor" por líneas. null si alguna línea no vacía no tiene el formato o no tiene clave. */
export function parseSpecificationLines(text: string): Array<[string, string]> | null {
  const result: Array<[string, string]> = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '') continue;
    const idx = line.indexOf(':');
    if (idx <= 0) return null;
    const key = line.slice(0, idx).trim();
    if (key === '') return null;
    result.push([key, line.slice(idx + 1).trim()]);
  }
  return result;
}
