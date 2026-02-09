import { useState, useEffect } from 'react';

interface InvoicePDF {
  _id: string;
  claveAcceso: string;
  pdf_url: string;
  pdf_provider: string;
  estado: 'GENERADO' | 'ERROR';
  fecha_generacion: string;
  tamano_archivo: number;
  factura_id: {
    secuencial: string;
  };
}

export const InvoicePdfList = () => {
  const [pdfs, setPdfs] = useState<InvoicePDF[]>([]);
  const [token, setToken] = useState(import.meta.env.VITE_API_TOKEN || localStorage.getItem('auth_token') || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const API_URL = '/api/v1/invoice-pdf';

  useEffect(() => {
    if (token) {
      localStorage.setItem('auth_token', token);
      fetchPdfs();
    }
  }, [token]);

  const getHeaders = () => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  });

  const fetchPdfs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(API_URL, { headers: getHeaders() });
      if (!res.ok) {
        throw new Error(`Error al cargar los PDFs: ${res.statusText}`);
      }
      const data = await res.json();
      setPdfs(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleViewPdf = async (pdf: InvoicePDF) => {
    try {
      // Si es una URL externa (ej: Cloudinary), la abrimos directamente
      if (pdf.pdf_url.startsWith('http') && !pdf.pdf_url.includes('localhost')) {
        window.open(pdf.pdf_url, '_blank');
        return;
      }

      // Si es local, abrimos en nueva pestaña pasando el token por URL
      // Esto permite que el navegador maneje el visor de PDF nativo
      const separator = pdf.pdf_url.includes('?') ? '&' : '?';
      window.open(`${pdf.pdf_url}${separator}token=${token}`, '_blank');
    } catch (e) { alert('Error al abrir PDF'); }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2 style={{ borderBottom: '2px solid #333', paddingBottom: '10px' }}>📄 PDFs Generados</h2>
      
      <div style={{ marginBottom: '20px', padding: '15px', background: '#f8f9fa', borderRadius: '8px', border: '1px solid #ddd' }}>
        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>🔑 Token de Acceso:</label>
        <input type="password" value={token} onChange={(e) => setToken(e.target.value)} style={{ width: '100%', padding: '8px' }} />
      </div>

      {error && <div style={{ color: '#721c24', backgroundColor: '#f8d7da', padding: '10px', borderRadius: '4px', marginBottom: '15px' }}>{error}</div>}

      <button onClick={fetchPdfs} disabled={loading} style={{marginBottom: '20px', padding: '10px 15px', cursor: 'pointer'}}>
        {loading ? 'Cargando...' : 'Refrescar Lista'}
      </button>

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead style={{ background: '#f1f1f1' }}>
          <tr>
            <th style={{ padding: '12px', textAlign: 'left' }}>Secuencial</th>
            <th style={{ padding: '12px', textAlign: 'left' }}>Clave de Acceso</th>
            <th style={{ padding: '12px', textAlign: 'left' }}>Estado</th>
            <th style={{ padding: '12px', textAlign: 'left' }}>Proveedor</th>
            <th style={{ padding: '12px', textAlign: 'right' }}>Tamaño</th>
            <th style={{ padding: '12px', textAlign: 'right' }}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {pdfs.map(pdf => (
            <tr key={pdf._id} style={{ borderBottom: '1px solid #eee' }}>
              <td style={{ padding: '12px' }}>{pdf.factura_id?.secuencial || 'N/A'}</td>
              <td style={{ padding: '12px', fontFamily: 'monospace', fontSize: '0.8em' }}>{pdf.claveAcceso.substring(0, 25)}...</td>
              <td style={{ padding: '12px' }}><span style={{ padding: '4px 8px', borderRadius: '4px', background: pdf.estado === 'GENERADO' ? '#d4edda' : '#f8d7da', color: pdf.estado === 'GENERADO' ? '#155724' : '#721c24' }}>{pdf.estado}</span></td>
              <td style={{ padding: '12px' }}>{pdf.pdf_provider}</td>
              <td style={{ padding: '12px', textAlign: 'right' }}>{(pdf.tamano_archivo / 1024).toFixed(2)} KB</td>
              <td style={{ padding: '12px', textAlign: 'right' }}>
                {pdf.pdf_url && (
                  <button onClick={() => handleViewPdf(pdf)} style={{ cursor: 'pointer', background: 'none', border: '1px solid #0d6efd', color: '#0d6efd', borderRadius: '4px', padding: '4px 8px' }}>Ver</button>
                )}
              </td>
            </tr>
          ))}
          {pdfs.length === 0 && !loading && <tr><td colSpan={6} style={{ padding: '20px', textAlign: 'center', color: '#666' }}>No hay PDFs generados.</td></tr>}
        </tbody>
      </table>
    </div>
  );
};
