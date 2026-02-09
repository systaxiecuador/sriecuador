import fs from 'fs';
import * as crypto from 'crypto';
import { DOMParser } from '@xmldom/xmldom';
import { SignedXml } from 'xml-crypto';
import forge from 'node-forge';
import {
  signInvoiceXml,
  // Otras funciones disponibles:
  // signPurchaseLiquidationXml,
  // signDebitNoteXml,
  // signCreditNoteXml,
  // signDeliveryGuideXml,
  // signWithholdingCertificateXml,
  } from 'ec-sri-invoice-signer';
  
interface KeyInfoProvider {
  getKeyInfo(): string;
}

/**
 * Firma un documento XML usando un archivo P12 directamente
 * @param xmlString String del XML a firmar
 * @param p12Path Ruta al archivo .p12
 * @param password Contraseña del certificado P12
 * @returns String del XML firmado
 */
export async function firmarXML(xmlString: string, p12Path: string, password: string): Promise<string> {
  try {
    // 1. Leer el archivo P12 directamente (como binario)
    const p12Buffer = fs.readFileSync(p12Path);
    const p12Asn1 = forge.asn1.fromDer(p12Buffer.toString('binary'));
    
    // 2. Decodificar el P12 con la contraseña
    const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password);

    // 3. Extraer Clave Privada y Certificado
    const certBags = p12.getBags({ bagType: forge.pki.oids.certBag });
    const certBag = certBags[forge.pki.oids.certBag]?.[0];
    
    let keyBag = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag]?.[0];
    if (!keyBag) {
      keyBag = p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag]?.[0];
    }

    if (!certBag || !keyBag) {
      throw new Error('No se pudo extraer el certificado o la clave privada del archivo P12');
    }

    const certificate = certBag.cert;
    const privateKey = keyBag.key;
    
    if (!certificate || !privateKey) {
      throw new Error('Datos de certificado o clave privada inválidos en el P12');
    }

    // Convertir a PEM en memoria para xml-crypto (necesita strings PEM)
    const certPem = forge.pki.certificateToPem(certificate);
    const privateKeyPem = forge.pki.privateKeyToPem(privateKey);

    // --- INICIO XAdES: Obtener datos del certificado ---
    const certAsn1 = forge.pki.certificateToAsn1(certificate);
    const certDer = forge.asn1.toDer(certAsn1).getBytes();
    const certHash = crypto.createHash('sha1').update(Buffer.from(certDer, 'binary')).digest('base64');
    const serialNumber = certificate.serialNumber;
    const issuerName = certificate.issuer.attributes
      .map((attr) => `${attr.shortName}=${attr.value}`)
      .join(',');

    // --- XAdES: Generar IDs aleatorios ---
    const signatureId = `Signature-${Math.floor(Math.random() * 1000000)}`;
    const signedPropertiesId = `SignedProperties-${Math.floor(Math.random() * 1000000)}`;
    const objectId = `Object-${Math.floor(Math.random() * 1000000)}`;

    // --- XAdES: Construir el objeto QualifyingProperties ---
    // Nota: Se eliminó SignedDataObjectProperties para evitar problemas de referencia, 
    // ya que es opcional en XAdES-BES y simplifica la validación.
    const xadesXml = `
<ds:Object Id="${objectId}" xmlns:ds="http://www.w3.org/2000/09/xmldsig#">
    <etsi:QualifyingProperties Target="#${signatureId}" xmlns:etsi="http://uri.etsi.org/01903/v1.3.2#">
        <etsi:SignedProperties Id="${signedPropertiesId}">
            <etsi:SignedSignatureProperties>
                <etsi:SigningTime>${new Date().toISOString()}</etsi:SigningTime>
                <etsi:SigningCertificate>
                    <etsi:Cert>
                        <etsi:CertDigest>
                            <ds:DigestMethod Algorithm="http://www.w3.org/2000/09/xmldsig#sha1"/>
                            <ds:DigestValue>${certHash}</ds:DigestValue>
                        </etsi:CertDigest>
                        <etsi:IssuerSerial>
                            <ds:X509IssuerName>${issuerName}</ds:X509IssuerName>
                            <ds:X509SerialNumber>${serialNumber}</ds:X509SerialNumber>
                        </etsi:IssuerSerial>
                    </etsi:Cert>
                </etsi:SigningCertificate>
            </etsi:SignedSignatureProperties>
        </etsi:SignedProperties>
    </etsi:QualifyingProperties>
</ds:Object>`.replace(/\n/g, '').replace(/>\s+</g, '><').trim();

    const sig = new SignedXml({
      privateKey: privateKeyPem,
      signatureAlgorithm: 'http://www.w3.org/2000/09/xmldsig#rsa-sha1',
      canonicalizationAlgorithm: 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315',
    }) as any;

    // 1. Referencia a la Factura (el documento XML)
    sig.addReference({
      xpath: "//*[local-name(.)='factura']",
      transforms: ['http://www.w3.org/2000/09/xmldsig#enveloped-signature'],
      digestAlgorithm: 'http://www.w3.org/2000/09/xmldsig#sha1',
      uri: '#comprobante' // Importante: debe coincidir con el ID en el XML de la factura
    });

    // 2. Referencia a las Propiedades Firmadas (XAdES)
    sig.addReference({
      xpath: `//*[@Id='${signedPropertiesId}']`,
      digestAlgorithm: 'http://www.w3.org/2000/09/xmldsig#sha1',
      uri: `#${signedPropertiesId}`,
      transforms: ['http://www.w3.org/TR/2001/REC-xml-c14n-20010315']
    });

    sig.keyInfoProvider = {
      getKeyInfo(): string {
        return `<X509Data><X509Certificate>${certPem
          .replace('-----BEGIN CERTIFICATE-----', '')
          .replace('-----END CERTIFICATE-----', '')
          .replace(/\r?\n|\r/g, '')}</X509Certificate></X509Data>`;
      },
    } as KeyInfoProvider;

    // --- PROCESO DE FIRMA ---
    // 1. Parsear el XML original
    const doc = new DOMParser().parseFromString(xmlString, 'text/xml');
    
    // 2. Inyectar temporalmente el objeto XAdES en el documento para poder firmarlo
    const objectNode = new DOMParser().parseFromString(xadesXml, 'text/xml').documentElement;
    doc.documentElement.appendChild(objectNode);

    // 3. Calcular la firma
    sig.computeSignature(doc.toString());
    
    // 4. Obtener el XML firmado (tendrá la firma y el objeto XAdES al final)
    const signedXml = sig.getSignedXml();

    // 5. CORRECCIÓN FINAL: Mover el objeto XAdES dentro del elemento Signature (requisito XAdES)
    const signedDoc = new DOMParser().parseFromString(signedXml, 'text/xml');
    const signatureNode = signedDoc.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Signature')[0];
    
    // Buscar el nodo Object por su ID (manualmente ya que getElementById puede fallar sin DTD)
    let objectNodeInSigned: any = null;
    const allObjects = signedDoc.getElementsByTagName('ds:Object');
    for(let i=0; i<allObjects.length; i++) {
      if(allObjects[i].getAttribute('Id') === objectId) {
        objectNodeInSigned = allObjects[i];
        break;
      }
    }

    if (signatureNode && objectNodeInSigned) {
      // Asignar ID a la firma (requisito SRI)
      signatureNode.setAttribute('Id', signatureId);
      // Mover el objeto dentro de la firma
      objectNodeInSigned.parentNode?.removeChild(objectNodeInSigned);
      signatureNode.appendChild(objectNodeInSigned);
    }

    return signedDoc.toString();
  } catch (error: any) {
    console.error('Error signing XML:', error.message);
    throw new Error(`Error al firmar XML: ${error.message}`);
  }
}

/**
 * Guarda un XML firmado en un archivo
 */
export function guardarXMLFirmado(xmlString: string, outputPath: string): void {
  fs.writeFileSync(outputPath, xmlString, { encoding: 'utf8' });
}
