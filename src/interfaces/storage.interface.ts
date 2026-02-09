// Propuesta para: src/interfaces/storage.interface.ts

/**
 * Respuesta estandarizada del servicio de almacenamiento.
 */
export interface StorageResponse {
  url: string;
  publicId: string; // ID único del archivo en el proveedor (para borrarlo)
  size: number;
  provider: string;
}

/**
 * Opciones para la subida de un archivo.
 */
export interface UploadOptions {
  buffer: Buffer;
  path: string; // Carpeta de destino, ej: 'pdfs', 'xmlsigned'
  filename: string; // Nombre del archivo, ej: 'factura-001.pdf'
  contentType: string; // MIME type, ej: 'application/pdf', 'application/xml'
}

/**
 * Interfaz genérica para un proveedor de almacenamiento.
 */
export interface IStorageProvider {
  /**
   * Sube un archivo al proveedor de almacenamiento.
   * @param options Las opciones de subida.
   */
  upload(options: UploadOptions): Promise<StorageResponse>;

  /**
   * Elimina un archivo usando su ID público.
   * @param publicId El ID que el proveedor asignó al archivo.
   */
  delete(publicId: string): Promise<boolean>;

  /**
   * Obtiene la URL pública de un archivo.
   * @param publicId El ID que el proveedor asignó al archivo.
   */
  getPublicUrl(publicId: string): string;

  /**
   * Devuelve el nombre del proveedor.
   */
  getProviderName(): string;
}
