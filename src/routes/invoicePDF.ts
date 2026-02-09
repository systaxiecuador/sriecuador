import { Router } from 'express';
import InvoicePDF from '../models/InvoicePDF';
import Invoice from '../models/Invoice';
import axios from 'axios';
import { InvoiceService } from '../services/invoice.service';
import path from 'path';
import fs from 'fs';

const router = Router();

// Get all invoice PDFs
router.get('/', async (_req, res) => {
  try {
    const docs = await InvoicePDF.find().populate('factura_id');
    res.json(docs);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get PDF by invoice ID
router.get('/invoice/:facturaId', async (req, res) => {
  try {
    const doc = await InvoicePDF.findOne({ factura_id: req.params.facturaId }).populate('factura_id');
    if (!doc) return res.status(404).json({ message: 'PDF not found' });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get PDF by access key
router.get('/access-key/:claveAcceso', async (req, res) => {
  try {
    const doc = await InvoicePDF.findOne({ claveAcceso: req.params.claveAcceso });
    if (!doc) return res.status(404).json({ message: 'PDF not found' });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Download PDF file
router.get('/download/:filename', async (req, res) => {
  try {
    const doc = await InvoicePDF.findOne({ pdf_url: { $regex: req.params.filename, $options: 'i' } });
    if (!doc || !doc.pdf_url) {
      return res.status(404).json({ message: 'PDF no encontrado o URL no disponible' });
    }

    // Estrategia 1: Acceso directo al sistema de archivos (Solo para almacenamiento local)
    // Esto es más rápido y robusto que hacer una petición HTTP interna
    if (doc.pdf_provider === 'local' || doc.pdf_url.startsWith('/')) {
      const filename = path.basename(doc.pdf_url);
      // Asumimos la estructura estándar: root/storage/pdfs/
      const localPath = path.join(process.cwd(), 'storage', 'pdfs', filename);
      
      if (fs.existsSync(localPath)) {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${req.params.filename}"`);
        return res.sendFile(localPath);
      }
    }

    // Estrategia 2: Streaming vía HTTP (Para Cloudinary o fallback local)
    let urlToFetch = doc.pdf_url;

    // Si es una ruta relativa (local), construimos la URL completa y pasamos el token
    if (urlToFetch.startsWith('/')) {
      const port = process.env.PORT || 3000;
      urlToFetch = `http://127.0.0.1:${port}${urlToFetch}`;

      // Extraer token para pasarlo a la petición interna
      let token = '';
      if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
        token = req.headers.authorization.split(' ')[1];
      } else if (req.query.token) {
        token = req.query.token as string;
      }

      if (token) {
        const separator = urlToFetch.includes('?') ? '&' : '?';
        urlToFetch = `${urlToFetch}${separator}token=${token}`;
      }
    }

    // Hacemos streaming del archivo desde su URL de almacenamiento
    const response = await axios({
      method: 'GET',
      url: urlToFetch,
      responseType: 'stream',
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.filename}"`);

    (response.data as any).pipe(res);
  } catch (err: any) {
    console.error('Download error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// Regenerate PDF for a specific invoice
router.post('/regenerate/:facturaId', async (req, res) => {
  try {
    const factura = await Invoice.findById(req.params.facturaId);
    if (!factura) {
      return res.status(404).json({ message: 'Factura no encontrada' });
    }

    if (!factura.datos_originales) {
      return res.status(400).json({ message: 'La factura no tiene datos originales para regenerar el PDF' });
    }

    const datosFactura = JSON.parse(factura.datos_originales);

    // Recuperar entidades relacionadas
    const empresa = await InvoiceService.buscarIssuingCompany(datosFactura.infoTributaria.ruc);
    if (!empresa) {
      return res.status(404).json({ message: 'Empresa emisora no encontrada' });
    }

    const cliente = await InvoiceService.buscarClient(datosFactura.infoFactura.identificacionComprador);
    if (!cliente) {
      return res.status(404).json({ message: 'Cliente no encontrado' });
    }

    const productos = await InvoiceService.buscarProducts(datosFactura.detalles);

    // Regenerar PDF
    await InvoiceService.generarPDFFactura(factura, empresa, cliente, productos, datosFactura);

    // Obtener el documento actualizado
    const pdfDoc = await InvoicePDF.findOne({ factura_id: factura._id });

    res.json({
      message: 'PDF regenerado exitosamente',
      data: pdfDoc,
    });
  } catch (err: any) {
    console.error('Error regenerating PDF:', err);
    res.status(500).json({ message: 'Server error: ' + err.message });
  }
});

// Send PDF via email
router.post('/send-email/:claveAcceso', async (req, res) => {
  try {
    const { email_destinatario } = req.body;

    if (!email_destinatario) {
      return res.status(400).json({ message: 'Email destinatario is required' });
    }

    const doc = await InvoicePDF.findOne({ claveAcceso: req.params.claveAcceso });
    if (!doc) return res.status(404).json({ message: 'PDF not found' });

    // Update email fields for future implementation
    doc.email_estado = 'PENDIENTE';
    doc.email_destinatario = email_destinatario;
    doc.email_intentos = 0;
    doc.email_ultimo_error = undefined;
    // doc.email_enviado_por = req.user?.id; // When auth is implemented

    await doc.save();

    // TODO: Implement actual email sending logic here
    res.json({
      message: 'Email sending request queued',
      claveAcceso: req.params.claveAcceso,
      destinatario: email_destinatario,
      estado: 'PENDIENTE',
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get email status for a PDF
router.get('/email-status/:claveAcceso', async (req, res) => {
  try {
    const doc = await InvoicePDF.findOne({ claveAcceso: req.params.claveAcceso });
    if (!doc) return res.status(404).json({ message: 'PDF not found' });

    res.json({
      claveAcceso: req.params.claveAcceso,
      email_estado: doc.email_estado,
      email_destinatario: doc.email_destinatario,
      email_fecha_envio: doc.email_fecha_envio,
      email_intentos: doc.email_intentos,
      email_ultimo_error: doc.email_ultimo_error,
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Retry email sending
router.post('/retry-email/:claveAcceso', async (req, res) => {
  try {
    const doc = await InvoicePDF.findOne({ claveAcceso: req.params.claveAcceso });
    if (!doc) return res.status(404).json({ message: 'PDF not found' });

    if (doc.email_estado === 'ENVIADO') {
      return res.status(400).json({ message: 'Email already sent successfully' });
    }

    // Reset for retry
    doc.email_estado = 'PENDIENTE';
    doc.email_ultimo_error = undefined;

    await doc.save();

    // TODO: Implement actual email retry logic here
    res.json({
      message: 'Email retry requested',
      claveAcceso: req.params.claveAcceso,
      estado: 'PENDIENTE',
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
