import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { AppState, CashShift, PettyCashShift, PettyCashTransaction, TablewareItem, TablewareLoss, isOpeningPettyCashTx, VendorItem } from './types';
import { loadState, saveState, INITIAL_STATE } from './services/storage';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ClosingSeal, ClosingSealInfo } from './components/ui/ClosingSeal';
import { Toaster, notify } from './components/ui/Toaster';
import { GeneralCashView } from './components/GeneralCashView';
import { PettyCashView } from './components/PettyCashView';
import { TablewareView } from './components/TablewareView';
import { DailyEarningsView } from './components/DailyEarningsView';
import { PayrollView } from './components/payroll/PayrollView';
import { ExpenseAnalyticsView } from './components/ExpenseAnalyticsView';
import { OpeningModal } from './components/OpeningModal';
import { ClosingModal } from './components/ClosingModal';
import { SettingsModal } from './components/SettingsModal';
import { AdminSelectModal } from './components/AdminSelectModal';
import { ExchangeRateModal } from './components/ExchangeRateModal';
import {
  syncOpenShiftToCloud,
  syncCloseShiftToCloud,
  syncTransactionToCloud,
  updateTransactionInCloud,
  deleteTransactionFromCloud,
  syncGeneralCashShiftToCloud,
  syncGeneralCashOpeningToCloud,
  syncUnifiedDayOpeningToCloud,
  syncCancelShiftToCloud,
  syncCancelPettyCashShiftToCloud,
  syncDeleteOpeningTransfersFromCloud,
  syncFullDayClosureToCloud,
  fetchFullCloudState,
  fetchCloudCatalogs,
  syncCatalogsToCloud,
  parseShiftFromJornada,
  mapCloudCategoryToLocal,
  isFondeoTransaction,
  processOutboxQueue,
  supabase,
  CLOUD_JORNADAS_LIMIT,
  CLOUD_GASTOS_LIMIT,
} from './services/supabaseSync';
import { keepOlderLocalShifts, keepOlderLocalTransactions } from './utils/cloudMerge';
import { getLocalTodayStr, getLocalDateTimeStr, extractLocalDateStr } from './utils/dateUtils';
import {
  TegaDatos,
  fetchTega,
  canalTega,
  tegaDesde,
  CREDITOS_TEGA_DESDE,
  salidaYaImportada,
  salidaComoTraslado,
  creditoComoIncidencia,
  idIncidenciaTega,
  recalcularServicioEnBorradores,
  turnoDeFecha,
  tegaConfigurado,
} from './services/tegaBridge';

export function App() {
  const [state, setState] = useState<AppState>(loadState);
  const [activeTab, setActiveTab] = useState<'generalCash' | 'pettyCash' | 'tableware' | 'dailyEarnings' | 'payroll' | 'expenseAnalytics'>('generalCash');
  const [payrollSubTab, setPayrollSubTab] = useState<'quincenal' | 'especial' | 'incidencias'>('quincenal');
  const [payrollHasUnsavedChanges, setPayrollHasUnsavedChanges] = useState(false);

  const handleGuardedTabChange = (nextTab: 'generalCash' | 'pettyCash' | 'tableware' | 'dailyEarnings' | 'payroll' | 'expenseAnalytics') => {
    if (nextTab === activeTab) return;
    if (activeTab === 'payroll' && payrollHasUnsavedChanges) {
      const proceed = window.confirm(
        '⚠️ Tienes cambios sin confirmar en la Planilla.\n\n¿Seguro que deseas salir de esta pestaña sin haber presionado "Confirmar Cambios"?\n(Presiona "Cancelar" para quedarte y confirmar tus cambios en la nube).'
      );
      if (!proceed) return;
      setPayrollHasUnsavedChanges(false);
    }
    setActiveTab(nextTab);
  };

  const handleGuardedPayrollSubTabChange = (nextSubTab: 'quincenal' | 'especial' | 'incidencias') => {
    if (activeTab === 'payroll' && nextSubTab !== payrollSubTab && payrollHasUnsavedChanges) {
      const proceed = window.confirm(
        '⚠️ Tienes cambios en la planilla que aún no has confirmado en la nube.\n\n¿Deseas cambiar de pestaña de todos modos?\n(Tus cambios se conservan en borrador local, pero recuerda presionar "Confirmar Cambios" para subirlos a la nube).'
      );
      if (!proceed) return;
    }
    setPayrollSubTab(nextSubTab);
  };


  // Modals
  const [openingModalOpen, setOpeningModalOpen] = useState(false);
  const [closingModalOpen, setClosingModalOpen] = useState(false);
  const [closingSeal, setClosingSeal] = useState<ClosingSealInfo | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [adminSelectModalOpen, setAdminSelectModalOpen] = useState(false);
  const [exchangeRateModalOpen, setExchangeRateModalOpen] = useState(false);

  // Estado del Actualizador Automático de Electron
  const [updateInfo, setUpdateInfo] = useState<{
    status: 'idle' | 'checking' | 'available' | 'downloading' | 'downloaded' | 'error';
    version?: string;
    progress?: number;
    errorMsg?: string;
  }>({ status: 'idle' });

  // Escuchar eventos de actualización de electron-updater
  useEffect(() => {
    if (!window.electronAPI) return;

    const unregAvail = window.electronAPI.onUpdateAvailable?.((info) => {
      setUpdateInfo({ status: 'available', version: info?.version });
    });

    const unregProg = window.electronAPI.onUpdateProgress?.((prog) => {
      setUpdateInfo((prev) => ({
        ...prev,
        status: 'downloading',
        progress: Math.round(prog?.percent || 0),
      }));
    });

    const unregDown = window.electronAPI.onUpdateDownloaded?.((info) => {
      setUpdateInfo({ status: 'downloaded', version: info?.version });
    });

    return () => {
      unregAvail?.();
      unregProg?.();
      unregDown?.();
    };
  }, []);

  // Auto-save on any state change
  useEffect(() => {
    saveState(state);
  }, [state]);

  // "Cierre anterior" para la apertura: solo días ANTERIORES a hoy. Si hoy quedó marcado
  // como cerrado (por error o carrera con la nube), no se debe tomar como "ayer": al volver
  // a abrir se corregía ese mismo día y la nube lo dejaba CERRADO otra vez (15-nov-2026).
  const todayStr = getLocalTodayStr();
  const lastClosedShift = useMemo(() => {
    const previous = state.shiftHistory.filter((s) => s.date < todayStr);
    const closed = previous.filter((s) => s.status === 'CLOSED');
    if (closed.length > 0) {
      return [...closed].sort((a, b) => b.date.localeCompare(a.date))[0];
    }
    return [...previous].sort((a, b) => b.date.localeCompare(a.date))[0] || null;
  }, [state.shiftHistory, todayStr]);

  const isSyncingRef = useRef(false);

  // Sincronización completa con Supabase (descarga estado oficial y fusiona sin perder datos locales offline)
  const syncFromCloud = useCallback(async (isSilent = true) => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    try {
      const { activeShift, activePettyShift, shiftHistory: cloudHistory, pettyCashShiftHistory: cloudPettyHistory, gastos, jornadasCount } = await fetchFullCloudState();
      setState((prev) => {
        const today = getLocalTodayStr();

        // 1. Supabase es el cerebro oficial del Historial de Turnos de Caja General y Caja Chica:
        let mergedHistory = [
          ...cloudHistory,
          ...keepOlderLocalShifts(prev.shiftHistory, cloudHistory, jornadasCount, CLOUD_JORNADAS_LIMIT),
        ];
        mergedHistory.sort((a, b) => b.date.localeCompare(a.date));

        let mergedPettyHistory = [
          ...(cloudPettyHistory || []),
          ...keepOlderLocalShifts(prev.pettyCashShiftHistory, cloudPettyHistory || [], jornadasCount, CLOUD_JORNADAS_LIMIT),
        ];
        mergedPettyHistory.sort((a, b) => b.date.localeCompare(a.date));

        // 2. Determinar Turno Activo de Caja General desde Supabase:
        let currentShift = activeShift || null;

        // 3. Determinar Turno Activo de Caja Chica desde Supabase:
        let currentPettyCashShift = activePettyShift || null;

        // 4. Supabase es el cerebro oficial de Compras y Gastos:
        // Solo conservamos del estado local las transacciones que fueron creadas offline y están pendientes de subir
        const pendingOfflineLocalTxs = prev.pettyCashTransactions.filter(
          (t) => !t.cloudId && !t.id.startsWith('pct-cloud-') && !t.id.startsWith('pct-init-') && t.syncStatus === 'PENDING'
        );
        let updatedTxs: PettyCashTransaction[] = [
          ...pendingOfflineLocalTxs,
          ...keepOlderLocalTransactions(prev.pettyCashTransactions, gastos || [], CLOUD_GASTOS_LIMIT),
        ];

        if (gastos && gastos.length > 0) {
          for (const g of gastos) {
            let localDate = extractLocalDateStr(g.fecha_hora);
            if (g.jornada_id === 10) localDate = '2026-10-02';
            else if (g.jornada_id === 9) localDate = '2026-10-01';
            else if (g.jornada_id === 11) localDate = '2026-10-03';

            const isFondeo = isFondeoTransaction(g);
            const provLower = (g.proveedor || '').toLowerCase();
            const obsLower = (g.observaciones || '').toLowerCase();
            const concLower = (g.concepto || '').toLowerCase();
            const isOpeningTransfer = 
              obsLower.includes('[opening_transfer:true]') ||
              obsLower.includes('deducido al abrir') ||
              concLower.includes('traspaso inicial') ||
              concLower.includes('al abrir') ||
              (provLower.includes('traslado desde caja general') && concLower.includes('traspaso'));

            // Limpiar y omitir el depósito duplicado de camarones ID 251 del 2026-10-08
            if (g.id === 251) {
              deleteTransactionFromCloud({ id: 'pct-cloud-251', cloudId: 251 } as any).catch(() => {});
              continue;
            }

            // Filtrar y omitir registros residuales huérfanos de pruebas canceladas conocidas (ej: 13519 de la prueba del 2026-10-06)
            if (localDate === '2026-10-06' && Math.abs(Number(g.monto) - 13519) < 1 && (isOpeningTransfer || isFondeo)) {
              if (g.id) {
                deleteTransactionFromCloud({ id: `pct-cloud-${g.id}`, cloudId: g.id } as any).catch(() => {});
              }
              continue;
            }

            const clientIdMatch = (g.observaciones || '').match(/\[CLIENT_ID:(pct-[\w-]+)\]/);
            const targetClientId = clientIdMatch ? clientIdMatch[1] : null;

            const cloudTx: PettyCashTransaction = {
              id: isOpeningTransfer ? `pct-transfer-open-${localDate}` : `pct-cloud-${g.id}`,
              shiftId: `pc-shift-${localDate}`,
              date: g.fecha_hora || g.created_at || `${localDate}T12:00:00`,
              type: isFondeo ? 'INFLOW' : 'EXPENSE',
              inflowSource: isOpeningTransfer ? 'FONDO_INICIAL' : undefined,
              amount: Number(g.monto) || 0,
              method: g.metodo_pago === 'TRANSFERENCIA' ? 'TRANSFER' : g.metodo_pago === 'TARJETA' ? 'CARD' : 'CASH',
              vendor: g.proveedor || g.concepto || (isFondeo ? 'Fondeo Caja Chica' : 'Compra'),
              category: mapCloudCategoryToLocal(g.categoria),
              registeredBy: g.registrado_por || 'Eddy',
              notes: g.concepto || g.observaciones || '',
              cloudId: g.id,
              syncStatus: 'SYNCED',
            };

            const existingIdx = updatedTxs.findIndex((t) => {
              // 1. Coincidencia por CLIENT_ID único
              if (targetClientId && (t.id === targetClientId || t.id.includes(targetClientId))) return true;
              // 2. Coincidencia por id o cloudId
              if (t.id === cloudTx.id || t.cloudId === g.id) return true;
              if (isOpeningTransfer && (t.inflowSource === 'TRASLADO_CAJA_GENERAL' || t.id.startsWith('pct-transfer-open-'))) {
                const sameDate = extractLocalDateStr(t.date) === localDate || t.shiftId === `pc-shift-${localDate}`;
                if (sameDate) return true;
              }
              // 3. Coincidencia tolerante
              const sameDate = extractLocalDateStr(t.date) === localDate || t.shiftId === `pc-shift-${localDate}`;
              const sameAmount = Math.abs(t.amount - cloudTx.amount) < 0.01;
              const sameType = t.type === cloudTx.type;
              if (sameDate && sameAmount && sameType && !t.cloudId) {
                const v1 = (t.vendor || '').trim().toLowerCase();
                const v2 = (cloudTx.vendor || '').trim().toLowerCase();
                const c2 = (g.concepto || '').trim().toLowerCase();
                if (v1 === v2 || v1.includes(v2) || v2.includes(v1) || c2.includes(v1)) {
                  return true;
                }
              }
              return false;
            });

            if (existingIdx !== -1) {
              updatedTxs[existingIdx] = {
                ...updatedTxs[existingIdx],
                id: isOpeningTransfer ? `pct-transfer-open-${localDate}` : `pct-cloud-${g.id}`,
                cloudId: g.id,
                syncStatus: 'SYNCED',
                syncError: undefined,
                shiftId: cloudTx.shiftId,
                date: cloudTx.date,
                type: cloudTx.type,
                inflowSource: cloudTx.inflowSource || updatedTxs[existingIdx].inflowSource,
                method: cloudTx.method,
                amount: cloudTx.amount,
                notes: cloudTx.notes,
              };
            } else {
              updatedTxs.push(cloudTx);
            }
          }
        }

        // Limpiar residuos huérfanos locales de la prueba cancelada del 2026-10-06 (13519)
        updatedTxs = updatedTxs.filter((t) => {
          const isOct6 = extractLocalDateStr(t.date) === '2026-10-06' || t.shiftId === 'pc-shift-2026-10-06';
          if (isOct6 && Math.abs(t.amount - 13519) < 1) {
            return false;
          }
          return true;
        });

        // Escudo Desduplicador Final: asegurar unicidad estricta por cloudId e id en updatedTxs
        const dedupedTxs: PettyCashTransaction[] = [];
        const seenSyncCloudIds = new Set<number>();
        const seenSyncIds = new Set<string>();

        for (const tx of updatedTxs) {
          if (tx.cloudId) {
            if (seenSyncCloudIds.has(tx.cloudId)) continue;
            seenSyncCloudIds.add(tx.cloudId);
          }
          if (tx.id && seenSyncIds.has(tx.id)) continue;
          if (tx.id) seenSyncIds.add(tx.id);
          dedupedTxs.push(tx);
        }
        updatedTxs = dedupedTxs;

        // Si la base de datos en la nube está completamente limpia para comenzar producción real,
        // reiniciar el estado local (conservando las compras hechas sin internet que aún no se suben).
        if (jornadasCount === 0 && (!gastos || gastos.length === 0)) {
          return {
            ...prev,
            currentShift: null,
            shiftHistory: [],
            currentPettyCashShift: null,
            pettyCashShiftHistory: [],
            pettyCashTransactions: pendingOfflineLocalTxs,
            pettyCashBalance: 0,
          };
        }

        // Auto-sincronizar transacciones locales pendientes solo si pertenecen al turno abierto activo
        const pendingLocalTxs = updatedTxs.filter((t) => {
          if (t.cloudId || t.id.startsWith('pct-cloud-') || t.id.startsWith('opening-') || t.id.startsWith('pct-transfer-open-')) {
            return false;
          }
          if (currentPettyCashShift && currentPettyCashShift.status === 'OPEN') {
            return t.shiftId === currentPettyCashShift.id;
          }
          return false;
        });

        if (pendingLocalTxs.length > 0) {
          pendingLocalTxs.forEach((ptx) => {
            syncTransactionToCloud(ptx).then((newCloudId) => {
              if (newCloudId) {
                setState((current) => ({
                  ...current,
                  pettyCashTransactions: current.pettyCashTransactions.map((t) =>
                    t.id === ptx.id ? { ...t, id: `pct-cloud-${newCloudId}`, cloudId: newCloudId } : t
                  ),
                }));
              }
            });
          });
        }

        // Recalcular saldo de caja chica estrictamente:
        // Si está ABIERTA: inicial + fondeos - gastos efectivo
        // Si está CERRADA: remanente físico del último cierre o 0 si no hay
        let recalculatedPettyBalance = 0;
        if (currentPettyCashShift && currentPettyCashShift.status === 'OPEN') {
          const shiftId = currentPettyCashShift.id;
          const openTxs = updatedTxs.filter(
            (t) => t.shiftId === shiftId && !isOpeningPettyCashTx(t)
          );
          const openInflows = openTxs.filter((t) => t.type === 'INFLOW').reduce((sum, t) => sum + t.amount, 0);
          const openCashExpenses = openTxs.filter((t) => t.type === 'EXPENSE' && (t.method === 'CASH' || !t.method)).reduce((sum, t) => sum + t.amount, 0);
          recalculatedPettyBalance = parseFloat((currentPettyCashShift.initialBalance + openInflows - openCashExpenses).toFixed(2));
        } else {
          const lastClosedPetty = mergedPettyHistory[0] || prev.pettyCashShiftHistory[0];
          recalculatedPettyBalance = lastClosedPetty?.actualCashCounted ?? lastClosedPetty?.expectedBalance ?? 0;
        }

        return {
          ...prev,
          currentShift,
          shiftHistory: mergedHistory,
          currentPettyCashShift,
          pettyCashShiftHistory: mergedPettyHistory.length > 0 ? mergedPettyHistory : prev.pettyCashShiftHistory,
          pettyCashTransactions: updatedTxs,
          pettyCashBalance: recalculatedPettyBalance,
        };
      });
    } catch (err) {
      if (!isSilent) console.warn('Error sincronizando con la nube:', err);
    } finally {
      isSyncingRef.current = false;
    }
  }, []);

  // Sincronización en tiempo real con Supabase (Nube Interconectada PC + Móvil)
  useEffect(() => {
    // 1. Al iniciar, chequear catálogos oficiales de proveedores, categorías, nómina, incidencias y vajilla desde Supabase
    const cargarCatalogos = () => fetchCloudCatalogs().then(({ vendors, categories, payrollEmployees, payrollHistory, payrollIncidents, tablewareItems, tablewareLosses, fromCloud }) => {
      // Si no se pudo leer la nube, se conservan los datos locales (nunca se pisan con los de fábrica)
      if (fromCloud === false) return;
      setState((prev) => ({
        ...prev,
        vendorsList: vendors,
        expenseCategories: categories,
        payrollEmployees: Array.isArray(payrollEmployees) ? payrollEmployees : prev.payrollEmployees,
        payrollHistory: Array.isArray(payrollHistory) ? payrollHistory : prev.payrollHistory,
        payrollIncidents: Array.isArray(payrollIncidents) ? payrollIncidents : prev.payrollIncidents,
        tablewareItems: Array.isArray(tablewareItems) ? tablewareItems : prev.tablewareItems,
        tablewareLosses: Array.isArray(tablewareLosses) ? tablewareLosses : prev.tablewareLosses,
      }));
    }).catch(console.warn);
    cargarCatalogos();

    // Si el guardado de catálogos se bloquea (otra PC cambió algo o no hay conexión), se recarga la nube y se avisa
    const handleCatalogsBlocked = (e: Event) => {
      const detail = (e as CustomEvent).detail as { estado?: string; motivos?: string[] } | undefined;
      if (detail?.estado === 'conflicto' || detail?.estado === 'sin-base') {
        alert(
          'No se guardó el cambio en los catálogos para no borrar datos de otra PC.\n' +
          (detail.motivos || []).join('\n') +
          '\n\nSe cargaron los datos actuales de la nube. Revisa y vuelve a hacer tu cambio.'
        );
        cargarCatalogos();
      }
    };
    window.addEventListener('catalogs-blocked', handleCatalogsBlocked);

    // 2. Primera sincronización completa inmediata
    syncFromCloud(false);

    // 4. Sincronización inmediata al reenfocar la ventana o recuperar conexión
    const handleFocus = () => syncFromCloud(true);
    const handleOnline = () => syncFromCloud(true);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleOnline);

    // 5. Escuchar cambios de Supabase Realtime para recepción instantánea
    const channel = supabase
      .channel('bodegon-control-desktop-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'compras_gastos' },
        (payload: any) => {
          const g = payload.new;
          const localDate = extractLocalDateStr(g.fecha_hora);
          const clientIdMatch = (g.observaciones || '').match(/\[CLIENT_ID:(pct-[\w-]+)\]/);
          const targetClientId = clientIdMatch ? clientIdMatch[1] : null;

          const newTx: PettyCashTransaction = {
            id: `pct-cloud-${g.id}`,
            shiftId: `pc-shift-${localDate}`,
            date: g.fecha_hora || g.created_at || new Date().toISOString(),
            type: isFondeoTransaction(g) ? 'INFLOW' : 'EXPENSE',
            amount: Number(g.monto) || 0,
            method: g.metodo_pago === 'TRANSFERENCIA' ? 'TRANSFER' : g.metodo_pago === 'TARJETA' ? 'CARD' : 'CASH',
            vendor: g.proveedor || g.concepto || (isFondeoTransaction(g) ? 'Depósito Móvil' : 'Compra Móvil'),
            category: mapCloudCategoryToLocal(g.categoria),
            registeredBy: g.registrado_por || 'Celular Jefe',
            notes: g.concepto || g.observaciones || '',
            cloudId: g.id,
            syncStatus: 'SYNCED',
          };

          setState((prev) => {
            const existingIndex = prev.pettyCashTransactions.findIndex((t) => {
              // 1. Coincidencia directa por CLIENT_ID único
              if (targetClientId && (t.id === targetClientId || t.id.includes(targetClientId))) return true;
              // 2. Coincidencia por cloudId oficial o id ya generado
              if (t.id === newTx.id || t.id === `pct-cloud-${g.id}` || t.cloudId === g.id) return true;
              // 3. Coincidencia tolerante: misma fecha comercial, mismo monto y mismo tipo
              const sameDate = extractLocalDateStr(t.date) === localDate || t.shiftId === `pc-shift-${localDate}`;
              const sameAmount = Math.abs(t.amount - newTx.amount) < 0.01;
              const sameType = t.type === newTx.type;
              if (sameDate && sameAmount && sameType && !t.cloudId) {
                const v1 = (t.vendor || '').trim().toLowerCase();
                const v2 = (newTx.vendor || '').trim().toLowerCase();
                const c2 = (g.concepto || '').trim().toLowerCase();
                if (v1 === v2 || v1.includes(v2) || v2.includes(v1) || c2.includes(v1)) {
                  return true;
                }
              }
              return false;
            });

            if (existingIndex !== -1) {
              // Ya existe localmente. Actualizamos el registro local con el cloudId oficial de Supabase
              const updatedList = [...prev.pettyCashTransactions];
              const existing = updatedList[existingIndex];
              updatedList[existingIndex] = {
                ...existing,
                id: `pct-cloud-${g.id}`,
                cloudId: g.id,
                syncStatus: 'SYNCED',
                syncError: undefined,
                shiftId: newTx.shiftId,
                date: newTx.date,
                type: newTx.type,
                method: newTx.method,
                amount: newTx.amount,
                notes: newTx.notes,
              };
              return { ...prev, pettyCashTransactions: updatedList };
            }

            const isCash = newTx.method === 'CASH';
            const belongsToActiveShift = prev.currentPettyCashShift && newTx.shiftId === prev.currentPettyCashShift.id;
            const delta = belongsToActiveShift ? (isCash ? (newTx.type === 'INFLOW' ? newTx.amount : -newTx.amount) : 0) : 0;

            return {
              ...prev,
              pettyCashTransactions: [newTx, ...prev.pettyCashTransactions],
              pettyCashBalance: Math.max(0, parseFloat((prev.pettyCashBalance + delta).toFixed(2))),
            };
          });
          playSound([659.25, 880]);
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'compras_gastos' },
        (payload: any) => {
          const oldId = payload.old?.id;
          if (!oldId) return;

          setState((prev) => {
            const target = prev.pettyCashTransactions.find(
              (t) => t.id === `pct-cloud-${oldId}` || t.cloudId === oldId
            );
            if (!target) return prev;

            const isExpense = target.type === 'EXPENSE';
            const isCash = target.method === 'CASH';
            // Solo reintegra a la gaveta de efectivo si el gasto se pagó en efectivo
            const balanceChange = isExpense ? (isCash ? target.amount : 0) : -target.amount;

            return {
              ...prev,
              pettyCashTransactions: prev.pettyCashTransactions.filter((t) => t !== target),
              pettyCashBalance: Math.max(0, parseFloat((prev.pettyCashBalance + balanceChange).toFixed(2))),
            };
          });
          playSound([400, 300]);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'compras_gastos' },
        (payload: any) => {
          const g = payload.new;
          if (!g) return;
          const localDate = extractLocalDateStr(g.fecha_hora);

          setState((prev) => {
            const updated = prev.pettyCashTransactions.map((t) => {
              if (t.id === `pct-cloud-${g.id}` || t.cloudId === g.id) {
                return {
                  ...t,
                  type: isFondeoTransaction(g) ? ('INFLOW' as const) : ('EXPENSE' as const),
                  amount: Number(g.monto) || 0,
                  method: g.metodo_pago === 'TRANSFERENCIA' ? ('TRANSFER' as const) : g.metodo_pago === 'TARJETA' ? ('CARD' as const) : ('CASH' as const),
                  vendor: g.proveedor || g.concepto || (isFondeoTransaction(g) ? 'Fondeo Caja Chica' : 'Compra'),
                  category: mapCloudCategoryToLocal(g.categoria),
                  notes: g.concepto || g.observaciones || '',
                  shiftId: `pc-shift-${localDate}`,
                };
              }
              return t;
            });
            return { ...prev, pettyCashTransactions: updated };
          });
          playSound([587.33, 880]);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'jornadas_diarias' },
        (payload: any) => {
          const j = payload.new;
          if (!j || !j.fecha) return;

          setState((prev) => {
            const today = getLocalTodayStr();
            const existingForDate =
              prev.currentShift?.date === j.fecha
                ? prev.currentShift
                : prev.shiftHistory.find((s) => s.date === j.fecha);

            const parsedShift = parseShiftFromJornada(j, existingForDate);

            let updatedCurrent = prev.currentShift;
            let updatedHistory = [...prev.shiftHistory];
            let updatedPettyShift = prev.currentPettyCashShift;
            let updatedPettyHistory = [...prev.pettyCashShiftHistory];
            let updatedPettyBalance = prev.pettyCashBalance;

            const obs = j.observaciones || '';

            if (j.estado === 'ABIERTA') {
              if (j.fecha === today) {
                updatedCurrent = parsedShift;

                // Si incluye apertura de Caja Chica
                const pettyMatch = obs.match(/\[FONDOS_COMPOSITION:(\{.*?\})\]/);
                if (pettyMatch && pettyMatch[1]) {
                  try {
                    const p = JSON.parse(pettyMatch[1]);
                    const prevDay = Number(p.previousDayRemaining) || 0;
                    const genTrans = Number(p.generalCashTransfer) || 0;
                    const bossCont = Number(p.bossContribution) || 0;
                    const initBal = Number(p.initialBalance) || (prevDay + genTrans + bossCont);

                    updatedPettyShift = {
                      id: `pc-shift-${j.fecha}`,
                      date: j.fecha,
                      status: 'OPEN',
                      openedBy: j.responsable || 'Caja Principal',
                      openedAt: j.created_at || new Date().toISOString(),
                      previousDayRemaining: prevDay,
                      generalCashTransfer: genTrans,
                      bossContribution: bossCont,
                      initialBalance: initBal,
                      openingNotes: obs,
                    };
                    updatedPettyBalance = initBal;
                  } catch {}
                }
              }
            } else if (j.estado === 'CERRADA') {
              if (updatedCurrent?.date === j.fecha) {
                updatedCurrent = null;
              }
              if (updatedPettyShift?.date === j.fecha) {
                updatedPettyShift = null;
              }

              const idx = updatedHistory.findIndex((s) => s.date === j.fecha);
              if (idx !== -1) {
                updatedHistory[idx] = parsedShift;
              } else {
                updatedHistory.unshift(parsedShift);
              }
              updatedHistory.sort((a, b) => b.date.localeCompare(a.date));

              // Si cerró Caja Chica, registrar en historial de caja chica y actualizar saldo
              const pettyCloseMatch = obs.match(/\[PETTY_CLOSING:(\{.*?\})\]/);
              if (pettyCloseMatch && pettyCloseMatch[1]) {
                try {
                  const pc = JSON.parse(pettyCloseMatch[1]);
                  const closedPettyShift: PettyCashShift = {
                    id: `pc-shift-${j.fecha}`,
                    date: j.fecha,
                    status: 'CLOSED',
                    openedBy: j.responsable || 'Caja Principal',
                    openedAt: j.created_at || new Date().toISOString(),
                    closedBy: pc.closedBy || j.responsable || 'Admin',
                    closedAt: pc.closedAt || j.fecha_cierre || new Date().toISOString(),
                    previousDayRemaining: Number(j.fondo_inicial) || 0,
                    generalCashTransfer: 0,
                    bossContribution: 0,
                    initialBalance: Number(j.fondo_inicial) || 0,
                    totalExpenses: Number(j.total_gastos_efectivo) || 0,
                    expectedBalance: Number(pc.expectedBalance) || 0,
                    actualCashCounted: Number(pc.actualCashCounted) || 0,
                    difference: Number(pc.difference) || 0,
                    auditStatus: pc.auditStatus || 'SQUARED',
                  };

                  const pIdx = updatedPettyHistory.findIndex((s) => s.date === j.fecha);
                  if (pIdx !== -1) {
                    updatedPettyHistory[pIdx] = closedPettyShift;
                  } else {
                    updatedPettyHistory.unshift(closedPettyShift);
                  }
                  updatedPettyHistory.sort((a, b) => b.date.localeCompare(a.date));
                  updatedPettyBalance = closedPettyShift.actualCashCounted ?? closedPettyShift.expectedBalance ?? 0;
                } catch {}
              }
            } else if (j.estado === 'CANCELADA') {
              if (updatedCurrent?.date === j.fecha) {
                updatedCurrent = null;
              }
              if (updatedPettyShift?.date === j.fecha) {
                updatedPettyShift = null;
              }
              updatedHistory = updatedHistory.filter((s) => s.date !== j.fecha);
              updatedPettyHistory = updatedPettyHistory.filter((s) => s.date !== j.fecha);
            }

            return {
              ...prev,
              currentShift: updatedCurrent,
              shiftHistory: updatedHistory,
              currentPettyCashShift: updatedPettyShift,
              pettyCashShiftHistory: updatedPettyHistory,
              pettyCashBalance: updatedPettyBalance,
            };
          });
          playSound([659.25, 880]);
        }
      )
      .subscribe();

    return () => {
      window.removeEventListener('catalogs-blocked', handleCatalogsBlocked);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleOnline);
      supabase.removeChannel(channel);
    };
  }, []);

  // Proceso en segundo plano: procesar cola outbox cada 15 segundos para garantizar entrega a Supabase
  useEffect(() => {
    const timer = setInterval(() => {
      setState((prev) => {
        const hasPending = prev.pettyCashTransactions.some(
          (t) => !t.cloudId && !t.id.startsWith('pct-cloud-') && !t.id.startsWith('opening-') && !t.id.startsWith('pct-init-')
        );
        if (!hasPending) return prev;

        processOutboxQueue(prev.pettyCashTransactions).then(({ updated, syncedCount }) => {
          if (syncedCount > 0) {
            setState((curr) => ({
              ...curr,
              pettyCashTransactions: updated,
            }));
          }
        });
        return prev;
      });
    }, 15000);

    return () => clearInterval(timer);
  }, []);

  // Web Audio chime feedback
  const playSound = (freqs: number[]) => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.12, ctx.currentTime + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.1 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.1);
        osc.stop(ctx.currentTime + idx * 0.1 + 0.25);
      });
    } catch (e) {
      // Audio context might be restricted before interaction
    }
  };

  // Handlers
  const handleConfirmOpenShift = (
    newShift: CashShift,
    updatedPreviousShift?: CashShift,
    pettyOpeningData?: {
      initialBalance: number;
      previousDayRemaining: number;
      generalCashTransfer: number;
      bossContribution: number;
    }
  ) => {
    // Nunca "corregir como cierre anterior" el mismo día (o uno posterior) que se está abriendo:
    // eso volvía a marcar CERRADA la jornada recién abierta.
    if (updatedPreviousShift && updatedPreviousShift.date >= newShift.date) {
      updatedPreviousShift = undefined;
    }

    const transferAmount = pettyOpeningData?.generalCashTransfer !== undefined
      ? pettyOpeningData.generalCashTransfer
      : (newShift.openingTransferToPettyCash || newShift.transferToPettyCash || 0);

    const newPettyShiftToSync: PettyCashShift | null = pettyOpeningData
      ? {
          id: `pc-shift-${newShift.date}`,
          date: newShift.date,
          status: 'OPEN',
          openedBy: newShift.openedBy,
          openedAt: newShift.openedAt,
          previousDayRemaining: pettyOpeningData.previousDayRemaining,
          generalCashTransfer: transferAmount,
          bossContribution: pettyOpeningData.bossContribution || 0,
          initialBalance: pettyOpeningData.initialBalance,
          openingNotes: `Apertura unificada del día ${newShift.date}`,
        }
      : null;

    const transferTxToSync: PettyCashTransaction | null =
      transferAmount > 0
        ? {
            id: `pct-transfer-open-${Date.now()}`,
            shiftId: `pc-shift-${newShift.date}`,
            date: newShift.openedAt,
            type: 'INFLOW',
            inflowSource: 'TRASLADO_CAJA_GENERAL',
            amount: transferAmount,
            method: 'CASH',
            vendor: 'Traslado desde Caja General',
            category: 'OTROS',
            registeredBy: newShift.openedBy,
            notes: `Traspaso inicial deducido al abrir Caja General (C$ ${transferAmount.toFixed(2)})`,
          }
        : null;

    setState((prev) => {
      let updatedHistory = prev.shiftHistory;
      if (updatedPreviousShift) {
        updatedHistory = updatedHistory.map((s) =>
          s.id === updatedPreviousShift.id || s.date === updatedPreviousShift.date
            ? updatedPreviousShift
            : s
        );
      }

      let updatedPettyTxs = prev.pettyCashTransactions;
      let updatedPettyBalance = prev.pettyCashBalance;
      let updatedPettyShift = prev.currentPettyCashShift;

      // Si se abre también Caja Chica a través del wizard unificado
      if (newPettyShiftToSync && pettyOpeningData) {
        updatedPettyShift = newPettyShiftToSync;
        updatedPettyBalance = pettyOpeningData.initialBalance;

        // Limpiar residuos de fondeos iniciales previos
        updatedPettyTxs = updatedPettyTxs.filter(
          (t) => !t.id.startsWith('pct-init-boss-') && !t.id.startsWith('pct-init-gen-')
        );
      }

      if (transferTxToSync && transferAmount > 0) {
        updatedPettyTxs = [transferTxToSync, ...updatedPettyTxs];

        if (!pettyOpeningData) {
          updatedPettyBalance += transferAmount;
          if (updatedPettyShift) {
            updatedPettyShift = {
              ...updatedPettyShift,
              generalCashTransfer: (updatedPettyShift.generalCashTransfer || 0) + transferAmount,
              initialBalance: updatedPettyShift.initialBalance + transferAmount,
            };
          }
        }
      }

      const openDetails = transferAmount > 0
        ? `Apertura unificada: C$ ${newShift.totalOpeningEquivNIO.toFixed(2)} en gaveta General y C$ ${updatedPettyBalance.toFixed(2)} en Caja Chica (Traslado: C$ ${transferAmount.toFixed(2)})`
        : `Apertura realizada con C$ ${newShift.totalOpeningEquivNIO.toFixed(2)} en Caja General`;

      return {
        ...prev,
        currentShift: newShift,
        shiftHistory: updatedHistory,
        pettyCashTransactions: updatedPettyTxs,
        pettyCashBalance: updatedPettyBalance,
        currentPettyCashShift: updatedPettyShift,
        auditLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            user: newShift.openedBy,
            action: 'APERTURA_TURNO',
            details: `${openDetails}${
              updatedPreviousShift ? ' • (Vouchers de anoche auditados y corroborados)' : ''
            }`,
          },
          ...prev.auditLogs,
        ],
      };
    });
    playSound([440, 554.37, 659.25]); // Do mayor alegre

    // Sincronizar apertura unificada de la jornada con Supabase (evita condiciones de carrera y filas duplicadas)
    syncUnifiedDayOpeningToCloud(newShift, newPettyShiftToSync).catch((err) =>
      console.warn('⚠️ Error sincronizando apertura unificada con la nube:', err)
    );

    if (transferTxToSync) {
      syncTransactionToCloud(transferTxToSync).catch((err) =>
        console.warn('⚠️ Error sincronizando traspaso a caja chica en la nube:', err)
      );
    }

    if (updatedPreviousShift) {
      syncGeneralCashShiftToCloud(updatedPreviousShift).catch((err) =>
        console.warn('⚠️ Error sincronizando cierre previo corroborado con la nube:', err)
      );
    }
  };

  const handleConfirmCloseShift = (closedShift: CashShift, pettyCounted: number | null = null) => {
    let closedPettyToSync: PettyCashShift | null = null;

    setState((prev) => {
      let updatedPetty = prev.pettyCashTransactions;
      let updatedPettyBalance = prev.pettyCashBalance;

      // Si Caja Chica tenía una jornada abierta, cerrarla de forma sincronizada con el cierre general del día
      let updatedPettyShift = prev.currentPettyCashShift;
      let updatedPettyHistory = prev.pettyCashShiftHistory;
      if (updatedPettyShift && updatedPettyShift.status === 'OPEN') {
        // Caja Chica se cierra con el conteo físico del cierre; si no se contó, queda con el saldo del sistema.
        const counted = pettyCounted ?? updatedPettyBalance;
        const pettyDiff = parseFloat((counted - updatedPettyBalance).toFixed(2));
        const closedPetty: PettyCashShift = {
          ...updatedPettyShift,
          status: 'CLOSED',
          closedBy: closedShift.closedBy || prev.activeAdminName,
          closedAt: closedShift.closedAt || new Date().toISOString(),
          actualCashCounted: counted,
          expectedBalance: updatedPettyBalance,
          difference: pettyDiff,
          auditStatus: pettyDiff === 0 ? 'SQUARED' : pettyDiff > 0 ? 'SURPLUS' : 'SHORTAGE',
          closingNotes:
            pettyCounted === null
              ? 'Cierre unificado con Caja General (sin conteo físico de Caja Chica)'
              : 'Cierre unificado con Caja General con conteo físico de Caja Chica',
        };
        updatedPettyBalance = counted;
        closedPettyToSync = closedPetty;
        updatedPettyHistory = [closedPetty, ...prev.pettyCashShiftHistory.filter((s) => s.date !== closedShift.date)];
        updatedPettyShift = null;
      } else {
        // Fallback robusto: asegurar que Caja Chica siempre quede registrada y sincronizada con tag oficial
        const existingPetty = prev.pettyCashShiftHistory.find((s) => s.date === closedShift.date);
        const finalCounted = existingPetty?.actualCashCounted ?? updatedPettyBalance;
        const initialPetty = existingPetty?.initialBalance ?? (closedShift.openingTransferToPettyCash || 25900);
        const closedPetty: PettyCashShift = {
          id: existingPetty?.id || `pc-shift-${closedShift.date}`,
          date: closedShift.date,
          status: 'CLOSED',
          openedBy: existingPetty?.openedBy || closedShift.openedBy || prev.activeAdminName,
          openedAt: existingPetty?.openedAt || closedShift.openedAt || new Date().toISOString(),
          closedBy: closedShift.closedBy || prev.activeAdminName,
          closedAt: closedShift.closedAt || new Date().toISOString(),
          previousDayRemaining: existingPetty?.previousDayRemaining || initialPetty,
          generalCashTransfer: existingPetty?.generalCashTransfer || 0,
          bossContribution: existingPetty?.bossContribution || 0,
          initialBalance: initialPetty,
          totalExpenses: existingPetty?.totalExpenses || 0,
          expectedBalance: existingPetty?.expectedBalance ?? finalCounted,
          actualCashCounted: finalCounted,
          difference: 0,
          auditStatus: 'SQUARED',
          closingNotes: 'Cierre automático unificado con Caja General',
        };
        closedPettyToSync = closedPetty;
        updatedPettyHistory = [closedPetty, ...prev.pettyCashShiftHistory.filter((s) => s.date !== closedShift.date)];
      }

      return {
        ...prev,
        currentShift: null,
        shiftHistory: [closedShift, ...prev.shiftHistory],
        currentPettyCashShift: updatedPettyShift,
        pettyCashShiftHistory: updatedPettyHistory,
        pettyCashTransactions: updatedPetty,
        pettyCashBalance: updatedPettyBalance,
        auditLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            user: closedShift.closedBy || 'Admin',
            action: 'CIERRE_TURNO',
            details: `Cierre de turno realizado. Diagnóstico: ${closedShift.auditStatus} (Dif: C$ ${closedShift.differenceNIO?.toFixed(2)})`,
          },
          ...prev.auditLogs,
        ],
      };
    });

    playSound([523.25, 659.25, 783.99, 1046.5]); // Acorde triunfal

    const pettyWasOpen = state.currentPettyCashShift?.status === 'OPEN';
    setClosingSeal({
      date: closedShift.date,
      ganancia: closedShift.dailyNetProfit ?? null,
      pettyDifference:
        pettyWasOpen && pettyCounted !== null
          ? parseFloat((pettyCounted - state.pettyCashBalance).toFixed(2))
          : null,
    });

    // Cierre atómico y unificado en Supabase (evita condiciones de carrera entre Caja General y Caja Chica)
    syncFullDayClosureToCloud({
      generalShift: closedShift,
      pettyShift: closedPettyToSync,
    }).catch((err) =>
      console.warn('⚠️ Error sincronizando cierre unificado de caja general:', err)
    );
  };

  const handleUpdateShift = (updatedShift: CashShift) => {
    setState((prev) => {
      let updatedCurrent = prev.currentShift;
      let updatedHistory = [...prev.shiftHistory];

      if (updatedCurrent && updatedCurrent.id === updatedShift.id) {
        updatedCurrent = updatedShift;
      }

      const idx = updatedHistory.findIndex((s) => s.id === updatedShift.id);
      if (idx !== -1) {
        updatedHistory[idx] = updatedShift;
      }

      return {
        ...prev,
        currentShift: updatedCurrent,
        shiftHistory: updatedHistory,
        auditLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            user: prev.activeAdminName,
            action: 'CORRECCION_TURNO',
            details: `Ajuste/Corrección realizada al turno ${updatedShift.date} (${updatedShift.id})`,
          },
          ...prev.auditLogs,
        ],
      };
    });

    syncGeneralCashShiftToCloud(updatedShift).catch((err) =>
      console.warn('⚠️ Error sincronizando turno corregido:', err)
    );
  };

  const handleCancelOpenShift = () => {
    const shiftToCancel = state.currentShift;
    const cancelDate = shiftToCancel?.date;
    setState((prev) => {
      if (!prev.currentShift) return prev;
      return {
        ...prev,
        currentShift: null,
        pettyCashTransactions: prev.pettyCashTransactions.filter((t) => {
          if (!cancelDate) return true;
          const isThisDate = extractLocalDateStr(t.date) === cancelDate || t.shiftId === `pc-shift-${cancelDate}`;
          if (isThisDate && (isOpeningPettyCashTx(t) || t.inflowSource === 'TRASLADO_CAJA_GENERAL' || t.id.startsWith('pct-transfer-open-'))) {
            return false;
          }
          return true;
        }),
        auditLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            user: prev.activeAdminName,
            action: 'CANCELAR_TURNO',
            details: `Turno abierto del día ${prev.currentShift.date} cancelado por ${prev.activeAdminName}`,
          },
          ...prev.auditLogs,
        ],
      };
    });

    if (cancelDate) {
      syncCancelShiftToCloud(cancelDate).catch((err) =>
        console.warn('⚠️ Error al cancelar jornada en la nube:', err)
      );
    }
  };

  const handleCancelPettyCashShift = () => {
    const pettyToCancel = state.currentPettyCashShift;
    const cancelDate = pettyToCancel?.date;
    setState((prev) => {
      if (!prev.currentPettyCashShift) return prev;
      return {
        ...prev,
        currentPettyCashShift: null,
        pettyCashTransactions: prev.pettyCashTransactions.filter((t) => {
          if (!cancelDate) return true;
          const isThisDate = extractLocalDateStr(t.date) === cancelDate || t.shiftId === `pc-shift-${cancelDate}`;
          if (
            isThisDate &&
            (isOpeningPettyCashTx(t) ||
              t.inflowSource === 'TRASLADO_CAJA_GENERAL' ||
              t.id.startsWith('pct-transfer-open-') ||
              t.id.startsWith('pct-init-'))
          ) {
            return false;
          }
          return true;
        }),
        auditLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            user: prev.activeAdminName,
            action: 'CANCELAR_TURNO_CAJA_CHICA',
            details: `Turno de Caja Chica del día ${prev.currentPettyCashShift.date} cancelado por ${prev.activeAdminName}`,
          },
          ...prev.auditLogs,
        ],
      };
    });

    if (cancelDate) {
      syncCancelPettyCashShiftToCloud(cancelDate).catch((err) =>
        console.warn('⚠️ Error al cancelar jornada de caja chica en la nube:', err)
      );
    }
  };

  const handleUpdateExpenseCategories = (categories: string[]) => {
    setState((prev) => ({
      ...prev,
      expenseCategories: categories,
      auditLogs: [
        {
          id: `log-${Date.now()}`,
          timestamp: new Date().toISOString(),
          user: prev.activeAdminName,
          action: 'ACTUALIZAR_CATEGORIAS_GASTO',
          details: `Categorías de gastos actualizadas: ${categories.length} categorías configuradas`,
        },
        ...prev.auditLogs,
      ],
    }));
  };

  const handleUpdateVendors = (vendors: VendorItem[]) => {
    setState((prev) => ({
      ...prev,
      vendorsList: vendors,
      auditLogs: [
        {
          id: `log-${Date.now()}`,
          timestamp: new Date().toISOString(),
          user: prev.activeAdminName,
          action: 'ACTUALIZAR_CATALOGO_PROVEEDORES',
          details: `Catálogo de proveedores actualizado: ${vendors.length} proveedores configurados`,
        },
        ...prev.auditLogs,
      ],
    }));
  };

  const handleAddPettyCashTransaction = async (tx: PettyCashTransaction) => {
    const txWithStatus: PettyCashTransaction = {
      ...tx,
      syncStatus: 'PENDING',
    };

    setState((prev) => {
      const isExpense = txWithStatus.type === 'EXPENSE';
      const isCash = txWithStatus.method === 'CASH';
      const isForActivePettyShift = prev.currentPettyCashShift && txWithStatus.shiftId === prev.currentPettyCashShift.id;
      // Solo las compras en efectivo de la jornada ACTIVA tocan el saldo físico de la gaveta de hoy
      const balanceChange = isForActivePettyShift
        ? (isExpense ? (isCash ? -txWithStatus.amount : 0) : txWithStatus.amount)
        : 0;

      return {
        ...prev,
        pettyCashBalance: Math.max(0, parseFloat((prev.pettyCashBalance + balanceChange).toFixed(2))),
        pettyCashTransactions: [txWithStatus, ...prev.pettyCashTransactions],
        auditLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            user: txWithStatus.registeredBy,
            action: isExpense ? 'GASTO_CAJA_CHICA' : 'REEMBOLSO_CAJA_CHICA',
            details: `${txWithStatus.vendor} - C$ ${txWithStatus.amount.toFixed(2)} (${txWithStatus.method === 'CASH' ? 'Efectivo Gaveta' : 'Transferencia Banco'})`,
          },
          ...prev.auditLogs,
        ],
      };
    });

    playSound([587.33, 880]);
    notify(
      txWithStatus.type === 'EXPENSE' ? 'Gasto guardado' : 'Ingreso guardado',
      `${txWithStatus.vendor} · C$ ${txWithStatus.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    );

    // Sincronizar de inmediato a Supabase
    try {
      const cloudId = await syncTransactionToCloud(txWithStatus);
      if (cloudId) {
        setState((prev) => {
          const hasCloudItem = prev.pettyCashTransactions.some((t) => t.cloudId === cloudId || t.id === `pct-cloud-${cloudId}`);
          let updatedList: PettyCashTransaction[];
          if (hasCloudItem) {
            updatedList = prev.pettyCashTransactions.filter((t) => t.id !== txWithStatus.id);
          } else {
            updatedList = prev.pettyCashTransactions.map((t) =>
              t.id === txWithStatus.id
                ? { ...t, id: `pct-cloud-${cloudId}`, cloudId, syncStatus: 'SYNCED', syncError: undefined }
                : t
            );
          }
          return {
            ...prev,
            pettyCashTransactions: updatedList,
          };
        });
      } else {
        setState((prev) => ({
          ...prev,
          pettyCashTransactions: prev.pettyCashTransactions.map((t) =>
            t.id === txWithStatus.id
              ? { ...t, syncStatus: 'PENDING', syncError: 'Pendiente de conexión con la nube' }
              : t
          ),
        }));
      }
    } catch (err: any) {
      setState((prev) => ({
        ...prev,
        pettyCashTransactions: prev.pettyCashTransactions.map((t) =>
          t.id === txWithStatus.id
            ? { ...t, syncStatus: 'PENDING', syncError: err?.message || 'Error de red' }
            : t
        ),
      }));
    }
  };

  // ---------- Puente con TEGA (solo lectura) ----------
  // Cuando TEGA avisa un cambio (y al volver a la ventana) lee TEGA: el testigo del cierre, el cuadre en vivo, las salidas de la
  // gaveta (entran solas a caja chica) y las cuentas de colaborador cargadas a quincena (entran solas a Incidencias).
  const [tega, setTega] = useState<TegaDatos | null>(null);
  const [tegaCargando, setTegaCargando] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const addTxRef = useRef(handleAddPettyCashTransaction);
  addTxRef.current = handleAddPettyCashTransaction;
  const tegaEnCurso = useRef(new Set<string>());

  const importarDeTega = useCallback((datos: TegaDatos) => {
    const st = stateRef.current;
    const desde = tegaDesde();

    // 1. Pagos y salidas de TEGA → depósito a caja chica desde caja general.
    for (const s of datos.salidas) {
      if (s.t < desde || tegaEnCurso.current.has(s.id) || salidaYaImportada(s, st.pettyCashTransactions)) continue;
      tegaEnCurso.current.add(s.id);
      addTxRef.current(salidaComoTraslado(s, datos, st.defaultExchangeRate || 36, st.activeAdminName || 'TEGA'));
    }

    // 2. Cuentas de colaborador cargadas a quincena → Servicio de restaurante (y se quitan si se anularon en TEGA).
    const actuales = st.payrollIncidents || [];
    const ids = new Set(actuales.map((i) => i.id));
    const anuladas = new Set(datos.creditos.filter((c) => c.anulado).map((c) => idIncidenciaTega(c.id)));
    const nuevas = datos.creditos
      .filter((c) => !c.anulado && c.t >= Math.min(desde, CREDITOS_TEGA_DESDE) && c.monto > 0 && !ids.has(idIncidenciaTega(c.id)))
      .map((c) => creditoComoIncidencia(c, st.payrollEmployees || []));
    const quitar = actuales.some((i) => anuladas.has(i.id));
    if (!nuevas.length && !quitar) return;

    setState((prev) => {
      const prevIds = new Set((prev.payrollIncidents || []).map((i) => i.id));
      const agregar = nuevas.filter((i) => !prevIds.has(i.id));
      const nextIncidents = [...agregar, ...(prev.payrollIncidents || []).filter((i) => !anuladas.has(i.id))];
      if (nextIncidents.length === (prev.payrollIncidents || []).length && !agregar.length) return prev;
      const nextHistory = recalcularServicioEnBorradores(prev.payrollHistory || [], nextIncidents);
      syncCatalogsToCloud(
        prev.vendorsList,
        prev.expenseCategories,
        prev.payrollEmployees,
        nextHistory,
        nextIncidents,
        prev.tablewareItems,
        prev.tablewareLosses
      ).catch(console.warn);
      if (agregar.length) {
        notify(
          agregar.length === 1 ? 'Consumo de colaborador cargado a quincena' : `${agregar.length} consumos de colaboradores cargados a quincena`,
          agregar.map((i) => `${i.employeeName} · C$ ${i.amount.toFixed(2)}`).join(', ')
        );
      }
      return {
        ...prev,
        payrollIncidents: nextIncidents,
        payrollHistory: nextHistory,
        auditLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            user: 'TEGA',
            action: 'INCIDENCIAS_TEGA',
            details: `${agregar.length} consumo(s) de colaborador desde TEGA${anuladas.size ? `, ${[...anuladas].filter((id) => prevIds.has(id)).length} anulado(s)` : ''}`,
          },
          ...prev.auditLogs,
        ],
      };
    });
  }, []);

  const refrescarTega = useCallback(async () => {
    setTegaCargando(true);
    const datos = await fetchTega(Math.min(tegaDesde() - 6 * 3600 * 1000, CREDITOS_TEGA_DESDE));
    setTegaCargando(false);
    if (!datos) return;
    setTega(datos);
    importarDeTega(datos);
  }, [importarDeTega]);

  // Sin consultas cada X tiempo (regla de Ezequiel): TEGA avisa por Realtime cuando cobra, saca dinero de la gaveta o
  // abre/cierra turno (migración 29 de TEGA), y solo entonces se lee. En una noche llena se juntan los avisos: como
  // mucho una lectura cada 30 s. También se lee al abrir Control, al volver a la ventana, al volver el internet, al
  // reconectar el aviso y al abrir el cierre.
  const ultimaTega = useRef(0);
  const tegaPendiente = useRef<number | null>(null);
  const pedirTega = useCallback((ya = false) => {
    if (tegaPendiente.current !== null) {
      if (!ya) return;
      window.clearTimeout(tegaPendiente.current);
      tegaPendiente.current = null;
    }
    const falta = ya ? 0 : ultimaTega.current + 30000 - Date.now();
    const correr = () => {
      tegaPendiente.current = null;
      ultimaTega.current = Date.now();
      refrescarTega();
    };
    if (falta <= 0) correr();
    else tegaPendiente.current = window.setTimeout(correr, falta);
  }, [refrescarTega]);

  useEffect(() => {
    pedirTega(true);
    const alVolver = () => pedirTega(true);
    window.addEventListener('focus', alVolver);
    window.addEventListener('online', alVolver);
    let canal: ReturnType<typeof supabase.channel> | null = null;
    let cerrado = false;
    canalTega().then((nombre) => {
      if (!nombre || cerrado) return;
      canal = supabase
        .channel(nombre)
        .on('broadcast', { event: 'cambio' }, () => pedirTega())
        .subscribe((st) => {
          if (st === 'SUBSCRIBED') pedirTega();
        });
    });
    return () => {
      cerrado = true;
      window.removeEventListener('focus', alVolver);
      window.removeEventListener('online', alVolver);
      if (canal) supabase.removeChannel(canal);
      if (tegaPendiente.current !== null) window.clearTimeout(tegaPendiente.current);
    };
  }, [pedirTega]);

  // El cierre siempre con lo último de TEGA.
  useEffect(() => {
    if (closingModalOpen) pedirTega(true);
  }, [closingModalOpen, pedirTega]);

  const handleForceSyncPending = async () => {
    setState((prev) => {
      processOutboxQueue(prev.pettyCashTransactions).then(({ updated, syncedCount }) => {
        if (syncedCount > 0) {
          setState((curr) => ({
            ...curr,
            pettyCashTransactions: updated,
          }));
          alert(`✅ ¡Excelente! Se sincronizaron exitosamente ${syncedCount} movimientos pendientes con la nube.`);
        } else {
          alert('ℹ️ No hay movimientos pendientes o la nube ya está completamente al día.');
        }
      });
      return prev;
    });
    // Forzar descarga de los datos más recientes de la nube
    await syncFromCloud(false);
  };

  const handleDeletePettyCashTransaction = (txId: string) => {
    let deletedTx: PettyCashTransaction | null = null;

    setState((prev) => {
      const target = prev.pettyCashTransactions.find((t) => t.id === txId);
      if (!target) return prev;
      deletedTx = target;

      const isExpense = target.type === 'EXPENSE';
      const isCash = target.method === 'CASH';
      const isForActivePettyShift = prev.currentPettyCashShift && target.shiftId === prev.currentPettyCashShift.id;
      // Solo restaurar saldo a la gaveta si pertenecía a la jornada abierta y se había pagado en efectivo
      const balanceChange = isForActivePettyShift
        ? (isExpense ? (isCash ? target.amount : 0) : -target.amount)
        : 0;
      const updatedBalance = Math.max(0, parseFloat((prev.pettyCashBalance + balanceChange).toFixed(2)));

      return {
        ...prev,
        pettyCashBalance: updatedBalance,
        pettyCashTransactions: prev.pettyCashTransactions.filter((t) => t.id !== txId),
        auditLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            user: prev.activeAdminName,
            action: isExpense ? 'ELIMINACION_GASTO' : 'ELIMINACION_FONDEO',
            details: `Eliminado: ${target.vendor} - C$ ${target.amount.toFixed(2)} (${isExpense ? (isCash ? 'Restaurado a gaveta' : 'Transferencia Banco - No afectó gaveta') : 'Deducido de gaveta'})`,
          },
          ...prev.auditLogs,
        ],
      };
    });

    playSound([400, 300]);

    // Eliminar de Supabase en segundo plano si aplica
    if (deletedTx) {
      deleteTransactionFromCloud(deletedTx).catch((err) =>
        console.warn('⚠️ Error al eliminar movimiento en la nube:', err)
      );
    }
  };

  const handleEditPettyCashTransaction = async (updatedTx: PettyCashTransaction) => {
    setState((prev) => {
      const oldIndex = prev.pettyCashTransactions.findIndex(
        (t) => t.id === updatedTx.id || (updatedTx.cloudId && t.cloudId === updatedTx.cloudId)
      );
      if (oldIndex === -1) return prev;
      const oldTx = prev.pettyCashTransactions[oldIndex];

      const isForActiveShift =
        prev.currentPettyCashShift &&
        (oldTx.shiftId === prev.currentPettyCashShift.id || updatedTx.shiftId === prev.currentPettyCashShift.id);

      // Calcular diferencia de saldo en gaveta física
      let balanceChange = 0;
      if (isForActiveShift) {
        // Revertir efecto de oldTx
        const oldIsExpense = oldTx.type === 'EXPENSE';
        const oldIsCash = oldTx.method === 'CASH' || !oldTx.method;
        const oldDelta = oldIsExpense ? (oldIsCash ? -oldTx.amount : 0) : oldTx.amount;

        // Aplicar efecto de updatedTx
        const newIsExpense = updatedTx.type === 'EXPENSE';
        const newIsCash = updatedTx.method === 'CASH' || !updatedTx.method;
        const newDelta = newIsExpense ? (newIsCash ? -updatedTx.amount : 0) : updatedTx.amount;

        balanceChange = newDelta - oldDelta;
      }

      const updatedList = [...prev.pettyCashTransactions];
      updatedList[oldIndex] = {
        ...updatedTx,
        syncStatus: 'PENDING',
      };

      return {
        ...prev,
        pettyCashTransactions: updatedList,
        pettyCashBalance: Math.max(0, parseFloat((prev.pettyCashBalance + balanceChange).toFixed(2))),
        auditLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            user: prev.activeAdminName,
            action: 'EDITAR_GASTO_CAJA_CHICA',
            details: `Modificado: ${updatedTx.vendor} - C$ ${updatedTx.amount.toFixed(2)} (${updatedTx.method === 'CASH' ? 'Efectivo' : 'Transferencia'})`,
          },
          ...prev.auditLogs,
        ],
      };
    });

    playSound([659.25, 880]);

    // Sincronizar actualización con Supabase
    try {
      const ok = await updateTransactionInCloud(updatedTx);
      if (ok) {
        setState((prev) => ({
          ...prev,
          pettyCashTransactions: prev.pettyCashTransactions.map((t) =>
            t.id === updatedTx.id ? { ...t, syncStatus: 'SYNCED', syncError: undefined } : t
          ),
        }));
      }
    } catch (err: any) {
      console.warn('⚠️ Error sincronizando edición a la nube:', err);
    }
  };

  const handleOpenPettyCashShift = (newShift: PettyCashShift) => {
    syncOpenShiftToCloud(newShift);
    setState((prev) => {
      // Limpiar cualquier residuo de transacciones de apertura inicial
      const cleanedTxs = prev.pettyCashTransactions.filter(
        (t) => !t.id.startsWith('pct-init-boss-') && !t.id.startsWith('pct-init-gen-')
      );

      return {
        ...prev,
        currentPettyCashShift: newShift,
        pettyCashBalance: newShift.initialBalance,
        pettyCashTransactions: cleanedTxs,
        auditLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            user: newShift.openedBy,
            action: 'APERTURA_CAJA_CHICA',
            details: `Apertura diaria de Caja Chica. Fondo inicial: C$ ${newShift.initialBalance.toFixed(2)} (Restante: C$ ${newShift.previousDayRemaining.toFixed(2)}, Gen: C$ ${newShift.generalCashTransfer.toFixed(2)}, Jefe: C$ ${newShift.bossContribution.toFixed(2)})`,
          },
          ...prev.auditLogs,
        ],
      };
    });
    playSound([440, 554.37, 659.25]);
  };

  const handleClosePettyCashShift = (closedShift: PettyCashShift) => {
    syncCloseShiftToCloud(closedShift);
    setState((prev) => ({
      ...prev,
      currentPettyCashShift: null,
      pettyCashShiftHistory: [closedShift, ...prev.pettyCashShiftHistory],
      pettyCashBalance: closedShift.actualCashCounted ?? closedShift.expectedBalance ?? 0,
      auditLogs: [
        {
          id: `log-${Date.now()}`,
          timestamp: new Date().toISOString(),
          user: closedShift.closedBy || prev.activeAdminName,
          action: 'CIERRE_CAJA_CHICA',
          details: `Cierre de Caja Chica del ${closedShift.date}. Conteo físico: C$ ${(closedShift.actualCashCounted || 0).toFixed(2)}, Diagnóstico: ${closedShift.auditStatus} (Dif: C$ ${(closedShift.difference || 0).toFixed(2)})`,
        },
        ...prev.auditLogs,
      ],
    }));
    playSound([523.25, 659.25, 783.99, 1046.5]);
  };

  const handleUpdateTablewareStock = (itemId: string, newStock: number) => {
    setState((prev) => {
      const nextItems = prev.tablewareItems.map((it) =>
        it.id === itemId
          ? { ...it, currentStock: newStock, lastAuditDate: new Date().toISOString().split('T')[0] }
          : it
      );
      syncCatalogsToCloud(
        prev.vendorsList,
        prev.expenseCategories,
        prev.payrollEmployees,
        prev.payrollHistory,
        prev.payrollIncidents,
        nextItems,
        prev.tablewareLosses
      ).catch(console.warn);
      return {
        ...prev,
        tablewareItems: nextItems,
        auditLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            user: prev.activeAdminName,
            action: 'AJUSTE_STOCK_MENAJE',
            details: `Item ${itemId} ajustado a ${newStock} uds`,
          },
          ...prev.auditLogs,
        ],
      };
    });
  };

  const handleAddTablewareLoss = (loss: TablewareLoss, responsibleEmpId?: string) => {
    setState((prev) => {
      const nextLosses = [loss, ...prev.tablewareLosses];
      const nextItems = prev.tablewareItems.map((it) =>
        it.id === loss.itemId
          ? { ...it, currentStock: Math.max(0, it.currentStock - loss.quantity) }
          : it
      );

      let nextIncidents = prev.payrollIncidents || [];
      let nextHistory = prev.payrollHistory || [];

      if (responsibleEmpId) {
        const emp = (prev.payrollEmployees || []).find((e) => e.id === responsibleEmpId);
        if (emp) {
          const lossDateStr = extractLocalDateStr(loss.date) || getLocalTodayStr();
          const newInc = {
            id: `inc-${Date.now()}`,
            employeeId: emp.id,
            employeeName: emp.name,
            date: lossDateStr,
            type: 'VAJILLA_PERDIDA' as const,
            concept: `${loss.quantity}x ${loss.itemName} (${loss.reason.replace('_', ' ')})`,
            amount: loss.totalCostNIO,
            createdAt: new Date().toISOString(),
          };
          nextIncidents = [newInc, ...nextIncidents];

          // Actualizar también el borrador activo de la quincena si existe
          nextHistory = nextHistory.map((hist) => ({
            ...hist,
            rows: (hist.rows || []).map((r) => {
              if (r.employeeId !== emp.id && r.name.toLowerCase() !== emp.name.toLowerCase()) return r;
              const nextBrk = parseFloat(((r.breakageDeduction || 0) + loss.totalCostNIO).toFixed(2));
              const nextNotes = r.breakageNotes
                ? `${r.breakageNotes}, ${newInc.concept}: C$${newInc.amount}`
                : `${newInc.concept}: C$${newInc.amount}`;
              const inss = Math.abs(r.inssDeduction !== undefined ? (r.inssDeduction || 0) : (r.bonuses || 0));
              const earnings =
                (r.baseSalary || 0) +
                (r.overtimeAmount || 0) +
                (r.holidaysAmount || 0);
              const deductions =
                inss +
                (r.loanDeduction || 0) +
                (r.restaurantServiceDeduction || 0) +
                nextBrk;
              return {
                ...r,
                breakageDeduction: nextBrk,
                breakageNotes: nextNotes,
                totalPaid: parseFloat((earnings - deductions).toFixed(2)),
              };
            }),
          }));
        }
      }

      syncCatalogsToCloud(
        prev.vendorsList,
        prev.expenseCategories,
        prev.payrollEmployees,
        nextHistory,
        nextIncidents,
        nextItems,
        nextLosses
      ).catch(console.warn);

      return {
        ...prev,
        tablewareLosses: nextLosses,
        tablewareItems: nextItems,
        payrollIncidents: nextIncidents,
        payrollHistory: nextHistory,
        auditLogs: [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            user: loss.registeredBy,
            action: 'ROTURA_MENAJE',
            details: `${loss.itemName}: -${loss.quantity} uds (${loss.reason})`,
          },
          ...prev.auditLogs,
        ],
      };
    });
    playSound([300, 250]); // Tono de advertencia
  };

  const handleAddTablewareItem = (item: TablewareItem) => {
    setState((prev) => {
      const nextItems = [...prev.tablewareItems, item];
      syncCatalogsToCloud(
        prev.vendorsList,
        prev.expenseCategories,
        prev.payrollEmployees,
        prev.payrollHistory,
        prev.payrollIncidents,
        nextItems,
        prev.tablewareLosses
      ).catch(console.warn);
      return {
        ...prev,
        tablewareItems: nextItems,
      };
    });
  };

  const handleUpdateExchangeRate = (rate: number) => {
    setState((prev) => ({
      ...prev,
      defaultExchangeRate: rate,
    }));
  };

  const handleAddAdmin = (name: string) => {
    setState((prev) => ({
      ...prev,
      availableAdmins: [...prev.availableAdmins, name],
    }));
  };

  const handleRemoveAdmin = (name: string) => {
    setState((prev) => ({
      ...prev,
      availableAdmins: prev.availableAdmins.filter((a) => a !== name),
      activeAdminName: prev.activeAdminName === name ? 'Eddy' : prev.activeAdminName,
    }));
  };

  const handleSelectAdmin = (name: string) => {
    setState((prev) => ({
      ...prev,
      activeAdminName: name,
    }));
  };



  const handleUpdateShiftSales = (
    date: string,
    sales: {
      salesCash: number;
      cardsBAC: number;
      cardsFicohsa: number;
      cardsBanpro: number;
      cardsLafise: number;
      salesPedidosYa: number;
      salesBankTransfers?: number;
      tipsCollected?: number;
      notes?: string;
    }
  ) => {
    setState((prev) => {
      const totalCards = sales.cardsBAC + sales.cardsFicohsa + sales.cardsBanpro + sales.cardsLafise;
      const bankTransfers = sales.salesBankTransfers || 0;
      const totalGrossSales = sales.salesCash + totalCards + sales.salesPedidosYa + bankTransfers;

      let updatedCurrent = prev.currentShift;
      if (updatedCurrent && updatedCurrent.date === date) {
        updatedCurrent = {
          ...updatedCurrent,
          salesCashSystem: sales.salesCash,
          cardsBAC: sales.cardsBAC,
          cardsFicohsa: sales.cardsFicohsa,
          cardsBanpro: sales.cardsBanpro,
          cardsLafise: sales.cardsLafise,
          totalCards,
          salesPedidosYa: sales.salesPedidosYa,
          salesBankTransfers: bankTransfers,
          totalGrossSales,
          totalTipCollected: sales.tipsCollected || updatedCurrent.totalTipCollected || 0,
          loyverseValidation: {
            validated: true,
            salesCashLoyverse: sales.salesCash,
            cardsBAC: sales.cardsBAC,
            cardsFicohsa: sales.cardsFicohsa,
            cardsBanpro: sales.cardsBanpro,
            cardsLafise: sales.cardsLafise,
            totalCards,
            salesPedidosYa: sales.salesPedidosYa,
            totalLoyverseSales: totalGrossSales,
            notes: sales.notes,
          },
        };
      }

      let foundInHistory = false;
      const updatedHistory = prev.shiftHistory.map((s) => {
        if (s.date === date) {
          foundInHistory = true;
          return {
            ...s,
            salesCashSystem: sales.salesCash,
            cardsBAC: sales.cardsBAC,
            cardsFicohsa: sales.cardsFicohsa,
            cardsBanpro: sales.cardsBanpro,
            cardsLafise: sales.cardsLafise,
            totalCards,
            salesPedidosYa: sales.salesPedidosYa,
            salesBankTransfers: bankTransfers,
            totalGrossSales,
            totalTipCollected: sales.tipsCollected !== undefined ? sales.tipsCollected : s.totalTipCollected,
            loyverseValidation: {
              validated: true,
              salesCashLoyverse: sales.salesCash,
              cardsBAC: sales.cardsBAC,
              cardsFicohsa: sales.cardsFicohsa,
              cardsBanpro: sales.cardsBanpro,
              cardsLafise: sales.cardsLafise,
              totalCards,
              salesPedidosYa: sales.salesPedidosYa,
              totalLoyverseSales: totalGrossSales,
              notes: sales.notes,
            },
          };
        }
        return s;
      });

      if (!foundInHistory && (!updatedCurrent || updatedCurrent.date !== date)) {
        const newHistoricalShift: CashShift = {
          id: `shift-hist-${date}`,
          date,
          status: 'CLOSED',
          exchangeRate: prev.defaultExchangeRate,
          openedBy: prev.activeAdminName,
          openedAt: `${date}T08:00:00.000Z`,
          closedBy: prev.activeAdminName,
          closedAt: `${date}T23:00:00.000Z`,
          verifiedPreviousClosingId: null,
          openingNotes: 'Ingreso manual de ventas históricas',
          openingNIO: { 1000: 0, 500: 0, 200: 0, 100: 0, 50: 0, 20: 0, 10: 0, 5: 0, 1: 0, 0.5: 0 },
          openingUSD: { 100: 0, 50: 0, 20: 0, 10: 0, 5: 0, 2: 0, 1: 0 },
          totalOpeningNIO: 0,
          totalOpeningUSD: 0,
          totalOpeningEquivNIO: 0,
          salesCashSystem: sales.salesCash,
          cardsBAC: sales.cardsBAC,
          cardsFicohsa: sales.cardsFicohsa,
          cardsBanpro: sales.cardsBanpro,
          cardsLafise: sales.cardsLafise,
          totalCards,
          salesPedidosYa: sales.salesPedidosYa,
          salesBankTransfers: bankTransfers,
          totalGrossSales,
          totalTipCollected: sales.tipsCollected || 0,
          loyverseValidation: {
            validated: true,
            salesCashLoyverse: sales.salesCash,
            cardsBAC: sales.cardsBAC,
            cardsFicohsa: sales.cardsFicohsa,
            cardsBanpro: sales.cardsBanpro,
            cardsLafise: sales.cardsLafise,
            totalCards,
            salesPedidosYa: sales.salesPedidosYa,
            totalLoyverseSales: totalGrossSales,
            notes: sales.notes,
          },
        };
        updatedHistory.unshift(newHistoricalShift);
        syncGeneralCashShiftToCloud(newHistoricalShift).catch(console.warn);
      } else if (foundInHistory) {
        const updated = updatedHistory.find((s) => s.date === date);
        if (updated) syncGeneralCashShiftToCloud(updated).catch(console.warn);
      }

      return {
        ...prev,
        currentShift: updatedCurrent,
        shiftHistory: updatedHistory,
      };
    });
  };

  return (
    <div className="min-h-screen bg-crema text-tinta flex font-sans antialiased">
      {/* Sidebar de Navegación Lateral */}
      <Sidebar
        state={state}
        activeTab={activeTab}
        onTabChange={handleGuardedTabChange}
        payrollSubTab={payrollSubTab}
        onPayrollSubTabChange={handleGuardedPayrollSubTabChange}
        onOpenSettingsClick={() => setSettingsModalOpen(true)}
        onChangeExchangeRateClick={() => setExchangeRateModalOpen(true)}
        onSelectAdminClick={() => setAdminSelectModalOpen(true)}
      />

      {/* Contenedor Principal con TopBar y Vistas */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <TopBar
          state={state}
          onSelectAdminClick={() => setAdminSelectModalOpen(true)}
          onOpenShiftClick={() => setOpeningModalOpen(true)}
          onCloseShiftClick={() => setClosingModalOpen(true)}
          onForceSyncClick={handleForceSyncPending}
        />

        <main className="flex-1 overflow-y-auto p-6 lg:p-8 bg-stone-50">
          <div className="max-w-7xl mx-auto space-y-6">
            {activeTab === 'generalCash' && (
              <GeneralCashView
                state={state}
                onOpenShiftClick={() => setOpeningModalOpen(true)}
                onCloseShiftClick={() => setClosingModalOpen(true)}
                onUpdateShift={handleUpdateShift}
                onCancelOpenShift={handleCancelOpenShift}
                onAddPettyCashTransaction={handleAddPettyCashTransaction}
                tegaTurno={state.currentShift ? turnoDeFecha(tega, state.currentShift.date) : null}
                tegaActualizado={tega?.ahora ?? null}
                tegaCargando={tegaCargando}
                onActualizarTega={tegaConfigurado ? refrescarTega : undefined}
              />
            )}

            {activeTab === 'pettyCash' && (
              <PettyCashView
                state={state}
                onOpenShiftClick={() => setOpeningModalOpen(true)}
                onAddTransaction={handleAddPettyCashTransaction}
                onEditTransaction={handleEditPettyCashTransaction}
                onDeleteTransaction={handleDeletePettyCashTransaction}
                onOpenPettyCashShift={handleOpenPettyCashShift}
                onClosePettyCashShift={handleClosePettyCashShift}
                onCancelPettyCashShift={handleCancelPettyCashShift}
                onUpdateExpenseCategories={handleUpdateExpenseCategories}
                onForceSyncClick={handleForceSyncPending}
              />
            )}

            {activeTab === 'tableware' && (
              <TablewareView
                state={state}
                onUpdateStock={handleUpdateTablewareStock}
                onAddLoss={handleAddTablewareLoss}
                onAddItem={handleAddTablewareItem}
              />
            )}

            {activeTab === 'dailyEarnings' && (
              <DailyEarningsView
                state={state}
                onUpdateShiftSales={handleUpdateShiftSales}
                onNavigateToTab={handleGuardedTabChange}
                tega={tega}
              />
            )}

            {activeTab === 'payroll' && (
              <PayrollView
                state={state}
                onUpdateState={setState}
                subTab={payrollSubTab}
                onSubTabChange={setPayrollSubTab}
                onUnsavedChangesChange={setPayrollHasUnsavedChanges}
              />
            )}

            {activeTab === 'expenseAnalytics' && (
              <ExpenseAnalyticsView
                state={state}
                onUpdateExpenseCategories={handleUpdateExpenseCategories}
                onUpdateVendors={handleUpdateVendors}
                onUpdateTransactions={(updater) => {
                  setState((prev) => ({
                    ...prev,
                    pettyCashTransactions: updater(prev.pettyCashTransactions),
                  }));
                }}
              />
            )}
          </div>
        </main>
      </div>

      {/* Modales de Control */}
      <OpeningModal
        isOpen={openingModalOpen}
        onClose={() => setOpeningModalOpen(false)}
        lastClosedShift={lastClosedShift}
        shiftHistory={state.shiftHistory}
        lastClosedPettyCashShift={state.pettyCashShiftHistory[0] || null}
        currentPettyCashBalance={state.pettyCashBalance}
        pettyCashTransactions={state.pettyCashTransactions}
        activeAdminName={state.activeAdminName}
        defaultExchangeRate={state.defaultExchangeRate}
        availableAdmins={state.availableAdmins}
        onConfirmOpen={handleConfirmOpenShift}
      />

      <ClosingModal
        isOpen={closingModalOpen}
        onClose={() => setClosingModalOpen(false)}
        shift={state.currentShift}
        state={state}
        activeAdminName={state.activeAdminName}
        availableAdmins={state.availableAdmins}
        onConfirmClose={handleConfirmCloseShift}
        tegaTurno={state.currentShift ? turnoDeFecha(tega, state.currentShift.date) : null}
      />

      <ClosingSeal info={closingSeal} onDismiss={() => setClosingSeal(null)} />
      <Toaster />

      <SettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        state={state}
        onUpdateExchangeRate={handleUpdateExchangeRate}
        onAddAdmin={handleAddAdmin}
        onRemoveAdmin={handleRemoveAdmin}
        onUpdateExpenseCategories={handleUpdateExpenseCategories}
        onUpdateVendors={handleUpdateVendors}
      />

      <AdminSelectModal
        isOpen={adminSelectModalOpen}
        onClose={() => setAdminSelectModalOpen(false)}
        availableAdmins={state.availableAdmins}
        activeAdminName={state.activeAdminName}
        onSelectAdmin={handleSelectAdmin}
      />

      <ExchangeRateModal
        isOpen={exchangeRateModalOpen}
        onClose={() => setExchangeRateModalOpen(false)}
        currentRate={state.defaultExchangeRate}
        onSaveRate={handleUpdateExchangeRate}
      />

      {/* Notificaciones de Auto-Actualización */}
      {updateInfo.status === 'downloading' && (
        <div className="fixed bottom-6 right-6 z-50 bg-stone-900/95 border border-stone-500/50 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom duration-300">
          <div className="w-4 h-4 border-2 border-stone-400 border-t-transparent rounded-full animate-spin" />
          <div className="text-xs">
            <span className="font-bold text-stone-400">Descargando actualización</span>
            {updateInfo.version && <span className="ml-1 text-stone-300">v{updateInfo.version}</span>}
            {updateInfo.progress !== undefined && (
              <span className="ml-1 text-stone-300 font-mono font-bold">({updateInfo.progress}%)</span>
            )}
          </div>
        </div>
      )}

      {updateInfo.status === 'downloaded' && (
        <div className="fixed bottom-6 right-6 z-50 bg-bodegon-noche/95 border-2 border-bodegon/60 text-white p-4 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom duration-300">
          <div>
            <div className="text-[10px] font-black text-bodegon uppercase tracking-wider flex items-center gap-1.5">
                            <span>Actualización Lista</span>
            </div>
            <div className="text-sm font-black text-white mt-0.5">Versión {updateInfo.version || 'nueva'} instalable</div>
            <div className="text-[11px] text-[#CFE3DC]/90 mt-0.5">
              Se aplicará al cerrar la app o puedes reiniciar ahora.
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.electronAPI?.restartAndInstall?.()}
            className="bg-bodegon/70 hover:bg-bodegon/30 text-stone-950 font-black text-xs px-3.5 py-2 rounded-xl transition cursor-pointer whitespace-nowrap shadow-sm"
          >
            Reiniciar Ahora
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
