import { Schema, model, Document, Types } from 'mongoose';

export interface IProduct extends Document {
  codigo: string;
  descripcion: string;
  precio_unitario: number;
  tarifa_iva_id: Types.ObjectId;
  descripcion_adicional?: string;
  categoria?: string;
}

const schema = new Schema<IProduct>({
  codigo: { type: String, required: true },
  descripcion: { type: String, required: true },
  precio_unitario: { type: Number, required: true },
  tarifa_iva_id: { type: Schema.Types.ObjectId, ref: 'IvaRate', required: true },
  descripcion_adicional: { type: String },
  categoria: { type: String },
});

export default model<IProduct>('Product', schema);
