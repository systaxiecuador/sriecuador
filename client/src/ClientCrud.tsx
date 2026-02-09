import { useState, useEffect, type FormEvent } from 'react';

interface IdType {
  _id: string;
  codigo: string;
  descripcion: string;
}

interface Client {
  _id: string;
  tipo_identificacion_id: string | IdType;
  identificacion: string;
  razon_social: string;
  email: string;
  telefono: string;
  direccion: string;
}

export const ClientCrud = () => {
  const [items, setItems] = useState<Client[]>([]);
  const [idTypes, setIdTypes] = useState<IdType[]>([]);
  const [token, setToken] = useState(import.meta.env.VITE_API_TOKEN || localStorage.getItem('auth_token') || '');
  
  const initialForm = { tipo_identificacion_id: '', identificacion: '', razon_social: '', email: '', telefono: '', direccion: '' };
  const [formData, setFormData] = useState(initialForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const API_URL = '/api/v1/client';
  const ID_TYPES_URL = '/api/v1/identification-type';

  useEffect(() => {
    if (token) {
      localStorage.setItem('auth_token', token);
      fetchItems();
      fetchIdTypes();
    } else {
      setItems([]);
    }
  }, [token]);

  const getHeaders = () => ({ 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` });

  const fetchIdTypes = async () => {
    try {
      const res = await fetch(ID_TYPES_URL, { headers: getHeaders() });
      if (res.ok) setIdTypes(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchItems = async () => {
    try {
      const res = await fetch(API_URL, { headers: getHeaders() });
      if (res.status === 401) throw new Error('Token inválido.');
      if (!res.ok) throw new Error('Error al cargar clientes.');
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
      setInfo(editingId ? 'Cliente actualizado.' : 'Cliente creado.');
      resetForm();
      fetchItems();
    } catch (err: any) { setError(err.message); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar cliente?')) return;
    try {
      await fetch(`${API_URL}/${id}`, { method: 'DELETE', headers: getHeaders() });
      fetchItems();
    } catch (err: any) { setError(err.message); }
  };

  const handleEdit = (item: Client) => {
    const typeId = typeof item.tipo_identificacion_id === 'object' ? item.tipo_identificacion_id._id : item.tipo_identificacion_id;
    setFormData({ 
      tipo_identificacion_id: typeId || '',
      identificacion: item.identificacion,
      razon_social: item.razon_social,
      email: item.email || '',
      telefono: item.telefono || '',
      direccion: item.direccion || ''
    });
    setEditingId(item._id);
    setInfo(`Editando: ${item.razon_social}`);
    setError('');
  };

  const resetForm = () => { setFormData(initialForm); setEditingId(null); };

  const getTypeName = (item: Client) => {
    if (typeof item.tipo_identificacion_id === 'object') return item.tipo_identificacion_id.descripcion;
    const found = idTypes.find(t => t._id === item.tipo_identificacion_id);
    return found ? found.descripcion : '---';
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2 style={{ borderBottom: '2px solid #333', paddingBottom: '10px' }}>👥 Gestión de Clientes</h2>
      
      <div style={{ marginBottom: '20px', padding: '15px', background: '#f8f9fa', borderRadius: '8px', border: '1px solid #ddd' }}>
        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>🔑 Token de Acceso:</label>
        <input type="password" value={token} onChange={(e) => setToken(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} placeholder="Pega tu Bearer Token aquí..."/>
      </div>

      {error && <div style={{ color: '#721c24', backgroundColor: '#f8d7da', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>{error}</div>}
      {info && <div style={{ color: '#0c5460', backgroundColor: '#d1ecf1', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>{info}</div>}

      <form onSubmit={handleSubmit} style={{ marginBottom: '30px', padding: '20px', border: '1px solid #ddd', borderRadius: '8px', background: '#fff' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '15px', marginBottom: '15px' }}>
          <select value={formData.tipo_identificacion_id} onChange={e => setFormData({...formData, tipo_identificacion_id: e.target.value})} required style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}>
            <option value="">-- Tipo Identificación --</option>
            {idTypes.map(t => <option key={t._id} value={t._id}>{t.descripcion} ({t.codigo})</option>)}
          </select>
          <input type="text" placeholder="Identificación (Cédula/RUC)" value={formData.identificacion} onChange={e => setFormData({...formData, identificacion: e.target.value})} required style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
          <input type="text" placeholder="Razón Social / Nombres" value={formData.razon_social} onChange={e => setFormData({...formData, razon_social: e.target.value})} required style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
          <input type="email" placeholder="Email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} required style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
          <input type="text" placeholder="Teléfono" value={formData.telefono} onChange={e => setFormData({...formData, telefono: e.target.value})} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
          <input type="text" placeholder="Dirección" value={formData.direccion} onChange={e => setFormData({...formData, direccion: e.target.value})} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button type="submit" style={{ padding: '10px 20px', cursor: 'pointer', backgroundColor: '#0d6efd', color: 'white', border: 'none', borderRadius: '4px' }}>{editingId ? 'Actualizar Cliente' : 'Guardar Cliente'}</button>
          {editingId && <button type="button" onClick={resetForm} style={{ padding: '10px 20px', cursor: 'pointer', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px' }}>Cancelar</button>}
        </div>
      </form>

      <table style={{ width: '100%', borderCollapse: 'collapse', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
        <thead style={{ background: '#f1f1f1' }}><tr style={{ textAlign: 'left' }}><th style={{ padding: '12px' }}>Tipo</th><th style={{ padding: '12px' }}>Identificación</th><th style={{ padding: '12px' }}>Razón Social</th><th style={{ padding: '12px' }}>Email</th><th style={{ padding: '12px', textAlign: 'right' }}>Acciones</th></tr></thead>
        <tbody>
          {items.map(item => (<tr key={item._id} style={{ borderBottom: '1px solid #eee' }}><td style={{ padding: '12px' }}><span style={{background:'#e9ecef', padding:'2px 6px', borderRadius:'4px', fontSize:'0.9em'}}>{getTypeName(item)}</span></td><td style={{ padding: '12px' }}>{item.identificacion}</td><td style={{ padding: '12px' }}>{item.razon_social}</td><td style={{ padding: '12px' }}>{item.email}</td><td style={{ padding: '12px', textAlign: 'right' }}><button onClick={() => handleEdit(item)} style={{ marginRight: '8px', cursor: 'pointer', background: 'none', border: '1px solid #0d6efd', color: '#0d6efd', borderRadius: '4px', padding: '4px 8px' }}>✏️</button><button onClick={() => handleDelete(item._id)} style={{ cursor: 'pointer', background: 'none', border: '1px solid #dc3545', color: '#dc3545', borderRadius: '4px', padding: '4px 8px' }}>🗑️</button></td></tr>))}
          {items.length === 0 && <tr><td colSpan={5} style={{ padding: '20px', textAlign: 'center', color: '#666' }}>No hay clientes registrados.</td></tr>}
        </tbody></table>
    </div>
  );
};
