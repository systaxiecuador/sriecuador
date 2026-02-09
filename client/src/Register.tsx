import { useState, type FormEvent, type ChangeEvent } from 'react';

export const Register = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    masterKey: '',
    ruc: '',
    razon_social: '',
    nombre_comercial: '',
    certificate_password: ''
  });
  const [certificateBase64, setCertificateBase64] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (loadEvent) => {
        const result = loadEvent.target?.result as string;
        // Eliminar el prefijo data url (ej: "data:application/x-pkcs12;base64,")
        const base64 = result.split(',')[1];
        setCertificateBase64(base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);

    if (!certificateBase64) {
      setError('⚠️ Debes seleccionar el archivo de firma electrónica (.p12)');
      setLoading(false);
      return;
    }

    try {
      const payload = {
        ...formData,
        certificate: certificateBase64
      };

      const res = await fetch('/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Error en el registro');
      }

      setInfo('✅ ¡Compañía registrada exitosamente! Ahora puedes ir a otras pestañas e ingresar tu Token.');
      // Limpiar formulario opcionalmente
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2 style={{ borderBottom: '2px solid #333', paddingBottom: '10px' }}>🚀 Registro Inicial de Compañía</h2>
      
      <div style={{ background: '#e9ecef', padding: '15px', borderRadius: '8px', marginBottom: '20px', fontSize: '0.9em' }}>
        Este formulario utiliza el endpoint <code>/register</code> para crear la empresa emisora y el usuario administrador. 
        Requiere la <b>Clave Maestra</b> configurada en tu archivo <code>.env</code>.
      </div>

      {error && <div style={{ color: '#721c24', backgroundColor: '#f8d7da', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>{error}</div>}
      {info && <div style={{ color: '#0f5132', backgroundColor: '#d1e7dd', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>{info}</div>}

      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '15px', background: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #ddd' }}>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
          <div>
            <label style={{display:'block', fontWeight:'bold', marginBottom:'5px'}}>Email Administrador</label>
            <input type="email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} style={{width:'100%', padding:'8px', borderRadius:'4px', border:'1px solid #ccc'}} />
          </div>
          <div>
            <label style={{display:'block', fontWeight:'bold', marginBottom:'5px'}}>Contraseña Usuario</label>
            <input type="password" required value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} style={{width:'100%', padding:'8px', borderRadius:'4px', border:'1px solid #ccc'}} />
          </div>
        </div>

        <div>
          <label style={{display:'block', fontWeight:'bold', marginBottom:'5px', color:'#d63384'}}>🔑 Clave Maestra (del .env)</label>
          <input type="password" required value={formData.masterKey} onChange={e => setFormData({...formData, masterKey: e.target.value})} style={{width:'100%', padding:'8px', borderRadius:'4px', border:'1px solid #ccc'}} placeholder="MASTER_REGISTRATION_KEY" />
        </div>

        <div style={{ borderTop: '1px solid #eee', margin: '10px 0' }}></div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '15px' }}>
          <input type="text" placeholder="RUC (13 dígitos)" required value={formData.ruc} onChange={e => setFormData({...formData, ruc: e.target.value})} style={{padding:'8px', borderRadius:'4px', border:'1px solid #ccc'}} />
          <input type="text" placeholder="Razón Social" required value={formData.razon_social} onChange={e => setFormData({...formData, razon_social: e.target.value})} style={{padding:'8px', borderRadius:'4px', border:'1px solid #ccc'}} />
          <input type="text" placeholder="Nombre Comercial" value={formData.nombre_comercial} onChange={e => setFormData({...formData, nombre_comercial: e.target.value})} style={{padding:'8px', borderRadius:'4px', border:'1px solid #ccc'}} />
        </div>

        <div style={{ background: '#f8f9fa', padding: '15px', borderRadius: '4px', border: '1px solid #eee' }}>
          <label style={{display:'block', fontWeight:'bold', marginBottom:'10px'}}>🔐 Firma Electrónica (.p12)</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <input type="file" accept=".p12" onChange={handleFileChange} required style={{padding:'5px'}} />
            <input type="password" placeholder="Contraseña del certificado" required value={formData.certificate_password} onChange={e => setFormData({...formData, certificate_password: e.target.value})} style={{padding:'8px', borderRadius:'4px', border:'1px solid #ccc'}} />
          </div>
        </div>

        <button type="submit" disabled={loading} style={{ padding: '12px', backgroundColor: '#0d6efd', color: 'white', border: 'none', borderRadius: '4px', fontSize: '1.1em', cursor: loading ? 'wait' : 'pointer' }}>
          {loading ? 'Procesando...' : 'Registrar Compañía'}
        </button>
      </form>
    </div>
  );
};
