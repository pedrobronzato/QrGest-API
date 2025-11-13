import { Schema, model, Document } from 'mongoose';

export interface ITechnicianAssignment extends Document {
  technicianUid: string;
  equipmentId: string;
  assignedAt: Date;
  assignedBy: string;
  status: 'active' | 'inactive';
  notes?: string;
}

const technicianAssignmentSchema = new Schema<ITechnicianAssignment>({
  technicianUid: { 
    type: String, 
    required: true,
    ref: 'User'
  },
  equipmentId: { 
    type: Schema.Types.ObjectId, 
    required: true,
    ref: 'Equipment'
  } as any,
  assignedAt: { 
    type: Date, 
    default: Date.now 
  },
  assignedBy: { 
    type: String, 
    required: true,
    ref: 'User'
  },
  status: { 
    type: String, 
    enum: ['active', 'inactive'], 
    default: 'active' 
  },
  notes: { 
    type: String, 
    required: false 
  }
}, { 
  timestamps: true 
});

technicianAssignmentSchema.index({ technicianUid: 1, equipmentId: 1 }, { unique: true });

export default model<ITechnicianAssignment>('TechnicianAssignment', technicianAssignmentSchema); 