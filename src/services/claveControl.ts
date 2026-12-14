// Clave de Control: la escribe el dueño una vez en cada computadora (ventana "Estado de la Nube").
// Se guarda solo en esta PC, no va dentro del instalador (los instaladores de GitHub son públicos).
// La base exige esta clave para leer o escribir jornadas y gastos, y TEGA la usa para el testigo.

const LLAVE_LOCAL = 'bodegon_clave_control';

// Clave vieja compilada (secreto VITE_TEGA_CONTROL_KEY). Solo sirve mientras no se escriba la nueva.
const CLAVE_COMPILADA = ((import.meta.env.VITE_TEGA_CONTROL_KEY as string | undefined) || '').trim();

export const normalizarClave = (s: string) => s.trim().toUpperCase().replace(/\s+/g, '');

export function claveGuardada(): string {
  try {
    return normalizarClave(localStorage.getItem(LLAVE_LOCAL) || '');
  } catch {
    return '';
  }
}

export function leerClaveControl(): string {
  return claveGuardada() || CLAVE_COMPILADA;
}

export function guardarClaveControl(clave: string) {
  try {
    const c = normalizarClave(clave);
    if (c) localStorage.setItem(LLAVE_LOCAL, c);
    else localStorage.removeItem(LLAVE_LOCAL);
  } catch {}
}

/** fetch que agrega la clave en cada pedido a Supabase (la base la revisa en las políticas). */
export const fetchConClave: typeof fetch = (input, init) => {
  const clave = leerClaveControl();
  if (!clave) return fetch(input, init);
  const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
  headers.set('x-control-clave', clave);
  return fetch(input, { ...init, headers });
};
