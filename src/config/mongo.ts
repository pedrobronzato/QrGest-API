import mongoose from 'mongoose';
import { MONGO_URI } from './index';

export const connectDB = async () => {
  try {
    await mongoose.connect(MONGO_URI || '');
    console.log('🟢 MongoDB conectado!');
  } catch (error) {
    console.error('🔴 Erro ao conectar ao MongoDB:', error);
    process.exit(1);
  }
};