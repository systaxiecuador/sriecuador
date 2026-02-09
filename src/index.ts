import path from 'path';
import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';
import { getCorsConfig } from './config/cors.config';
import swaggerSpec from './swagger';
import authRoutes from './routes/auth';
import corsTestRoutes from './routes/cors-test';
import identificationTypeRoutes from './routes/identificationType';
import issuingCompanyRoutes from './routes/issuingCompany';
import clientRoutes from './routes/client';
import productRoutes from './routes/product';
import invoiceRoutes from './routes/invoice';
import invoiceDetailRoutes from './routes/invoiceDetail';
import invoicePDFRoutes from './routes/invoicePDF';
import verifyToken from './middleware/verifyToken';
import corsErrorHandler from './middleware/corsErrorHandler';
import ivaRateRouter from './routes/ivaRate';
//import { authMiddleware } from './middleware/auth.middleware';
import { authMiddleware } from './middleware/auth.middleware';

dotenv.config();

const app = express();

// Configurar CORS
const corsConfig = getCorsConfig();
app.use(cors(corsConfig));

// Middleware adicional para headers de CORS
app.use((req, res, next) => {
  // Logs para debugging
  console.log(`📡 ${req.method} ${req.path} - Origin: ${req.get('Origin') || 'No origin'}`);

  // Headers adicionales de seguridad
  res.header('Access-Control-Allow-Credentials', 'true');

  // Para peticiones OPTIONS (preflight)
  if (req.method === 'OPTIONS') {
    console.log('✅ Preflight request handled');
    res.status(200).end();
    return;
  }

  next();
});

// Middleware para parsear JSON
app.use(express.json());

// Rutas públicas (sin autenticación)
app.use(authRoutes);
app.use(corsTestRoutes);
//Ruta para consultas de pdfs de facturas sin autenticación
app.use('/api/v1/invoice-pdf', invoicePDFRoutes);

const swaggerHtml = `<!DOCTYPE html>
<html>
<head>
  <title>API Docs</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@4.18.3/swagger-ui.css">
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@4.18.3/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function() {
      SwaggerUIBundle({ url: '/swagger.json', dom_id: '#swagger-ui' });
    };
  </script>
</body>
</html>`;

// Public routes for documentation
app.get('/swagger.json', (_req, res) => {
  res.json(swaggerSpec);
});

app.get('/docs', (_req, res) => {
  res.type('html').send(swaggerHtml);
});

// Health check endpoint
app.get('/health', (_req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    cors: 'enabled',
    environment: process.env.NODE_ENV || 'development',
  });
});

// Servir archivos estáticos de la carpeta 'storage' de forma protegida
// Mapear la ruta /pdfs a la carpeta física storage/pdfs
app.use('/pdfs', authMiddleware, express.static(path.join(__dirname, '../storage/pdfs')));

//app.use('/storage', authMiddleware, express.static(path.join(__dirname, '../storage')));

// Authentication middleware for protected routes
app.use(verifyToken);
app.use('/api/v1/identification-type', identificationTypeRoutes);
app.use('/api/v1/issuing-company', issuingCompanyRoutes);
app.use('/api/v1/client', clientRoutes);
app.use('/api/v1/product', productRoutes);
app.use('/api/v1/invoice', invoiceRoutes);
app.use('/api/v1/invoice-detail', invoiceDetailRoutes);
//app.use('/api/v1/invoice-pdf', invoicePDFRoutes);
app.use('/api/v1/iva-rate', ivaRateRouter);

// 1. Servir archivos estáticos de React (carpeta 'public' creada en el Dockerfile)
app.use(express.static(path.join(__dirname, '../public')));

// 2. Manejar cualquier otra ruta devolviendo el index.html de React (SPA)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Error handling middleware (debe ir al final)
app.use(corsErrorHandler);

// Middleware de manejo general de errores
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('❌ Unhandled error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong',
  });
});

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/f-sri';

mongoose
  .connect(MONGO_URI)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`💾 MongoDB Connected`);
      console.log(`📄 API Docs: http://localhost:${PORT}/docs`);
    });
  })
  .catch((err) => {
    console.error('❌ Database connection error', err);
  });
