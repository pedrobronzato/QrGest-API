import mongoose, { Schema, Document } from 'mongoose';

export interface IEquipment extends Document {
  name: string;
  installationDate: Date;
  type: 'electrical' | 'hydraulic' | 'mechanical' | 'none';
  location: {
    address: string;
    coordinates: {
      latitude: number;
      longitude: number;
    }
  };
  selectedEquipment: string;
  status: 'active' | 'inactive' | 'maintenance' | 'out_of_order';
  createdBy: string;
  details?: { [key: string]: any };
  onlyOnSiteMaintenance: boolean;
}

const EquipmentSchema = new Schema<IEquipment>(
  { 
    name: { type: String, required: true },
    installationDate: { type: Date, required: true },
    type: {
      type: String,
      enum: ['electrical', 'hydraulic', 'mechanical', 'none'],
      required: true,
    },
    location: {
      address: { type: String, required: true },
      coordinates: {
        latitude: { type: Number, required: true },
        longitude: { type: Number, required: true },
      }
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'maintenance', 'out_of_order'],
      required: true,
    },
    selectedEquipment: { type: String, required: false },    
    details: { type: Schema.Types.Mixed, required: false },
    createdBy: { type: String, required: true },
    onlyOnSiteMaintenance: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model<IEquipment>('Equipment', EquipmentSchema);
