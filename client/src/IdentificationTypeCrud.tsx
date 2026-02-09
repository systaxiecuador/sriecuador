import { useState, useEffect, type FormEvent } from 'react';

interface TypeId {
  _id: string;
  codigo: string;
  descripcion: string;
}

export const IdentificationTypeCrud = () => {
  const [items, setItems] = useState<TypeId[]>([]);
  const [token, setToken] = useState(import.meta.env.VITE_API_TOKEN || localStorage.getItem('auth_token') || '');
  const [formData, setFormData] = useState({ codigo: '', descripcion: '' });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const API_URL = '/api/v1/identification-type';

  useEffect(() => {
    if (token) {
      localStorage.setItem('auth_token', token);
      fetchItems();
    }
  }, [token]);

  const getHeaders = () => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  });

  const fetchItems = async () => {
    try {
      const res = await fetch(API_URL, { headers: getHeaders() });
      if (res.status === 401) throw new Error('Token inválido o expirado');
      if (!res.ok) throw new Error('Error al cargar datos');
      const data = await res.json();
      setItems(data);
      setError('');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return setError('Ingresa un token primero');
    
    try {
      const method = editingId ? 'PUT' : 'POST';
      const url = editingId ? `${API_URL}/${editingId}` : API_URL;
      
      const res = await fetch(url, {
        method,
        headers: getHeaders(),
        body: JSON.stringify(formData)
      });

      if (!res.ok) throw new Error('Error al guardar');
      
      setFormData({ codigo: '', descripcion: '' });
      setEditingId(null);
      fetchItems();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar?')) return;
    try {
      await fetch(`${API_URL}/${id}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      fetchItems();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleEdit = (item: TypeId) => {
    setFormData({ codigo: item.codigo, descripcion: item.descripcion });
    setEditingId(item._id);
  };

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2 style={{ borderBottom: '2px solid #333', paddingBottom: '10px' }}>🪪 Gestión de Tipos de Identificación</h2>
      
      <div style={{ marginBottom: '20px', padding: '15px', background: '#f8f9fa', borderRadius: '8px', border: '1px solid #ddd' }}>
        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>🔑 Token de Acceso:</label>
        <input 
          type="password" 
          value={token}
          onChange={(e) => setToken(e.target.value)}
          style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
          placeholder="Pega tu Bearer Token aquí (o configura VITE_API_TOKEN)"
        />
      </div>

      {error && <div style={{ color: '#721c24', backgroundColor: '#f8d7da', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>{error}</div>}

      <form onSubmit={handleSubmit} style={{ marginBottom: '30px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <input type="text" placeholder="Código (ej: 04)" value={formData.codigo} onChange={e => setFormData({...formData, codigo: e.target.value})} required style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
        <input type="text" placeholder="Descripción (ej: RUC)" value={formData.descripcion} onChange={e => setFormData({...formData, descripcion: e.target.value})} required style={{ flex: 1, padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
        <button type="submit" style={{ padding: '8px 16px', cursor: 'pointer', backgroundColor: '#0d6efd', color: 'white', border: 'none', borderRadius: '4px' }}>{editingId ? 'Actualizar' : 'Guardar'}</button>
        {editingId && <button type="button" onClick={() => { setEditingId(null); setFormData({ codigo: '', descripcion: '' }); }} style={{ padding: '8px 16px', cursor: 'pointer', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px' }}>Cancelar</button>}
      </form>

      <table style={{ width: '100%', borderCollapse: 'collapse', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
        <thead><tr style={{ background: '#f1f1f1', textAlign: 'left' }}><th style={{ padding: '12px' }}>Código</th><th style={{ padding: '12px' }}>Descripción</th><th style={{ padding: '12px', textAlign: 'right' }}>Acciones</th></tr></thead>
        <tbody>
          {items.map(item => (
            <tr key={item._id} style={{ borderBottom: '1px solid #eee' }}><td style={{ padding: '12px' }}>{item.codigo}</td><td style={{ padding: '12px' }}>{item.descripcion}</td><td style={{ padding: '12px', textAlign: 'right' }}><button onClick={() => handleEdit(item)} style={{ marginRight: '8px', cursor: 'pointer', background: 'none', border: '1px solid #0d6efd', color: '#0d6efd', borderRadius: '4px', padding: '4px 8px' }}>✏️</button><button onClick={() => handleDelete(item._id)} style={{ cursor: 'pointer', background: 'none', border: '1px solid #dc3545', color: '#dc3545', borderRadius: '4px', padding: '4px 8px' }}>🗑️</button></td></tr>
          ))}
          {items.length === 0 && <tr><td colSpan={3} style={{ padding: '20px', textAlign: 'center', color: '#666' }}>No hay datos o no has ingresado el token.</td></tr>}
        </tbody>
      </table>
    </div>
  );
};
