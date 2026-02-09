import fs from 'fs';
//import * as crypto from 'crypto';
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { SignedXml } from 'xml-crypto';
import forge from 'node-forge';
import { Crypto } from '@peculiar/webcrypto';
import * as xadesjs from 'xadesjs';
import { Application as XmlDSigApplication } from 'xmldsigjs';
import * as XmlCore from 'xml-core';

const webCrypto = new Crypto();
XmlDSigApplication.setEngine('NodeJS', webCrypto);
xadesjs.Application.setEngine('NodeJS', webCrypto);
XmlCore.setNodeDependencies({
    DOMParser,
    XMLSerializer,
});

interface KeyInfoProvider {
  getKeyInfo(key?: any, prefix?: string): string;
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
        // 1. LEER Y PARSEAR EL XML ORIGINAL (Como DOM, no como String)
        const doc = new DOMParser().parseFromString(xmlString, 'text/xml');

        // FIX SRI: Asegurar que el nodo raíz tenga un ID para referenciarlo explícitamente
        const root = doc.documentElement;
        let rootId = root.getAttribute("id");
        if (!rootId) {
            rootId = "comprobante";
            root.setAttribute("id", rootId);
        }

        // 2. EXTRAER CLAVES DEL P12 (Usando tu lógica correcta de forge)
        const p12Buffer = fs.readFileSync(p12Path);
        const p12Asn1 = forge.asn1.fromDer(p12Buffer.toString('binary'));
        const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password);

        // Obtener certificado y clave
        const bags = p12.getBags({ bagType: forge.pki.oids.certBag });
        const certBag = bags[forge.pki.oids.certBag]?.[0];
        let keyBag = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag]?.[0];
        if (!keyBag) keyBag = p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag]?.[0];

        if (!certBag || !keyBag || !keyBag.key || !certBag.cert) throw new Error("Error leyendo P12: Clave privada o certificado no encontrados");

        // Convertir Clave Privada a formato WebCrypto (Esto es lo que le falta a xml-crypto)
        // Aseguramos formato PKCS#8 para WebCrypto (node-forge por defecto da PKCS#1 para RSA)
        const rsaPrivateKey = forge.pki.privateKeyToAsn1(keyBag.key);
        const privateKeyInfo = forge.pki.wrapRsaPrivateKey(rsaPrivateKey);
        const keyPem = forge.pki.privateKeyInfoToPem(privateKeyInfo);

        const certPem = forge.pki.certificateToPem(certBag.cert);
        
        // Importar clave para xadesjs
        const importKey = await importPrivateKey(keyPem); 

        // 3. PREPARAR LA FIRMA XADES-BES (Equivalente a DataToSign de Java)
        const signedXml = new xadesjs.SignedXml();

        const x509 = certPem.replace(/-----BEGIN CERTIFICATE-----/g, '').replace(/-----END CERTIFICATE-----/g, '').replace(/\s/g, '');

        // 4. FIRMAR
        // Esto hace lo que tu código Java hace: enveloping=true, SHA1, canonicalización
        const signature = await signedXml.Sign(
            { name: "RSASSA-PKCS1-v1_5", hash: { name: "SHA-1" } } as any, // Algoritmo
            importKey, 
            doc, // Documento a firmar
            {
                keyValue: importKey,
                references: [
                    {
                        hash: 'SHA-1',
                        transforms: ['enveloped', 'c14n'], // Transformaciones estándar SRI
                        uri: `#${rootId}` // URI explícita al ID del nodo raíz (Requerido por SRI)
                    }
                ],
                signingCertificate: x509, // Genera el bloque <etsi:SigningCertificate> automáticamente
                x509: [x509] // Genera el <ds:KeyInfo> automáticamente
            }
        );

        // 5. INCRUSTAR LA FIRMA EN EL NODO CORRECTO
        // En Java: datosAFirmar.setParentSignNode("comprobante");
        // Aquí buscamos el nodo raíz y adjuntamos la firma
        const signatureNode = signature.GetXml();
        if (signatureNode) doc.documentElement.appendChild(signatureNode as any);

        // 6. SERIALIZAR Y GUARDAR
        const oSerializer = new XMLSerializer();
        let sXML = oSerializer.serializeToString(doc);
        
        // FIX SRI: Asegurar declaración XML correcta
        if (!sXML.startsWith('<?xml')) {
            sXML = '<?xml version="1.0" encoding="UTF-8"?>\n' + sXML;
        }
        
        //fs.writeFileSync(pathOut, sXML, { encoding: "utf8" });
        console.log("XML firmado correctamente:\n", sXML);
        return sXML;

    } catch (e) {
        console.error("Error firmando:", e);
        throw e;
    }
}

// Helper para convertir PEM a CryptoKey compatible
async function importPrivateKey(pem: string): Promise<CryptoKey> {
    // Limpiar encabezados (acepta tanto RSA PRIVATE KEY como PRIVATE KEY) y saltos de línea
    const pemContents = pem.replace(/-----BEGIN.*?KEY-----/g, '')
                           .replace(/-----END.*?KEY-----/g, '')
                           .replace(/\s/g, '');
    
    const binaryDer = new Uint8Array(Buffer.from(pemContents, 'base64'));

    return await webCrypto.subtle.importKey(
        "pkcs8",
        binaryDer,
        { name: "RSASSA-PKCS1-v1_5", hash: { name: "SHA-1" } },
        true,
        ["sign"]
    );
}

/**
 * Valida estructuralmente si un XML tiene el nodo de firma
 * @param xmlString String del XML a validar
 * @returns Objeto con estado de validez y mensaje
 */
export async function validarXMLFirmado(xmlString: string): Promise<{ valido: boolean; mensaje?: string }> {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlString, 'text/xml');

    // 1. Verificar si el XML es válido (no tiene errores de parsing)
    const parserErrors = doc.getElementsByTagName('parsererror');
    if (parserErrors.length > 0) {
      return { valido: false, mensaje: 'El XML está mal formado o corrupto' };
    }

    // 2. Buscar el nodo de firma (Signature) en el namespace de XMLDSig
    const signatures = doc.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Signature');
    
    if (signatures.length === 0) {
      return { valido: false, mensaje: 'El XML no contiene una firma digital (nodo Signature faltante)' };
    }

    const signatureNode = signatures[0];

    // 3. Extraer el certificado para verificar la firma
    const certificates = doc.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'X509Certificate');
    if (certificates.length === 0) {
      return { valido: false, mensaje: 'No se encontró el certificado X509 en el XML' };
    }
    
    const certificateContent = certificates[0].textContent || '';
    const certPem = `-----BEGIN CERTIFICATE-----\n${certificateContent.replace(/\s/g, '').match(/.{1,64}/g)?.join('\n')}\n-----END CERTIFICATE-----`;

    // 4. Verificar criptográficamente usando xml-crypto
    const sig = new SignedXml() as any;
    
    // Asignamos explícitamente el certificado público para evitar que xml-crypto falle
    // si no encuentra o no puede parsear el nodo KeyInfo automáticamente.
    sig.publicCert = certPem;

    sig.keyInfoProvider = {
      getKeyInfo: () => '',
      getKey: () => certPem
    };

    sig.loadSignature(signatureNode);
    const valid = sig.checkSignature(xmlString);

    if (!valid) {
      return { 
        valido: false, 
        mensaje: `Firma inválida: ${sig.validationErrors ? sig.validationErrors.join(', ') : 'Error de validación desconocido'}` 
      };
    }

    return { valido: true };
  } catch (error: any) {
    return { valido: false, mensaje: `Error durante la validación: ${error.message}` };
  }
}

/**
 * Guarda un XML firmado en un archivo
 */
export function guardarXMLFirmado(xmlString: string, outputPath: string): void {
  fs.writeFileSync(outputPath, xmlString, { encoding: 'utf8' });
}
