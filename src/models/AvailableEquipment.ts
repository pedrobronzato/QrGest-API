import mongoose, { Schema, Document } from 'mongoose';

interface ISpecificField {
  id: string;
  name: string;
  type: 'text' | 'number' | 'date' | 'select';
  required: boolean;
  options?: string[];
}

export interface IAvailableEquipment extends Document {
  id: string;
  name: string;
  category: 'electrical' | 'mechanical' | 'hydraulic';
  specificFields: ISpecificField[];
  active: boolean;
}

const SpecificFieldSchema = new Schema({
  id: { type: String, required: true },
  name: { type: String, required: true },
  type: { 
    type: String, 
    enum: ['text', 'number', 'date', 'select'],
    required: true 
  },
  required: { type: Boolean, required: true },
  options: [{ type: String }]
}, { _id: false });

const AvailableEquipmentSchema = new Schema<IAvailableEquipment>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    category: {
      type: String,
      enum: ['electrical', 'mechanical', 'hydraulic'],
      required: true,
    },
    specificFields: [SpecificFieldSchema],
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model<IAvailableEquipment>('AvailableEquipment', AvailableEquipmentSchema);




