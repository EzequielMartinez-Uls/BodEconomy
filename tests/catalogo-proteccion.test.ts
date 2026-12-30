import { describe, test, expect } from 'vitest';
import { evaluarGuardadoCatalogo } from '../src/services/catalogGuard';

const nombres = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `x${i}` }));
const cats = (n: number) => Array.from({ length: n }, (_, i) => `CAT${i}`);
const prev = { vendors: nombres(60), categories: cats(22), payrollEmployees: nombres(11), tablewareItems: [] };

describe('protección de catálogos', () => {
  test('sin haber leído la nube no se guarda', () => {
    expect(evaluarGuardadoCatalogo(null, 'T1', prev, prev, true).estado).toBe('sin-base');
  });
  test('si otra PC guardó después, se bloquea', () => {
    expect(evaluarGuardadoCatalogo('T1', 'T2', prev, prev, true).estado).toBe('conflicto');
  });
  test('un cambio normal pasa', () => {
    const next = { ...prev, vendors: nombres(59), payrollEmployees: nombres(10) };
    expect(evaluarGuardadoCatalogo('T1', 'T1', prev, next, true).estado).toBe('ok');
  });
  test('cargar el catálogo de fábrica pregunta antes de guardar', () => {
    const fabrica = { vendors: nombres(40), categories: ['GAS_LICUADO', 'PANES', 'MARISCOS'], payrollEmployees: nombres(8) };
    const r = evaluarGuardadoCatalogo('T1', 'T1', prev, fabrica, true);
    expect(r.estado).toBe('pregunta');
    expect(r.motivos.length).toBeGreaterThanOrEqual(3);
  });
  test('quitar 3 personas de la planilla de golpe pregunta', () => {
    const next = { ...prev, payrollEmployees: nombres(8) };
    expect(evaluarGuardadoCatalogo('T1', 'T1', prev, next, true).estado).toBe('pregunta');
  });
  test('la primera vez (fila inexistente) se permite', () => {
    expect(evaluarGuardadoCatalogo(null, undefined, {}, prev, false).estado).toBe('ok');
  });
});
