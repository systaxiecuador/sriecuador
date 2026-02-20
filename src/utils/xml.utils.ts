import { create } from 'xmlbuilder2';
import { IIssuingCompany } from '../models/IssuingCompany';
import { IClient } from '../models/Client';
import { IProduct } from '../models/Product';
import { IIvaRate } from '../models/IvaRate';
import { InvoiceRequest } from '../interfaces/invoice.interface';

/**
 * Genera un documento XML para una factura electrónica según el formato del SRI de Ecuador
 * @param factura Datos de la factura
 * @param empresa Empresa emisora
 * @param cliente Cliente
 * @param productos Lista de productos
 * @param ivaRates Lista de tarifas de IVA
 * @param claveAcceso Clave de acceso generada
 * @param secuencial Número secuencial de la factura
 * @returns XML de la factura como string
 */
export function generarXMLFactura(
  factura: InvoiceRequest,
  empresa: IIssuingCompany,
  cliente: IClient,
  productos: IProduct[],
  ivaRates: IIvaRate[],
  claveAcceso: string,
  secuencial: string,
): string {
  const doc = create({ version: '1.0', encoding: 'UTF-8' })
    .ele('factura', {
      id: 'comprobante',
      version: '1.0.0',
    })
    .ele('infoTributaria')
    .ele('ambiente')
    .txt(String(empresa.tipo_ambiente))
    .up()
    .ele('tipoEmision')
    .txt(String(empresa.tipo_emision))
    .up()
    .ele('razonSocial')
    .txt(empresa.razon_social)
    .up()
    .ele('nombreComercial')
    .txt(empresa.nombre_comercial)
    .up()
    .ele('ruc')
    .txt(empresa.ruc)
    .up()
    .ele('claveAcceso')
    .txt(claveAcceso)
    .up()
    .ele('codDoc')
    .txt('01')
    .up() // factura
    .ele('estab')
    .txt(empresa.codigo_establecimiento)
    .up()
    .ele('ptoEmi')
    .txt(empresa.punto_emision)
    .up()
    .ele('secuencial')
    .txt(secuencial)
    .up()
    .ele('dirMatriz')
    .txt(empresa.direccion_matriz || empresa.direccion || 'Dirección no especificada')
    .up()
    .up()
    .ele('infoFactura')
    .ele('fechaEmision')
    .txt(factura.infoFactura.fechaEmision)
    .up()
    .ele('dirEstablecimiento')
    .txt(empresa.direccion_establecimiento || empresa.direccion || 'Dirección no especificada')
    .up()
    .ele('obligadoContabilidad')
    .txt(empresa.obligado_contabilidad ? 'SI' : 'NO')
    .up()
    .ele('tipoIdentificacionComprador')
    .txt(factura.infoFactura.tipoIdentificacionComprador)
    .up()
    .ele('razonSocialComprador')
    .txt(cliente.razon_social)
    .up()
    .ele('identificacionComprador')
    .txt(cliente.identificacion)
    .up()
    .ele('totalSinImpuestos')
    .txt(factura.infoFactura.totalSinImpuestos)
    .up()
    .ele('totalDescuento')
    .txt('0.00')
    .up()
    .ele('totalConImpuestos')
    .ele('totalImpuesto')
    .ele('codigo')
    .txt('2')
    .up()
    .ele('codigoPorcentaje')
    .txt('4')
    .up()
    .ele('baseImponible')
    .txt(factura.infoFactura.totalSinImpuestos)
    .up()
    .ele('valor')
    .txt(factura.detalles.reduce((acc, item) => acc + parseFloat(item.detalle.impuestos[0].impuesto.valor), 0).toFixed(2))
    .up()
    .up()
    .up()
    .ele('propina')
    .txt('0.00')
    .up()
    .ele('importeTotal')
    .txt(factura.infoFactura.importeTotal)
    .up()
    .ele('moneda')
    .txt('DOLAR')
    .up()
    .up()
    .ele('detalles');
  // Add product details
  for (let i = 0; i < factura.detalles.length; i++) {
    const item = factura.detalles[i];
    const d = item.detalle;
    const producto = productos[i];    
    const tarifaIva = ivaRates.find(rate => rate.codigo.toString() === producto.tarifa_iva_id.toString());
    const codigoPorcentaje = tarifaIva ? tarifaIva.codigo : '4'; // Default a 15% (código 4) si no se encuentra
    const tarifa = tarifaIva ? tarifaIva.porcentaje.toFixed(2) : '15.00';
    doc
      .ele('detalle')
      .ele('codigoPrincipal')
      .txt(d.codigoPrincipal)
      .up()
      .ele('descripcion')
      .txt(d.descripcion || 'NO TIENE DESCRIPCION')
      .up()
      .ele('cantidad')
      .txt(d.cantidad)
      .up()
      .ele('precioUnitario')
      .txt(d.precioUnitario)
      .up()
      .ele('descuento')
      .txt('0.00')
      .up()
      .ele('precioTotalSinImpuesto')
      .txt(d.precioTotalSinImpuesto)
      .up()
      .ele('impuestos')
      .ele('impuesto')
      .ele('codigo')
      .txt('2')
      .up()
      .ele('codigoPorcentaje')
      .txt(codigoPorcentaje)
      .up()
      .ele('tarifa')
      .txt(tarifa)
      .up()
      .ele('baseImponible')
      .txt(d.precioTotalSinImpuesto)
      .up()
      .ele('valor')
      .txt(d.impuestos[0].impuesto.valor)
      .up()
      .up()
      .up()
      .up();
  }

  doc
    .up() // salir de <detalles>
    .ele('infoAdicional')
    .ele('campoAdicional', { nombre: 'Email' })
    .txt(cliente.email || 'sinfactura@cliente.com')
    .up()
    .ele('campoAdicional', { nombre: 'Teléfono' })
    .txt(cliente.telefono || '0000000000')
    .up();

  return doc.end({ prettyPrint: true });
}
