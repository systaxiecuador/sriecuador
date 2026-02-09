import axios from 'axios';
import { Buffer } from 'buffer'; // For base64 conversion
import { DOMParser } from '@xmldom/xmldom';

// Interface for SRI response
export interface RespuestaSRI {
  estado: string; // EX: RECIBIDA, DEVUELTA
  comprobantes?: {
    // May not exist if the state is DEVUELTA directly for a general error
    comprobante?: {
      claveAcceso: string;
      mensajes?: {
        mensaje:
          | Array<{
              identificador: string;
              mensaje: string;
              informacionAdicional?: string;
              tipo: string;
            }>
          | {
              identificador: string;
              mensaje: string;
              informacionAdicional?: string;
              tipo: string;
            };
      };
    }[];
  };
  // For general errors at the request level, not specific to a receipt
  mensajes?: {
    mensaje:
      | Array<{
          identificador: string;
          mensaje: string;
          informacionAdicional?: string;
          tipo: string;
        }>
      | {
          identificador: string;
          mensaje: string;
          informacionAdicional?: string;
          tipo: string;
        };
  };
}

// Interface for SRI authorization response
export interface AutorizaSRI {
  estado: string;
  numeroAutorizacion?: string;
  fechaAutorizacion?: Date;
  ambiente?: string;
  comprobante?: string;
  mensajes?: {
    mensaje:
      | Array<{
          identificador: string;
          mensaje: string;
          informacionAdicional?: string;
          tipo: string;
        }>
      | {
          identificador: string;
          mensaje: string;
          informacionAdicional?: string;
          tipo: string;
        };
  };
}
// WSDL URLs for SRI - now configurable via environment variables
const WSDL_PRUEBAS_RECEPCION =
  process.env.SRI_RECEPCION_URL_PRUEBAS ||
  'https://celcer.sri.gob.ec/comprobantes-electronicos-ws/RecepcionComprobantesOffline?wsdl';

const WSDL_PRODUCCION_RECEPCION =
  process.env.SRI_RECEPCION_URL_PRODUCCION ||
  'https://cel.sri.gob.ec/comprobantes-electronicos-ws/RecepcionComprobantesOffline?wsdl';

const WSDL_PRUEBAS_AUTORIZACION =
  process.env.SRI_AUTORIZACION_URL_PRUEBAS ||
  'https://celcer.sri.gob.ec/comprobantes-electronicos-ws/AutorizacionComprobantesOffline?wsdl';

const WSDL_PRODUCCION_AUTORIZACION =
  process.env.SRI_AUTORIZACION_URL_PRODUCCION ||
  'https://cel.sri.gob.ec/comprobantes-electronicos-ws/AutorizacionComprobantesOffline?wsdl';

const WSDL_PRUEBAS_CONSULTA =
  process.env.SRI_CONSULTA_URL_PRUEBAS ||
  'https://celcer.sri.gob.ec/comprobantes-electronicos-ws/ConsultaComprobante?wsdl';

const WSDL_PRODUCCION_CONSULTA =
  process.env.SRI_CONSULTA_URL_PRODUCCION ||
  'https://cel.sri.gob.ec/comprobantes-electronicos-ws/ConsultaComprobante?wsdl';

/**
 * Get the appropriate WSDL URL based on environment
 */

//URL PARA RECEPCION
function getWsdlUrl(): string {
  const environment = process.env.SRI_ENVIRONMENT || '1';
  return environment === '2' ? WSDL_PRODUCCION_RECEPCION : WSDL_PRUEBAS_RECEPCION;
}

//URL PARA AUTORIZACION
function autWsdlUrl(): string {
  const environment = process.env.SRI_ENVIRONMENT || '1';
  return environment === '2' ? WSDL_PRODUCCION_AUTORIZACION : WSDL_PRUEBAS_AUTORIZACION;
}

//URL PARA CONSULTA
function conWsdlUrl(): string {
  const environment = process.env.SRI_ENVIRONMENT || '1';
  return environment === '2' ? WSDL_PRODUCCION_CONSULTA : WSDL_PRUEBAS_CONSULTA;
}
/**
 * Parse XML response from SRI to RespuestaSRI interface
 */
function parseXmlResponse(xmlString: string): RespuestaSRI {
  console.log('Parseando respuesta XML del SRI...');
  try {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlString, 'text/xml');

    // Check for SOAP fault first
    const faultElements = xmlDoc.getElementsByTagName('soap:Fault');
    if (faultElements.length > 0) {
      const faultString =
        faultElements[0].getElementsByTagName('faultstring')[0]?.textContent || 'Error SOAP desconocido';
      return {
        estado: 'ERROR_SOAP',
        mensajes: {
          mensaje: {
            identificador: '001',
            mensaje: `Error SOAP: ${faultString}`,
            tipo: 'ERROR',
          },
        },
      };
    }

    // Look for the response in different possible locations
    let estadoElement = xmlDoc.getElementsByTagName('estado')[0];

    // If not found, try with namespace prefixes
    if (!estadoElement) {
      const responseElements = xmlDoc.getElementsByTagName('RespuestaRecepcionComprobante');
      if (responseElements.length > 0) {
        estadoElement = responseElements[0].getElementsByTagName('estado')[0];
      }
    }

    const estado = estadoElement ? estadoElement.textContent || 'DESCONOCIDO' : 'DESCONOCIDO';
    const respuesta: RespuestaSRI = { estado };

    // Extract mensajes if they exist
    const mensajesElements = xmlDoc.getElementsByTagName('mensaje');
    if (mensajesElements.length > 0) {
      const mensajes = [];
      for (let i = 0; i < mensajesElements.length; i++) {
        const mensajeElement = mensajesElements[i];
        const identificador = mensajeElement.getElementsByTagName('identificador')[0]?.textContent || '';
        const mensaje = mensajeElement.getElementsByTagName('mensaje')[0]?.textContent || '';
        const tipo = mensajeElement.getElementsByTagName('tipo')[0]?.textContent || 'INFO';
        const informacionAdicional = mensajeElement.getElementsByTagName('informacionAdicional')[0]?.textContent;

        mensajes.push({
          identificador,
          mensaje,
          tipo,
          ...(informacionAdicional && { informacionAdicional }),
        });
      }

      if (mensajes.length === 1) {
        respuesta.mensajes = { mensaje: mensajes[0] };
      } else if (mensajes.length > 1) {
        respuesta.mensajes = { mensaje: mensajes };
      }
    }

    // Extract comprobantes if they exist
    const comprobantesElements = xmlDoc.getElementsByTagName('comprobante');
    if (comprobantesElements.length > 0) {
      const comprobantes = [];
      for (let i = 0; i < comprobantesElements.length; i++) {
        const comprobanteElement = comprobantesElements[i];
        const claveAcceso = comprobanteElement.getElementsByTagName('claveAcceso')[0]?.textContent || '';

        comprobantes.push({ claveAcceso });
      }
      respuesta.comprobantes = { comprobante: comprobantes };
    }

    return respuesta;
  } catch (error) {
    return {
      estado: 'ERROR_PARSING',
      mensajes: {
        mensaje: {
          identificador: '001',
          mensaje: 'Error al procesar respuesta del SRI',
          tipo: 'ERROR',
        },
      },
    };
  }
}

/**
 * Parse XML response from SRI Authorization to AutorizaSRI interface
 */
function parseAuthorizationResponse(xmlString: string): AutorizaSRI {
  try {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlString, 'text/xml');

    // Check for SOAP fault first
    const faultElements = xmlDoc.getElementsByTagName('soap:Fault');
    if (faultElements.length > 0) {
      const faultString =
        faultElements[0].getElementsByTagName('faultstring')[0]?.textContent || 'Error SOAP desconocido';
      return {
        estado: 'ERROR_SOAP',
        mensajes: {
          mensaje: {
            identificador: '001',
            mensaje: `Error SOAP: ${faultString}`,
            tipo: 'ERROR',
          },
        },
      };
    }

    const autorizaciones = xmlDoc.getElementsByTagName('autorizacion');
    if (autorizaciones.length > 0) {
      // SRI returns a list, but usually we query by access key so we get one relevant authorization.
      const autorizacion = autorizaciones[0];
      
      const estado = autorizacion.getElementsByTagName('estado')[0]?.textContent || 'DESCONOCIDO';
      const numeroAutorizacion = autorizacion.getElementsByTagName('numeroAutorizacion')[0]?.textContent || undefined;
      const fechaStr = autorizacion.getElementsByTagName('fechaAutorizacion')[0]?.textContent;
      const fechaAutorizacion = fechaStr ? new Date(fechaStr) : undefined;
      const ambiente = autorizacion.getElementsByTagName('ambiente')[0]?.textContent || undefined;
      const comprobante = autorizacion.getElementsByTagName('comprobante')[0]?.textContent || undefined;
      const respuesta: AutorizaSRI = { estado };

      let mensajes = undefined;
      const mensajesElements = autorizacion.getElementsByTagName('mensaje');
      if (mensajesElements.length > 0) {
        const msgs = [];
        for (let i = 0; i < mensajesElements.length; i++) {
          const mensajeElement = mensajesElements[i];
          const identificador = mensajeElement.getElementsByTagName('identificador')[0]?.textContent || '';
          const mensaje = mensajeElement.getElementsByTagName('mensaje')[0]?.textContent || '';
          const tipo = mensajeElement.getElementsByTagName('tipo')[0]?.textContent || 'INFO';
          const informacionAdicional = mensajeElement.getElementsByTagName('informacionAdicional')[0]?.textContent;

          msgs.push({
            identificador,
            mensaje,
            tipo,
            ...(informacionAdicional && { informacionAdicional }),
          });
        }
        if (msgs.length === 1) {
          mensajes = { mensaje: msgs[0] };
        } else if (msgs.length > 1) {
          mensajes = { mensaje: msgs };
        }
      }

      return { estado, numeroAutorizacion, fechaAutorizacion, ambiente, comprobante, mensajes };
    }

    return { estado: 'NO_ENCONTRADO' };
  } catch (error) {
    return {
      estado: 'ERROR_PARSING',
      mensajes: {
        mensaje: { identificador: '001', mensaje: 'Error al procesar respuesta de autorización', tipo: 'ERROR' },
      },
    };
  }
}

/**
 * Sends a signed XML receipt to SRI.
 * @param xmlFirmado String of the signed XML.
 * @returns Promise<RespuestaSRI> The parsed response from SRI.
 */
export async function enviarComprobanteSRI(xmlFirmado: string): Promise<RespuestaSRI> {
  console.log('Enviando comprobante al SRI...');
  try {
    const xmlBase64 = Buffer.from(xmlFirmado).toString('base64');
    const soapRequestBody =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ec="http://ec.gob.sri.ws.recepcion">' +
      '<soap:Header/>' +
      '<soap:Body>' +
      '<ec:validarComprobante>' +
      '<xml>' +
      xmlBase64 +
      '</xml>' +
      '</ec:validarComprobante>' +
      '</soap:Body>' +
      '</soap:Envelope>';

    const possibleActions = [
      '""', // 1. Probar sin acción, que es como funciona el ejemplo de PHP.
      '"http://ec.gob.sri.ws.recepcion/validarComprobante"', // 2. Acción completa.
      '"http://ec.gob.sri.ws.recepcion"', // 3. Solo el namespace.
      '"validarComprobante"', // 4. Solo el nombre del método.
    ];

    for (let i = 0; i < possibleActions.length; i++) {
      const soapAction = possibleActions[i];
      const intento = i + 1;
      try {
        const headers: any = {
          'Content-Type': 'text/xml; charset=utf-8',
          'Accept': 'text/xml', // Añadido para mayor compatibilidad, como en el ejemplo PHP.
        };

        if (soapAction && soapAction !== '""') {
          headers['SOAPAction'] = soapAction;
        }

        console.log(`🔄 Intento ${intento}/${possibleActions.length} enviando a SRI (Action: ${soapAction || 'Ninguna'})...`);
        const response = await axios.post(getWsdlUrl(), soapRequestBody, {
          headers,
          timeout: 30000,
        });

        if (typeof response.data === 'string') {
          const result = parseXmlResponse(response.data);
          if (result.estado !== 'ERROR_SOAP') { // Si la respuesta no es un error SOAP, es una respuesta válida del SRI.
            return result;
          }
        }
      } catch (error: any) {
        console.warn(`⚠️ Falló intento ${intento} con SRI: ${error.message}.`);
        if (i < possibleActions.length - 1) {
          console.log('⏳ Esperando 3 segundos antes del siguiente reintento...');
          await new Promise((resolve) => setTimeout(resolve, 3000));
        }
        continue;
      }
    }

    return {
      estado: 'ERROR_COMUNICACION',
      mensajes: {
        mensaje: {
          identificador: '000',
          mensaje: 'No se pudo establecer comunicación con el SRI o el SOAPAction no es correcto tras varios intentos.',
          tipo: 'ERROR',
        },
      },
    };
  } catch (error: any) {
    return {
      estado: 'ERROR_COMUNICACION',
      mensajes: {
        mensaje: {
          identificador: '000',
          mensaje: `Error de comunicación con SRI: ${error.message}`,
          tipo: 'ERROR',
        },
      },
    };
  }
}


/**
 * Consultar estado de comprobante to SRI.
 * @param claveAcceso String factura
 * @returns Promise<AutorizaSRI> The parsed response from SRI.
 */
export async function autorizarComprobanteSRI(claveAcceso: string): Promise<AutorizaSRI> {
  try {
    const soapRequestBody =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ec="http://ec.gob.sri.ws.autorizacion">' +
      '<soap:Header/>' +
      '<soap:Body>' +
      '<ec:autorizacionComprobante>' +
      '<claveAccesoComprobante>' +
      claveAcceso +
      '</claveAccesoComprobante>' +
      '</ec:autorizacionComprobante>' +
      '</soap:Body>' +
      '</soap:Envelope>';
    const possibleActions = ['"http://ec.gob.sri.ws.autorizacion/autorizacionComprobante"', '"autorizacionComprobante"', '""'];
    for (const soapAction of possibleActions) {
      try {
        const headers: any = {
          'Content-Type': 'text/xml; charset=utf-8',
        };

        if (soapAction && soapAction !== '""') {
          headers['SOAPAction'] = soapAction;
        }
        const response = await axios.post(autWsdlUrl(), soapRequestBody, {
          headers,
          timeout: 30000,
        });

        if (typeof response.data === 'string') {
          const result = parseAuthorizationResponse(response.data);
          if (result.estado !== 'ERROR_SOAP') {
            return result;
          }
        }
      } catch (error: any) {
        continue;
      }
    }

    return {
      estado: 'ERROR_COMUNICACION',
      mensajes: {
        mensaje: {
          identificador: '000',
          mensaje: 'No se pudo determinar el SOAPAction correcto para autorizacion del SRI',
          tipo: 'ERROR',
        },
      },
    };
  } catch (error: any) {
    return {
      estado: 'ERROR_COMUNICACION',
      mensajes: {
        mensaje: {
          identificador: '000',
          mensaje: `Error de comunicación con SRI: ${error.message}`,
          tipo: 'ERROR',
        },
      },
    };
  }
}
