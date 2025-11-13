import { Schema, model, Document } from 'mongoose';

export interface IUser extends Document {
  uid: string;
  name: string;
  email?: string;
  phone?: string;
  role: 'admin' | 'tecnico';
  category?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>({
  uid: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: false },
  phone: { type: String, required: false },
  role: { type: String, enum: ['admin', 'tecnico'], default: 'tecnico' },
  category: { type: String, required: false },
}, { timestamps: true });

export default model<IUser>('User', userSchema);
