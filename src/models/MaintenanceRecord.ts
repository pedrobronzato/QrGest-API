import mongoose, { Schema, Document } from 'mongoose';

export interface IMaintenanceRecord extends Document {
  equipmentId: mongoose.Types.ObjectId;
  title: string;
  attachments: string[];
  nextMaintenanceDate: Date;
  partsReplaced: string;
  reviewDate: Date;
  serviceDescription: string;
  statusAfterReview: 'active' | 'inactive' | 'maintenance' | 'out_of_order';
  createdBy: string;
  technicianId?: string;
  maintenanceDate: Date;
  cost?: number;
  priority?: 'low' | 'medium' | 'high' | 'critical';
  notes?: string;
}

const MaintenanceRecordSchema = new Schema<IMaintenanceRecord>(
  {
    equipmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Equipment',
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    attachments: [{
      type: String,
      required: false
    }],
    nextMaintenanceDate: {
      type: Date,
      required: true
    },
    partsReplaced: {
      type: String,
      required: false
    },
    reviewDate: {
      type: Date,
      required: true
    },
    serviceDescription: {
      type: String,
      required: false
    },
    statusAfterReview: {
      type: String,
      enum: ['active', 'inactive', 'maintenance', 'out_of_order'],
      required: true
    },
    createdBy: {
      type: String,
      required: true
    },
    technicianId: {
      type: String,
      required: false
    },
    maintenanceDate: {
      type: Date,
      default: Date.now
    },
    cost: {
      type: Number,
      required: false
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      required: false
    },
    notes: {
      type: String,
      required: false
    }
  },
  { timestamps: true }
);

MaintenanceRecordSchema.index({ equipmentId: 1, createdAt: -1 });
MaintenanceRecordSchema.index({ createdBy: 1 });
MaintenanceRecordSchema.index({ nextMaintenanceDate: 1 });

export default mongoose.model<IMaintenanceRecord>('MaintenanceRecord', MaintenanceRecordSchema);

