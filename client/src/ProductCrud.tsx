import { useState, useEffect, type FormEvent } from 'react';

interface IvaRate {
  _id: string;
  descripcion: string;
  porcentaje: number;
}

interface Product {
  _id: string;
  codigo: string;
  descripcion: string;
  precio_unitario: number;
  tarifa_iva_id: string; // Referencia a la tabla de tarifas
  categoria?: string;
}

export const ProductCrud = () => {
  const [items, setItems] = useState<Product[]>([]);
  const [ivaRates, setIvaRates] = useState<IvaRate[]>([]);
  const [token, setToken] = useState(import.meta.env.VITE_API_TOKEN || localStorage.getItem('auth_token') || '');
  
  const initialForm = { codigo: '', descripcion: '', precio_unitario: 0, tarifa_iva_id: '', categoria: '' };
  const [formData, setFormData] = useState(initialForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const API_URL = '/api/v1/product';
  const IVA_URL = '/api/v1/iva-rate';

  useEffect(() => {
    if (token) {
      localStorage.setItem('auth_token', token);
      fetchItems();
      fetchIvaRates();
    } else {
      setItems([]);
    }
  }, [token]);

  const getHeaders = () => ({ 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` });

  const fetchIvaRates = async () => {
    try {
      const res = await fetch(IVA_URL, { headers: getHeaders() });
      if (res.ok) setIvaRates(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchItems = async () => {
    try {
      const res = await fetch(API_URL, { headers: getHeaders() });
      if (res.status === 401) throw new Error('Token inválido.');
      if (!res.ok) throw new Error('Error al cargar productos.');
      setItems(await res.json());
      setError('');
    } catch (err: any) { setError(err.message); }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const method = editingId ? 'PUT' : 'POST';
      const url = editingId ? `${API_URL}/${editingId}` : API_URL;
      const res = await fetch(url, { method, headers: getHeaders(), body: JSON.stringify(formData) });
      
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Error al guardar.');
      }
      setInfo(editingId ? 'Producto actualizado.' : 'Producto creado.');
      resetForm();
      fetchItems();
    } catch (err: any) { setError(err.message); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar producto?')) return;
    try {
      await fetch(`${API_URL}/${id}`, { method: 'DELETE', headers: getHeaders() });
      fetchItems();
    } catch (err: any) { setError(err.message); }
  };

  const handleEdit = (item: Product) => {
    setFormData({ 
      codigo: item.codigo,
      descripcion: item.descripcion,
      precio_unitario: item.precio_unitario,
      tarifa_iva_id: item.tarifa_iva_id || '',
      categoria: item.categoria || ''
    });
    setEditingId(item._id);
    setInfo(`Editando: ${item.descripcion}`);
    setError('');
  };

  const resetForm = () => { setFormData(initialForm); setEditingId(null); };

  const getIvaDescription = (id: string) => {
    const rate = ivaRates.find(r => r._id === id);
    return rate ? rate.descripcion : 'N/A';
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2 style={{ borderBottom: '2px solid #333', paddingBottom: '10px' }}>📦 Gestión de Productos</h2>
      
      <div style={{ marginBottom: '20px', padding: '15px', background: '#f8f9fa', borderRadius: '8px', border: '1px solid #ddd' }}>
        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>🔑 Token de Acceso:</label>
        <input type="password" value={token} onChange={(e) => setToken(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} placeholder="Pega tu Bearer Token aquí..."/>
      </div>

      {error && <div style={{ color: '#721c24', backgroundColor: '#f8d7da', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>{error}</div>}
      {info && <div style={{ color: '#0c5460', backgroundColor: '#d1ecf1', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>{info}</div>}

      <form onSubmit={handleSubmit} style={{ marginBottom: '30px', padding: '20px', border: '1px solid #ddd', borderRadius: '8px', background: '#fff' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '15px', marginBottom: '15px' }}>
          <input type="text" placeholder="Código Principal" value={formData.codigo} onChange={e => setFormData({...formData, codigo: e.target.value})} required style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
          <input type="text" placeholder="Descripción" value={formData.descripcion} onChange={e => setFormData({...formData, descripcion: e.target.value})} required style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
          <input type="number" step="0.01" placeholder="Precio Unitario" value={formData.precio_unitario} onChange={e => setFormData({...formData, precio_unitario: parseFloat(e.target.value)})} required style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
          <input type="text" placeholder="Categoría (Opcional)" value={formData.categoria} onChange={e => setFormData({...formData, categoria: e.target.value})} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
          <select value={formData.tarifa_iva_id} onChange={e => setFormData({...formData, tarifa_iva_id: e.target.value})} required style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}>
            <option value="">-- Tarifa IVA --</option>
            {ivaRates.map(rate => <option key={rate._id} value={rate._id}>{rate.descripcion}</option>)}
          </select>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button type="submit" style={{ padding: '10px 20px', cursor: 'pointer', backgroundColor: '#0d6efd', color: 'white', border: 'none', borderRadius: '4px' }}>{editingId ? 'Actualizar Producto' : 'Guardar Producto'}</button>
          {editingId && <button type="button" onClick={resetForm} style={{ padding: '10px 20px', cursor: 'pointer', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px' }}>Cancelar</button>}
        </div>
      </form>

      <table style={{ width: '100%', borderCollapse: 'collapse', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
        <thead style={{ background: '#f1f1f1' }}><tr style={{ textAlign: 'left' }}><th style={{ padding: '12px' }}>Código</th><th style={{ padding: '12px' }}>Descripción</th><th style={{ padding: '12px' }}>Precio</th><th style={{ padding: '12px' }}>IVA</th><th style={{ padding: '12px', textAlign: 'right' }}>Acciones</th></tr></thead>
        <tbody>
          {items.map(item => (<tr key={item._id} style={{ borderBottom: '1px solid #eee' }}><td style={{ padding: '12px' }}>{item.codigo}</td><td style={{ padding: '12px' }}>{item.descripcion}</td><td style={{ padding: '12px' }}>${item.precio_unitario.toFixed(2)}</td><td style={{ padding: '12px' }}>{getIvaDescription(item.tarifa_iva_id)}</td><td style={{ padding: '12px', textAlign: 'right' }}><button onClick={() => handleEdit(item)} style={{ marginRight: '8px', cursor: 'pointer', background: 'none', border: '1px solid #0d6efd', color: '#0d6efd', borderRadius: '4px', padding: '4px 8px' }}>✏️</button><button onClick={() => handleDelete(item._id)} style={{ cursor: 'pointer', background: 'none', border: '1px solid #dc3545', color: '#dc3545', borderRadius: '4px', padding: '4px 8px' }}>🗑️</button></td></tr>))}
          {items.length === 0 && <tr><td colSpan={5} style={{ padding: '20px', textAlign: 'center', color: '#666' }}>No hay productos registrados.</td></tr>}
        </tbody></table>
    </div>
  );
};
