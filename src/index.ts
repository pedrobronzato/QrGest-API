import express, { Application } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import { connectDB } from './config/mongo';
import userRoutes from './routes/user';
import equipmentRoutes from './routes/equipament';
import maintenanceRoutes from './routes/maintenance';
import imageRoutes from './routes/image';

dotenv.config();
connectDB();

const app: Application = express();
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => res.send('API QRGest online!'));

app.use('/api/user', userRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/image', imageRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Servidor rodando na porta ${PORT}`));