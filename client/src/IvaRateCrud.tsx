import { useState, useEffect, type FormEvent } from 'react';

interface IvaRate {
  _id: string;
  codigo: string;
  descripcion: string;
  porcentaje: number;
}

export const IvaRateCrud = () => {
  const [items, setItems] = useState<IvaRate[]>([]);
  const [token, setToken] = useState(import.meta.env.VITE_API_TOKEN || localStorage.getItem('auth_token') || '');
  const [formData, setFormData] = useState({ codigo: '', descripcion: '', porcentaje: 0 });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const API_URL = '/api/v1/iva-rate';

  useEffect(() => {
    if (token) {
      localStorage.setItem('auth_token', token);
      fetchItems();
    }else {
      setItems([]);
    }
  }, [token]);

  const getHeaders = () => ({ 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` });

  const fetchItems = async () => {
    try {
      const res = await fetch(API_URL, { headers: getHeaders() });
      const contentType = res.headers.get("content-type");
      
      if (!res.ok) throw new Error(`Error ${res.status}: ${res.statusText}`);
      
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("La API no devolvió JSON. Verifica que la ruta '/api/v1/iva-rate' esté registrada en el backend (src/app.ts).");
      }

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
        const contentType = res.headers.get("content-type");
        const errData = contentType && contentType.includes("application/json") ? await res.json() : {};
        throw new Error(errData.message || `Error al guardar: ${res.statusText}`);
      }

      setFormData({ codigo: '', descripcion: '', porcentaje: 0 });
      setEditingId(null);
      fetchItems();
    } catch (err: any) { setError(err.message); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar?')) return;
    await fetch(`${API_URL}/${id}`, { method: 'DELETE', headers: getHeaders() });
    fetchItems();
  };

  const handleEdit = (item: IvaRate) => {
    setFormData({ codigo: item.codigo, descripcion: item.descripcion, porcentaje: item.porcentaje });
    setEditingId(item._id);
  };

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2 style={{ borderBottom: '2px solid #333', paddingBottom: '10px' }}>% Tarifas de IVA</h2>
      
      <div style={{ marginBottom: '20px', padding: '15px', background: '#f8f9fa', borderRadius: '8px', border: '1px solid #ddd' }}>
        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>🔑 Token de Acceso:</label>
        <input type="password" value={token} onChange={(e) => setToken(e.target.value)} style={{ width: '100%', padding: '8px' }} />
      </div>

      {error && <div style={{ color: '#721c24', backgroundColor: '#f8d7da', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>{error}</div>}

      <form onSubmit={handleSubmit} style={{ marginBottom: '30px', display: 'flex', gap: '10px', alignItems: 'flex-end' }}>
        <div>
          <label>Código SRI</label>
          <input type="text" placeholder="Ej: 2" value={formData.codigo} onChange={e => setFormData({...formData, codigo: e.target.value})} required style={{ display:'block', padding: '8px' }} />
        </div>
        <div>
          <label>Descripción</label>
          <input type="text" placeholder="Ej: 12%" value={formData.descripcion} onChange={e => setFormData({...formData, descripcion: e.target.value})} required style={{ display:'block', padding: '8px' }} />
        </div>
        <div>
          <label>Porcentaje (%)</label>
          <input type="number" placeholder="Ej: 12" value={formData.porcentaje} onChange={e => setFormData({...formData, porcentaje: parseFloat(e.target.value)})} required style={{ display:'block', padding: '8px' }} />
        </div>
        <button type="submit" style={{ padding: '10px 20px', background: '#0d6efd', color: 'white', border: 'none' }}>{editingId ? 'Actualizar' : 'Guardar'}</button>
      </form>

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead style={{ background: '#f1f1f1' }}><tr><th style={{ padding: '10px' }}>Código</th><th>Descripción</th><th>%</th><th>Acciones</th></tr></thead>
        <tbody>
          {items.map(item => (
            <tr key={item._id} style={{ borderBottom: '1px solid #eee', textAlign: 'center' }}>
              <td style={{ padding: '10px' }}>{item.codigo}</td>
              <td>{item.descripcion}</td>
              <td>{item.porcentaje}%</td>
              <td>
                <button onClick={() => handleEdit(item)} style={{ marginRight: '5px' }}>✏️</button>
                <button onClick={() => handleDelete(item._id)}>🗑️</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
