/**
 * Protección de los catálogos (proveedores, categorías, planilla, vajilla).
 * Control guarda todo el catálogo en una sola fila, así que un guardado con datos
 * viejos o de fábrica pisaba lo bueno. Estas reglas son puras para poder probarlas.
 */

export interface CatalogShape {
  vendors?: { name?: string }[];
  categories?: string[];
  payrollEmployees?: { name?: string }[];
  tablewareItems?: unknown[];
}

export interface GuardResult {
  /** 'ok' guarda; 'conflicto' otro equipo guardó antes; 'sin-base' nunca se cargó la nube; 'pregunta' pide confirmación */
  estado: 'ok' | 'conflicto' | 'sin-base' | 'pregunta';
  motivos: string[];
}

const len = (a?: unknown[]) => (Array.isArray(a) ? a.length : 0);
const norm = (s: string) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/**
 * @param baseline updatedAt de la nube cuando ESTA PC la cargó o guardó por última vez (null = nunca se cargó)
 * @param prevUpdatedAt updatedAt que hay ahora en la nube (undefined si la fila aún no existe)
 */
export function evaluarGuardadoCatalogo(
  baseline: string | null,
  prevUpdatedAt: string | undefined,
  prev: CatalogShape,
  next: CatalogShape,
  prevExiste: boolean
): GuardResult {
  if (!prevExiste) return { estado: 'ok', motivos: [] };
  if (baseline === null) {
    return { estado: 'sin-base', motivos: ['Esta PC no pudo leer los catálogos de la nube.'] };
  }
  if ((prevUpdatedAt || '') !== baseline) {
    return { estado: 'conflicto', motivos: ['Otra PC guardó cambios en los catálogos después de que esta los cargó.'] };
  }

  const motivos: string[] = [];

  const pv = len(prev.vendors);
  const nv = len(next.vendors);
  if (pv >= 10 && nv < pv * 0.7) motivos.push(`Quitaría ${pv - nv} de ${pv} proveedores.`);

  const pc = prev.categories || [];
  const nc = new Set((next.categories || []).map(norm));
  if (pc.length >= 8) {
    const perdidas = pc.filter((c) => !nc.has(norm(c))).length;
    if (perdidas > pc.length * 0.3) motivos.push(`Cambiaría ${perdidas} de ${pc.length} categorías.`);
  }

  const pe = len(prev.payrollEmployees);
  const ne = len(next.payrollEmployees);
  if (pe - ne >= 2) motivos.push(`Quitaría ${pe - ne} personas de la planilla.`);

  const pt = len(prev.tablewareItems);
  const nt = len(next.tablewareItems);
  if (pt >= 5 && nt < pt * 0.5) motivos.push(`Quitaría ${pt - nt} artículos de menaje.`);

  return motivos.length > 0 ? { estado: 'pregunta', motivos } : { estado: 'ok', motivos: [] };
}
