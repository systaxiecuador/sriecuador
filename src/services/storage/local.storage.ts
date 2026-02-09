import fs from 'fs';
import path from 'path';
import { IStorageProvider, StorageResponse, UploadOptions } from '../../interfaces/storage.interface';

/**
 * Implementación de almacenamiento en el sistema de archivos local.
 *
 * Esta implementación guarda archivos en el sistema de archivos local.
 * Es ideal para desarrollo y pruebas.
 *
 * Configuración:
 * - STORAGE_PATH: Ruta base donde se guardarán los archivos (ej: ./storage)
 * - STORAGE_BASE_URL: URL base para acceder a los archivos (ej: http://localhost:3000/storage)
 */
export class LocalStorage implements IStorageProvider {
  private basePath: string;
  private baseUrl: string;

  constructor() {
    // Se usan variables de entorno genéricas, con fallback a las antiguas para retrocompatibilidad.
    this.basePath = process.env.STORAGE_PATH || process.env.PDF_STORAGE_PATH || './storage';
    this.baseUrl = process.env.STORAGE_BASE_URL || process.env.PDF_BASE_URL || 'http://localhost:3000/storage';
  }

  /**
   * Sube (guarda) un archivo en el sistema de archivos local, dentro de una subcarpeta específica.
   */
  async upload(options: UploadOptions): Promise<StorageResponse> {
    const { buffer, path: folder, filename } = options;

    try {
      // 1. Construir la ruta del directorio destino (ej: ./storage/xmlsigned)
      const targetDir = path.join(this.basePath, folder);

      // 2. Asegurar que el directorio existe (lo crea si es necesario)
      if (!fs.existsSync(targetDir)) {
        await fs.promises.mkdir(targetDir, { recursive: true });
      }

      // 3. Definir la ruta completa del archivo y guardarlo
      const filePath = path.join(targetDir, filename);
      await fs.promises.writeFile(filePath, buffer);

      // 4. El ID público ahora incluye la carpeta para que 'delete' pueda encontrarlo.
      const publicId = `${folder}/${filename}`;

      console.log(`✅ Archivo guardado exitosamente en: ${filePath}`);

      return {
        url: `${this.baseUrl}/${publicId}`,
        publicId: publicId,
        size: buffer.length,
        provider: this.getProviderName(),
      };
    } catch (error) {
      console.error('❌ Error en LocalStorage.upload:', error);
      throw new Error(`Error guardando archivo localmente: ${(error as Error).message}`);
    }
  }

  /**
   * Elimina un archivo del sistema de archivos local.
   */
  async delete(publicId: string): Promise<boolean> {
    try {
      // El publicId ya contiene la ruta relativa (ej: 'xmlsigned/archivo.xml')
      const filePath = path.join(this.basePath, publicId);

      if (fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath);
        console.log(`✅ Archivo eliminado exitosamente: ${filePath}`);
        return true;
      } else {
        console.warn(`⚠️  Se intentó eliminar un archivo que no existe: ${filePath}`);
        return false;
      }
    } catch (error) {
      console.error(`❌ Error eliminando archivo local (${publicId}):`, error);
      return false;
    }
  }

  /**
   * Obtiene la URL pública de un archivo.
   */
  getPublicUrl(publicId: string): string {
    // La URL se construye directamente con el publicId.
    return `${this.baseUrl}/${publicId}`;
  }

  /**
   * Retorna el nombre del proveedor.
   */
  getProviderName(): string {
    return 'local';
  }
}
