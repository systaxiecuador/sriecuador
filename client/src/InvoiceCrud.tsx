import { useState, useEffect, type FormEvent } from 'react';

// Interfaces para los catálogos
interface Client { _id: string; razon_social: string; identificacion: string; email: string; }
interface Company { _id: string; razon_social: string; ruc: string; }
interface IvaRate { _id: string; porcentaje: number; descripcion: string; }
interface Product { _id: string; codigo: string; descripcion: string; precio_unitario: number; tarifa_iva_id: string; }

// Interface para la Factura (Listado)
interface Invoice {
  _id: string;
  secuencial: string;
  clave_acceso: string;
  cliente_id: Client | string; // Puede venir poblado o solo ID
  fecha_emision: string;
  total_con_impuestos: number;
  estado: string;
  sri_estado?: string;
}

// Interface para los ítems del formulario (Detalle)
interface InvoiceItemDraft {
  product_id: string;
  codigo: string;
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
  porcentaje_iva: number;
  subtotal: number;
}

export const InvoiceCrud = () => {
  const [view, setView] = useState<'list' | 'create'>('list');
  const [token, setToken] = useState(import.meta.env.VITE_API_TOKEN || localStorage.getItem('auth_token') || '');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  // Datos Maestros
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [ivaRates, setIvaRates] = useState<IvaRate[]>([]);

  // Estado del Formulario (Cabecera)
  const [selectedCompany, setSelectedCompany] = useState('');
  const [selectedClient, setSelectedClient] = useState('');
  
  // Estado del Formulario (Detalle)
  const [items, setItems] = useState<InvoiceItemDraft[]>([]);
  
  // Estado para agregar nuevo ítem
  const [currentItemId, setCurrentItemId] = useState('');
  const [currentQty, setCurrentQty] = useState(1);

  // Totales Calculados
  const [totals, setTotals] = useState({ subtotal: 0, iva: 0, total: 0 });

  const API_BASE = '/api/v1';

  useEffect(() => {
    if (token) {
      localStorage.setItem('auth_token', token);
      if (view === 'list') fetchInvoices();
      if (view === 'create') loadCatalogs();
    }
  }, [token, view]);

  // Recalcular totales cuando cambian los items
  useEffect(() => {
    const subtotal = items.reduce((acc, item) => acc + item.subtotal, 0);
    // Calculamos IVA dinámicamente basado en el porcentaje de cada item
    const iva = items.reduce((acc, item) => acc + (item.subtotal * (item.porcentaje_iva / 100)), 0);
    setTotals({
      subtotal,
      iva,
      total: subtotal + iva
    });
  }, [items]);

  const getHeaders = () => ({ 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` });

  const fetchInvoices = async () => {
    try {
      const res = await fetch(`${API_BASE}/invoice`, { headers: getHeaders() });
      if (res.ok) setInvoices(await res.json());
    } catch (e) { console.error(e); }
  };

  const loadCatalogs = async () => {
    try {
      const [resCli, resComp, resProd, resIva] = await Promise.all([
        fetch(`${API_BASE}/client`, { headers: getHeaders() }),
        fetch(`${API_BASE}/issuing-company`, { headers: getHeaders() }),
        fetch(`${API_BASE}/product`, { headers: getHeaders() }),
        fetch(`${API_BASE}/iva-rate`, { headers: getHeaders() })
      ]);
      
      if (resCli.ok) setClients(await resCli.json());
      if (resComp.ok) {
        const comps = await resComp.json();
        setCompanies(comps);
        if (comps.length > 0) setSelectedCompany(comps[0]._id); // Auto-seleccionar la primera
      }
      if (resProd.ok) setProducts(await resProd.json());
      if (resIva.ok) setIvaRates(await resIva.json());
    } catch (e: any) { setError('Error cargando catálogos: ' + e.message); }
  };

  const addItem = () => {
    const product = products.find(p => p._id === currentItemId);
    if (!product) return;
    if (currentQty <= 0) return alert('La cantidad debe ser mayor a 0');

    // Buscar el porcentaje de IVA correspondiente
    const rate = ivaRates.find(r => r._id === product.tarifa_iva_id);
    const porcentaje = rate ? rate.porcentaje : 0;

    const newItem: InvoiceItemDraft = {
      product_id: product._id,
      codigo: product.codigo,
      descripcion: product.descripcion,
      precio_unitario: product.precio_unitario,
      cantidad: currentQty,
      porcentaje_iva: porcentaje,
      subtotal: product.precio_unitario * currentQty
    };

    setItems([...items, newItem]);
    setCurrentItemId('');
    setCurrentQty(1);
  };

  const removeItem = (index: number) => {
    const newItems = [...items];
    newItems.splice(index, 1);
    setItems(newItems);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCompany || !selectedClient || items.length === 0) {
      setError('Faltan datos: Selecciona empresa, cliente y al menos un producto.');
      return;
    }

    const payload = {
      factura: {
        empresa_emisora_id: selectedCompany,
        cliente_id: selectedClient,
        items: items.map(i => ({
          producto_id: i.product_id,
          cantidad: i.cantidad
        }))
      }
    };

    try {
      setInfo('Procesando factura y firmando XML...');
      const res = await fetch(`${API_BASE}/invoice/complete`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Error al emitir factura');
      }

      setInfo('✅ Factura creada y enviada al SRI exitosamente.');
      setItems([]);
      setSelectedClient('');
      setTimeout(() => { setInfo(''); setView('list'); }, 2000);
    } catch (err: any) {
      setError(err.message);
      setInfo('');
    }
  };

  const handleDownloadPdf = async (filename: string) => {
    try {
      setError('');
      setInfo('Preparando descarga...');

      // En desarrollo, apuntamos directamente al backend (puerto 3000) para evitar problemas de proxy
      // En producción, usamos la ruta relativa normal
      const downloadBaseUrl = import.meta.env.DEV 
        ? 'http://localhost:3000/api/v1' 
        : API_BASE;

      // Usamos el endpoint de descarga de la API que ya maneja el streaming
      // y le pasamos el token por URL para que funcione el window.open/location.href
      // O usamos fetch con blob si queremos forzar la descarga sin abrir pestaña
      
      // Método robusto: Crear link temporal con token
      const a = document.createElement('a');
      a.href = `${downloadBaseUrl}/invoice-pdf/download/${filename}?token=${token}`;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setInfo('');
    } catch (err: any) { setError(err.message); setInfo(''); }
  };

  const handleRegeneratePdf = async (invoiceId: string) => {
    if (!confirm('¿Regenerar el PDF para esta factura? Esto puede sobreescribir el archivo existente.')) return;
    try {
      setError('');
      setInfo('Solicitando regeneración de PDF...');
      const res = await fetch(`${API_BASE}/invoice-pdf/regenerate/${invoiceId}`, { method: 'POST', headers: getHeaders() });
      
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Error al solicitar la regeneración del PDF.');
      }

      setInfo(`✅ ${data.message}`);

      // Opcional: Refrescar la lista de PDFs para ver el cambio
      setTimeout(() => {
        setInfo('');
        // Aquí podrías llamar a una función que refresque la lista de PDFs si tienes esa vista.
      }, 3000);

    } catch (err: any) {
      setError(err.message);
      setInfo('');
    }
  };
  
  const getClientName = (inv: Invoice) => {
    if (typeof inv.cliente_id === 'object' && inv.cliente_id !== null) return inv.cliente_id.razon_social;
    return 'Cliente ID: ' + inv.cliente_id;
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '2px solid #333', paddingBottom: '10px' }}>
        <h2 style={{ margin: 0 }}>🧾 Facturación Electrónica</h2>
        <div>
          {view === 'list' && <button onClick={() => setView('create')} style={{ padding: '10px 20px', background: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>+ Nueva Factura</button>}
          {view === 'create' && <button onClick={() => setView('list')} style={{ padding: '10px 20px', background: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Volver al Listado</button>}
        </div>
      </div>

      {/* Token Input si no existe */}
      {!token && <div style={{ marginBottom: '20px', padding: '15px', background: '#fff3cd', borderRadius: '8px' }}><input type="password" onChange={(e) => setToken(e.target.value)} placeholder="Ingresa tu Token..." style={{ width: '100%', padding: '8px' }} /></div>}
      
      {error && <div style={{ color: '#721c24', backgroundColor: '#f8d7da', padding: '10px', borderRadius: '4px', marginBottom: '15px' }} onClick={() => setError('')}>{error} (click para cerrar)</div>}
      {info && <div style={{ color: '#0c5460', backgroundColor: '#d1ecf1', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>{info}</div>}

      {view === 'list' ? (
        <table style={{ width: '100%', borderCollapse: 'collapse', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
          <thead style={{ background: '#f1f1f1' }}><tr style={{ textAlign: 'left' }}><th style={{ padding: '12px' }}>Secuencial</th><th style={{ padding: '12px' }}>Cliente</th><th style={{ padding: '12px' }}>Fecha</th><th style={{ padding: '12px' }}>Total</th><th style={{ padding: '12px' }}>Estado SRI</th><th style={{ padding: '12px', textAlign: 'right' }}>Acciones</th></tr></thead>
          <tbody>
            {invoices.map(inv => (
              <tr key={inv._id} style={{ borderBottom: '1px solid #eee' }}>
                <td style={{ padding: '12px', fontFamily: 'monospace' }}>{inv.secuencial}</td>
                <td style={{ padding: '12px' }}>{getClientName(inv)}</td>
                <td style={{ padding: '12px' }}>{new Date(inv.fecha_emision).toLocaleDateString()}</td>
                <td style={{ padding: '12px', fontWeight: 'bold' }}>${inv.total_con_impuestos.toFixed(2)}</td>
                <td style={{ padding: '12px' }}>
                  <span style={{ padding: '4px 8px', borderRadius: '4px', fontSize: '0.85em', background: inv.sri_estado === 'AUTORIZADO' || inv.estado === 'AUTORIZADO' ? '#d4edda' : '#fff3cd', color: inv.sri_estado === 'AUTORIZADO' || inv.estado === 'AUTORIZADO' ? '#155724' : '#856404' }}>
                    {inv.sri_estado || inv.estado}
                  </span>
                </td>
                <td style={{ padding: '12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {(inv.sri_estado === 'AUTORIZADO' || inv.sri_estado === 'RECIBIDA') && (
                    <>                      
                      <button onClick={() => handleDownloadPdf(`factura_${inv.secuencial}_${inv.clave_acceso}.pdf`)} style={{ cursor: 'pointer', background: 'none', border: '1px solid #198754', color: '#198754', borderRadius: '4px', padding: '4px 8px' }}>📥 Descargar</button>
                      <button onClick={() => handleRegeneratePdf(inv._id)} style={{ marginLeft: '8px', cursor: 'pointer', background: 'none', border: '1px solid #ffc107', color: '#ffc107', borderRadius: '4px', padding: '4px 8px' }}>🔄 Regenerar</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {invoices.length === 0 && <tr><td colSpan={6} style={{ padding: '20px', textAlign: 'center', color: '#666' }}>No hay facturas registradas.</td></tr>}
          </tbody>
        </table>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px' }}>
          {/* Columna Izquierda: Formulario */}
          <div>
            <div style={{ background: '#f8f9fa', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
              <h4 style={{ marginTop: 0 }}>1. Cabecera</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <select value={selectedCompany} onChange={e => setSelectedCompany(e.target.value)} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}><option value="">-- Empresa Emisora --</option>{companies.map(c => <option key={c._id} value={c._id}>{c.razon_social}</option>)}</select>
                <select value={selectedClient} onChange={e => setSelectedClient(e.target.value)} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}><option value="">-- Cliente --</option>{clients.map(c => <option key={c._id} value={c._id}>{c.razon_social}</option>)}</select>
              </div>
            </div>

            <div style={{ background: '#fff', border: '1px solid #ddd', padding: '20px', borderRadius: '8px' }}>
              <h4 style={{ marginTop: 0 }}>2. Detalle de Productos</h4>
              <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
                <select value={currentItemId} onChange={e => setCurrentItemId(e.target.value)} style={{ flex: 2, padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}><option value="">-- Seleccionar Producto --</option>{products.map(p => <option key={p._id} value={p._id}>{p.codigo} - {p.descripcion} (${p.precio_unitario})</option>)}</select>
                <input type="number" min="1" value={currentQty} onChange={e => setCurrentQty(parseInt(e.target.value))} style={{ width: '80px', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
                <button type="button" onClick={addItem} style={{ background: '#0d6efd', color: 'white', border: 'none', padding: '8px 15px', borderRadius: '4px', cursor: 'pointer' }}>Agregar</button>
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead style={{ background: '#f8f9fa', fontSize: '0.9em' }}><tr><th style={{ textAlign: 'left', padding: '8px' }}>Cant.</th><th style={{ textAlign: 'left', padding: '8px' }}>Descripción</th><th style={{ textAlign: 'right', padding: '8px' }}>P. Unit</th><th style={{ textAlign: 'right', padding: '8px' }}>Total</th><th style={{ width: '30px' }}></th></tr></thead>
                <tbody>
                  {items.map((item, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #eee' }}>
                      <td style={{ padding: '8px' }}>{item.cantidad}</td>
                      <td style={{ padding: '8px' }}>{item.descripcion}</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>${item.precio_unitario.toFixed(2)}</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>${item.subtotal.toFixed(2)}</td>
                      <td><button onClick={() => removeItem(idx)} style={{ color: 'red', border: 'none', background: 'none', cursor: 'pointer' }}>×</button></td>
                    </tr>
                  ))}
                  {items.length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', padding: '20px', color: '#999' }}>Agrega productos a la factura</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          {/* Columna Derecha: Totales y Acción */}
          <div>
            <div style={{ background: '#f8f9fa', padding: '20px', borderRadius: '8px', position: 'sticky', top: '20px' }}>
              <h4 style={{ marginTop: 0 }}>3. Resumen</h4>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}><span>Subtotal:</span><strong>${totals.subtotal.toFixed(2)}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', color: '#666' }}><span>IVA Total:</span><strong>${totals.iva.toFixed(2)}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '15px', paddingTop: '15px', borderTop: '1px solid #ddd', fontSize: '1.2em' }}><span>TOTAL:</span><strong>${totals.total.toFixed(2)}</strong></div>
              <button onClick={handleSubmit} disabled={items.length === 0} style={{ width: '100%', marginTop: '20px', padding: '12px', background: items.length > 0 ? '#28a745' : '#ccc', color: 'white', border: 'none', borderRadius: '4px', cursor: items.length > 0 ? 'pointer' : 'not-allowed', fontSize: '1.1em', fontWeight: 'bold' }}>Emitir Factura</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};