import { getCategoryLabel } from '../utils/categories';
import { AppState, CashShift, PettyCashShift, PettyCashTransaction, TablewareItem, TablewareLoss } from '../types';
import { addDaysToDateStr, extractLocalDateStr, getLocalTodayStr } from '../utils/dateUtils';
import logoImg from '../assets/logo.png';
import { calculateShiftProfit } from '../utils/cashMath';

// Si la ventana de impresión no se pudo abrir, antes se imprimía la pantalla completa de la app
// (una hoja desperdiciada). Ahora solo se avisa.
function alertPrintBlocked(): void {
  alert('No se pudo abrir la ventana de impresión. Permite las ventanas emergentes e inténtalo de nuevo.');
}

function openPrintWindow(title: string, bodyContent: string): void {
  const printWindow = window.open('', '_blank', 'width=1020,height=920,menubar=no,toolbar=no,location=no,status=no');
  if (!printWindow) {
    alertPrintBlocked();
    return;
  }

  const html = `
    <!DOCTYPE html>
    <html lang="es">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${title} — Restaurante El Bodegón</title>
        <style>
          @page {
            size: letter portrait;
            margin: 10mm 12mm 10mm 12mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            -webkit-font-smoothing: none !important;
            text-rendering: geometricPrecision !important;
          }
          body {
            font-family: Arial, "Helvetica Neue", Helvetica, "Segoe UI", sans-serif;
            color: #000000 !important;
            background: #ffffff;
            margin: 0;
            padding: 68px 16px 40px;
            display: flex;
            flex-direction: column;
            align-items: center;
            font-size: 12px;
            font-weight: 700;
            line-height: 1.4;
          }

          /* Barra flotante superior para previsualización */
          .print-toolbar {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            height: 52px;
            background: #000000;
            color: #ffffff;
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 0 24px;
            z-index: 9999;
            border-bottom: 2px solid #000000;
          }
          .toolbar-left {
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .toolbar-badge {
            background: #ffffff;
            color: #000000;
            font-size: 10.5px;
            font-weight: 900;
            padding: 3px 8px;
            border-radius: 4px;
            letter-spacing: 0.5px;
          }
          .toolbar-title {
            font-size: 13px;
            font-weight: 800;
            color: #ffffff;
          }
          .toolbar-right {
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .btn-print {
            background: #ffffff;
            color: #000000;
            border: 2px solid #ffffff;
            padding: 7px 18px;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 900;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 6px;
          }
          .btn-close {
            background: transparent;
            color: #ffffff;
            border: 1.5px solid #ffffff;
            padding: 7px 14px;
            border-radius: 6px;
            font-size: 12px;
            font-weight: 800;
            cursor: pointer;
          }

          /* Hoja física Tamaño Carta */
          .a4-sheet {
            background: #ffffff !important;
            color: #000000 !important;
            width: 215.9mm;
            min-height: 279.4mm;
            padding: 12mm 14mm;
            border: 2px solid #000000;
            position: relative;
            margin-bottom: 24px;
          }

          @media print {
            body {
              background: #ffffff !important;
              padding: 0 !important;
              display: block !important;
            }
            .print-toolbar {
              display: none !important;
            }
            .a4-sheet {
              width: 100% !important;
              min-height: auto !important;
              padding: 0 !important;
              margin: 0 !important;
              box-shadow: none !important;
              border: none !important;
              border-radius: 0 !important;
            }
            /* Las tablas largas se pueden partir entre hojas (si no, la tabla completa salta
               a la hoja siguiente y deja la primera casi en blanco); solo cada fila va entera. */
            tr {
              page-break-inside: avoid;
              break-inside: avoid;
            }
            thead { display: table-header-group; }
            tfoot { display: table-row-group; }
            th { padding: 3px 5px; font-size: 9px; }
            td { padding: 3px 5px; font-size: 10px; }
            .total-card, .info-box, .grid-2, .grid-3, .grid-4 {
              page-break-inside: avoid;
              break-inside: avoid;
            }
          }

          /* Componentes de Documento - 100% Blanco y Negro Puro para Nitidez Extrema */
          .header-container {
            border-bottom: 2.5px solid #000000;
            padding-bottom: 8px;
            margin-bottom: 12px;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
          }
          .brand-title {
            font-size: 19px;
            font-weight: 900;
            letter-spacing: -0.3px;
            color: #000000 !important;
            margin: 0;
            line-height: 1.1;
          }
          .brand-sub {
            font-size: 11px;
            font-weight: 800;
            color: #000000 !important;
            text-transform: uppercase;
            letter-spacing: 0.6px;
            margin-top: 3px;
          }
          .doc-header-right {
            text-align: right;
          }
          .doc-badge {
            display: inline-block;
            background: #ffffff !important;
            color: #000000 !important;
            border: 2px solid #000000;
            font-size: 10px;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: 0.6px;
            padding: 2px 8px;
            margin-bottom: 4px;
          }
          .doc-title {
            font-size: 14px;
            font-weight: 900;
            text-transform: uppercase;
            color: #000000 !important;
            margin: 0;
          }
          .doc-meta {
            font-size: 10.5px;
            font-weight: 800;
            color: #000000 !important;
            margin-top: 2px;
          }

          .grid-2 {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
            margin-bottom: 12px;
          }
          .grid-3 {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr;
            gap: 10px;
            margin-bottom: 12px;
          }
          .grid-4 {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr 1fr;
            gap: 8px;
            margin-bottom: 12px;
          }

          .info-box {
            background: #ffffff !important;
            border: 1.5px solid #000000;
            padding: 7px 10px;
          }
          .info-label {
            font-size: 10px;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            color: #000000 !important;
            display: block;
            margin-bottom: 2px;
          }
          .info-value {
            font-size: 13px;
            font-weight: 900;
            color: #000000 !important;
            font-family: "Courier New", Courier, monospace;
          }

          .section-title {
            font-size: 12px;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            margin: 0 0 6px 0;
            padding-bottom: 3px;
            border-bottom: 2px solid #000000;
            color: #000000 !important;
            display: flex;
            align-items: center;
            gap: 6px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 12px;
            font-size: 11px;
            border: 2px solid #000000;
          }
          th {
            background: #ffffff !important;
            color: #000000 !important;
            font-weight: 900;
            text-transform: uppercase;
            font-size: 10px;
            letter-spacing: 0.4px;
            border: 1.5px solid #000000;
            border-bottom: 2.5px solid #000000;
            padding: 5px 7px;
            text-align: left;
          }
          td {
            border: 1.5px solid #000000;
            padding: 5px 7px;
            vertical-align: middle;
            color: #000000 !important;
            background: #ffffff !important;
            font-weight: 700;
            font-size: 11px;
          }
          tr:nth-child(even) td {
            background: #ffffff !important;
          }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          .font-mono { font-family: "Courier New", Courier, monospace; font-weight: 800; }
          .bold { font-weight: 900 !important; }

          .total-card {
            background: #ffffff !important;
            border: 2.5px solid #000000;
            padding: 10px 14px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 12px;
          }
          .total-label {
            font-size: 12.5px;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            color: #000000 !important;
          }
          .total-sub {
            font-size: 10.5px;
            font-weight: 800;
            color: #000000 !important;
            margin-top: 2px;
          }
          .total-amount {
            font-size: 21px;
            font-weight: 900;
            color: #000000 !important;
            font-family: "Courier New", Courier, monospace;
          }

          .banner-box {
            background: #ffffff !important;
            border: 2px solid #000000;
            padding: 10px 14px;
            margin-bottom: 12px;
          }

          .footer-note {
            margin-top: 20px;
            border-top: 2px solid #000000;
            padding-top: 6px;
            font-size: 10.5px;
            font-weight: 800;
            color: #000000 !important;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }

          .badge {
            display: inline-block;
            padding: 2px 6px;
            font-size: 10px;
            font-weight: 900;
            border: 1.5px solid #000000;
            background: #ffffff !important;
            color: #000000 !important;
          }
          .badge-success { background: #ffffff !important; color: #000000 !important; border: 1.5px solid #000000; }
          .badge-danger { background: #ffffff !important; color: #000000 !important; border: 1.5px solid #000000; }
          .badge-neutral { background: #ffffff !important; color: #000000 !important; border: 1.5px solid #000000; }
        </style>
      </head>
      <body>
        <!-- Barra de acciones en pantalla -->
        <div class="print-toolbar no-print">
          <div class="toolbar-left">
            <span class="toolbar-badge">TAMAÑO CARTA B/N</span>
            <span class="toolbar-title">${title}</span>
          </div>
          <div class="toolbar-right">
            <button onclick="window.print()" class="btn-print" title="Mandar directamente a imprimir en Hoja Tamaño Carta">
              🖨️ Mandar a Imprimir (Tamaño Carta)
            </button>
            <button onclick="window.close()" class="btn-close">
              ✕ Cerrar
            </button>
          </div>
        </div>

        <!-- Contenedor Hoja Tamaño Carta -->
        <div class="a4-sheet">
          ${bodyContent}
        </div>
        <script>
          // Imprimir cuando ya cargaron el logo y las letras (antes a veces salía sin logo).
          window.addEventListener('load', function() {
            setTimeout(function() {
              window.focus();
              window.print();
            }, 150);
          });
        </script>
      </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
}

// ============================================================================
// 1. ACTA DE APERTURA DE CAJA GENERAL (FORMATO HOJA TAMAÑO CARTA B/N)
// ============================================================================
export function printThermalOpeningTicket(shift: CashShift): void {
  const nio = shift.openingNIO;
  const usd = shift.openingUSD;
  const loy = shift.loyverseValidation;

  const content = `
    <div class="header-container">
      <div>
        <h1 class="brand-title">RESTAURANTE EL BODEGÓN</h1>
        <div class="brand-sub">Asador Criollo & Bar • Control de Operaciones</div>
      </div>
      <div class="doc-header-right">
        <span class="doc-badge">DOCUMENTO OFICIAL CARTA</span>
        <h2 class="doc-title">Acta de Apertura de Caja General</h2>
        <div class="doc-meta">Auditoría Física de Gaveta & Conciliación</div>
      </div>
    </div>

    <!-- Parámetros del Turno -->
    <div class="grid-4">
      <div class="info-box">
        <span class="info-label">Fecha del Turno</span>
        <span class="info-value">${shift.date}</span>
      </div>
      <div class="info-box">
        <span class="info-label">Hora de Apertura</span>
        <span class="info-value">${new Date(shift.openedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
      </div>
      <div class="info-box">
        <span class="info-label">Responsable que Abre</span>
        <span class="info-value">${shift.openedBy}</span>
      </div>
      <div class="info-box">
        <span class="info-label">Tasa de Cambio Oficial</span>
        <span class="info-value">C$ ${shift.exchangeRate.toFixed(2)}</span>
      </div>
    </div>

    <!-- Tablas de Conteo Físico Simétricas (Córdobas y Dólares) -->
    <div class="grid-2">
      <!-- Moneda Nacional Córdobas -->
      <div>
        <div class="section-title">
          1. Moneda Nacional (Córdobas C$)
        </div>
        <table>
          <thead>
            <tr>
              <th>Denominación</th>
              <th class="text-center">Cantidad</th>
              <th class="text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Billete C$ 1,000</td><td class="text-center font-mono">${nio[1000] || 0}</td><td class="text-right font-mono">C$ ${((nio[1000] || 0) * 1000).toFixed(2)}</td></tr>
            <tr><td>Billete C$ 500</td><td class="text-center font-mono">${nio[500] || 0}</td><td class="text-right font-mono">C$ ${((nio[500] || 0) * 500).toFixed(2)}</td></tr>
            <tr><td>Billete C$ 200</td><td class="text-center font-mono">${nio[200] || 0}</td><td class="text-right font-mono">C$ ${((nio[200] || 0) * 200).toFixed(2)}</td></tr>
            <tr><td>Billete C$ 100</td><td class="text-center font-mono">${nio[100] || 0}</td><td class="text-right font-mono">C$ ${((nio[100] || 0) * 100).toFixed(2)}</td></tr>
            <tr><td>Billete C$ 50</td><td class="text-center font-mono">${nio[50] || 0}</td><td class="text-right font-mono">C$ ${((nio[50] || 0) * 50).toFixed(2)}</td></tr>
            <tr><td>Billete C$ 20</td><td class="text-center font-mono">${nio[20] || 0}</td><td class="text-right font-mono">C$ ${((nio[20] || 0) * 20).toFixed(2)}</td></tr>
            <tr><td>Billete C$ 10</td><td class="text-center font-mono">${nio[10] || 0}</td><td class="text-right font-mono">C$ ${((nio[10] || 0) * 10).toFixed(2)}</td></tr>
            <tr><td>Monedas C$ 5, 1, 0.50</td><td class="text-center font-mono">—</td><td class="text-right font-mono">C$ ${(((nio[5] || 0) * 5) + ((nio[1] || 0) * 1) + ((nio[0.5] || 0) * 0.5)).toFixed(2)}</td></tr>
          </tbody>
          <tfoot>
            <tr style="background: #ffffff; font-weight: 900; border-top: 2.5px solid #000000;">
              <td colspan="2">TOTAL EFECTIVO C$</td>
              <td class="text-right font-mono" style="font-size: 12.5px;">C$ ${shift.totalOpeningNIO.toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- Moneda Extranjera Dólares -->
      <div>
        <div class="section-title">
          2. Moneda Extranjera (Dólares USD)
        </div>
        <table>
          <thead>
            <tr>
              <th>Denominación</th>
              <th class="text-center">Cantidad</th>
              <th class="text-right">Monto USD</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Billete $100</td><td class="text-center font-mono">${usd[100] || 0}</td><td class="text-right font-mono">$ ${((usd[100] || 0) * 100).toFixed(2)}</td></tr>
            <tr><td>Billete $50</td><td class="text-center font-mono">${usd[50] || 0}</td><td class="text-right font-mono">$ ${((usd[50] || 0) * 50).toFixed(2)}</td></tr>
            <tr><td>Billete $20</td><td class="text-center font-mono">${usd[20] || 0}</td><td class="text-right font-mono">$ ${((usd[20] || 0) * 20).toFixed(2)}</td></tr>
            <tr><td>Billete $10</td><td class="text-center font-mono">${usd[10] || 0}</td><td class="text-right font-mono">$ ${((usd[10] || 0) * 10).toFixed(2)}</td></tr>
            <tr><td>Billete $5, $2, $1</td><td class="text-center font-mono">—</td><td class="text-right font-mono">$ ${(((usd[5] || 0) * 5) + ((usd[2] || 0) * 2) + ((usd[1] || 0) * 1)).toFixed(2)}</td></tr>
            <tr><td>(Conversión a C$)</td><td class="text-center font-mono">x ${shift.exchangeRate.toFixed(2)}</td><td class="text-right font-mono">C$ ${(shift.totalOpeningUSD * shift.exchangeRate).toFixed(2)}</td></tr>
          </tbody>
          <tfoot>
            <tr style="background: #ffffff; font-weight: 900; border-top: 2.5px solid #000000;">
              <td colspan="2">TOTAL EFECTIVO USD</td>
              <td class="text-right font-mono" style="font-size: 12.5px;">$ ${shift.totalOpeningUSD.toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- Total Gran Fondo Apertura en Gaveta -->
    <div class="total-card">
      <div>
        <div class="total-label">Fondo Neto de Apertura en Gaveta General</div>
        <div class="total-sub">
          ${(shift.openingTransferToPettyCash && shift.openingTransferToPettyCash > 0)
            ? `Conteo Inicial: C$ ${(shift.openingCashCountedNIO || (shift.totalOpeningEquivNIO + shift.openingTransferToPettyCash)).toLocaleString('es-NI', { minimumFractionDigits: 2 })} • (-) Traslado a Caja Chica: -C$ ${shift.openingTransferToPettyCash.toLocaleString('es-NI', { minimumFractionDigits: 2 })}`
            : 'Efectivo Físico Contado en Gaveta (Córdobas C$ + Dólares convertidos a Tasa Oficial)'
          }
        </div>
      </div>
      <div class="total-amount">
        C$ ${shift.totalOpeningEquivNIO.toLocaleString('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </div>
    </div>

    <!-- Conciliación de Ventas de Ayer según Loyverse POS (Si fue validada) -->
    ${loy && loy.validated ? `
      <div class="banner-box">
        <div class="section-title" style="margin-bottom: 8px;">
          3. Conciliación de Ventas del Día Anterior (Loyverse POS)
        </div>
        <div class="grid-4" style="margin-bottom: 8px;">
          <div class="info-box">
            <span class="info-label">Efectivo Loyverse</span>
            <span class="info-value">C$ ${(loy.salesCashLoyverse || 0).toFixed(2)}</span>
          </div>
          <div class="info-box">
            <span class="info-label">Tarjetas POS</span>
            <span class="info-value">C$ ${(loy.totalCards || 0).toFixed(2)}</span>
          </div>
          <div class="info-box">
            <span class="info-label">PedidosYa</span>
            <span class="info-value">C$ ${(loy.salesPedidosYa || 0).toFixed(2)}</span>
          </div>
          ${(loy.salesBankTransfers && loy.salesBankTransfers > 0) ? `
          <div class="info-box">
            <span class="info-label">Transferencias</span>
            <span class="info-value">C$ ${(loy.salesBankTransfers || 0).toFixed(2)}</span>
          </div>
          ` : ''}
          <div class="info-box" style="border: 2.5px solid #000000;">
            <span class="info-label">Gran Total Loyverse</span>
            <span class="info-value" style="font-size: 13.5px;">C$ ${(loy.totalLoyverseSales || 0).toFixed(2)}</span>
          </div>
        </div>
        <div style="font-size: 10.5px; font-weight: 800; color: #000000;">
          <strong>Desglose Vouchers Tarjetas:</strong> BAC: C$ ${(loy.cardsBAC || 0).toFixed(2)} • Ficohsa: C$ ${(loy.cardsFicohsa || 0).toFixed(2)} • Banpro: C$ ${(loy.cardsBanpro || 0).toFixed(2)} • Lafise: C$ ${(loy.cardsLafise || 0).toFixed(2)}
          ${loy.notes ? `<div style="margin-top: 4px;"><strong>Notas Loyverse:</strong> ${loy.notes}</div>` : ''}
        </div>
      </div>
    ` : ''}

    ${shift.openingNotes ? `
      <div class="info-box" style="margin-bottom: 16px;">
        <span class="info-label">Observaciones de Apertura</span>
        <div style="font-size: 11.5px; font-weight: 800; color: #000000;">"${shift.openingNotes}"</div>
      </div>
    ` : ''}

    <div class="footer-note">
      <span>Bodegón Control · TEGA • Documento Oficial de Apertura (Tamaño Carta) • Responsable: ${shift.openedBy}</span>
      <span>Impreso el ${new Date().toLocaleString()}</span>
    </div>
  `;

  openPrintWindow(`Acta de Apertura Carta - ${shift.date}`, content);
}

// ============================================================================
// 2. ACTA DE CIERRE DE CAJA GENERAL (FORMATO HOJA TAMAÑO CARTA B/N)
// ============================================================================
export function printThermalClosingTicket(shift: CashShift): void {
  const nio = shift.closingNIO || shift.openingNIO;
  const usd = shift.closingUSD || shift.openingUSD;

  const content = `
    <div class="header-container">
      <div>
        <h1 class="brand-title">RESTAURANTE EL BODEGÓN</h1>
        <div class="brand-sub">Asador Criollo & Bar • Control de Operaciones</div>
      </div>
      <div class="doc-header-right">
        <span class="doc-badge">DOCUMENTO OFICIAL CARTA</span>
        <h2 class="doc-title">Acta de Cierre de Caja General</h2>
        <div class="doc-meta">Jornada Comercial • Arqueo y Liquidación Nocturna</div>
      </div>
    </div>

    <!-- Metadatos de la Jornada -->
    <div class="grid-4">
      <div class="info-box">
        <span class="info-label">Fecha de Jornada</span>
        <span class="info-value">${shift.date}</span>
      </div>
      <div class="info-box">
        <span class="info-label">Apertura</span>
        <span class="info-value">${shift.openedBy} (${new Date(shift.openedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})</span>
      </div>
      <div class="info-box">
        <span class="info-label">Cierre de Caja</span>
        <span class="info-value">${shift.closedBy || 'N/A'} (${shift.closedAt ? new Date(shift.closedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Hora Cierre'})</span>
      </div>
      <div class="info-box">
        <span class="info-label">Tasa de Cambio</span>
        <span class="info-value">C$ ${shift.exchangeRate.toFixed(2)}</span>
      </div>
    </div>

    <!-- 1. Arqueo Físico de Gaveta al Cierre -->
    <div class="grid-2">
      <!-- Moneda Nacional Córdobas -->
      <div>
        <div class="section-title">
          1. Moneda Nacional en Gaveta (C$)
        </div>
        <table>
          <thead>
            <tr>
              <th>Denominación</th>
              <th class="text-center">Cantidad</th>
              <th class="text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Billete C$ 1,000</td><td class="text-center font-mono">${nio[1000] || 0}</td><td class="text-right font-mono">C$ ${((nio[1000] || 0) * 1000).toFixed(2)}</td></tr>
            <tr><td>Billete C$ 500</td><td class="text-center font-mono">${nio[500] || 0}</td><td class="text-right font-mono">C$ ${((nio[500] || 0) * 500).toFixed(2)}</td></tr>
            <tr><td>Billete C$ 200</td><td class="text-center font-mono">${nio[200] || 0}</td><td class="text-right font-mono">C$ ${((nio[200] || 0) * 200).toFixed(2)}</td></tr>
            <tr><td>Billete C$ 100</td><td class="text-center font-mono">${nio[100] || 0}</td><td class="text-right font-mono">C$ ${((nio[100] || 0) * 100).toFixed(2)}</td></tr>
            <tr><td>Billete C$ 50</td><td class="text-center font-mono">${nio[50] || 0}</td><td class="text-right font-mono">C$ ${((nio[50] || 0) * 50).toFixed(2)}</td></tr>
            <tr><td>Billete C$ 20</td><td class="text-center font-mono">${nio[20] || 0}</td><td class="text-right font-mono">C$ ${((nio[20] || 0) * 20).toFixed(2)}</td></tr>
            <tr><td>Billete C$ 10</td><td class="text-center font-mono">${nio[10] || 0}</td><td class="text-right font-mono">C$ ${((nio[10] || 0) * 10).toFixed(2)}</td></tr>
            <tr><td>Monedas C$ 5, 1, 0.50</td><td class="text-center font-mono">—</td><td class="text-right font-mono">C$ ${(((nio[5] || 0) * 5) + ((nio[1] || 0) * 1) + ((nio[0.5] || 0) * 0.5)).toFixed(2)}</td></tr>
          </tbody>
          <tfoot>
            <tr style="background: #ffffff; font-weight: 900; border-top: 2.5px solid #000000;">
              <td colspan="2">TOTAL CONTADO EN BILLETES C$</td>
              <td class="text-right font-mono" style="font-size: 12px;">C$ ${(shift.totalClosingNIO || 0).toFixed(2)}</td>
            </tr>
            ${(shift.tipPaid && shift.totalTipCollected && shift.totalTipCollected > 0) ? `
            <tr style="color: #000000; font-weight: 900;">
              <td colspan="2">(-) Menos Propinas a Entregar</td>
              <td class="text-right font-mono">- C$ ${shift.totalTipCollected.toFixed(2)}</td>
            </tr>
            <tr style="background: #ffffff; font-weight: 900; border-top: 2px solid #000000;">
              <td colspan="2">(=) TOTAL EFECTIVO NETO RESTANTE C$</td>
              <td class="text-right font-mono" style="font-size: 12.5px;">C$ ${(shift.netCashAfterTipsNIO ?? ((shift.totalClosingNIO || 0) - shift.totalTipCollected)).toFixed(2)}</td>
            </tr>
            ` : ''}
          </tfoot>
        </table>
      </div>

      <!-- Moneda Extranjera Dólares -->
      <div>
        <div class="section-title">
          2. Moneda Extranjera en Gaveta ($)
        </div>
        <table>
          <thead>
            <tr>
              <th>Denominación</th>
              <th class="text-center">Cantidad</th>
              <th class="text-right">Monto USD</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Billete $100</td><td class="text-center font-mono">${usd[100] || 0}</td><td class="text-right font-mono">$ ${((usd[100] || 0) * 100).toFixed(2)}</td></tr>
            <tr><td>Billete $50</td><td class="text-center font-mono">${usd[50] || 0}</td><td class="text-right font-mono">$ ${((usd[50] || 0) * 50).toFixed(2)}</td></tr>
            <tr><td>Billete $20</td><td class="text-center font-mono">${usd[20] || 0}</td><td class="text-right font-mono">$ ${((usd[20] || 0) * 20).toFixed(2)}</td></tr>
            <tr><td>Billete $10</td><td class="text-center font-mono">${usd[10] || 0}</td><td class="text-right font-mono">$ ${((usd[10] || 0) * 10).toFixed(2)}</td></tr>
            <tr><td>Billete $5, $2, $1</td><td class="text-center font-mono">—</td><td class="text-right font-mono">$ ${(((usd[5] || 0) * 5) + ((usd[2] || 0) * 2) + ((usd[1] || 0) * 1)).toFixed(2)}</td></tr>
            <tr><td>(Conversión a C$)</td><td class="text-center font-mono">x ${shift.exchangeRate.toFixed(2)}</td><td class="text-right font-mono">C$ ${((shift.totalClosingUSD || 0) * shift.exchangeRate).toFixed(2)}</td></tr>
          </tbody>
          <tfoot>
            <tr style="background: #ffffff; font-weight: 900; border-top: 2.5px solid #000000;">
              <td colspan="2">TOTAL EFECTIVO USD</td>
              <td class="text-right font-mono" style="font-size: 12.5px;">$ ${(shift.totalClosingUSD || 0).toFixed(2)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- 2. Reparto de Propinas del Turno -->
    <div class="banner-box">
      <div class="section-title" style="margin-bottom: 8px;">
        2. Reparto de Propinas de la Noche
      </div>
      <div class="grid-4" style="margin-bottom: 0;">
        <div class="info-box">
          <span class="info-label">Total Propina Recaudada</span>
          <span class="info-value">C$ ${(shift.totalTipCollected || 0).toFixed(2)}</span>
        </div>
        ${shift.tipYahairaWorked ? `
        <div class="info-box" style="border: 2px solid #000000;">
          <span class="info-label">Yahaira Rivas (Fijo)</span>
          <span class="info-value font-mono">C$ ${(shift.tipYahairaAmount ?? 100).toFixed(2)}</span>
        </div>
        <div class="info-box">
          <span class="info-label">Fondo Equipo (${shift.staffCount || 1} p.)</span>
          <span class="info-value font-mono">C$ ${(shift.tipTeamPool ?? Math.max(0, (shift.totalTipCollected || 0) - (shift.tipYahairaAmount ?? 100))).toFixed(2)}</span>
        </div>
        <div class="info-box">
          <span class="info-label">Cuota por Persona ${shift.tipIsRounded ? '(Redondeada)' : ''}</span>
          <span class="info-value font-mono">C$ ${(shift.individualTip || 0).toFixed(2)}</span>
        </div>
        ` : `
        <div class="info-box">
          <span class="info-label">Personal en Turno</span>
          <span class="info-value">${shift.staffCount || 1} colaboradores</span>
        </div>
        <div class="info-box">
          <span class="info-label">Cuota por Persona ${shift.tipIsRounded ? '(Redondeada)' : ''}</span>
          <span class="info-value font-mono">C$ ${(shift.individualTip || 0).toFixed(2)}</span>
        </div>
        <div class="info-box" style="border: 2.5px solid #000000;">
          <span class="info-label">Entrega en Efectivo</span>
          <span class="info-value" style="font-size: 12.5px;">
            ${shift.tipPaid ? 'PAGADA EN EFECTIVO' : 'PENDIENTE / APARTADA'}
          </span>
        </div>
        `}
      </div>
      ${shift.tipYahairaWorked ? `
        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; font-weight: 800; margin-top: 6px; border-top: 1.5px solid #000000; padding-top: 4px;">
          <span><strong>Acuerdo Laboral:</strong> Yahaira Rivas C$ ${(shift.tipYahairaAmount ?? 100).toFixed(2)} + ${shift.staffCount || 1} compañeros de C$ ${(shift.individualTip || 0).toFixed(2)}</span>
          <span style="font-weight: 900;">${shift.tipPaid ? '✓ PAGADA DE GAVETA' : 'PENDIENTE'}</span>
        </div>
      ` : ''}
      ${shift.tipNotes ? `
        <div style="font-size: 10.5px; font-weight: 800; color: #000000; margin-top: 6px;">
          <strong>Colaboradores / Detalle:</strong> ${shift.tipNotes}
        </div>
      ` : ''}
    </div>

    <!-- 3. Fondo Final que queda en Gaveta para Mañana -->
    <div class="total-card">
      <div>
        <div class="total-label">Fondo Neto en Gaveta para Apertura de Mañana</div>
        <div class="total-sub">
          ${(shift.tipPaid && shift.totalTipCollected && shift.totalTipCollected > 0)
            ? `Efectivo contado (C$ ${(shift.totalClosingNIO || shift.actualCashNIO || 0).toFixed(2)}) menos propinas entregadas (-C$ ${shift.totalTipCollected.toFixed(2)})`
            : 'Efectivo contado entregado en gaveta general para la siguiente apertura'
          }
        </div>
      </div>
      <div class="total-amount">
        C$ ${(shift.netCashAfterTipsNIO ?? (shift.tipPaid && shift.totalTipCollected ? ((shift.totalClosingNIO || shift.actualCashNIO || 0) - shift.totalTipCollected) : (shift.actualCashNIO || shift.totalClosingEquivNIO || 0))).toLocaleString('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </div>
    </div>

    ${shift.closingNotes ? `
      <div class="info-box" style="margin-bottom: 16px;">
        <span class="info-label">Observaciones de Cierre</span>
        <div style="font-size: 11.5px; font-weight: 800; color: #000000;">"${shift.closingNotes}"</div>
      </div>
    ` : ''}

    <div class="footer-note">
      <span>Bodegón Control · TEGA • Acta Oficial de Cierre (Tamaño Carta) • Responsable: ${shift.closedBy || shift.openedBy}</span>
      <span>Impreso el ${new Date().toLocaleString()}</span>
    </div>
  `;

  openPrintWindow(`Acta de Cierre Carta - ${shift.date}`, content);
}

// ============================================================================
// 3. REPORTE DE COMPRAS Y GASTOS DE CAJA CHICA (FORMATO HOJA TAMAÑO CARTA B/N)
// ============================================================================
export function printThermalDailyExpensesTicket(
  dateStr: string,
  transactions: PettyCashTransaction[],
  currentBalance: number,
  adminName: string
): void {
  const expenses = transactions.filter((t) => t.type === 'EXPENSE');
  const inflows = transactions.filter((t) => t.type === 'INFLOW');

  const totalCashExpenses = expenses
    .filter((t) => t.method === 'CASH' || !t.method)
    .reduce((acc, t) => acc + t.amount, 0);

  const totalTransferExpenses = expenses
    .filter((t) => t.method === 'TRANSFER')
    .reduce((acc, t) => acc + t.amount, 0);

  const totalCardExpenses = expenses
    .filter((t) => t.method === 'CARD')
    .reduce((acc, t) => acc + t.amount, 0);

  const grandTotalExpenses = totalCashExpenses + totalTransferExpenses + totalCardExpenses;
  const totalInflows = inflows.reduce((acc, t) => acc + t.amount, 0);

  const sorted = [...transactions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const initialBaseBal = Math.max(0, currentBalance - totalInflows + totalCashExpenses);

  const content = `
    <div class="header-container">
      <div>
        <h1 class="brand-title">RESTAURANTE EL BODEGÓN</h1>
        <div class="brand-sub">Restaurante & Bar • Compras y Gastos Operativos</div>
      </div>
      <div class="doc-header-right">
        <span class="doc-badge">DOCUMENTO OFICIAL CARTA</span>
        <h2 class="doc-title">Reporte Diario de Caja Chica</h2>
        <div class="doc-meta">Control, Fondeos y Comprobación de Egresos</div>
      </div>
    </div>

    <!-- Parámetros del Reporte -->
    <div class="${totalInflows > 0 ? 'grid-4' : 'grid-3'}">
      <div class="info-box">
        <span class="info-label">Fecha Comercial</span>
        <span class="info-value">${dateStr}</span>
      </div>
      <div class="info-box">
        <span class="info-label">Emitido por</span>
        <span class="info-value">${adminName}</span>
      </div>
      ${totalInflows > 0 ? `
      <div class="info-box">
        <span class="info-label">(+) Fondeos / Ingresos</span>
        <span class="info-value">+C$ ${totalInflows.toFixed(2)}</span>
      </div>
      ` : ''}
      <div class="info-box">
        <span class="info-label">(-) Compras / Egresos</span>
        <span class="info-value">-C$ ${grandTotalExpenses.toFixed(2)}</span>
      </div>
    </div>

    <div class="section-title" style="margin-top: 10px;">
      Detalle de Movimientos de Caja Chica (${sorted.length})
    </div>

    <table>
      <thead>
        <tr>
          <th style="width: 4%;">#</th>
          <th style="width: 8%;">Hora</th>
          <th style="width: 13%;">Rubro</th>
          <th style="width: 31%;">Concepto</th>
          <th style="width: 8%;">Recibo</th>
          <th style="width: 7%;">Medio</th>
          <th style="width: 9%;" class="text-right">Entradas C$</th>
          <th style="width: 10%;" class="text-right">Salidas C$</th>
          <th style="width: 10%;" class="text-right">Saldo C$</th>
        </tr>
      </thead>
      <tbody>
        ${sorted.length === 0 ? '<tr><td colspan="9" class="text-center" style="padding: 16px; color: #000000;">No se registraron movimientos en este día.</td></tr>' : ''}
        ${(() => {
          let runningBal = initialBaseBal;
          return sorted.map((tx, idx) => {
            const isIn = tx.type === 'INFLOW';
            const isCash = tx.method === 'CASH' || !tx.method;
            if (isIn) {
              runningBal += tx.amount;
            } else if (isCash) {
              runningBal -= tx.amount;
            }
            return `
              <tr>
                <td class="font-mono text-center bold">${idx + 1}</td>
                <td class="font-mono text-center" style="white-space: nowrap;">${new Date(tx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                <td style="font-size: 9px;">${getCategoryLabel(tx.category)}</td>
                <td>
                  <span class="bold">${tx.vendor}</span>${tx.notes && tx.notes.trim() !== (tx.vendor || '').trim() ? ` <span style="font-size: 9px; font-weight: 700; color: #000000;">— ${tx.notes}</span>` : ''}
                </td>
                <td class="font-mono text-center">${tx.receiptNumber ? `#${tx.receiptNumber}` : '—'}</td>
                <td class="text-center">${isCash ? 'Efectivo' : tx.method === 'CARD' ? 'Tarjeta' : 'Transf.'}</td>
                <td class="text-right font-mono ${isIn ? 'bold' : ''}" style="white-space: nowrap;">${isIn ? `+${tx.amount.toFixed(2)}` : '—'}</td>
                <td class="text-right font-mono ${!isIn ? 'bold' : ''}" style="white-space: nowrap;">${!isIn ? `-${tx.amount.toFixed(2)}` : '—'}</td>
                <td class="text-right font-mono bold" style="white-space: nowrap;">${runningBal.toFixed(2)}</td>
              </tr>
            `;
          }).join('');
        })()}
      </tbody>
      <tfoot>
        <tr style="background: #ffffff; font-weight: 900; border-top: 2.5px solid #000000; border-bottom: 2.5px solid #000000;">
          <td colspan="6" style="font-size: 11.5px; text-align: right;">TOTALES ACUMULADOS:</td>
          <td class="text-right font-mono" style="font-size: 11.5px;">+C$ ${totalInflows.toFixed(2)}</td>
          <td class="text-right font-mono" style="font-size: 11.5px;">-C$ ${grandTotalExpenses.toFixed(2)}</td>
          <td class="text-right font-mono bold" style="font-size: 12.5px;">C$ ${currentBalance.toFixed(2)}</td>
        </tr>
      </tfoot>
    </table>

    <div class="total-card">
      <div>
        <div class="total-label">Saldo Disponible en Mano al Momento</div>
        <div class="total-sub">Dinero físico en gaveta listo para continuar operando en Caja Chica</div>
      </div>
      <div class="total-amount">
        C$ ${currentBalance.toLocaleString('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </div>
    </div>

    <div class="footer-note">
      <span>Bodegón Control · TEGA • Reporte Oficial de Caja Chica (Tamaño Carta) • Responsable: ${adminName}</span>
      <span>Impreso el ${new Date().toLocaleString()}</span>
    </div>
  `;

  openPrintWindow(`Reporte Caja Chica Carta - ${dateStr}`, content);
}

// ============================================================================
// 4. VALE / RECIBO DE COMPRA DE CAJA CHICA (FORMATO TAMAÑO CARTA B/N PURO)
// ============================================================================
export function printThermalSingleExpenseVoucher(tx: PettyCashTransaction): void {
  try {
    const txDate = new Date(tx.date);
    const fechaHoraExacta = txDate.toLocaleDateString('es-NI', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }) + ' — ' + txDate.toLocaleTimeString('es-NI', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const fechaHoraExactaCap = fechaHoraExacta.charAt(0).toUpperCase() + fechaHoraExacta.slice(1);

    const folioStr = tx.receiptNumber ? `#${tx.receiptNumber}` : `#${tx.id.slice(-6).toUpperCase()}`;

    const receiptHtml = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Recibo de Compra (Carta) — Restaurante El Bodegón</title>
        <style>
          @page {
            size: letter portrait;
            margin: 12mm 15mm 12mm 15mm;
          }
          * {
            box-sizing: border-box;
            color: #000000 !important;
            -webkit-font-smoothing: none !important;
            -moz-osx-font-smoothing: grayscale !important;
            text-rendering: geometricPrecision !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #000000;
            background: #ffffff;
            margin: 0;
            padding: 56px 16px 20px;
            display: flex;
            justify-content: center;
            font-weight: 700;
          }
          .print-toolbar {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            height: 48px;
            background: #000000 !important;
            color: #ffffff !important;
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 0 20px;
            z-index: 9999;
            border-bottom: 2px solid #000000;
          }
          .print-toolbar * {
            color: #ffffff !important;
          }
          .voucher-box {
            width: 100%;
            max-width: 720px;
            background: #ffffff !important;
            border: 2.5px solid #000000;
            padding: 24px 28px;
            margin: 0 auto;
          }
          .header-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            border-bottom: 2.5px solid #000000;
            padding-bottom: 14px;
            margin-bottom: 18px;
          }
          .brand-left {
            display: flex;
            align-items: center;
            gap: 14px;
          }
          .logo-img {
            width: 58px;
            height: 58px;
            object-fit: contain;
          }
          .brand-title {
            font-size: 22px;
            font-weight: 900;
            letter-spacing: -0.3px;
            text-transform: uppercase;
            line-height: 1.1;
          }
          .brand-subtitle {
            font-size: 13.5px;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-top: 4px;
            color: #000000;
          }
          .voucher-meta {
            text-align: right;
            font-size: 12px;
            font-family: "Courier New", Courier, monospace;
            font-weight: 900;
          }
          .data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
            border: 2px solid #000000;
          }
          .data-table td {
            border: 1.5px solid #000000;
            padding: 10px 14px;
            font-size: 13px;
            font-weight: 700;
            background-color: #ffffff !important;
          }
          .data-label {
            width: 28%;
            font-weight: 900 !important;
            text-transform: uppercase;
            background-color: #ffffff !important;
            color: #000000;
            font-size: 12px;
            letter-spacing: 0.3px;
          }
          .data-val {
            font-size: 13.5px;
            font-weight: 800;
            color: #000000;
          }
          .monto-box {
            border: 2.5px solid #000000;
            background-color: #ffffff !important;
            padding: 14px 18px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 24px;
          }
          .monto-label {
            font-size: 14px;
            font-weight: 900;
            text-transform: uppercase;
          }
          .monto-value {
            font-size: 26px;
            font-weight: 900;
            font-family: "Courier New", Courier, monospace;
            color: #000000;
          }
          .signatures-row {
            display: flex;
            justify-content: space-between;
            gap: 40px;
            margin-top: 38px;
            margin-bottom: 12px;
          }
          .sig-box {
            flex: 1;
            border-top: 2px solid #000000;
            padding-top: 8px;
            text-align: center;
          }
          .sig-title {
            font-size: 12.5px;
            font-weight: 900;
            text-transform: uppercase;
          }
          .sig-name {
            font-size: 11.5px;
            font-weight: 800;
            margin-top: 4px;
            color: #000000;
          }
          .footer-text {
            border-top: 2px solid #000000;
            padding-top: 8px;
            margin-top: 14px;
            text-align: center;
            font-size: 10.5px;
            font-weight: 800;
            color: #000000;
          }
          @media print {
            .no-print { display: none !important; }
            body { padding: 0 !important; background: #ffffff !important; }
            .voucher-box { border: 2.5px solid #000000; max-width: 100%; }
          }
        </style>
      </head>
      <body>
        <div class="print-toolbar no-print">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="background: #ffffff; color: #000000 !important; padding: 3px 8px; border-radius: 4px; font-weight: 900; font-size: 11px;">CARTA B/N PURO</span>
            <span style="font-weight: 900; font-size: 13px;">Recibo de Compra (Tamaño Carta) — Restaurante El Bodegón</span>
          </div>
          <div style="display: flex; gap: 8px;">
            <button onclick="window.print()" style="background: #ffffff; color: #000000 !important; border: 2px solid #ffffff; padding: 6px 16px; border-radius: 6px; font-weight: 900; cursor: pointer;">🖨️ Mandar a Imprimir</button>
            <button onclick="window.close()" style="background: transparent; color: #ffffff !important; border: 1.5px solid #ffffff; padding: 6px 12px; border-radius: 6px; font-weight: 900; cursor: pointer;">✕ Cerrar</button>
          </div>
        </div>

        <div class="voucher-box">
          <div class="header-row">
            <div class="brand-left">
              <img src="${logoImg}" alt="Logo" class="logo-img" onerror="this.src='/logo.png'; this.onerror=function(){this.style.display='none';}" />
              <div>
                <div class="brand-title">RESTAURANTE EL BODEGÓN</div>
                <div class="brand-subtitle">VALE / RECIBO DE COMPRA — TAMAÑO CARTA (B/N)</div>
              </div>
            </div>
            <div class="voucher-meta">
              <div>COMPROBANTE <strong>${folioStr}</strong></div>
              <div style="margin-top: 3px; font-size: 10.5px; font-weight: 800;">Caja Chica Operativa</div>
            </div>
          </div>

          <table class="data-table">
            <tbody>
              <tr>
                <td class="data-label">FECHA Y HORA EXACTA:</td>
                <td class="data-val font-mono" style="font-weight: 900;">${fechaHoraExactaCap}</td>
              </tr>
              <tr>
                <td class="data-label">PROVEEDOR / BENEFICIARIO:</td>
                <td class="data-val" style="font-weight: 900; text-transform: uppercase; font-size: 14.5px;">${tx.vendor || 'Proveedor General'}</td>
              </tr>
              <tr>
                <td class="data-label">CONCEPTO DETALLADO:</td>
                <td class="data-val" style="line-height: 1.4;">
                  <strong style="font-weight: 900;">${tx.notes || tx.vendor || tx.category}</strong>
                  ${tx.category && tx.category !== tx.notes ? `<div style="font-size: 11.5px; font-weight: 800; color: #000000; margin-top: 4px;">Categoría: ${getCategoryLabel(tx.category)} • Método: ${tx.method === 'CASH' ? 'Efectivo' : tx.method === 'TRANSFER' ? 'Transferencia' : 'Tarjeta'}</div>` : ''}
                </td>
              </tr>
            </tbody>
          </table>

          <div class="monto-box">
            <div>
              <div class="monto-label">MONTO TOTAL DE LA COMPRA</div>
              <div style="font-size: 11px; font-weight: 800; color: #000000; text-transform: uppercase; margin-top: 2px;">Valor entregado y pagado en Caja Chica</div>
            </div>
            <div class="monto-value">
              C$ ${tx.amount.toLocaleString('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          <div class="signatures-row">
            <div class="sig-box">
              <div style="height: 38px;"></div>
              <div class="sig-title">ENTREGADO POR</div>
              <div class="sig-name">Nombre: <strong>${tx.registeredBy || 'Caja Chica'}</strong></div>
              <div style="font-size: 10.5px; font-weight: 800; color: #000000; margin-top: 2px;">Firma de Caja</div>
            </div>
            <div class="sig-box">
              <div style="height: 38px;"></div>
              <div class="sig-title">RECIBIDO POR</div>
              <div class="sig-name">Nombre: <strong>${tx.vendor || 'Beneficiario'}</strong></div>
              <div style="font-size: 10.5px; font-weight: 800; color: #000000; margin-top: 2px;">Firma y Cédula</div>
            </div>
          </div>

          <div class="footer-text">
            Restaurante El Bodegón • Documento Oficial de Respaldo Contable de Compra (Hoja Tamaño Carta B/N) • Bodegón Control · TEGA
          </div>
        </div>

        <script>
          // Imprimir cuando ya cargaron el logo y las letras (antes a veces salía sin logo).
          window.addEventListener('load', function() {
            setTimeout(function() {
              window.focus();
              window.print();
            }, 150);
          });
        </script>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank', 'width=850,height=800,menubar=no,toolbar=no,location=no,status=no');
    if (printWindow) {
      printWindow.document.write(receiptHtml);
      printWindow.document.close();
    } else {
      alertPrintBlocked();
    }
  } catch (err: any) {
    alert('Error imprimiendo recibo de compra: ' + err.message);
  }
}

// ============================================================================
// 5. INFORME DE CONTROL DE MENAJE Y ROTURAS (FORMATO HOJA CARTA B/N PURO)
// ============================================================================
export function printThermalTablewareReport(
  items: TablewareItem[],
  losses: TablewareLoss[],
  adminName: string
): void {
  const totalStock = items.reduce((acc, i) => acc + i.currentStock, 0);
  const totalLossCost = losses.reduce((acc, l) => acc + l.totalCostNIO, 0);

  const content = `
    <div class="header-container">
      <div>
        <h1 class="brand-title">RESTAURANTE EL BODEGÓN</h1>
        <div class="brand-sub">Restaurante & Bar • Control y Auditoría de Menaje</div>
      </div>
      <div class="doc-header-right">
        <span class="doc-badge">AUDITORÍA FÍSICA CARTA (B/N)</span>
        <h2 class="doc-title">Control de Cristalería y Roturas</h2>
        <div class="doc-meta">Informe Periódico de Inventario</div>
      </div>
    </div>

    <div class="grid-3">
      <div class="info-box">
        <span class="info-label">Fecha de Informe</span>
        <span class="info-value">${new Date().toLocaleDateString()}</span>
      </div>
      <div class="info-box">
        <span class="info-label">Auditor Responsable</span>
        <span class="info-value">${adminName}</span>
      </div>
      <div class="info-box">
        <span class="info-label">Total Piezas Físicas</span>
        <span class="info-value">${totalStock} unidades</span>
      </div>
    </div>

    <div class="section-title" style="margin-top: 10px;">
      Inventario Físico de Cristalería y Vajilla
    </div>
    <table>
      <thead>
        <tr>
          <th>Artículo / Descripción</th>
          <th>Área</th>
          <th class="text-center">Stock Actual</th>
          <th class="text-center">Stock Mínimo</th>
          <th class="text-right">Costo Unit.</th>
          <th class="text-right">Valor en Stock</th>
        </tr>
      </thead>
      <tbody>
        ${items.map((i) => {
          return `
            <tr>
              <td class="bold">${i.name}</td>
              <td>${i.area}</td>
              <td class="text-center font-mono bold">${i.currentStock} ${i.unit}</td>
              <td class="text-center font-mono">${i.minimumStock}</td>
              <td class="text-right font-mono">C$ ${i.unitCostNIO.toFixed(2)}</td>
              <td class="text-right font-mono bold">C$ ${(i.currentStock * i.unitCostNIO).toFixed(2)}</td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>

    <div class="section-title" style="margin-top: 16px;">
      Registro de Roturas y Bajas de Menaje
    </div>
    <table>
      <thead>
        <tr>
          <th>Fecha</th>
          <th>Artículo Quebrado</th>
          <th class="text-center">Cantidad</th>
          <th>Motivo</th>
          <th>Reportado por</th>
          <th class="text-right">Pérdida C$</th>
        </tr>
      </thead>
      <tbody>
        ${losses.length === 0 ? '<tr><td colspan="6" class="text-center" style="padding: 12px; color: #000000; font-weight: 800;">No hay roturas reportadas en el período.</td></tr>' : ''}
        ${losses.map((l) => `
          <tr>
            <td class="font-mono">${new Date(l.date).toLocaleDateString()}</td>
            <td class="bold">${l.itemName}</td>
            <td class="text-center font-mono bold">-${l.quantity}</td>
            <td>${l.reason}</td>
            <td>${l.registeredBy}</td>
            <td class="text-right font-mono bold">C$ ${l.totalCostNIO.toFixed(2)}</td>
          </tr>
        `).join('')}
      </tbody>
      <tfoot>
        <tr style="background: #ffffff; font-weight: 900; border-top: 2.5px solid #000000; border-bottom: 2.5px solid #000000;">
          <td colspan="5">TOTAL PÉRDIDA POR ROTURAS</td>
          <td class="text-right font-mono" style="font-size: 13px;">C$ ${totalLossCost.toFixed(2)}</td>
        </tr>
      </tfoot>
    </table>

    <div class="footer-note">
      <span>Bodegón Control · TEGA • Reporte de control de menaje (Tamaño Carta) • Auditoría: ${adminName}</span>
      <span>Impreso el ${new Date().toLocaleString()}</span>
    </div>
  `;

  openPrintWindow('Reporte de Menaje Carta', content);
}

// ============================================================================
// 6. ACTA DE CIERRE DIARIO DE CAJA CHICA (FORMATO HOJA CARTA B/N PURO)
// ============================================================================
export function printThermalPettyCashClosingAct(
  shift: PettyCashShift,
  transactions: PettyCashTransaction[],
  closedByAdmin: string
): void {
  const isSquared = shift.auditStatus === 'SQUARED';
  const isShortage = shift.auditStatus === 'SHORTAGE';
  const expenses = transactions.filter((t) => t.type === 'EXPENSE');
  const inflows = transactions.filter((t) => t.type === 'INFLOW');
  const totalInflows = shift.totalInflows !== undefined && shift.totalInflows > 0
    ? shift.totalInflows
    : inflows.reduce((acc, t) => acc + t.amount, 0);

  const cashExpenses = expenses.filter((t) => t.method === 'CASH' || !t.method).reduce((acc, t) => acc + t.amount, 0);
  const transferExpenses = expenses.filter((t) => t.method === 'TRANSFER').reduce((acc, t) => acc + t.amount, 0);
  const cardExpenses = expenses.filter((t) => t.method === 'CARD').reduce((acc, t) => acc + t.amount, 0);
  const totalExpenses = shift.totalExpenses !== undefined ? shift.totalExpenses : (cashExpenses + transferExpenses + cardExpenses);

  const expectedBalance = shift.expectedBalance !== undefined && shift.expectedBalance > 0
    ? shift.expectedBalance
    : (shift.initialBalance + totalInflows - cashExpenses);

  const content = `
    <div class="header-container">
      <div>
        <h1 class="brand-title">RESTAURANTE EL BODEGÓN</h1>
        <div class="brand-sub">Restaurante & Bar • Liquidación de Caja Chica</div>
      </div>
      <div class="doc-header-right">
        <span class="doc-badge">DOCUMENTO OFICIAL CARTA (B/N)</span>
        <h2 class="doc-title">Acta de Cierre de Caja Chica</h2>
        <div class="doc-meta">Liquidación de Jornada Diaria (100% Negro Puro)</div>
      </div>
    </div>

    <!-- 1. Encabezado de la Jornada -->
    <div class="grid-4">
      <div class="info-box">
        <span class="info-label">Fecha de Jornada</span>
        <span class="info-value">${shift.date}</span>
      </div>
      <div class="info-box">
        <span class="info-label">Apertura por</span>
        <span class="info-value">${shift.openedBy} (${new Date(shift.openedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})</span>
      </div>
      <div class="info-box">
        <span class="info-label">Cierre por</span>
        <span class="info-value">${closedByAdmin || shift.closedBy || 'N/A'} (${shift.closedAt ? new Date(shift.closedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Hora Cierre'})</span>
      </div>
      <div class="info-box" style="border: 2.5px solid #000000;">
        <span class="info-label">Diagnóstico de Cuadre</span>
        <span class="info-value" style="font-size: 12.5px;">
          ${isSquared ? '✓ CUADRADO EXACTO' : isShortage ? `▼ FALTANTE (-C$ ${Math.abs(shift.difference || 0).toFixed(2)})` : `▲ SOBRANTE (+C$ ${(shift.difference || 0).toFixed(2)})`}
        </span>
      </div>
    </div>

    <!-- 2. Composición del Fondo de Apertura y Fondeos del Día -->
    <div class="banner-box">
      <div class="section-title">
        1. Balance y Liquidación del Fondo de Caja Chica
      </div>
      <div class="grid-3" style="margin-bottom: 8px;">
        <div class="info-box">
          <span class="info-label">1. Fondo Día Anterior</span>
          <div class="info-value">C$ ${shift.previousDayRemaining.toFixed(2)}</div>
          <span style="font-size: 10px; font-weight: 800; color: #000000;">Sobrante contado de ayer</span>
        </div>
        <div class="info-box">
          <span class="info-label">2. Traslado de General (Pagos/Salidas)</span>
          <div class="info-value">+C$ ${shift.generalCashTransfer.toFixed(2)}</div>
          <span style="font-size: 10px; font-weight: 800; color: #000000;">Traspaso desde Caja General</span>
        </div>
        <div class="info-box">
          <span class="info-label">3. Aporte Extra de Apertura</span>
          <div class="info-value">+C$ ${shift.bossContribution.toFixed(2)}</div>
          <span style="font-size: 10px; font-weight: 800; color: #000000;">Aporte directo de Gerencia</span>
        </div>
      </div>

      <div class="grid-4" style="margin-bottom: 0;">
        <div class="info-box">
          <span class="info-label">Fondo Inicial Base</span>
          <div class="info-value">C$ ${shift.initialBalance.toFixed(2)}</div>
        </div>
        <div class="info-box">
          <span class="info-label">(+) Fondeos Extras Hoy</span>
          <div class="info-value">+C$ ${totalInflows.toFixed(2)}</div>
          <span style="font-size: 10px; font-weight: 800; color: #000000;">Ingresos extras a gaveta</span>
        </div>
        <div class="info-box">
          <span class="info-label">(-) Egresos Efectivo</span>
          <div class="info-value">-C$ ${cashExpenses.toFixed(2)}</div>
          <span style="font-size: 10px; font-weight: 800; color: #000000;">Salidas físicas gaveta</span>
        </div>
        <div class="info-box" style="border: 2.5px solid #000000;">
          <span class="info-label">Saldo Teórico Gaveta</span>
          <div class="info-value" style="font-size: 13.5px;">C$ ${expectedBalance.toFixed(2)}</div>
        </div>
      </div>
    </div>

    <!-- 3. Arqueo Físico de Gaveta -->
    <div class="banner-box">
      <div class="section-title">
        2. Arqueo Físico de Gaveta al Cierre
      </div>
      <div class="grid-3" style="margin-bottom: 6px;">
        <div class="info-box">
          <span class="info-label">Saldo Teórico Calculado</span>
          <div class="info-value">C$ ${expectedBalance.toFixed(2)}</div>
        </div>
        <div class="info-box" style="border: 2.5px solid #000000;">
          <span class="info-label">Efectivo Físico Contado</span>
          <div class="info-value" style="font-size: 14px;">C$ ${(shift.actualCashCounted || 0).toFixed(2)}</div>
        </div>
        <div class="info-box" style="border: 2.5px solid #000000;">
          <span class="info-label">Diferencia de Cuadre</span>
          <div class="info-value" style="font-size: 13.5px;">
            ${isSquared ? 'C$ 0.00 (EXACTO)' : `C$ ${(shift.difference || 0).toFixed(2)} ${isShortage ? '(FALTANTE)' : '(SOBRANTE)'}`}
          </div>
        </div>
      </div>
      <div style="font-size: 10.5px; font-weight: 800; color: #000000; border-top: 1.5px solid #000000; padding-top: 4px; margin-top: 4px;">
        <strong>Nota de Custodia:</strong> El efectivo físico contado de <strong>C$ ${(shift.actualCashCounted || 0).toFixed(2)}</strong> queda resguardado en caja para ser corroborado en la apertura de la siguiente jornada.
      </div>
    </div>

    <!-- 4. Detalle Completo de Movimientos (Idéntico al Cuadro en Vivo) -->
    <div class="section-title">
      3. Detalle Completo de Movimientos de la Jornada (${transactions.length})
    </div>
    <table>
      <thead>
        <tr>
          <th style="width: 8%; text-align: center;">Hora</th>
          <th style="width: 42%;">Concepto</th>
          <th style="width: 12%;">Rubro</th>
          <th style="width: 8%; text-align: center;">Medio</th>
          <th style="width: 10%;" class="text-right">Entradas C$</th>
          <th style="width: 10%;" class="text-right">Salidas C$</th>
          <th style="width: 10%;" class="text-right">Saldo C$</th>
        </tr>
      </thead>
      <tbody>
        ${transactions.length === 0 ? '<tr><td colspan="7" class="text-center" style="padding: 12px; color: #000000; font-weight: 800;">No hubo movimientos en esta jornada.</td></tr>' : ''}
        ${(() => {
          let runningSaldoAct = shift.initialBalance;
          const sorted = [...transactions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
          return sorted.map((tx) => {
            const isIn = tx.type === 'INFLOW';
            const isCash = tx.method === 'CASH' || !tx.method;
            if (isIn) {
              runningSaldoAct += tx.amount;
            } else if (isCash) {
              runningSaldoAct -= tx.amount;
            }
            return `
              <tr>
                <td class="font-mono text-center" style="white-space: nowrap;">${new Date(tx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                <td><strong>${tx.vendor}</strong>${tx.notes && tx.notes.trim() !== (tx.vendor || '').trim() ? ` <span style="font-size: 9px; font-weight: 700; color: #000000;">— ${tx.notes}</span>` : ''}</td>
                <td style="font-size: 9px;">${getCategoryLabel(tx.category)}</td>
                <td class="text-center">${isCash ? 'Efectivo' : tx.method === 'CARD' ? 'Tarjeta' : 'Transf.'}</td>
                <td class="text-right font-mono ${isIn ? 'bold' : ''}" style="white-space: nowrap;">${isIn ? `+${tx.amount.toFixed(2)}` : '—'}</td>
                <td class="text-right font-mono ${!isIn ? 'bold' : ''}" style="white-space: nowrap;">${!isIn ? `-${tx.amount.toFixed(2)}` : '—'}</td>
                <td class="text-right font-mono bold" style="white-space: nowrap;">${runningSaldoAct.toFixed(2)}</td>
              </tr>
            `;
          }).join('');
        })()}
      </tbody>
      <tfoot>
        <tr style="font-weight: 900; border-top: 2.5px solid #000000; border-bottom: 2.5px solid #000000;">
          <td colspan="4" style="text-align: right;">TOTALES ACUMULADOS:</td>
          <td class="text-right font-mono">+C$ ${totalInflows.toFixed(2)}</td>
          <td class="text-right font-mono">-C$ ${totalExpenses.toFixed(2)}</td>
          <td class="text-right font-mono bold" style="font-size: 12px;">C$ ${expectedBalance.toFixed(2)}</td>
        </tr>
      </tfoot>
    </table>

    ${shift.closingNotes ? `
      <div class="info-box" style="margin-bottom: 14px;">
        <span class="info-label">Observaciones de Cierre</span>
        <div style="font-size: 11px; font-weight: 800; color: #000000;">"${shift.closingNotes}"</div>
      </div>
    ` : ''}

    <div class="footer-note">
      <span>Bodegón Control · TEGA • Acta formal de cierre diario de caja chica (Tamaño Carta) • Responsable: ${closedByAdmin || shift.closedBy || shift.openedBy}</span>
      <span>Impreso el ${new Date().toLocaleString()}</span>
    </div>
  `;

  openPrintWindow(`Acta de Cierre Caja Chica Carta - ${shift.date}`, content);
}

// ============================================================================
// 7. ACTA OFICIAL EN BLANCO Y NEGRO (B/N) EN 2 HOJAS CARTA PARA ARCHIVO Y FIRMAS
// ============================================================================
export interface OfficialActTransaction {
  id?: string;
  hora: string;
  categoria: string;
  concepto: string;
  proveedor: string;
  metodo: string;
  estado?: string;
  referencia?: string;
  monto: number;
  tipo?: 'GASTO' | 'INGRESO' | 'EXPENSE' | 'INFLOW';
  inflow?: number;
  outflow?: number;
  runningBalance?: number;
}

export interface OfficialActPrintData {
  date: string; // YYYY-MM-DD
  modo: 'TODO' | 'GENERAL' | 'CHICA';
  shift?: CashShift;
  // Caja General & Ventas
  salesCash: number;
  cardsBAC: number;
  cardsFicohsa: number;
  cardsBanpro: number;
  cardsLafise: number;
  totalCards: number;
  salesPedidosYa: number;
  salesBankTransfers?: number;
  totalGross: number;
  netProfit: number;
  marginPercent: number;
  comisiones?: number; // comisión de tarjetas + PedidosYa ya restada de la ganancia
  responsableCaja: string;
  observacionesGeneral?: string;
  // Caja Chica & Egresos
  fondoInicial: number;
  totalInflows?: number; // Fondeos / depósitos adicionales en efectivo
  expensesCash: number;
  expensesTransf: number;
  expensesTotal: number;
  saldoRemanente: number;
  pendientesTransf?: number;
  responsableCajaChica?: string;
  observacionesCajaChica?: string;
  // Transacciones detalladas
  transactions: OfficialActTransaction[];
}

export function printOfficialActBN(data: OfficialActPrintData): void {
  try {
    const {
      date,
      modo,
      salesCash: salesCashInput,
      cardsBAC,
      cardsFicohsa,
      cardsBanpro,
      cardsLafise,
      totalCards,
      salesPedidosYa,
      salesBankTransfers = 0,
      totalGross: totalGrossInput,
      netProfit,
      marginPercent,
      comisiones = 0,
      responsableCaja,
      observacionesGeneral,
      fondoInicial,
      totalInflows = 0,
      expensesCash,
      expensesTransf,
      expensesTotal,
      saldoRemanente,
      responsableCajaChica = responsableCaja,
      transactions,
    } = data;

    // Con la fórmula única, la venta en efectivo es lo contado en gaveta + pagos y salidas.
    const usesUnifiedFormula = data.shift?.formulaVersion === 2;
    const salesCash = usesUnifiedFormula
      ? (data.shift?.actualCashNIO || 0) + (data.shift?.loyversePaidOut || 0)
      : salesCashInput;
    const totalGross = usesUnifiedFormula ? data.shift?.totalGrossSales ?? totalGrossInput : totalGrossInput;

    const [y, m, d] = date.split('-').map(Number);
    const fechaObj = new Date(y, m - 1, d);
    const diaSemana = fechaObj.toLocaleDateString('es-NI', { weekday: 'long' });
    const fechaLarga = fechaObj.toLocaleDateString('es-NI', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const diaSemanaCap = diaSemana.charAt(0).toUpperCase() + diaSemana.slice(1);

    const horaEmision = new Date().toLocaleTimeString('es-NI', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });

    const cashPct = totalGross > 0 ? ((salesCash / totalGross) * 100).toFixed(1) : '0.0';
    const cardsPct = totalGross > 0 ? ((totalCards / totalGross) * 100).toFixed(1) : '0.0';
    const bacPct = totalGross > 0 ? ((cardsBAC / totalGross) * 100).toFixed(1) : '0.0';
    const ficoPct = totalGross > 0 ? ((cardsFicohsa / totalGross) * 100).toFixed(1) : '0.0';
    const banproPct = totalGross > 0 ? ((cardsBanpro / totalGross) * 100).toFixed(1) : '0.0';
    const lafisePct = totalGross > 0 ? ((cardsLafise / totalGross) * 100).toFixed(1) : '0.0';
    const pedidosYaPct = totalGross > 0 ? ((salesPedidosYa / totalGross) * 100).toFixed(1) : '0.0';
    const bankTransfersPct = totalGross > 0 ? ((salesBankTransfers / totalGross) * 100).toFixed(1) : '0.0';

    // Generar filas de movimientos detallados para Hoja 2 (Idéntico al cuadro en vivo)
    let runningSaldoCounter = fondoInicial;
    let totalEntradasAcum = 0;
    let totalSalidasAcum = 0;

    const rowsGastosHtml =
      transactions.length === 0
        ? `<tr><td colspan="9" style="text-align: center; padding: 12px; font-weight: 800;">No se registraron movimientos en Caja Chica para este día.</td></tr>`
        : transactions
            .map((g, idx) => {
              const raw = String(g.metodo || '').toUpperCase().trim();
              const isCash = raw === 'EFECTIVO' || raw === 'CASH';
              const isCard = raw === 'TARJETA' || raw === 'CARD';
              const metodoLabel = isCash ? 'Efectivo' : isCard ? 'Tarjeta' : raw === '-' ? '-' : 'Transferencia';
              const estadoLabel = g.estado || (g.referencia ? `#${g.referencia}` : '—');

              const isIngreso =
                g.tipo === 'INGRESO' ||
                g.tipo === 'INFLOW' ||
                (g.inflow !== undefined && g.inflow > 0);

              const inflowVal =
                g.inflow !== undefined
                  ? g.inflow
                  : isIngreso
                  ? g.monto
                  : 0;

              const outflowVal =
                g.outflow !== undefined
                  ? g.outflow
                  : !isIngreso
                  ? g.monto
                  : 0;

              if (inflowVal > 0) {
                totalEntradasAcum += inflowVal;
                runningSaldoCounter += inflowVal;
              }

              if (outflowVal > 0) {
                totalSalidasAcum += outflowVal;
                // Sólo salidas en efectivo de gaveta reducen el saldo físico
                if (isCash) {
                  runningSaldoCounter -= outflowVal;
                }
              }

              const rowSaldo =
                g.runningBalance !== undefined ? g.runningBalance : runningSaldoCounter;

              const entradaText =
                inflowVal > 0
                  ? `+${inflowVal.toLocaleString('es-NI', { minimumFractionDigits: 2 })}`
                  : '—';

              const salidaText =
                outflowVal > 0
                  ? `-${outflowVal.toLocaleString('es-NI', { minimumFractionDigits: 2 })}`
                  : '—';

              return `
              <tr>
                <td style="text-align: center; font-family: 'Courier New', Courier, monospace; font-weight: 800;">${idx + 1}</td>
                <td style="text-align: center; font-family: 'Courier New', Courier, monospace; font-weight: 800;">${g.hora || '—'}</td>
                <td><strong style="font-weight: 900;">${g.concepto}</strong></td>
                <td style="font-weight: 800;">${g.categoria || '—'}</td>
                <td style="text-align: center; font-weight: 800;">${metodoLabel}</td>
                <td style="text-align: center; font-size: 8.5px; font-weight: 800;">${estadoLabel}</td>
                <td class="text-right font-mono ${inflowVal > 0 ? 'font-bold' : ''}" style="white-space: nowrap;">${entradaText}</td>
                <td class="text-right font-mono ${outflowVal > 0 ? 'font-bold' : ''}" style="white-space: nowrap;">${salidaText}</td>
                <td class="text-right font-mono font-bold" style="white-space: nowrap;">${Number(rowSaldo).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              </tr>
            `;
            })
            .join('');

    const printStyles = `
      <style>
        @page {
          size: letter portrait;
          margin: 8mm 10mm 8mm 10mm;
        }
        * {
          box-sizing: border-box;
          color: #000000 !important;
          -webkit-font-smoothing: none !important;
          -moz-osx-font-smoothing: grayscale !important;
          text-rendering: geometricPrecision !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body {
          font-family: Arial, Helvetica, sans-serif;
          color: #000000;
          background: #ffffff;
          margin: 0;
          padding: 0;
          font-size: 10.5px;
          font-weight: 700;
          line-height: 1.25;
        }
        .print-toolbar {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: 48px;
          background: #000000 !important;
          color: #ffffff !important;
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 0 20px;
          z-index: 9999;
          border-bottom: 2px solid #000000;
        }
        .print-toolbar * {
          color: #ffffff !important;
        }
        .sheet {
          width: 100%;
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
          page-break-after: always;
          break-after: page;
          padding-top: 6px;
        }
        .sheet:last-child {
          page-break-after: auto;
          break-after: auto;
        }
        .header-box {
          border-bottom: 2.5px solid #000000;
          padding-bottom: 5px;
          margin-bottom: 6px;
        }
        .brand {
          font-size: 17px;
          font-weight: 900;
          letter-spacing: -0.3px;
          text-transform: uppercase;
        }
        .doc-title {
          font-size: 12.5px;
          font-weight: 900;
          letter-spacing: 0.3px;
          margin-top: 1px;
        }
        .doc-subtitle {
          font-size: 10px;
          font-weight: 800;
          color: #000000;
        }
        .meta-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 6px;
          border: 2px solid #000000;
        }
        .meta-table td {
          border: 1.5px solid #000000;
          padding: 4px 6px;
          font-size: 10px;
          font-weight: 700;
          background-color: #ffffff !important;
        }
        .section-title {
          font-size: 11px;
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          border-bottom: 2px solid #000000;
          padding-bottom: 2px;
          margin: 6px 0 3px 0;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 5px;
          font-size: 10px;
          border: 2px solid #000000;
        }
        th {
          border: 1.5px solid #000000;
          border-bottom: 2px solid #000000;
          background-color: #ffffff !important;
          color: #000000;
          padding: 3.5px 5px;
          font-weight: 900;
          font-size: 9.5px;
          text-align: left;
        }
        td {
          border: 1.5px solid #000000;
          padding: 3px 5px;
          font-size: 10px;
          font-weight: 700;
          background-color: #ffffff !important;
          color: #000000;
        }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-mono { font-family: "Courier New", Courier, monospace; font-weight: 800; }
        .font-bold { font-weight: 900 !important; }
        .highlight-row {
          background-color: #ffffff !important;
          font-weight: 900 !important;
          border-top: 2px solid #000000;
          border-bottom: 2px solid #000000;
        }
        .highlight-row td {
          border-top: 2px solid #000000;
          border-bottom: 2px solid #000000;
          font-weight: 900 !important;
        }
        .signatures {
          display: flex;
          justify-content: center;
          margin-top: 12px;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }
        .sig-box {
          width: 340px;
          border-top: 2px solid #000000;
          padding-top: 4px;
          text-align: center;
          font-size: 10px;
          font-weight: 800;
        }
        @media print {
          .no-print {
            display: none !important;
          }
          body {
            padding: 0 !important;
            background: #ffffff !important;
          }
          .sheet {
            padding-top: 0 !important;
          }
          /* El espacio para la barra de botones solo es para la pantalla: impreso empujaba la hoja 1
             y la firma caía sola en una hoja extra. */
          .no-print-padding {
            padding: 0 !important;
          }
          tr {
            page-break-inside: avoid;
            break-inside: avoid;
          }
          thead { display: table-header-group; }
          td, th { padding: 2px 4px; font-size: 9.5px; }
          .section-title { margin: 4px 0 2px 0; }
          .signatures { margin-top: 6px; }
        }
      </style>
    `;


    const shift = data.shift;
    const closingEquiv = shift?.totalClosingEquivNIO || shift?.actualCashNIO || 0;
    const expectedNIO = shift?.expectedCashNIO || 0;
    const actualNIO = shift?.actualCashNIO || closingEquiv;
    const diffNIO = shift?.differenceNIO !== undefined ? shift.differenceNIO : (actualNIO - expectedNIO);
    const auditStatus = shift?.auditStatus || (diffNIO === 0 ? 'SQUARED' : diffNIO > 0 ? 'SURPLUS' : 'SHORTAGE');

    const closingNIO = (shift?.closingNIO || {}) as Record<string | number, number>;
    const closingUSD = (shift?.closingUSD || {}) as Record<string | number, number>;

    const tipCollected = shift?.totalTipCollected || 0;
    const staffCount = shift?.staffCount || 0;
    const individualTip = shift?.individualTip || 0;
    const tipPaid = shift?.tipPaid;
    const tipsDeductedFromDrawer = tipPaid ? (shift?.tipDistributedTotal || tipCollected) : 0;

    const transferPetty = shift?.transferToPettyCash || 0;
    const overtimeCash = shift?.overtimePaidCash || 0;
    const extraDaysCash = shift?.extraDaysPaidCash || 0;
    const reserveDGI = shift?.reserveDGI || 0;
    const reservePayroll = shift?.reservePayroll || 0;
    const reserveVacations = shift?.reserveVacations || 0;
    const reserveSnyder = shift?.reserveSnyder || 0;
    const otherWithdrawals = overtimeCash + extraDaysCash + reserveDGI + reservePayroll + reserveVacations + reserveSnyder;
    const totalWithdrawals = transferPetty + tipsDeductedFromDrawer + otherWithdrawals;

    const netCashAfterTips = shift?.netCashAfterTipsNIO !== undefined
      ? shift.netCashAfterTipsNIO
      : (tipsDeductedFromDrawer > 0 ? Math.max(0, actualNIO - tipsDeductedFromDrawer) : actualNIO);

    // Filas compactas de denominaciones de cierre
    const nioRows = [
      { l: '1000', v: 1000, q: closingNIO[1000] || 0 },
      { l: '500', v: 500, q: closingNIO[500] || 0 },
      { l: '200', v: 200, q: closingNIO[200] || 0 },
      { l: '100', v: 100, q: closingNIO[100] || 0 },
      { l: '50', v: 50, q: closingNIO[50] || 0 },
      { l: '20', v: 20, q: closingNIO[20] || 0 },
      { l: '10', v: 10, q: closingNIO[10] || 0 },
      { l: 'Monedas', v: 1, q: (closingNIO[5] || 0) * 5 + (closingNIO[1] || 0) + (closingNIO[0.5] || 0) * 0.5 },
    ];
    const usdRows = [
      { l: '100', v: 100, q: closingUSD[100] || 0 },
      { l: '50', v: 50, q: closingUSD[50] || 0 },
      { l: '20', v: 20, q: closingUSD[20] || 0 },
      { l: '10', v: 10, q: closingUSD[10] || 0 },
      { l: '5', v: 5, q: closingUSD[5] || 0 },
      { l: '2/1', v: 1, q: (closingUSD[2] || 0) * 2 + (closingUSD[1] || 0) },
    ];

    // HOJA 1: CAJA GENERAL & VENTAS
    const sheet1Html = `
      <div class="sheet">
        <div>
          <div class="header-box">
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
              <div>
                <div class="brand">EL BODEGÓN RESTAURANTE & BAR</div>
                <div class="doc-title">ACTA OFICIAL DE CIERRE Y CONCILIACIÓN DE CAJA (TAMAÑO CARTA B/N)</div>
                <div class="doc-subtitle">ARQUEO FÍSICO, CONCILIACIÓN MULTIBANCO, DEDUCCIONES & AUDITORÍA</div>
              </div>
              <div style="text-align: right; font-size: 10px; font-family: 'Courier New', Courier, monospace; font-weight: 900;">
                <div>DOC. OFICIAL N° <strong>CG-${date.replace(/-/g, '')}</strong></div>
                <div>EMISIÓN: ${horaEmision}</div>
              </div>
            </div>
          </div>

          <table class="meta-table">
            <tr>
              <td style="width: 25%;"><strong>FECHA CONTABLE:</strong><br>${diaSemanaCap}, ${fechaLarga}</td>
              <td style="width: 25%;"><strong>RESP. CIERRE:</strong><br>${responsableCaja}</td>
              <td style="width: 25%;"><strong>EFECTIVO EN GAVETA:</strong><br>C$ ${actualNIO.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              <td style="width: 25%;"><strong>TOTAL POS DATAFAST:</strong><br>C$ ${totalCards.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td><strong>VENTAS EN EFECTIVO:</strong><br>C$ ${salesCash.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              <td><strong>VENTAS BRUTAS TOTALES:</strong><br><strong>C$ ${totalGross.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</strong></td>
              <td><strong>EFECTIVO NETO GAVETA:</strong><br><strong>C$ ${netCashAfterTips.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</strong></td>
              <td><strong>RESULTADO ARQUEO:</strong><br><strong style="font-size: 10.5px;">${auditStatus === 'SQUARED' || diffNIO === 0 ? '✓ CUADRADO EXACTO' : diffNIO > 0 ? `▲ SOBRANTE (+C$ ${diffNIO.toFixed(2)})` : `▼ FALTANTE (-C$ ${Math.abs(diffNIO).toFixed(2)})`}</strong></td>
            </tr>
          </table>

          <!-- 1. VENTAS POR CANAL -->
          <div class="section-title">1. VENTAS POR CANAL Y CONCILIACIÓN MULTIBANCO</div>
          <table>
            <thead>
              <tr>
                <th style="width: 24%;">CANAL DE PAGO</th>
                <th style="width: 44%;">ENTIDAD / DESGLOSE</th>
                <th style="width: 20%;" class="text-right">MONTO (C$)</th>
                <th style="width: 12%;" class="text-right">% TOTAL</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Ventas en Efectivo</strong></td>
                <td>${usesUnifiedFormula ? 'Contado en gaveta + pagos y salidas (Loyverse)' : 'Recaudación física en gaveta de caja general'}</td>
                <td class="text-right font-mono">C$ ${salesCash.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${cashPct}%</td>
              </tr>
              <tr>
                <td rowspan="4"><strong>Tarjetas POS (Datafast)</strong></td>
                <td>POS BAC Credomatic</td>
                <td class="text-right font-mono">C$ ${cardsBAC.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${bacPct}%</td>
              </tr>
              <tr>
                <td>POS Banco Ficohsa</td>
                <td class="text-right font-mono">C$ ${cardsFicohsa.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${ficoPct}%</td>
              </tr>
              <tr>
                <td>POS Banpro Grupo Promerica</td>
                <td class="text-right font-mono">C$ ${cardsBanpro.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${banproPct}%</td>
              </tr>
              <tr>
                <td>POS Banco LAFISE Bancentro</td>
                <td class="text-right font-mono">C$ ${cardsLafise.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${lafisePct}%</td>
              </tr>
              <tr>
                <td colspan="2" style="text-align: right; padding-right: 8px;"><strong>SUBTOTAL TODAS LAS TARJETAS POS:</strong></td>
                <td class="text-right font-mono font-bold">C$ ${totalCards.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono font-bold">${cardsPct}%</td>
              </tr>
              <tr>
                <td><strong>Delivery PedidosYa</strong></td>
                <td>Despachos de pedidos por aplicación digital externa</td>
                <td class="text-right font-mono">C$ ${salesPedidosYa.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${pedidosYaPct}%</td>
              </tr>
              ${salesBankTransfers > 0 ? `
              <tr>
                <td><strong>Transferencias Bancarias</strong></td>
                <td>Ventas cobradas vía transferencia electrónica (Loyverse)</td>
                <td class="text-right font-mono font-bold">C$ ${salesBankTransfers.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono font-bold">${bankTransfersPct}%</td>
              </tr>
              ` : ''}
              <tr class="highlight-row">
                <td colspan="2"><strong>TOTAL VENTAS BRUTAS FACTURADAS DEL DÍA</strong></td>
                <td class="text-right font-mono" style="font-size: 11px;"><strong>C$ ${totalGross.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</strong></td>
                <td class="text-right font-mono"><strong>100.0%</strong></td>
              </tr>
            </tbody>
          </table>

          <!-- 2 COLUMNAS: ARQUEO FÍSICO VS CONCILIACIÓN DE EFECTIVO -->
          <div style="display: flex; gap: 8px; margin-top: 4px;">
            <!-- Columna Izquierda: Arqueo Físico de Billetes -->
            <div style="flex: 1;">
              <div class="section-title">2. ARQUEO FÍSICO DE GAVETA AL CIERRE</div>
              <table>
                <thead>
                  <tr>
                    <th>DENOM.</th>
                    <th class="text-center">CANT</th>
                    <th class="text-right">SUBTOTAL</th>
                  </tr>
                </thead>
                <tbody>
                  ${nioRows
                    .map(
                      (r) => `
                    <tr>
                      <td>C$ ${r.l}</td>
                      <td class="text-center font-mono">${r.q}</td>
                      <td class="text-right font-mono">C$ ${(r.l === 'Monedas' ? r.q : r.q * r.v).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  `
                    )
                    .join('')}
                  <tr style="font-weight: 900;">
                    <td colspan="2">Subtotal Córdobas (NIO):</td>
                    <td class="text-right font-mono">C$ ${(shift?.totalClosingNIO || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  ${usdRows
                    .map(
                      (r) => `
                    <tr>
                      <td>US$ ${r.l}</td>
                      <td class="text-center font-mono">${r.q}</td>
                      <td class="text-right font-mono">$ ${(r.l === '2/1' ? r.q : r.q * r.v).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  `
                    )
                    .join('')}
                  <tr style="font-weight: 900;">
                    <td colspan="2">Subtotal Dólares (USD):</td>
                    <td class="text-right font-mono">$ ${(shift?.totalClosingUSD || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr style="border-top: 2px solid #000000;">
                    <td colspan="2">Total Billetes/Monedas Contados:</td>
                    <td class="text-right font-mono font-bold">C$ ${actualNIO.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  ${tipsDeductedFromDrawer > 0 ? `
                  <tr style="font-weight: 900;">
                    <td colspan="2">(-) Menos Propinas Entregadas:</td>
                    <td class="text-right font-mono font-bold">- C$ ${tipsDeductedFromDrawer.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr class="highlight-row">
                    <td colspan="2"><strong>TOTAL EFECTIVO NETO EN GAVETA:</strong></td>
                    <td class="text-right font-mono font-bold" style="font-size: 11px;">C$ ${netCashAfterTips.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  ` : `
                  <tr class="highlight-row">
                    <td colspan="2"><strong>TOTAL FÍSICO GAVETA (C$)</strong></td>
                    <td class="text-right font-mono font-bold" style="font-size: 10.5px;">C$ ${actualNIO.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  `}
                </tbody>
              </table>
            </div>

            <!-- Columna Derecha: Conciliación, Salidas y Propinas -->
            <div style="flex: 1.1;">
              <div class="section-title">3. CONCILIACIÓN DE EFECTIVO & AUDITORÍA</div>
              <table>
                <tbody>
                  <tr>
                    <td>Total Billetes/Monedas Córdobas (NIO)</td>
                    <td class="text-right font-mono">C$ ${(shift?.totalClosingNIO || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  ${(shift?.totalClosingUSD || 0) > 0 ? `
                  <tr>
                    <td>Dólares Convertidos ($ ${(shift?.totalClosingUSD || 0).toFixed(2)} a T.C. ${(shift?.exchangeRate || 36).toFixed(2)})</td>
                    <td class="text-right font-mono">+ C$ ${(((shift?.totalClosingUSD || 0) * (shift?.exchangeRate || 36))).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  ` : ''}
                  <tr style="border-top: 2px solid #000000; font-weight: 900;">
                    <td>Total Efectivo Físico en Gaveta</td>
                    <td class="text-right font-mono">C$ ${actualNIO.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  ${tipsDeductedFromDrawer > 0 ? `
                  <tr>
                    <td>(-) Propinas Pagadas de Gaveta</td>
                    <td class="text-right font-mono font-bold">- C$ ${tipsDeductedFromDrawer.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  ` : ''}
                  ${otherWithdrawals > 0 ? `
                  <tr>
                    <td>(-) Otras Deducciones y Reservas</td>
                    <td class="text-right font-mono">- C$ ${otherWithdrawals.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  ` : ''}
                  <tr class="highlight-row" style="font-size: 11px;">
                    <td><strong>TOTAL EFECTIVO NETO QUE QUEDA EN GAVETA:</strong></td>
                    <td class="text-right font-mono font-bold">C$ ${netCashAfterTips.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  ${(shift?.totalClosingUSD || 0) > 0 ? `
                  <tr style="font-size: 10px;">
                    <td>Dólares Físicos en Gaveta:</td>
                    <td class="text-right font-mono font-bold">$ ${(shift?.totalClosingUSD || 0).toFixed(2)} USD</td>
                  </tr>
                  ` : ''}
                  <tr style="font-size: 10px;">
                    <td>Cobros Efectivo Loyverse (Referencial):</td>
                    <td class="text-right font-mono">C$ ${salesCash.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr class="highlight-row" style="font-size: 10.5px;">
                    <td><strong>ESTADO DE GAVETA:</strong></td>
                    <td class="text-right font-mono font-bold">
                      C$ 0.00 (CUADRADA EXACTA)
                    </td>
                  </tr>
                </tbody>
              </table>

              <div class="section-title" style="margin-top: 4px;">4. DEDUCCIONES, TRASLADOS Y RESERVAS</div>
              <table>
                <tbody>
                  <tr>
                    <td>Propinas de Gaveta: C$ ${tipsDeductedFromDrawer.toFixed(2)}</td>
                    <td>Traslado a Caja Chica: C$ ${transferPetty.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td>Horas Extras Efectivo: C$ ${overtimeCash.toFixed(2)}</td>
                    <td>Reserva Tributaria DGI: C$ ${reserveDGI.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td>Reserva Planilla: C$ ${reservePayroll.toFixed(2)}</td>
                    <td>Reserva Vacaciones: C$ ${reserveVacations.toFixed(2)}</td>
                  </tr>
                  ${reserveSnyder > 0 ? `
                  <tr>
                    <td colspan="2">Retiro Socios / Snyder: C$ ${reserveSnyder.toFixed(2)}</td>
                  </tr>
                  ` : ''}
                  <tr style="font-weight: 900; border-top: 2px solid #000000;">
                    <td>TOTAL RETIROS Y RESERVAS:</td>
                    <td class="text-right font-mono">C$ ${totalWithdrawals.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                </tbody>
              </table>

              <div class="section-title" style="margin-top: 4px;">5. PROPINAS DEL TURNO (LÍNEA IMPUESTOS)</div>
              <table>
                <tbody>
                  ${shift?.tipYahairaWorked ? `
                  <tr>
                    <td>Total Recaudado: <strong>C$ ${tipCollected.toFixed(2)}</strong></td>
                    <td>Yahaira Rivas (Fijo): <strong>C$ ${(shift.tipYahairaAmount ?? 100).toFixed(2)}</strong></td>
                    <td>Fondo Equipo: <strong>C$ ${(shift.tipTeamPool ?? Math.max(0, tipCollected - (shift.tipYahairaAmount ?? 100))).toFixed(2)}</strong></td>
                    <td>Por Persona (${staffCount} p.): <strong>C$ ${individualTip.toFixed(2)}</strong></td>
                  </tr>
                  <tr>
                    <td colspan="2">Total Repartido: <strong>C$ ${tipsDeductedFromDrawer.toFixed(2)}</strong></td>
                    <td colspan="2">Estado: <strong>${tipPaid ? 'ENTREGADA EN EFECTIVO' : 'NO PAGADA'}</strong></td>
                  </tr>
                  ` : `
                  <tr>
                    <td>Total Recaudado: <strong>C$ ${tipCollected.toFixed(2)}</strong></td>
                    <td>Personal: <strong>${staffCount} pers.</strong></td>
                    <td>Por Persona: <strong>C$ ${individualTip.toFixed(2)}</strong></td>
                    <td>Total Repartido: <strong>C$ ${(tipsDeductedFromDrawer || tipCollected).toFixed(2)}</strong></td>
                  </tr>
                  <tr>
                    <td colspan="4">Estado: <strong>${tipPaid ? 'ENTREGADA EN EFECTIVO' : 'NO PAGADA'}</strong></td>
                  </tr>
                  `}
                </tbody>
              </table>
            </div>
          </div>

          <!-- 6. ESTADO FINANCIERO CONSOLIDADO (IDÉNTICO AL EXCEL DE CONTROL) -->
          <div class="section-title" style="margin-top: 4px;">6. ESTADO FINANCIERO CONSOLIDADO DEL DÍA (IDÉNTICO A EXCEL)</div>
          <table>
            <tbody>
              <tr>
                <td style="width: 70%;"><strong>(+) Ventas totales</strong> (Efectivo real + Tarjetas + PedidosYa + Transferencias + Otros)</td>
                <td style="width: 30%;" class="text-right font-mono">C$ ${totalGross.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              </tr>
              <tr>
                <td><strong>(-) Gastos del día</strong> (Efectivo C$ ${expensesCash.toLocaleString('es-NI', { minimumFractionDigits: 2 })} + Transferencia y tarjeta C$ ${expensesTransf.toLocaleString('es-NI', { minimumFractionDigits: 2 })})</td>
                <td class="text-right font-mono">- C$ ${expensesTotal.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              </tr>
              ${tipsDeductedFromDrawer > 0 ? `
              <tr>
                <td><strong>(-) Propinas entregadas al personal</strong></td>
                <td class="text-right font-mono">- C$ ${tipsDeductedFromDrawer.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              </tr>
              ` : ''}
              ${comisiones > 0 ? `
              <tr>
                <td><strong>(-) Comisiones</strong> (tarjetas y PedidosYa)</td>
                <td class="text-right font-mono">- C$ ${comisiones.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              </tr>
              ` : ''}
              <tr class="highlight-row" style="font-size: 11px;">
                <td><strong>(=) GANANCIA DEL DÍA</strong></td>
                <td class="text-right font-mono font-bold">
                  C$ ${netProfit.toLocaleString('es-NI', { minimumFractionDigits: 2 })}
                </td>
              </tr>
              <tr>
                <td>Margen sobre ventas totales</td>
                <td class="text-right font-mono font-bold">
                  ${(marginPercent || 0).toFixed(1)}%
                </td>
              </tr>
            </tbody>
          </table>

          <div class="section-title" style="margin-top: 4px;">7. OBSERVACIONES / AUDITORÍA CONTABLE</div>
          <div style="border: 1.5px solid #000000; padding: 4px 8px; font-size: 9.5px; font-weight: 800; min-height: 22px; background-color: #ffffff;">
            ${observacionesGeneral || shift?.closingNotes || 'Turno cerrado y conciliado conforme a los registros oficiales del sistema Bodegón Control.'}
          </div>
        </div>

        <div>
          <div style="font-size: 9px; font-weight: 800; color: #000000; margin-bottom: 4px; text-align: center;">
            El presente documento constituye fe pública del cierre financiero del turno. Cualquier discrepancia debe reportarse a Gerencia de inmediato.
          </div>
          <div class="signatures">
            <div class="sig-box">
              <div style="height: 28px;"></div>
              <div>
                <strong style="font-size: 11px;">CAJERO(A) EN TURNO / RESPONSABLE DE CIERRE</strong><br>
                <span style="font-size: 10px;">Nombre: ${responsableCaja}</span><br>
                <span style="font-size: 10px;">Firma de Conformidad: ____________________________________</span>
              </div>
            </div>
          </div>
          <div style="font-size: 9.5px; font-weight: 800; color: #000000; text-align: center; margin-top: 6px;">
            El Bodegón Restaurante & Bar • Documento Oficial Tamaño Carta B/N • ${modo === 'TODO' ? 'Página 1 de 2' : 'Página 1 de 1'}
          </div>
        </div>
      </div>
    `;

    // HOJA 2: CAJA CHICA & GASTOS DETALLADOS
    const sheet2Html = `
      <div class="sheet">
        <div>
          <div class="header-box">
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
              <div>
                <div class="brand">EL BODEGÓN RESTAURANTE & BAR</div>
                <div class="doc-title">REPORTE DETALLADO DE COMPRAS, GASTOS & CAJA CHICA (TAMAÑO CARTA B/N)</div>
                <div class="doc-subtitle">CONTROL DIARIO DE GASTOS Y COMPROBANTES DE EGRESOS</div>
              </div>
              <div style="text-align: right; font-size: 10px; font-family: 'Courier New', Courier, monospace; font-weight: 900;">
                <div>DOC. OFICIAL N° <strong>CC-${date.replace(/-/g, '')}</strong></div>
                <div>EMISIÓN: ${horaEmision}</div>
              </div>
            </div>
          </div>

          <table class="meta-table">
            <tr>
              <td style="width: 25%;"><strong>FECHA CONTABLE:</strong><br>${diaSemanaCap}, ${fechaLarga}</td>
              <td style="width: 25%;"><strong>TOTAL MOVIMIENTOS:</strong><br>${transactions.length} registros contables</td>
              <td style="width: 25%;"><strong>RESPONSABLE:</strong><br>${responsableCajaChica}</td>
              <td style="width: 25%;"><strong>PAGOS EN EFECTIVO:</strong><br>C$ ${expensesCash.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr>
              <td><strong>FONDO INICIAL ASIGNADO:</strong><br>C$ ${fondoInicial.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              <td><strong>DEPÓSITOS / FONDEOS EXTRAS:</strong><br>C$ ${(totalInflows || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              <td><strong>TRANSFERENCIAS BANCARIAS:</strong><br>C$ ${expensesTransf.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              <td><strong>SALDO RESTANTE EN GAVETA:</strong><br><strong style="font-size: 11px;">C$ ${saldoRemanente.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</strong></td>
            </tr>
          </table>

          <div class="section-title">RELACIÓN DETALLADA DE COMPRAS Y GASTOS (CUADRO EN VIVO)</div>
          <table>
            <thead>
              <tr>
                <th style="width: 3%; text-align: center;">#</th>
                <th style="width: 6%; text-align: center;">HORA</th>
                <th style="width: 37%;">CONCEPTO DEL GASTO</th>
                <th style="width: 11%;">CATEGORÍA</th>
                <th style="width: 7%; text-align: center;">MÉTODO</th>
                <th style="width: 7%; text-align: center;">RECIBO</th>
                <th style="width: 9%;" class="text-right">ENTRADAS C$</th>
                <th style="width: 10%;" class="text-right">SALIDAS C$</th>
                <th style="width: 10%;" class="text-right">SALDO C$</th>
              </tr>
            </thead>
            <tbody>
              ${rowsGastosHtml}
              <tr class="highlight-row">
                <td colspan="6" style="text-align: right; font-weight: 900;">TOTALES DEL DÍA:</td>
                <td class="text-right font-mono font-bold" style="font-size: 10.5px;">+C$ ${(totalInflows || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono font-bold" style="font-size: 10.5px;">-C$ ${expensesTotal.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono font-bold" style="font-size: 10.5px;">C$ ${saldoRemanente.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div>
          <div style="font-size: 9px; font-weight: 800; color: #000000; margin-bottom: 4px; text-align: center;">
            Certifico que cada una de las compras detalladas cuenta con factura, ticket o voucher bancario físico resguardado en archivo.
          </div>
          <div class="signatures">
            <div class="sig-box">
              <div style="height: 28px;"></div>
              <div>
                <strong style="font-size: 11px;">RESPONSABLE DE CAJA CHICA / CAJERO(A) EN TURNO</strong><br>
                <span style="font-size: 10px;">Nombre: ${responsableCajaChica}</span><br>
                <span style="font-size: 10px;">Firma de Conformidad: ____________________________________</span>
              </div>
            </div>
          </div>
          <div style="font-size: 9.5px; font-weight: 800; color: #000000; text-align: center; margin-top: 6px;">
            El Bodegón Restaurante & Bar • Documento Oficial Tamaño Carta B/N • ${modo === 'TODO' ? 'Página 2 de 2' : 'Página 1 de 1'}
          </div>
        </div>
      </div>
    `;

    let docBody = '';
    if (modo === 'TODO') {
      docBody = `${sheet1Html}${sheet2Html}`;
    } else if (modo === 'GENERAL') {
      docBody = sheet1Html;
    } else if (modo === 'CHICA') {
      docBody = sheet2Html;
    }

    const title =
      modo === 'TODO'
        ? `Acta Completa Carta B/N - ${date}`
        : modo === 'GENERAL'
        ? `Acta Caja General Carta B/N - ${date}`
        : `Acta Caja Chica Carta B/N - ${date}`;

    const fullHtml = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${title} — El Bodegón</title>
        ${printStyles}
      </head>
      <body>
        <div class="print-toolbar no-print">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="background: #ffffff; color: #000000 !important; padding: 3px 8px; border-radius: 4px; font-weight: 900; font-size: 11px;">CARTA B/N PURO</span>
            <span style="font-weight: 900; font-size: 13px;">${title}</span>
          </div>
          <div style="display: flex; gap: 8px;">
            <button onclick="window.print()" style="background: #ffffff; color: #000000 !important; border: 2px solid #ffffff; padding: 6px 16px; border-radius: 6px; font-weight: 900; cursor: pointer;">🖨️ Mandar a Imprimir</button>
            <button onclick="window.close()" style="background: transparent; color: #ffffff !important; border: 1.5px solid #ffffff; padding: 6px 12px; border-radius: 6px; font-weight: 900; cursor: pointer;">✕ Cerrar</button>
          </div>
        </div>

        <div style="padding: 56px 16px 20px;" class="no-print-padding">
          ${docBody}
        </div>

        <script>
          // Imprimir cuando ya cargaron el logo y las letras (antes a veces salía sin logo).
          window.addEventListener('load', function() {
            setTimeout(function() {
              window.focus();
              window.print();
            }, 150);
          });
        </script>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank', 'width=1000,height=900,menubar=no,toolbar=no,location=no,status=no');
    if (printWindow) {
      printWindow.document.write(fullHtml);
      printWindow.document.close();
    } else {
      alertPrintBlocked();
    }
  } catch (err: any) {
    alert('Error generando impresión oficial: ' + err.message);
  }
}

// ============================================================================
// ACTA OFICIAL DE APERTURA Y ENTREGA DE FONDO DE CAJA (A4 / B&N)
// ============================================================================
// CÁLCULO DE GANANCIAS DEL DÍA ANTERIOR PARA APERTURA (HOJA 2)
// ============================================================================
export function computeYesterdayEarningsSummary(
  state: AppState,
  referenceDateStr?: string
): CashShift['openingEarningsSummary'] {
  const currentDate = referenceDateStr || state.currentShift?.date || getLocalTodayStr();
  const yesterdayDate = addDaysToDateStr(currentDate, -1);

  // 1. Buscar turno de la fecha anterior en shiftHistory o el último cerrado
  const history = state.shiftHistory || [];
  const shiftsForYesterday = history.filter((s) => s.date === yesterdayDate);
  // Si ayer no hubo turno (ej. día cerrado), se usa el último cierre ANTERIOR a hoy.
  // Antes se tomaba el día con más ventas de todo el historial.
  const yesterdayShift =
    shiftsForYesterday.find((s) => (s.totalGrossSales || 0) > 0) ||
    shiftsForYesterday[0] ||
    history
      .filter((s) => s.status === 'CLOSED' && s.date < currentDate)
      .sort((a, b) => b.date.localeCompare(a.date))[0];

  if (!yesterdayShift) {
    return undefined;
  }

  // 2. Canales de venta del turno de ayer
  const cardsBAC = yesterdayShift.cardsBAC || 0;
  const cardsFicohsa = yesterdayShift.cardsFicohsa || 0;
  const cardsBanpro = yesterdayShift.cardsBanpro || 0;
  const cardsLafise = yesterdayShift.cardsLafise || 0;
  const totalCards =
    yesterdayShift.totalCards || (cardsBAC + cardsFicohsa + cardsBanpro + cardsLafise);
  const salesPedidosYa = yesterdayShift.salesPedidosYa || 0;
  const salesBankTransfers = yesterdayShift.salesBankTransfers || 0;
  const salesCashLoyverse = yesterdayShift.salesCashSystem || 0;
  const loyversePaidOut = 0;
  const efectivoRealGenerado = salesCashLoyverse;
  const otherIncome = yesterdayShift.otherIncome || 0;
  const totalGenerado =
    yesterdayShift.totalGrossSales ||
    totalCards + salesPedidosYa + salesBankTransfers + salesCashLoyverse + otherIncome;

  // 3. Gastos de Caja Chica de la fecha de ayer
  const dayPettyTxs = (state.pettyCashTransactions || []).filter(
    (t) => t.type === 'EXPENSE' && extractLocalDateStr(t.date) === yesterdayShift.date
  );
  const gastosEfectivo = dayPettyTxs
    .filter((t) => t.method === 'CASH' || !t.method)
    .reduce((sum, t) => sum + (t.amount || 0), 0);
  const gastosTransferencia = dayPettyTxs
    .filter((t) => t.method === 'TRANSFER' || t.method === 'CARD')
    .reduce((sum, t) => sum + (t.amount || 0), 0);
  const tipAmountAyer =
    yesterdayShift.tipDistributedTotal || yesterdayShift.totalTipCollected || 0;
  const propinasEntregadas =
    yesterdayShift.tipPaid !== false ? tipAmountAyer : 0;
  const totalGastos = gastosEfectivo + gastosTransferencia + propinasEntregadas;

  // 4. Ganancia Neta (Siempre matemáticamente consistente: Ingresos - Gastos)
  const gananciaNeta = parseFloat((totalGenerado - totalGastos).toFixed(2));
  const margenPorcentaje =
    totalGenerado > 0 ? (gananciaNeta / totalGenerado) * 100 : 0;

  if (yesterdayShift.formulaVersion === 2 || (yesterdayShift.formulaVersion || 0) >= 4) {
    const profit = calculateShiftProfit(yesterdayShift, state.pettyCashTransactions || []);
    return {
      cardsBAC,
      cardsFicohsa,
      cardsBanpro,
      cardsLafise,
      totalCards,
      salesPedidosYa,
      salesBankTransfers,
      salesCashLoyverse,
      loyversePaidOut: yesterdayShift.loyversePaidOut || 0,
      efectivoRealGenerado: profit.efectivoReal,
      otherIncome,
      totalGenerado: profit.ventasTotales,
      gastosEfectivo,
      gastosTransferencia,
      propinasEntregadas: profit.propinaEntregada,
      totalGastos: profit.totalGastos + profit.propinaEntregada,
      gananciaNeta: profit.ganancia,
      margenPorcentaje: profit.margen,
    };
  }

  return {
    cardsBAC,
    cardsFicohsa,
    cardsBanpro,
    cardsLafise,
    totalCards,
    salesPedidosYa,
    salesBankTransfers,
    salesCashLoyverse,
    loyversePaidOut,
    efectivoRealGenerado,
    otherIncome,
    totalGenerado,
    gastosEfectivo,
    gastosTransferencia,
    propinasEntregadas,
    totalGastos,
    gananciaNeta,
    margenPorcentaje,
  };
}

// ============================================================================
// ACTA OFICIAL DE APERTURA Y ENTREGA DE FONDO DE CAJA (TAMAÑO CARTA B/N - 2 HOJAS)
// Hoja 1: Fondo de Gaveta y Parámetros de Apertura
// Hoja 2 (Hoja Final): Liquidación y Estado de Ganancias de la Jornada Anterior
// ============================================================================
export function printOfficialOpeningActBN(
  shift: CashShift,
  adminName?: string,
  earningsSummary?: CashShift['openingEarningsSummary'],
  mode: 'SOLO_FONDO' | 'SOLO_GANANCIAS' | 'AMBAS' = 'SOLO_FONDO'
): void {
  try {
    const date = shift.date;
    const [y, m, d] = date.split('-').map(Number);
    const fechaObj = new Date(y, m - 1, d);
    const diaSemana = fechaObj.toLocaleDateString('es-NI', { weekday: 'long' });
    const fechaLarga = fechaObj.toLocaleDateString('es-NI', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const diaSemanaCap = diaSemana.charAt(0).toUpperCase() + diaSemana.slice(1);
    const horaApertura = new Date(shift.openedAt).toLocaleTimeString('es-NI', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });

    // Fecha del turno anterior auditado
    const prevDateObj = new Date(fechaObj.getTime() - 86400000);
    const prevDiaSemana = prevDateObj.toLocaleDateString('es-NI', { weekday: 'long' });
    const prevDiaSemanaCap = prevDiaSemana.charAt(0).toUpperCase() + prevDiaSemana.slice(1);
    const prevFechaLarga = prevDateObj.toLocaleDateString('es-NI', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const nioRows = [
      { l: '1,000', v: 1000, q: shift.openingNIO?.[1000] || 0 },
      { l: '500', v: 500, q: shift.openingNIO?.[500] || 0 },
      { l: '200', v: 200, q: shift.openingNIO?.[200] || 0 },
      { l: '100', v: 100, q: shift.openingNIO?.[100] || 0 },
      { l: '50', v: 50, q: shift.openingNIO?.[50] || 0 },
      { l: '20', v: 20, q: shift.openingNIO?.[20] || 0 },
      { l: '10', v: 10, q: shift.openingNIO?.[10] || 0 },
      { l: 'Monedas de 5', v: 5, q: shift.openingNIO?.[5] || 0 },
      { l: 'Monedas de 1', v: 1, q: shift.openingNIO?.[1] || 0 },
      { l: 'Monedas de 0.50', v: 0.5, q: shift.openingNIO?.[0.5] || 0 },
    ];

    const usdRows = [
      { l: '100', v: 100, q: shift.openingUSD?.[100] || 0 },
      { l: '50', v: 50, q: shift.openingUSD?.[50] || 0 },
      { l: '20', v: 20, q: shift.openingUSD?.[20] || 0 },
      { l: '10', v: 10, q: shift.openingUSD?.[10] || 0 },
      { l: '5', v: 5, q: shift.openingUSD?.[5] || 0 },
      { l: '2', v: 2, q: shift.openingUSD?.[2] || 0 },
      { l: '1', v: 1, q: shift.openingUSD?.[1] || 0 },
    ];

    const hasNioBreakdown = nioRows.some((r) => r.q > 0);
    const hasUsdBreakdown = usdRows.some((r) => r.q > 0);
    const nioTotalCounted = nioRows.reduce((sum, r) => sum + (r.q * r.v), 0);
    const openingTransferToPetty = shift.openingTransferToPettyCash || shift.transferToPettyCash || 0;
    const initialCashCounted = shift.openingCashCountedNIO || (openingTransferToPetty > 0 ? (shift.totalOpeningNIO + openingTransferToPetty) : (nioTotalCounted > 0 ? nioTotalCounted : shift.totalOpeningNIO));

    // Datos contables de ganancias de ayer (resumen verificado)
    const rawSummary = earningsSummary || shift.openingEarningsSummary;
    const cardsBAC = rawSummary?.cardsBAC ?? shift.loyverseValidation?.cardsBAC ?? 0;
    const cardsFicohsa = rawSummary?.cardsFicohsa ?? shift.loyverseValidation?.cardsFicohsa ?? 0;
    const cardsBanpro = rawSummary?.cardsBanpro ?? shift.loyverseValidation?.cardsBanpro ?? 0;
    const cardsLafise = rawSummary?.cardsLafise ?? shift.loyverseValidation?.cardsLafise ?? 0;
    const totalCards = rawSummary?.totalCards ?? (shift.loyverseValidation?.totalCards || (cardsBAC + cardsFicohsa + cardsBanpro + cardsLafise));
    const salesPedidosYa = rawSummary?.salesPedidosYa ?? shift.loyverseValidation?.salesPedidosYa ?? 0;
    const salesBankTransfers = rawSummary?.salesBankTransfers ?? shift.salesBankTransfers ?? 0;
    const salesCashLoyverse = rawSummary?.salesCashLoyverse ?? shift.loyverseValidation?.salesCashLoyverse ?? 0;
    const otherIncome = rawSummary?.otherIncome ?? 0;
    const totalGenerado = rawSummary?.totalGenerado ?? (totalCards + salesPedidosYa + salesBankTransfers + salesCashLoyverse + otherIncome);

    const gastosEfectivo = rawSummary?.gastosEfectivo ?? 0;
    const gastosTransferencia = rawSummary?.gastosTransferencia ?? 0;
    const propinasEntregadas = rawSummary?.propinasEntregadas ?? 0;
    const totalGastos = gastosEfectivo + gastosTransferencia + propinasEntregadas;

    const gananciaNeta = parseFloat((totalGenerado - totalGastos).toFixed(2));
    const margenPorcentaje = totalGenerado > 0 ? (gananciaNeta / totalGenerado) * 100 : 0;

    const printStyles = `
      <style>
        @page {
          size: letter portrait;
          margin: 10mm 12mm 10mm 12mm;
        }
        * {
          box-sizing: border-box;
          color: #000000 !important;
          -webkit-font-smoothing: none !important;
          -moz-osx-font-smoothing: grayscale !important;
          text-rendering: geometricPrecision !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body {
          font-family: Arial, Helvetica, sans-serif;
          color: #000000;
          background: #ffffff;
          margin: 0;
          padding: 0;
          font-size: 11px;
          font-weight: 700;
          line-height: 1.35;
        }
        .print-toolbar {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: 48px;
          background: #000000 !important;
          color: #ffffff !important;
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 0 20px;
          z-index: 9999;
          border-bottom: 2px solid #000000;
        }
        .print-toolbar * {
          color: #ffffff !important;
        }
        .sheet {
          width: 100%;
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
          padding: 4px 0;
          page-break-after: always;
          break-after: page;
        }
        .sheet:last-child {
          page-break-after: auto;
          break-after: auto;
        }
        .header-box {
          border-bottom: 2.5px solid #000000;
          padding-bottom: 6px;
          margin-bottom: 8px;
        }
        .brand {
          font-size: 17px;
          font-weight: 900;
          letter-spacing: -0.3px;
          text-transform: uppercase;
        }
        .doc-title {
          font-size: 13px;
          font-weight: 900;
          letter-spacing: 0.3px;
          margin-top: 1px;
        }
        .doc-subtitle {
          font-size: 10px;
          font-weight: 800;
          color: #000000;
        }
        .meta-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 8px;
          border: 2px solid #000000;
        }
        .meta-table td {
          border: 1.5px solid #000000;
          padding: 5px 8px;
          font-size: 10.5px;
          font-weight: 700;
          background-color: #ffffff !important;
        }
        .section-title {
          font-size: 11.5px;
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          border-bottom: 2px solid #000000;
          padding-bottom: 2.5px;
          margin: 8px 0 4px 0;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 6px;
          font-size: 10.5px;
          border: 2px solid #000000;
        }
        th {
          border: 1.5px solid #000000;
          border-bottom: 2px solid #000000;
          background-color: #ffffff !important;
          color: #000000;
          padding: 4px 6px;
          font-weight: 900;
          font-size: 10px;
          text-align: left;
        }
        td {
          border: 1.5px solid #000000;
          padding: 4px 6px;
          font-size: 10.5px;
          font-weight: 700;
          background-color: #ffffff !important;
          color: #000000;
        }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .font-mono { font-family: "Courier New", Courier, monospace; font-weight: 800; }
        .font-bold { font-weight: 900 !important; }
        .highlight-row {
          background-color: #ffffff !important;
          font-weight: 900 !important;
          border-top: 2px solid #000000;
          border-bottom: 2px solid #000000;
        }
        .highlight-row td {
          border-top: 2px solid #000000;
          border-bottom: 2px solid #000000;
          font-weight: 900 !important;
        }
        .signatures {
          display: flex;
          justify-content: center;
          margin-top: 12px;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }
        .sig-box {
          width: 360px;
          border-top: 2px solid #000000;
          padding-top: 4px;
          text-align: center;
          font-size: 10.5px;
          font-weight: 800;
        }
        @media print {
          .no-print { display: none !important; }
          body { padding: 0 !important; background: #ffffff !important; }
          .sheet { padding: 0 !important; }
          /* El espacio de la barra de botones no se imprime (dejaba el pie solo en una hoja extra). */
          .no-print-padding { padding: 0 !important; }
          tr { page-break-inside: avoid; break-inside: avoid; }
        }
      </style>
    `;

    const showSheet1 = mode === 'AMBAS' || mode === 'SOLO_FONDO';
    const showSheet2 = mode === 'AMBAS' || mode === 'SOLO_GANANCIAS';

    // ── HOJA 1: ARQUEO FÍSICO Y FONDO DE APERTURA ──────────────────────────────
    const sheet1Html = `
      <div class="sheet">
        <div>
          <div class="header-box">
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
              <div>
                <div class="brand">RESTAURANTE EL BODEGÓN</div>
                <div class="doc-title">ACTA OFICIAL DE APERTURA Y ENTREGA DE FONDO DE CAJA (TAMAÑO CARTA B/N)</div>
                <div class="doc-subtitle">ARQUEO INICIAL FÍSICO, RECEPCIÓN CONFORME Y ESTADO OPERATIVO</div>
              </div>
              <div style="text-align: right; font-size: 10.5px; font-family: 'Courier New', Courier, monospace; font-weight: 900;">
                <div>DOC. OFICIAL N° <strong>AP-${date.replace(/-/g, '')}</strong></div>
                <div>HORA APERTURA: <strong>${horaApertura}</strong></div>
              </div>
            </div>
          </div>

          <table class="meta-table">
            <tr>
              <td style="width: 25%;"><strong>FECHA CONTABLE:</strong><br>${diaSemanaCap}, ${fechaLarga}</td>
              <td style="width: 25%;"><strong>ENTREGADO POR:</strong><br>${adminName || shift.openedBy} (Administración)</td>
              <td style="width: 25%;"><strong>RECIBIDO POR:</strong><br>${shift.openedBy} (Cajero/a en Turno)</td>
              <td style="width: 25%;"><strong>TASA DE CAMBIO:</strong><br>C$ ${shift.exchangeRate.toFixed(2)} por US$ 1.00</td>
            </tr>
            <tr>
              ${openingTransferToPetty > 0 ? `
              <td><strong>TOTAL EFECTIVO CONTADO:</strong><br><span class="font-mono font-bold" style="font-size: 12.5px;">C$ ${initialCashCounted.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</span></td>
              <td><strong>TRASLADO A CAJA CHICA:</strong><br><span class="font-mono font-bold" style="font-size: 12.5px;">- C$ ${openingTransferToPetty.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</span></td>
              <td colspan="2" style="border: 2.5px solid #000000; background-color: #ffffff;">
                <strong>FONDO NETO EN GAVETA (VUELTO OPERATIVO):</strong><br>
                <strong class="font-mono" style="font-size: 14.5px;">C$ ${shift.totalOpeningEquivNIO.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</strong>
              </td>
              ` : `
              <td><strong>FONDO FÍSICO CÓRDOBAS:</strong><br><span class="font-mono font-bold" style="font-size: 12.5px;">C$ ${shift.totalOpeningNIO.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</span></td>
              <td><strong>FONDO FÍSICO DÓLARES:</strong><br><span class="font-mono font-bold" style="font-size: 12.5px;">US$ ${shift.totalOpeningUSD.toFixed(2)}</span> (C$ ${(shift.totalOpeningUSD * shift.exchangeRate).toLocaleString('es-NI', { minimumFractionDigits: 2 })})</td>
              <td colspan="2" style="border: 2.5px solid #000000; background-color: #ffffff;">
                <strong>TOTAL FONDO DE APERTURA EN GAVETA:</strong><br>
                <strong class="font-mono" style="font-size: 14.5px;">C$ ${shift.totalOpeningEquivNIO.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</strong>
              </td>
              `}
            </tr>
          </table>

          <!-- TABLA DENOMINACIONES 2 COLUMNAS -->
          <div class="section-title">1. DESGLOSE FÍSICO DE DENOMINACIONES RECIBIDAS EN GAVETA</div>
          <div style="display: flex; gap: 12px;">
            <!-- Córdobas -->
            <div style="flex: 1.1;">
              <table>
                <thead>
                  <tr>
                    <th colspan="3" style="text-align: center;">MONEDA NACIONAL — CÓRDOBAS (NIO)</th>
                  </tr>
                  <tr>
                    <th>DENOMINACIÓN</th>
                    <th class="text-center">CANTIDAD</th>
                    <th class="text-right">SUBTOTAL (C$)</th>
                  </tr>
                </thead>
                <tbody>
                  ${hasNioBreakdown ? nioRows
                    .map(
                      (r) => `
                    <tr>
                      <td>Billete/Moneda C$ ${r.l}</td>
                      <td class="text-center font-mono font-bold">${r.q}</td>
                      <td class="text-right font-mono font-bold">C$ ${(r.q * r.v).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  `
                    )
                    .join('') : `
                    <tr>
                      <td colspan="2" style="padding: 16px 8px; font-weight: 800; color: #000000;">
                        Fondo de apertura recibido en efectivo para gaveta operativa
                      </td>
                      <td class="text-right font-mono font-bold" style="padding: 16px 8px; font-size: 11.5px;">
                        C$ ${shift.totalOpeningNIO.toLocaleString('es-NI', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  `}
                  ${openingTransferToPetty > 0 ? `
                  <tr style="border-top: 2px solid #000000; font-size: 10.5px;">
                    <td colspan="2">Efectivo Físico Inicial Contado:</td>
                    <td class="text-right font-mono font-bold">C$ ${nioTotalCounted.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr style="font-size: 10.5px; font-weight: 900;">
                    <td colspan="2">(-) Traslado Inicial a Caja Chica:</td>
                    <td class="text-right font-mono font-bold">- C$ ${openingTransferToPetty.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr class="highlight-row">
                    <td colspan="2"><strong>FONDO NETO EN GAVETA (NIO):</strong></td>
                    <td class="text-right font-mono font-bold" style="font-size: 11.5px;">C$ ${shift.totalOpeningNIO.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  ` : `
                  <tr class="highlight-row">
                    <td colspan="2"><strong>SUBTOTAL CÓRDOBAS (NIO):</strong></td>
                    <td class="text-right font-mono font-bold" style="font-size: 12px;">C$ ${shift.totalOpeningNIO.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  `}
                </tbody>
              </table>
            </div>

            <!-- Dólares -->
            <div style="flex: 0.9;">
              <table>
                <thead>
                  <tr>
                    <th colspan="3" style="text-align: center;">MONEDA EXTRANJERA — DÓLARES (USD)</th>
                  </tr>
                  <tr>
                    <th>DENOMINACIÓN</th>
                    <th class="text-center">CANTIDAD</th>
                    <th class="text-right">SUBTOTAL (US$)</th>
                  </tr>
                </thead>
                <tbody>
                  ${hasUsdBreakdown ? usdRows
                    .map(
                      (r) => `
                    <tr>
                      <td>Billete US$ ${r.l}</td>
                      <td class="text-center font-mono font-bold">${r.q}</td>
                      <td class="text-right font-mono font-bold">$ ${(r.q * r.v).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                    </tr>
                  `
                    )
                    .join('') : `
                    <tr>
                      <td colspan="2" style="padding: 16px 8px; font-weight: 800; color: #000000;">
                        ${(shift.openingNotes && shift.openingNotes.toLowerCase().includes('sobre')) ? 'Dólares apartados en sobre para Gerencia' : 'Sin dólares recibidos en gaveta'}
                      </td>
                      <td class="text-right font-mono font-bold" style="padding: 16px 8px;">
                        $ 0.00
                      </td>
                    </tr>
                  `}
                  <tr class="highlight-row">
                    <td colspan="2"><strong>SUBTOTAL DÓLARES:</strong></td>
                    <td class="text-right font-mono font-bold" style="font-size: 12px;">$ ${shift.totalOpeningUSD.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr>
                    <td colspan="2">Equivalente en Córdobas:</td>
                    <td class="text-right font-mono font-bold">C$ ${(shift.totalOpeningUSD * shift.exchangeRate).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                </tbody>
              </table>

              <!-- TOTAL CONSOLIDADO -->
              <div style="border: 2.5px solid #000000; padding: 10px; text-align: center; margin-top: 10px; background-color: #ffffff;">
                ${openingTransferToPetty > 0 ? `
                <div style="font-size: 10px; font-weight: 800; color: #000000; text-transform: uppercase;">CONTEO FÍSICO INICIAL EN GAVETA: C$ ${initialCashCounted.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</div>
                <div style="font-size: 10.5px; color: #000000; font-weight: 900; text-transform: uppercase; margin-top: 2px;">(-) TRASLADO A CAJA CHICA (COMPRAS): - C$ ${openingTransferToPetty.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</div>
                <div style="font-size: 11px; font-weight: 900; text-transform: uppercase; margin-top: 5px; border-top: 2px solid #000000; padding-top: 4px;">(=) FONDO NETO EN CAJA GENERAL:</div>
                ` : `
                <div style="font-size: 11px; font-weight: 900; text-transform: uppercase;">FONDO INICIAL EN GAVETA:</div>
                `}
                <div style="font-size: 19px; font-weight: 900; font-family: 'Courier New', Courier, monospace; margin-top: 4px;">
                  C$ ${shift.totalOpeningEquivNIO.toLocaleString('es-NI', { minimumFractionDigits: 2 })}
                </div>
              </div>
            </div>
          </div>

          <!-- NOTAS -->
          <div class="section-title">2. OBSERVACIONES DE APERTURA</div>
          <div style="border: 2px solid #000000; padding: 8px 10px; font-size: 11px; font-weight: 800; min-height: 38px; background-color: #ffffff;">
            ${shift.openingNotes || 'Fondo entregado conforme sin anomalías. Operación comercial iniciada con éxito.'}
          </div>
        </div>

        <div>
          <div class="signatures">
            <div class="sig-box">
              <div style="height: 32px;"></div>
              <div>
                <strong>CAJERO(A) EN TURNO / RECIBE Y DECLARA CONFORME</strong><br>
                <span style="font-size: 10.5px;">Nombre: ${shift.openedBy}</span><br>
                <span style="font-size: 10.5px;">Firma: ____________________________________</span>
              </div>
            </div>
          </div>

          <!-- PIE DE HOJA 1 -->
          <div style="margin-top: 12px; padding-top: 6px; border-top: 1.5px solid #000000;">
            <div style="font-size: 10px; font-weight: 800; color: #000000; text-align: center;">
              El Bodegón Restaurante & Bar • Documento Oficial de Apertura (Tamaño Carta B/N) • ${showSheet2 ? 'Página 1 de 2' : 'Página 1 de 1'}
            </div>
          </div>
        </div>
      </div>
    `;

    // ── HOJA 2: ESTADO DE GANANCIAS Y LIQUIDACIÓN COMERCIAL DEL DÍA ANTERIOR ────
    const sheet2Html = `
      <div class="sheet">
        <div>
          <div class="header-box">
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
              <div>
                <div class="brand">RESTAURANTE EL BODEGÓN</div>
                <div class="doc-title">ESTADO DE GANANCIAS Y LIQUIDACIÓN COMERCIAL DE LA JORNADA ANTERIOR (CARTA B/N)</div>
                <div class="doc-subtitle">INGRESOS MULTIBANCO, EFECTIVO REAL CON PAGOS/SALIDAS, GASTOS DIARIOS Y GANANCIA NETA</div>
              </div>
              <div style="text-align: right; font-size: 10px; font-family: 'Courier New', Courier, monospace; font-weight: 900;">
                <div>DOC. OFICIAL N° <strong>GAN-${date.replace(/-/g, '')}</strong></div>
                <div>AUDITADO EN APERTURA</div>
              </div>
            </div>
          </div>

          <table class="meta-table">
            <tr>
              <td style="width: 25%;"><strong>JORNADA AUDITADA:</strong><br>${prevDiaSemanaCap}, ${prevFechaLarga}</td>
              <td style="width: 25%;"><strong>AUDITADO POR:</strong><br>${adminName || shift.openedBy}</td>
              <td style="width: 25%;"><strong>TOTAL GENERADO POR TODO:</strong><br><strong>C$ ${totalGenerado.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</strong></td>
              <td style="width: 25%;"><strong>TOTAL GASTOS DEL DÍA:</strong><br><strong>- C$ ${totalGastos.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</strong></td>
            </tr>
            <tr>
              <td><strong>VENTAS EN EFECTIVO (LOYVERSE):</strong><br>C$ ${salesCashLoyverse.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              <td><strong>TOTAL TARJETAS DATAFAST:</strong><br>C$ ${totalCards.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              <td><strong>DELIVERY PEDIDOSYA:</strong><br>C$ ${salesPedidosYa.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              <td style="border: 2.5px solid #000000; background-color: #ffffff;"><strong>GANANCIA NETA LÍQUIDA:</strong><br><strong style="font-size: 12px;">C$ ${gananciaNeta.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</strong> (${margenPorcentaje.toFixed(1)}%)</td>
            </tr>
          </table>

          <!-- 1. INGRESOS GENERADOS POR CANAL -->
          <div class="section-title">1. INGRESOS GENERADOS POR CANAL Y VOUCHERS DEL DÍA ANTERIOR</div>
          <table>
            <thead>
              <tr>
                <th style="width: 28%;">CANAL / CONCEPTO</th>
                <th style="width: 40%;">DESGLOSE / ENTIDAD</th>
                <th style="width: 20%;" class="text-right">MONTO (C$)</th>
                <th style="width: 12%;" class="text-right">% TOTAL</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td rowspan="4"><strong>Tarjetas POS (Datafast)</strong></td>
                <td>POS BAC Credomatic</td>
                <td class="text-right font-mono">C$ ${cardsBAC.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${(totalGenerado > 0 ? (cardsBAC / totalGenerado) * 100 : 0).toFixed(1)}%</td>
              </tr>
              <tr>
                <td>POS Banco Ficohsa</td>
                <td class="text-right font-mono">C$ ${cardsFicohsa.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${(totalGenerado > 0 ? (cardsFicohsa / totalGenerado) * 100 : 0).toFixed(1)}%</td>
              </tr>
              <tr>
                <td>POS Banpro Grupo Promerica</td>
                <td class="text-right font-mono">C$ ${cardsBanpro.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${(totalGenerado > 0 ? (cardsBanpro / totalGenerado) * 100 : 0).toFixed(1)}%</td>
              </tr>
              <tr>
                <td>POS Banco LAFISE Bancentro</td>
                <td class="text-right font-mono">C$ ${cardsLafise.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${(totalGenerado > 0 ? (cardsLafise / totalGenerado) * 100 : 0).toFixed(1)}%</td>
              </tr>
              <tr style="font-weight: 900; border-top: 2px solid #000000;">
                <td colspan="2" style="text-align: right; padding-right: 8px;">SUBTOTAL TODAS LAS TARJETAS POS:</td>
                <td class="text-right font-mono font-bold">C$ ${totalCards.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono font-bold">${(totalGenerado > 0 ? (totalCards / totalGenerado) * 100 : 0).toFixed(1)}%</td>
              </tr>
              <tr>
                <td><strong>Delivery PedidosYa</strong></td>
                <td>Despachos de pedidos por aplicación digital externa</td>
                <td class="text-right font-mono">C$ ${salesPedidosYa.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${(totalGenerado > 0 ? (salesPedidosYa / totalGenerado) * 100 : 0).toFixed(1)}%</td>
              </tr>
              ${(salesBankTransfers && salesBankTransfers > 0) ? `
              <tr>
                <td><strong>Transferencias Bancarias</strong></td>
                <td>Pagos directos de clientes a cuentas bancarias</td>
                <td class="text-right font-mono">C$ ${salesBankTransfers.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${(totalGenerado > 0 ? (salesBankTransfers / totalGenerado) * 100 : 0).toFixed(1)}%</td>
              </tr>
              ` : ''}
              <tr>
                <td><strong>Ventas en Efectivo de Sistema</strong></td>
                <td>Recaudación de ventas en efectivo según Loyverse POS</td>
                <td class="text-right font-mono">C$ ${salesCashLoyverse.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${(totalGenerado > 0 ? (salesCashLoyverse / totalGenerado) * 100 : 0).toFixed(1)}%</td>
              </tr>

              ${(otherIncome && otherIncome > 0) ? `
              <tr>
                <td><strong>Otros Ingresos</strong></td>
                <td>Ingresos extraordinarios o eventos especiales</td>
                <td class="text-right font-mono">C$ ${otherIncome.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                <td class="text-right font-mono">${(totalGenerado > 0 ? (otherIncome / totalGenerado) * 100 : 0).toFixed(1)}%</td>
              </tr>
              ` : ''}
              <tr class="highlight-row">
                <td colspan="2"><strong>TOTAL GENERADO POR TODO (INGRESOS BRUTOS REALES)</strong></td>
                <td class="text-right font-mono" style="font-size: 11.5px;"><strong>C$ ${totalGenerado.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</strong></td>
                <td class="text-right font-mono"><strong>100.0%</strong></td>
              </tr>
            </tbody>
          </table>

          <!-- 2. GASTOS DEL DÍA -->
          <div class="section-title">2. GASTOS DEL DÍA Y EGRESOS OPERATIVOS AUDITADOS</div>
          <table>
            <thead>
              <tr>
                <th style="width: 50%;">RUBRO / CONCEPTO DEL EGRESO</th>
                <th style="width: 25%;">CANAL / ORIGEN</th>
                <th style="width: 25%;" class="text-right">MONTO DEDUCIDO (C$)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Compras y Gastos en Efectivo (Caja Chica)</strong></td>
                <td>Pagos en efectivo de gaveta chica para insumos y compras</td>
                <td class="text-right font-mono">- C$ ${gastosEfectivo.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              </tr>
              <tr>
                <td><strong>Gastos por Transferencias Bancarias / Tarjeta</strong></td>
                <td>Pagos a proveedores por transferencia electrónica o tarjeta</td>
                <td class="text-right font-mono">- C$ ${gastosTransferencia.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              </tr>
              <tr>
                <td><strong>Propinas del Turno Entregadas</strong></td>
                <td>Propinas recaudadas y entregadas al personal de servicio y cocina</td>
                <td class="text-right font-mono">- C$ ${propinasEntregadas.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              </tr>
              <tr class="highlight-row">
                <td colspan="2"><strong>TOTAL GASTOS Y SALIDAS DEL DÍA</strong></td>
                <td class="text-right font-mono" style="font-size: 11.5px;"><strong>- C$ ${totalGastos.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</strong></td>
              </tr>
            </tbody>
          </table>

          <!-- 3. CONSOLIDACIÓN DE GANANCIA NETA -->
          <div class="section-title">3. ESTADO DE GANANCIAS (LO GENERADO POR TODO MENOS LOS GASTOS DEL DÍA)</div>
          <table>
            <tbody>
              <tr>
                <td style="width: 70%;"><strong>(+) Total Generado por Todo</strong> (Tarjetas Datafast + PedidosYa + Efectivo Loyverse + Otros)</td>
                <td style="width: 30%;" class="text-right font-mono font-bold">C$ ${totalGenerado.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              </tr>
              <tr>
                <td><strong>(-) Total Gastos y Egresos Operativos del Día</strong> (Compras Efectivo + Transferencias + Propinas)</td>
                <td class="text-right font-mono font-bold">- C$ ${totalGastos.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
              </tr>
              <tr class="highlight-row" style="font-size: 12.5px;">
                <td><strong>(=) GANANCIA NETA DEL DÍA (UTILIDAD LÍQUIDA REAL DE LA JORNADA)</strong></td>
                <td class="text-right font-mono font-bold" style="font-size: 14.5px;">
                  C$ ${gananciaNeta.toLocaleString('es-NI', { minimumFractionDigits: 2 })}
                </td>
              </tr>
              <tr>
                <td>Margen Operativo Neto de Rentabilidad</td>
                <td class="text-right font-mono font-bold">${margenPorcentaje.toFixed(1)}%</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div>
          <div class="signatures">
            <div class="sig-box">
              <div style="height: 32px;"></div>
              <div>
                <strong>CAJERO(A) EN TURNO / DECLARA CONFORME</strong><br>
                <span style="font-size: 10.5px;">Nombre: ${shift.openedBy}</span><br>
                <span style="font-size: 10.5px;">Firma: ____________________________________</span>
              </div>
            </div>
          </div>

          <!-- PIE DE HOJA 2 -->
          <div style="margin-top: 12px; padding-top: 6px; border-top: 1.5px solid #000000;">
            <div style="font-size: 10px; font-weight: 800; color: #000000; text-align: center;">
              El Bodegón Restaurante & Bar • Documento Oficial de Ganancias (Tamaño Carta B/N) • Página 2 de 2
            </div>
          </div>
        </div>
      </div>
    `;

    const titleToolbar = mode === 'SOLO_GANANCIAS'
      ? 'Liquidación y Ganancias de Ayer (Tamaño Carta)'
      : mode === 'SOLO_FONDO'
      ? 'Acta Oficial de Apertura (Tamaño Carta)'
      : 'Acta de Apertura (Hoja 1: Fondo | Hoja 2: Ganancias)';

    const fullHtml = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${titleToolbar} — El Bodegón</title>
        ${printStyles}
      </head>
      <body>
        <div class="print-toolbar no-print">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="background: #ffffff; color: #000000 !important; padding: 3px 8px; border-radius: 4px; font-weight: 900; font-size: 11px;">CARTA B/N PURO</span>
            <span style="font-weight: 900; font-size: 13px;">${titleToolbar}</span>
          </div>
          <div style="display: flex; gap: 8px;">
            <button onclick="window.print()" style="background: #ffffff; color: #000000 !important; border: 2px solid #ffffff; padding: 6px 16px; border-radius: 6px; font-weight: 900; cursor: pointer;">🖨️ Mandar a Imprimir</button>
            <button onclick="window.close()" style="background: transparent; color: #ffffff !important; border: 1.5px solid #ffffff; padding: 6px 12px; border-radius: 6px; font-weight: 900; cursor: pointer;">✕ Cerrar</button>
          </div>
        </div>

        <div style="padding: 56px 16px 20px;" class="no-print-padding">
          ${showSheet1 ? sheet1Html : ''}
          ${showSheet2 ? sheet2Html : ''}
        </div>

        <script>
          // Imprimir cuando ya cargaron el logo y las letras (antes a veces salía sin logo).
          window.addEventListener('load', function() {
            setTimeout(function() {
              window.focus();
              window.print();
            }, 150);
          });
        </script>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank', 'width=1000,height=900,menubar=no,toolbar=no,location=no,status=no');
    if (printWindow) {
      printWindow.document.write(fullHtml);
      printWindow.document.close();
    } else {
      alertPrintBlocked();
    }
  } catch (err: any) {
    alert('Error imprimiendo acta de apertura y ganancias: ' + err.message);
  }
}

/**
 * Imprime directamente la Hoja de Ganancias y Liquidación de Ayer
 */
export function printYesterdayEarningsActBN(
  shift: CashShift,
  adminName?: string,
  earningsSummary?: CashShift['openingEarningsSummary']
): void {
  printOfficialOpeningActBN(shift, adminName, earningsSummary, 'SOLO_GANANCIAS');
}


/**
 * Imprime un comprobante individual de pago de nómina en Hoja Tamaño Carta (100% B/N Puro).
 * Diseño monocromático de alto contraste sin fondos grises ni letras finas.
 */
export function printThermalIndividualPayrollReceipt(
  row: {
    name: string;
    role: string;
    baseSalary: number;
    overtimeHours?: number;
    overtimeAmount?: number;
    holidaysCount?: number;
    holidaysAmount?: number;
    inssDeduction?: number;
    bonuses?: number;
    loanDeduction?: number;
    restaurantServiceDeduction?: number;
    breakageDeduction?: number;
    breakageNotes?: string;
    totalPaid: number;
  },
  periodLabel: string,
  monthName: string,
  year: number,
  adminName: string = 'Administración'
) {
  try {
    const inss = Math.abs(row.inssDeduction !== undefined ? (row.inssDeduction || 0) : (row.bonuses || 0));
    const totalEarnings =
      (row.baseSalary || 0) +
      (row.overtimeAmount || 0) +
      (row.holidaysAmount || 0);

    const totalDeductions =
      inss +
      (row.loanDeduction || 0) +
      (row.restaurantServiceDeduction || 0) +
      (row.breakageDeduction || 0);

    const now = new Date();
    const fechaHora = now.toLocaleDateString('es-NI', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }) + ' — ' + now.toLocaleTimeString('es-NI', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const receiptHtml = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <title>Comprobante de Pago (Carta) - ${row.name}</title>
        <style>
          @page {
            size: letter portrait;
            margin: 12mm 15mm 12mm 15mm;
          }
          * {
            box-sizing: border-box;
            color: #000000 !important;
            -webkit-font-smoothing: none !important;
            -moz-osx-font-smoothing: grayscale !important;
            text-rendering: geometricPrecision !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 12px;
            font-weight: 700;
            line-height: 1.35;
            color: #000000;
            background: #ffffff;
            margin: 0;
            padding: 56px 16px 20px;
          }
          .print-toolbar {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            height: 48px;
            background: #000000 !important;
            color: #ffffff !important;
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 0 20px;
            z-index: 9999;
            border-bottom: 2px solid #000000;
          }
          .print-toolbar * {
            color: #ffffff !important;
          }
          .voucher-card {
            max-width: 720px;
            margin: 0 auto;
            border: 2.5px solid #000000;
            padding: 22px 26px;
            background: #ffffff !important;
          }
          .header-box {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 2.5px solid #000000;
            padding-bottom: 12px;
            margin-bottom: 16px;
          }
          .brand-title {
            font-size: 20px;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: -0.3px;
          }
          .brand-sub {
            font-size: 12.5px;
            font-weight: 900;
            text-transform: uppercase;
            margin-top: 3px;
          }
          .meta-table, .detail-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
            border: 2px solid #000000;
          }
          .meta-table td, .detail-table td, .detail-table th {
            border: 1.5px solid #000000;
            padding: 7px 10px;
            font-size: 12px;
            font-weight: 700;
            background: #ffffff !important;
          }
          .detail-table th {
            font-weight: 900;
            text-transform: uppercase;
            border-bottom: 2.5px solid #000000;
          }
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .font-bold { font-weight: 900 !important; }
          .font-mono { font-family: 'Courier New', Courier, monospace; font-weight: 800; }
          .box-total {
            border: 2.5px solid #000000;
            padding: 12px 16px;
            margin: 16px 0;
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #ffffff !important;
          }
          .sign-row {
            display: flex;
            justify-content: space-between;
            gap: 40px;
            margin-top: 38px;
          }
          .sign-col {
            flex: 1;
            border-top: 2px solid #000000;
            padding-top: 8px;
            text-align: center;
          }
          @media print {
            .no-print { display: none !important; }
            body { padding: 0 !important; background: #ffffff !important; }
            .voucher-card { max-width: 100%; }
          }
        </style>
      </head>
      <body>
        <div class="print-toolbar no-print">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="background: #ffffff; color: #000000 !important; padding: 3px 8px; border-radius: 4px; font-weight: 900; font-size: 11px;">CARTA B/N PURO</span>
            <span style="font-weight: 900; font-size: 13px;">Comprobante Quincenal de Pago — ${row.name}</span>
          </div>
          <div style="display: flex; gap: 8px;">
            <button onclick="window.print()" style="background: #ffffff; color: #000000 !important; border: 2px solid #ffffff; padding: 6px 16px; border-radius: 6px; font-weight: 900; cursor: pointer;">🖨️ Mandar a Imprimir</button>
            <button onclick="window.close()" style="background: transparent; color: #ffffff !important; border: 1.5px solid #ffffff; padding: 6px 12px; border-radius: 6px; font-weight: 900; cursor: pointer;">✕ Cerrar</button>
          </div>
        </div>

        <div class="voucher-card">
          <div class="header-box">
            <div>
              <div class="brand-title">RESTAURANTE EL BODEGÓN</div>
              <div class="brand-sub">COMPROBANTE INDIVIDUAL DE PAGO QUINCENAL (TAMAÑO CARTA B/N)</div>
            </div>
            <div class="text-right font-mono" style="font-size: 11px; font-weight: 900;">
              <div>PERÍODO: ${periodLabel}</div>
              <div>${monthName.toUpperCase()} ${year}</div>
              <div style="margin-top: 2px;">${fechaHora}</div>
            </div>
          </div>

          <table class="meta-table">
            <tr>
              <td style="width: 22%; font-weight: 900;">COLABORADOR(A):</td>
              <td style="width: 38%; font-weight: 900; font-size: 13.5px; text-transform: uppercase;">${row.name}</td>
              <td style="width: 15%; font-weight: 900;">CARGO:</td>
              <td style="width: 25%; font-weight: 800;">${row.role || 'Personal Operativo'}</td>
            </tr>
          </table>

          <div style="display: flex; gap: 14px;">
            <div style="flex: 1;">
              <table class="detail-table">
                <thead>
                  <tr>
                    <th colspan="2">1. DETALLE DE HABERES (DEVENGADO)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Salario Quincenal Base</td>
                    <td class="text-right font-mono">C$ ${(row.baseSalary || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr>
                    <td>Horas Extras (${row.overtimeHours || 0} hrs)</td>
                    <td class="text-right font-mono">C$ ${(row.overtimeAmount || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr>
                    <td>Feriados Trabajados (${row.holidaysCount || 0} días)</td>
                    <td class="text-right font-mono">C$ ${(row.holidaysAmount || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr class="font-bold" style="border-top: 2.5px solid #000000;">
                    <td>SUBTOTAL DEVENGADO:</td>
                    <td class="text-right font-mono">C$ ${totalEarnings.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div style="flex: 1;">
              <table class="detail-table">
                <thead>
                  <tr>
                    <th colspan="2">2. DETALLE DE DEDUCCIONES</th>
                  </tr>
                </thead>
                <tbody>
                  ${inss > 0 ? `
                  <tr>
                    <td>Deducción INSS</td>
                    <td class="text-right font-mono">- C$ ${inss.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>` : ''}
                  <tr>
                    <td>Deducción Préstamos</td>
                    <td class="text-right font-mono">- C$ ${(row.loanDeduction || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr>
                    <td>Consumo Restaurante</td>
                    <td class="text-right font-mono">- C$ ${(row.restaurantServiceDeduction || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr>
                    <td>Vajilla / Reposición</td>
                    <td class="text-right font-mono">- C$ ${(row.breakageDeduction || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                  <tr>
                    <td>Notas / Observaciones</td>
                    <td class="text-right" style="font-size: 11px;">${row.breakageNotes || 'Sin observaciones'}</td>
                  </tr>
                  <tr class="font-bold" style="border-top: 2.5px solid #000000;">
                    <td>TOTAL DEDUCCIONES:</td>
                    <td class="text-right font-mono">- C$ ${totalDeductions.toLocaleString('es-NI', { minimumFractionDigits: 2 })}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="box-total">
            <div>
              <div style="font-size: 13px; font-weight: 900; text-transform: uppercase;">
                TOTAL NETO A PAGAR (CÓRDOBAS)
              </div>
              <div style="font-size: 11px; font-weight: 800; margin-top: 2px;">
                Recibido conforme en efectivo / transferencia por liquidación quincenal
              </div>
            </div>
            <div style="font-size: 24px; font-weight: 900; font-family: 'Courier New', Courier, monospace;">
              C$ ${row.totalPaid.toLocaleString('es-NI', { minimumFractionDigits: 2 })}
            </div>
          </div>

          <div class="sign-row">
            <div class="sign-col">
              <div style="height: 36px;"></div>
              <div class="font-bold" style="font-size: 11.5px; text-transform: uppercase;">ENTREGADO POR ADMINISTRACIÓN</div>
              <div style="font-size: 11px; margin-top: 3px;">${adminName}</div>
            </div>
            <div class="sign-col">
              <div style="height: 36px;"></div>
              <div class="font-bold" style="font-size: 11.5px; text-transform: uppercase;">RECIBÍ CONFORME (FIRMA Y CÉDULA)</div>
              <div style="font-size: 11px; margin-top: 3px;">${row.name.toUpperCase()}</div>
            </div>
          </div>

          <div style="border-top: 2px solid #000000; margin-top: 16px; padding-top: 8px; text-align: center; font-size: 10.5px; font-weight: 800;">
            Restaurante El Bodegón • Comprobante Contable Interno (Hoja Tamaño Carta B/N)
          </div>
        </div>

        <script>
          setTimeout(function() {
            window.focus();
            window.print();
          }, 300);
        </script>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank', 'width=850,height=800,menubar=no,toolbar=no,location=no,status=no');
    if (printWindow) {
      printWindow.document.write(receiptHtml);
      printWindow.document.close();
    } else {
      alertPrintBlocked();
    }
  } catch (err: any) {
    alert('Error imprimiendo recibo de pago: ' + err.message);
  }
}


