import { Request, Response, NextFunction } from 'express';
import User from '../models/User';

export const requireRole = (role: 'admin' | 'tecnico') => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const uid = req.uid;
    if (!uid) return res.status(401).json({ message: 'Não autenticado' });

    const user = await User.findOne({ uid });
    if (!user || user.role !== role) {
      return res.status(403).json({ message: 'Acesso negado' });
    }

    next();
  };
};
