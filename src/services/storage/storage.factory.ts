import { IStorageProvider } from '../../interfaces/storage.interface';
import { LocalStorage } from './local.storage';

export class StorageFactory {
  /**
   * Crea una instancia del proveedor de almacenamiento configurado.
   * @param providerName Opcional. Nombre del proveedor a usar (local, cloudinary, s3).
   */
  static create(providerName?: string): IStorageProvider {
    const provider = providerName || process.env.STORAGE_PROVIDER || process.env.PDF_STORAGE_PROVIDER || 'local';

    switch (provider.toLowerCase()) {
      case 'local':
      default:
        return new LocalStorage();
    }
  }
}