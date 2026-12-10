export type MattersViewMode = "fichas" | "tabla" | "kanban";

export const MATTERS_VIEW_KEY = "rdp.matters.vista";
export const MATTERS_SCOPE_KEY = "rdp.matters.alcance";

export type MattersScope = "mis" | "todos";

export function parseMattersView(raw: string | null | undefined): MattersViewMode {
  if (raw === "tabla" || raw === "kanban" || raw === "fichas") return raw;
  if (raw === "tablero") return "kanban";
  return "fichas";
}

export function parseMattersScope(raw: string | null | undefined): MattersScope {
  return raw === "todos" ? "todos" : "mis";
}

export function readMattersViewPref(): MattersViewMode | null {
  if (typeof window === "undefined") return null;
  try {
    return parseMattersView(localStorage.getItem(MATTERS_VIEW_KEY));
  } catch {
    return null;
  }
}

export function writeMattersViewPref(view: MattersViewMode) {
  try {
    localStorage.setItem(MATTERS_VIEW_KEY, view);
  } catch {
    /* ignore */
  }
}

export function readMattersScopePref(): MattersScope | null {
  if (typeof window === "undefined") return null;
  try {
    const v = localStorage.getItem(MATTERS_SCOPE_KEY);
    return v ? parseMattersScope(v) : null;
  } catch {
    return null;
  }
}

export function writeMattersScopePref(scope: MattersScope) {
  try {
    localStorage.setItem(MATTERS_SCOPE_KEY, scope);
  } catch {
    /* ignore */
  }
}
