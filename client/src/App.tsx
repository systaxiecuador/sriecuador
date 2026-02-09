import { useState } from 'react';
import { IdentificationTypeCrud } from './IdentificationTypeCrud';
import { IssuingCompanyCrud } from './IssuingCompanyCrud';
import { ClientCrud } from './ClientCrud';
import { ProductCrud } from './ProductCrud';
import { InvoiceCrud } from './InvoiceCrud';
import { IvaRateCrud } from './IvaRateCrud';
import { Register } from './Register';
import { InvoicePdfList } from './InvoicePdfList';

type Page = 'types' | 'companies' | 'clients' | 'products' | 'invoices' | 'iva' | 'register' | 'pdfs';

const navButtonStyle = {
  padding: '15px 25px',
  fontSize: '16px',
  cursor: 'pointer',
  border: 'none',
  background: 'transparent',
  borderBottom: '3px solid transparent',
  color: '#333',
};

const activeNavButtonStyle = {
  ...navButtonStyle,
  borderBottom: '3px solid #0d6efd',
  color: '#0d6efd',
};

function App() {
  const [currentPage, setCurrentPage] = useState<Page>('types');

  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <header style={{ background: '#f8f9fa', padding: '0 20px', borderBottom: '1px solid #dee2e6', marginBottom: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
        <nav>
          <button style={currentPage === 'register' ? activeNavButtonStyle : navButtonStyle} onClick={() => setCurrentPage('register')}>
            🚀 Registro Inicial
          </button>
          <button style={currentPage === 'types' ? activeNavButtonStyle : navButtonStyle} onClick={() => setCurrentPage('types')}>
            🪪 Tipos de Identificación
          </button>
          <button style={currentPage === 'iva' ? activeNavButtonStyle : navButtonStyle} onClick={() => setCurrentPage('iva')}>
            % Tarifas IVA
          </button>
          <button style={currentPage === 'companies' ? activeNavButtonStyle : navButtonStyle} onClick={() => setCurrentPage('companies')}>
            🏢 Compañías Emisoras
          </button>
          <button style={currentPage === 'clients' ? activeNavButtonStyle : navButtonStyle} onClick={() => setCurrentPage('clients')}>
            👥 Clientes
          </button>
          <button style={currentPage === 'products' ? activeNavButtonStyle : navButtonStyle} onClick={() => setCurrentPage('products')}>
            📦 Productos
          </button>
          <button style={currentPage === 'invoices' ? activeNavButtonStyle : navButtonStyle} onClick={() => setCurrentPage('invoices')}>
            🧾 Facturación
          </button>
          <button style={currentPage === 'pdfs' ? activeNavButtonStyle : navButtonStyle} onClick={() => setCurrentPage('pdfs')}>
            📄 PDFs Generados
          </button>
        </nav>
      </header>
      <main>
        {currentPage === 'register' && <Register />}
        {currentPage === 'types' && <IdentificationTypeCrud />}
        {currentPage === 'iva' && <IvaRateCrud />}
        {currentPage === 'companies' && <IssuingCompanyCrud />}
        {currentPage === 'clients' && <ClientCrud />}
        {currentPage === 'products' && <ProductCrud />}
        {currentPage === 'invoices' && <InvoiceCrud />}
        {currentPage === 'pdfs' && <InvoicePdfList />}
      </main>
    </div>
  );
}

export default App;
