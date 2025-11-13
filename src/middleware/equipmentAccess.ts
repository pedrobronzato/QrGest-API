import { Request, Response, NextFunction } from 'express';
import TechnicianAssignment from '../models/TechnicianAssignment';

export const checkEquipmentAccess = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { uid } = req;
    const { equipmentId } = req.params;

    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    if (!equipmentId) {
      return res.status(400).json({ message: 'ID do equipamento é obrigatório' });
    }

    const assignment = await TechnicianAssignment.findOne({
      technicianUid: uid,
      equipmentId,
      status: 'active'
    });

    if (!assignment) {
      return res.status(403).json({ 
        message: 'Acesso negado. Você não tem permissão para acessar este equipamento.' 
      });
    }

    next();
  } catch (error) {
    console.error('Erro ao verificar acesso ao equipamento:', error);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
}; 