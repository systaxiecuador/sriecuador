import { useState, useEffect, type FormEvent, type ChangeEvent } from 'react';

interface IssuingCompany {
  _id: string;
  ruc: string;
  razon_social: string;
  nombre_comercial?: string;
  direccion?: string;
  codigo_establecimiento: string;
  punto_emision: string;
}

export const IssuingCompanyCrud = () => {
  const [items, setItems] = useState<IssuingCompany[]>([]);
  const [token, setToken] = useState(import.meta.env.VITE_API_TOKEN || localStorage.getItem('auth_token') || '');
  const [formData, setFormData] = useState({ ruc: '', razon_social: '', nombre_comercial: '', direccion: '', codigo_establecimiento: '', punto_emision: '' });
  const [certificateBase64, setCertificateBase64] = useState<string | null>(null);
  const [certificatePassword, setCertificatePassword] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const API_URL = '/api/v1/issuing-company';

  useEffect(() => {
    if (token) {
      localStorage.setItem('auth_token', token);
      fetchItems();
    } else {
      setItems([]);
    }
  }, [token]);

  const getHeaders = () => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  });

  const fetchItems = async () => {
    try {
      const res = await fetch(API_URL, { headers: getHeaders() });
      if (res.status === 401) throw new Error('Token inválido o expirado. Obtén uno nuevo desde el endpoint /auth.');
      if (!res.ok) throw new Error('Error al cargar las compañías.');
      const data = await res.json();
      setItems(data);
      setError('');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingId) {
      setInfo("Para crear una nueva compañía, se debe usar el endpoint de registro inicial. Desde aquí solo se puede editar.");
      return;
    }
    
    try {
      const url = `${API_URL}/${editingId}`;

      const updatePayload: any = { ...formData };
      if (certificateBase64) {
        updatePayload.certificate = certificateBase64;
      }
      if (certificatePassword) {
        updatePayload.certificate_password = certificatePassword;
      }

      const res = await fetch(url, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(updatePayload)
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Error al actualizar la compañía.');
      }
      
      setInfo('Compañía actualizada con éxito.');
      resetForm();
      fetchItems();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Seguro que quieres eliminar esta compañía? Esta acción es irreversible.')) return;
    try {
      await fetch(`${API_URL}/${id}`, { method: 'DELETE', headers: getHeaders() });
      setInfo('Compañía eliminada con éxito.');
      fetchItems();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleEdit = (item: IssuingCompany) => {
    setFormData({ 
        ruc: item.ruc, 
        razon_social: item.razon_social,
        nombre_comercial: item.nombre_comercial || '',
        direccion: item.direccion || '',
        codigo_establecimiento: item.codigo_establecimiento,
        punto_emision: item.punto_emision,
    });
    setEditingId(item._id);
    setInfo(`Editando compañía: ${item.razon_social}`);
    setError('');
  };

  const resetForm = () => {
    setFormData({ ruc: '', razon_social: '', nombre_comercial: '', direccion: '', codigo_establecimiento: '', punto_emision: '' });
    setEditingId(null);
    setCertificateBase64(null);
    setCertificatePassword('');
    const fileInput = document.getElementById('certificateFile') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (loadEvent) => {
        const result = loadEvent.target?.result as string;
        const base64 = result.split(',')[1];
        setCertificateBase64(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2 style={{ borderBottom: '2px solid #333', paddingBottom: '10px' }}>🏢 Gestión de Compañías Emisoras</h2>
      <div style={{ marginBottom: '20px', padding: '15px', background: '#f8f9fa', borderRadius: '8px', border: '1px solid #ddd' }}><label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>🔑 Token de Acceso:</label><input type="password" value={token} onChange={(e) => setToken(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} placeholder="Pega tu Bearer Token aquí..."/></div>
      {error && <div style={{ color: '#721c24', backgroundColor: '#f8d7da', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>{error}</div>}
      {info && <div style={{ color: '#0c5460', backgroundColor: '#d1ecf1', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>{info}</div>}
      <form onSubmit={handleSubmit} style={{ marginBottom: '30px', padding: '20px', border: '1px solid #ddd', borderRadius: '8px', background: '#fff' }}><fieldset disabled={!editingId}><legend style={{ fontWeight: 'bold', marginBottom: '15px' }}>{editingId ? 'Editando Compañía' : 'Selecciona una compañía para editar'}</legend><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}><input type="text" placeholder="RUC" value={formData.ruc} onChange={e => setFormData({...formData, ruc: e.target.value})} required style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} /><input type="text" placeholder="Razón Social" value={formData.razon_social} onChange={e => setFormData({...formData, razon_social: e.target.value})} required style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} /><input type="text" placeholder="Nombre Comercial" value={formData.nombre_comercial} onChange={e => setFormData({...formData, nombre_comercial: e.target.value})} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} /><input type="text" placeholder="Dirección" value={formData.direccion} onChange={e => setFormData({...formData, direccion: e.target.value})} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} /><input type="text" placeholder="Cód. Establecimiento" value={formData.codigo_establecimiento} onChange={e => setFormData({...formData, codigo_establecimiento: e.target.value})} required style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} /><input type="text" placeholder="Punto Emisión" value={formData.punto_emision} onChange={e => setFormData({...formData, punto_emision: e.target.value})} required style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} /></div><div style={{ marginTop: '20px', borderTop: '1px solid #eee', paddingTop: '20px' }}><h5 style={{ marginTop: 0, marginBottom: '10px' }}>Actualizar Firma Electrónica (Opcional)</h5><p style={{fontSize: '0.9em', color: '#666', marginTop: 0}}>Solo llena estos campos si deseas reemplazar el certificado existente.</p><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}><input type="file" id="certificateFile" accept=".p12" onChange={handleFileChange} style={{ padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }} /><input type="password" id="certificatePassword" placeholder="Contraseña del certificado" value={certificatePassword} onChange={e => setCertificatePassword(e.target.value)} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} /></div></div></fieldset><div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}><button type="submit" disabled={!editingId} style={{ padding: '10px 20px', cursor: 'pointer', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', opacity: !editingId ? 0.5 : 1 }}>Actualizar Compañía</button>{editingId && <button type="button" onClick={resetForm} style={{ padding: '10px 20px', cursor: 'pointer', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px' }}>Cancelar Edición</button>}</div></form>
      <table style={{ width: '100%', borderCollapse: 'collapse', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}><thead style={{ background: '#f1f1f1' }}><tr style={{ textAlign: 'left' }}><th style={{ padding: '12px' }}>RUC</th><th style={{ padding: '12px' }}>Razón Social</th><th style={{ padding: '12px' }}>Nombre Comercial</th><th style={{ padding: '12px', textAlign: 'right' }}>Acciones</th></tr></thead><tbody>
          {items.map(item => (<tr key={item._id} style={{ borderBottom: '1px solid #eee' }}><td style={{ padding: '12px' }}>{item.ruc}</td><td style={{ padding: '12px' }}>{item.razon_social}</td><td style={{ padding: '12px' }}>{item.nombre_comercial}</td><td style={{ padding: '12px', textAlign: 'right' }}><button onClick={() => handleEdit(item)} style={{ marginRight: '8px', cursor: 'pointer', background: 'none', border: '1px solid #0d6efd', color: '#0d6efd', borderRadius: '4px', padding: '4px 8px' }}>✏️ Editar</button><button onClick={() => handleDelete(item._id)} style={{ cursor: 'pointer', background: 'none', border: '1px solid #dc3545', color: '#dc3545', borderRadius: '4px', padding: '4px 8px' }}>🗑️ Eliminar</button></td></tr>))}
          {items.length === 0 && <tr><td colSpan={4} style={{ padding: '20px', textAlign: 'center', color: '#666' }}>No hay compañías para mostrar. Verifica que hayas ingresado un token válido.</td></tr>}
        </tbody></table>
    </div>
  );
};
