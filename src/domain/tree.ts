export interface TreeNode<T> {
  item: T;
  depth: number;
}

/**
 * Aplana una lista con relación padre-hijo en orden de árbol (padres antes que hijos, hermanos por nombre).
 * Tolera datos incoherentes: huérfanos y ciclos no se pierden ni provocan bucles infinitos.
 */
export function flattenTree<T>(
  items: T[],
  id: (t: T) => string,
  parentId: (t: T) => string | null,
  name: (t: T) => string,
): TreeNode<T>[] {
  const byParent = new Map<string | null, T[]>();
  for (const it of items) {
    const p = parentId(it);
    byParent.set(p, [...(byParent.get(p) ?? []), it]);
  }
  const byName = (a: T, b: T) => name(a).localeCompare(name(b), 'es', { sensitivity: 'base' });
  const result: TreeNode<T>[] = [];
  const visited = new Set<string>();

  const visit = (parent: string | null, depth: number) => {
    for (const it of [...(byParent.get(parent) ?? [])].sort(byName)) {
      if (visited.has(id(it))) continue;
      visited.add(id(it));
      result.push({ item: it, depth });
      visit(id(it), depth + 1);
    }
  };
  visit(null, 0);
  // Padre inexistente o ciclo: se muestran igualmente en el nivel superior.
  for (const it of items.filter((x) => !visited.has(id(x))).sort(byName)) {
    if (visited.has(id(it))) continue;
    visited.add(id(it));
    result.push({ item: it, depth: 0 });
    visit(id(it), 1);
  }
  return result;
}

/** Ids de todos los descendientes de rootId (sin incluirlo). Seguro ante ciclos. */
export function descendantIds<T>(
  items: T[],
  rootId: string,
  id: (t: T) => string,
  parentId: (t: T) => string | null,
): Set<string> {
  const found = new Set<string>();
  const pending = [rootId];
  while (pending.length > 0) {
    const current = pending.shift()!;
    for (const it of items) {
      if (parentId(it) === current && id(it) !== rootId && !found.has(id(it))) {
        found.add(id(it));
        pending.push(id(it));
      }
    }
  }
  return found;
}
