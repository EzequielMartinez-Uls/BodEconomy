import React, { useState } from 'react';
import { supabase } from '../services/supabaseSync';
import { claveGuardada, guardarClaveControl, normalizarClave } from '../services/claveControl';
import {
  Cloud,
  CheckCircle2,
  RefreshCw,
  Server,
  Database,
  ShieldCheck,
  X,
  Activity,
  Zap,
  KeyRound,
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onForceRefresh?: () => void;
}

export const CloudSyncModal: React.FC<Props> = ({ isOpen, onClose, onForceRefresh }) => {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    latencyMs: number;
    message: string;
    shiftsCount?: number;
    expensesCount?: number;
  } | null>(null);
  const [clave, setClave] = useState('');
  const [claveMsg, setClaveMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [revisandoClave, setRevisandoClave] = useState(false);

  if (!isOpen) return null;

  const tieneClave = claveGuardada().length > 0;

  // La clave se revisa contra la base antes de guardarla; si es correcta, Control se recarga para usarla en todo.
  const handleGuardarClave = async () => {
    const c = normalizarClave(clave);
    if (c.length < 32) {
      setClaveMsg({ ok: false, texto: 'La clave está incompleta. Revísala letra por letra.' });
      return;
    }
    setRevisandoClave(true);
    setClaveMsg(null);
    try {
      const { data, error } = await supabase.rpc('tega_control_canal', { p_clave: c });
      if (error) throw error;
      if (typeof data !== 'string') {
        setClaveMsg({ ok: false, texto: 'La base no reconoce esa clave.' });
        return;
      }
      guardarClaveControl(c);
      setClaveMsg({ ok: true, texto: 'Clave correcta. Control se recarga para usarla.' });
      setTimeout(() => window.location.reload(), 900);
    } catch (err: any) {
      setClaveMsg({ ok: false, texto: err?.message || 'Sin conexión. Intenta de nuevo.' });
    } finally {
      setRevisandoClave(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    const start = performance.now();
    try {
      const [{ data: jData, count: jCount, error: jErr }, { data: gData, count: gCount, error: gErr }] =
        await Promise.all([
          supabase.from('jornadas_diarias').select('*', { count: 'exact' }).limit(1),
          supabase.from('compras_gastos').select('*', { count: 'exact' }).limit(1),
        ]);

      const end = performance.now();
      const latencyMs = Math.round(end - start);

      if (jErr || gErr) {
        setTestResult({
          success: false,
          latencyMs,
          message: jErr?.message || gErr?.message || 'Error al conectar con la base de datos',
        });
      } else {
        setTestResult({
          success: true,
          latencyMs,
          message: `Conexión en vivo exitosa con Supabase El Bodegón (${latencyMs} ms). Servidor activo y respondiendo.`,
          shiftsCount: jCount ?? 0,
          expensesCount: gCount ?? 0,
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        latencyMs: 0,
        message: err?.message || 'Fallo de red o sin conexión a internet',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/60 flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-xl max-w-lg w-full border border-stone-200 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="bg-bodegon px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center text-white">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">
                Estado de la Nube • Supabase
              </h3>
              <p className="text-xs text-[#CFE3DC] font-medium">
                Conexión centralizada y sincronización en tiempo real
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Status Badge */}
          <div className="p-3.5 rounded-lg bg-bodegon/5 border border-bodegon/20 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-bodegon" />
              <div>
                <span className="text-xs font-bold text-bodegon-noche block">
                  Nube Conectada & Sincronizada
                </span>
                <span className="text-[11px] text-bodegon font-medium">
                  Canal Realtime activo: bodegon-control-desktop-realtime
                </span>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white text-bodegon border border-bodegon/35">
              En Vivo
            </span>
          </div>

          {/* Connection Details */}
          <div className="space-y-2 text-xs text-stone-600">
            <div className="flex items-center justify-between py-2 border-b border-stone-100">
              <span className="flex items-center gap-2 font-medium text-stone-500">
                <Server className="w-3.5 h-3.5 text-stone-400" />
                Host del Servidor
              </span>
              <span className="font-mono font-bold text-stone-800 text-[11px]">
                kwkyvdoacselhbrnvney.supabase.co
              </span>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-stone-100">
              <span className="flex items-center gap-2 font-medium text-stone-500">
                <Database className="w-3.5 h-3.5 text-stone-400" />
                Tablas Sincronizadas
              </span>
              <span className="font-bold text-stone-800">
                jornadas_diarias, compras_gastos
              </span>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-stone-100">
              <span className="flex items-center gap-2 font-medium text-stone-500">
                <ShieldCheck className="w-3.5 h-3.5 text-bodegon" />
                Seguridad & Aislamiento
              </span>
              <span className="font-bold text-bodegon">
                Protección RLS + Modo Offline-First
              </span>
            </div>
          </div>

          {/* Clave de Control: la base la exige para leer y guardar jornadas y gastos */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs font-medium text-stone-500">
              <KeyRound className="w-3.5 h-3.5 text-stone-400" />
              Clave de Control
              <span className={`ml-auto text-[10px] font-bold ${tieneClave ? 'text-bodegon' : 'text-barro'}`}>
                {tieneClave ? 'Guardada en esta computadora' : 'Falta en esta computadora'}
              </span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={clave}
                onChange={(e) => setClave(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleGuardarClave()}
                placeholder={tieneClave ? 'Escribe otra solo si la cambiaron' : 'Pega o escribe la clave'}
                autoComplete="off"
                spellCheck={false}
                className="flex-1 px-3 py-2 rounded-lg border border-stone-300 text-xs font-mono text-stone-800 focus:outline-none focus:border-bodegon"
              />
              <button
                onClick={handleGuardarClave}
                disabled={revisandoClave || !clave.trim()}
                className="py-2 px-4 rounded-lg bg-bodegon hover:bg-bodegon-noche text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
              >
                {revisandoClave ? 'Revisando...' : 'Guardar'}
              </button>
            </div>
            {claveMsg && (
              <p className={`text-[11px] font-medium ${claveMsg.ok ? 'text-bodegon' : 'text-barro'}`}>{claveMsg.texto}</p>
            )}
          </div>

          {/* Test Result Message */}
          {testResult && (
            <div
              className={`p-3 rounded-lg text-xs border font-medium ${
                testResult.success
                  ? 'bg-bodegon/5 text-bodegon-noche border-bodegon/20'
                  : 'bg-barro/5 text-barro border-barro/25'
              }`}
            >
              <div className="flex items-center gap-2 font-bold mb-1">
                {testResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-bodegon" />
                ) : (
                  <Activity className="w-4 h-4 text-barro" />
                )}
                <span>{testResult.success ? 'Diagnóstico Positivo' : 'Error de Conexión'}</span>
              </div>
              <p>{testResult.message}</p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              onClick={handleTestConnection}
              disabled={testing}
              className="flex-1 py-2.5 px-4 rounded-lg bg-bodegon hover:bg-bodegon-noche text-white text-xs font-bold transition flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
            >
              {testing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-white" />
                  <span>Midiendo latencia...</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 text-[#CFE3DC]" />
                  <span>Probar Conexión Ahora</span>
                </>
              )}
            </button>

            {onForceRefresh && (
              <button
                onClick={() => {
                  onForceRefresh();
                  handleTestConnection();
                }}
                className="py-2.5 px-4 rounded-lg border border-stone-300 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                title="Forzar actualización de datos con la nube"
              >
                <RefreshCw className="w-4 h-4 text-stone-600" />
                <span>Actualizar Datos</span>
              </button>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="bg-stone-50 px-6 py-3 border-t border-stone-200 flex items-center justify-between text-[11px] text-stone-500">
          <span>El Bodegón Restaurante • Cloud Sync</span>
          <button
            onClick={onClose}
            className="font-bold text-stone-700 hover:text-stone-900 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
