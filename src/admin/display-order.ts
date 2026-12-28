export const displayOrderKeys = {
  menu: 'admin_menu_order',
  features: 'admin_feature_order',
} as const;

export type DisplayOrderScope = keyof typeof displayOrderKeys;
export type DisplayRow = { id: string; label: string; items?: DisplayRow[] };

export function readDisplayOrder(raw?: string): string[] {
  if (!raw) return [];
  try {
    const ids = JSON.parse(raw);
    return Array.isArray(ids) && ids.every(id => typeof id === 'string') ? [...new Set<string>(ids.map(id => id === 'inquiries' ? 'forms' : id))] : [];
  } catch {
    return [];
  }
}

export function inDisplayOrder<T extends { id: string }>(rows: T[], order: readonly string[]) {
  const rank = new Map(order.map((id, index) => [id, index]));
  return [...rows].sort((a, b) => (rank.get(a.id) ?? order.length) - (rank.get(b.id) ?? order.length));
}

export function displayOrderIds(rows: DisplayRow[]) {
  return rows.flatMap(row => [row.id, ...(row.items ?? []).map(item => item.id)]);
}

// The editor sends groups followed by their children. A group can move as a
// whole, but a menu item cannot be reassigned to another group.
export function updatedDisplayOrder(rows: DisplayRow[], stored: string[], previous: unknown, next: unknown, defaults?: DisplayRow[]) {
  const current = displayOrderIds(rows);
  if (!Array.isArray(previous) || previous.length !== current.length || previous.some((id, i) => id !== current[i])) return null;
  if (!Array.isArray(next) || next.length !== current.length || new Set(next).size !== current.length) return null;
  if (defaults) {
    const expected = displayOrderIds(defaults);
    return expected.length === next.length && expected.every((id, index) => id === next[index]) ? [] : null;
  }
  let offset = 0;
  while (offset < next.length) {
    const id = next[offset++];
    const row = rows.find(row => row.id === id);
    if (!row) return null;
    const children = row.items ?? [];
    for (let i = 0; i < children.length; i++) {
      if (!children.some(child => child.id === next[offset])) return null;
      offset++;
    }
  }
  // Keep the positions of temporarily disabled modules for their next activation.
  const visible = new Set(current);
  let index = 0;
  const merged = stored.map(id => visible.has(id) ? next[index++] : id);
  return [...merged, ...next.slice(index)] as string[];
}
