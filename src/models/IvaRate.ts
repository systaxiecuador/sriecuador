import { Schema, model, Document } from 'mongoose';

export interface IIvaRate extends Document {
  codigo: string;      // Código SRI (ej: "2", "3", "0")
  descripcion: string; // Ej: "12%", "15%", "0%"
  porcentaje: number;  // Valor numérico para cálculos (ej: 12, 15, 0)
}

const schema = new Schema<IIvaRate>({
  codigo: { type: String, required: true, unique: true },
  descripcion: { type: String, required: true },
  porcentaje: { type: Number, required: true }
});

export default model<IIvaRate>('IvaRate', schema);
