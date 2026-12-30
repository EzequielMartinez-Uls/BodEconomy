import { CashShift, PettyCashTransaction, isOpeningPettyCashTx } from '../types';
import { extractLocalDateStr } from './dateUtils';

/**
 * Fórmula única de ventas y ganancia del día (reglas confirmadas por Ezequiel, 2026-10-24).
 *
 *   Efectivo real   = dinero contado en gaveta al cierre (C$ + US$ a la tasa) − fondo de apertura + pagos y salidas del día
 *   Ventas totales  = efectivo real + tarjetas + transferencias + PedidosYa + otros ingresos
 *   Comisiones      = tarjetas × % de tarjeta + PedidosYa × % de PedidosYa (desde formulaVersion 4; Ezequiel, 2026-12-16)
 *   Ganancia        = ventas totales − gastos del día (efectivo + transferencia + tarjeta) − propina entregada − comisiones
 *
 * El fondo de apertura es plata de ayer que ya estaba en la gaveta: no es venta de hoy. Desde la v1.0.68
 * (formulaVersion 3) se resta; antes se contaba dos veces (unos C$ 41,500 en octubre-noviembre).
 * Los cierres viejos (formulaVersion 2 o sin versión) se quedan como se guardaron.
 *
 * Gastos que no son de operación (retiro de socios y préstamos) salen de caja chica, pero no bajan la ganancia.
 *
 * Pantallas, actas impresas y reportes usan esta misma función para que nunca den números distintos.
 */
export interface DayExpenses {
  cash: number;
  transfer: number;
  card: number;
  total: number; // solo gastos de operación
  fueraOperacion?: number; // retiro de socios y préstamos: salen de caja chica pero no son gasto
}

/** Categorías que salen de caja chica pero no son gasto del negocio. */
export const CATEGORIAS_FUERA_OPERACION = ['RETIRO_SOCIOS', 'PRESTAMOS'];

/** Comisión por defecto de todas las tarjetas (Banpro, Lafise, Ficohsa, BAC) y de PedidosYa, en %. */
export const COMISION_TARJETA_PCT_DEFECTO = 5;
export const COMISION_PEDIDOSYA_PCT_DEFECTO = 17;
/** Desde esta versión de fórmula la ganancia descuenta comisiones; los cierres anteriores se quedan como estaban. */
export const FORMULA_CON_COMISIONES = 4;

export function calcularComisiones(tarjetas: number, pedidosYa: number, tarjetaPct: number, pedidosYaPct: number) {
  const tarjeta = round2((tarjetas || 0) * ((tarjetaPct || 0) / 100));
  const pedidosYaCom = round2((pedidosYa || 0) * ((pedidosYaPct || 0) / 100));
  return { tarjeta, pedidosYa: pedidosYaCom, total: round2(tarjeta + pedidosYaCom) };
}

export interface DayProfitInput {
  efectivoContado: number; // C$ + US$ convertidos, contados en gaveta al cierre
  pagosSalidas: number; // "Pagos y salidas" del día (TEGA)
  fondoApertura?: number; // fondo con que abrió la gaveta (C$ + US$ a la tasa); se resta del efectivo
  tarjetas: number;
  transferencias: number;
  pedidosYa: number;
  otrosIngresos: number;
  gastos: DayExpenses;
  propinaEntregada: number; // propina que sale de Caja General para el personal (0 si no se pagó)
  comisionTarjetaPct?: number; // % que cobra el banco por tarjeta; sin valor = no se descuenta (cierres viejos)
  comisionPedidosYaPct?: number; // % que cobra PedidosYa; sin valor = no se descuenta
}

export interface DayProfit {
  efectivoReal: number;
  ventasTotales: number;
  totalGastos: number;
  propinaEntregada: number;
  comisiones: number; // comisión de tarjetas + PedidosYa (ya restada de la ganancia)
  comisionTarjetas: number;
  comisionPedidosYa: number;
  ganancia: number;
  margen: number; // % de la ganancia sobre las ventas totales
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function calculateDayProfit(input: DayProfitInput): DayProfit {
  const efectivoReal = round2((input.efectivoContado || 0) - (input.fondoApertura || 0) + (input.pagosSalidas || 0));
  const ventasTotales = round2(
    efectivoReal + (input.tarjetas || 0) + (input.transferencias || 0) + (input.pedidosYa || 0) + (input.otrosIngresos || 0)
  );
  const totalGastos = round2(input.gastos.total);
  const propinaEntregada = round2(input.propinaEntregada || 0);
  const com = calcularComisiones(input.tarjetas, input.pedidosYa, input.comisionTarjetaPct || 0, input.comisionPedidosYaPct || 0);
  const ganancia = round2(ventasTotales - totalGastos - propinaEntregada - com.total);
  return {
    comisiones: com.total,
    comisionTarjetas: com.tarjeta,
    comisionPedidosYa: com.pedidosYa,
    efectivoReal,
    ventasTotales,
    totalGastos,
    propinaEntregada,
    ganancia,
    margen: ventasTotales > 0 ? (ganancia / ventasTotales) * 100 : 0,
  };
}

/** Gastos de caja chica de una fecha, separados por medio de pago. */
export function sumDayExpenses(transactions: PettyCashTransaction[], date: string): DayExpenses {
  let cash = 0;
  let transfer = 0;
  let card = 0;
  let fuera = 0;
  for (const t of transactions || []) {
    if (t.type !== 'EXPENSE' || extractLocalDateStr(t.date) !== date) continue;
    if (CATEGORIAS_FUERA_OPERACION.includes(String(t.category))) {
      fuera += t.amount || 0;
      continue;
    }
    if (t.method === 'TRANSFER') transfer += t.amount || 0;
    else if (t.method === 'CARD') card += t.amount || 0;
    else cash += t.amount || 0;
  }
  return { cash: round2(cash), transfer: round2(transfer), card: round2(card), total: round2(cash + transfer + card), fueraOperacion: round2(fuera) };
}

/**
 * Porcentajes de comisión de un turno: los guardados en el cierre (versión 4+) o, en días anteriores,
 * los de siempre (tarjetas 5 %, PedidosYa 17 %), para que la ganancia que se ve sea la real en todos los días.
 */
export function comisionesDelTurno(shift?: Pick<CashShift, 'formulaVersion' | 'comisionTarjetaPct' | 'comisionPedidosYaPct'> | null) {
  const guardado = (shift?.formulaVersion || 0) >= FORMULA_CON_COMISIONES;
  return {
    comisionTarjetaPct: guardado ? shift?.comisionTarjetaPct ?? COMISION_TARJETA_PCT_DEFECTO : COMISION_TARJETA_PCT_DEFECTO,
    comisionPedidosYaPct: guardado ? shift?.comisionPedidosYaPct ?? COMISION_PEDIDOSYA_PCT_DEFECTO : COMISION_PEDIDOSYA_PCT_DEFECTO,
  };
}

/** Total de tarjetas de un turno (por banco si no hay total). */
function tarjetasDelTurno(shift: CashShift): number {
  return shift.totalCards ?? (shift.cardsBAC || 0) + (shift.cardsFicohsa || 0) + (shift.cardsBanpro || 0) + (shift.cardsLafise || 0);
}

/** Ganancia guardada en un cierre viejo (bruta) → ganancia real. En cierres versión 4+ ya trae la comisión descontada. */
export function gananciaRealGuardada(shift: CashShift, gananciaGuardada: number): number {
  if ((shift.formulaVersion || 0) >= FORMULA_CON_COMISIONES) return gananciaGuardada;
  const p = comisionesDelTurno(shift);
  return round2(gananciaGuardada - calcularComisiones(tarjetasDelTurno(shift), shift.salesPedidosYa || 0, p.comisionTarjetaPct, p.comisionPedidosYaPct).total);
}

/** Ganancia de un turno ya guardado, con los gastos de caja chica de ese día. */
export function calculateShiftProfit(shift: CashShift, transactions: PettyCashTransaction[]): DayProfit {
  return calculateDayProfit({
    efectivoContado: shift.actualCashNIO ?? shift.totalClosingEquivNIO ?? 0,
    pagosSalidas: shift.loyversePaidOut || 0,
    fondoApertura: (shift.formulaVersion || 0) >= 3 ? shift.totalOpeningEquivNIO || 0 : 0,
    tarjetas: tarjetasDelTurno(shift),
    transferencias: shift.salesBankTransfers || 0,
    pedidosYa: shift.salesPedidosYa || 0,
    otrosIngresos: shift.otherIncome || 0,
    gastos: sumDayExpenses(transactions, shift.date),
    propinaEntregada: shift.tipPaid ? shift.tipDistributedTotal ?? shift.totalTipCollected ?? 0 : 0,
    ...comisionesDelTurno(shift),
  });
}

export interface ActTransactionRow {
  id: string;
  hora: string;
  categoria: string;
  concepto: string;
  proveedor: string;
  metodo: string;
  monto: number;
  tipo: 'INGRESO' | 'GASTO';
}

/**
 * Filas de caja chica para la hoja 2 del acta de cierre: en orden de hora, sin el traslado de
 * apertura (ya va dentro del fondo inicial; contarlo otra vez inflaba el saldo) y sin repetir
 * el concepto cuando es igual al proveedor.
 */
export function buildActTransactions(transactions: PettyCashTransaction[], date: string): ActTransactionRow[] {
  return (transactions || [])
    .filter((t) => extractLocalDateStr(t.date) === date && !isOpeningPettyCashTx(t))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map((t) => {
      const notes = (t.notes || '').trim();
      const vendor = (t.vendor || '').trim();
      return {
        id: t.id,
        hora: new Date(t.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        categoria: t.category,
        concepto: notes && notes !== vendor ? `${vendor} - ${notes}` : vendor,
        proveedor: t.vendor,
        metodo: t.method === 'CASH' || !t.method ? 'Efectivo' : t.method === 'CARD' ? 'Tarjeta' : 'Transferencia',
        monto: t.amount,
        tipo: t.type === 'INFLOW' ? 'INGRESO' : 'GASTO',
      };
    });
}
