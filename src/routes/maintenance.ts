import express from 'express';
import MaintenanceRecord from '../models/MaintenanceRecord';
import Equipment from '../models/Equipament';
import User from '../models/User';
import TechnicianAssignment from '../models/TechnicianAssignment';
import { authenticateFirebase } from '../middleware/auth';
import { checkEquipmentAccess } from '../middleware/equipmentAccess';

declare global {
  namespace Express {
    interface Request {
      uid?: string;
    }
  }
}

const router = express.Router();

router.post('/', authenticateFirebase, async (req, res) => {
  try {
    const {
      title,
      attachments,
      equipmentId,
      nextMaintenanceDate,
      partsReplaced,
      reviewDate,
      serviceDescription,
      statusAfterReview,
      technicianId,
      cost,
      priority,
      notes
    } = req.body;

    const { uid } = req;
    
    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const equipment = await Equipment.findById(equipmentId);
    if (!equipment) {
      return res.status(404).json({ message: 'Equipamento não encontrado' });
    }

    const user = await User.findOne({ uid });
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }

    let hasAccess = false;
    
    if (user.role === 'admin') {
      hasAccess = equipment.createdBy === uid;
    } else if (user.role === 'tecnico') {
      const assignment = await TechnicianAssignment.findOne({
        technicianUid: uid,
        equipmentId: equipmentId,
        status: 'active'
      });
      hasAccess = !!assignment;
    }

    if (!hasAccess) {
      return res.status(403).json({ message: 'Acesso negado. Você não tem permissão para criar registros para este equipamento.' });
    }

    let parsedNextMaintenanceDate = nextMaintenanceDate;
    let parsedReviewDate = reviewDate;

    if (typeof nextMaintenanceDate === 'string') {
      parsedNextMaintenanceDate = new Date(nextMaintenanceDate);
    }

    if (typeof reviewDate === 'string') {
      parsedReviewDate = new Date(reviewDate);
    }

    console.log(req.body, 'req.body');

    const maintenanceRecord = new MaintenanceRecord({
      equipmentId,
      title,
      attachments: attachments || [],
      nextMaintenanceDate: parsedNextMaintenanceDate,
      partsReplaced,
      reviewDate: parsedReviewDate,
      serviceDescription,
      statusAfterReview,
      createdBy: uid,
      technicianId: technicianId || uid, // Se não especificado, usa o usuário atual
      cost,
      priority,
      notes
    });

    const savedRecord = await maintenanceRecord.save();

    await Equipment.findByIdAndUpdate(equipmentId, {
      status: statusAfterReview
    });

    const populatedRecord = await MaintenanceRecord.findById(savedRecord._id)
      .populate('equipmentId', 'name type location status');

    if (!populatedRecord) {
      return res.status(500).json({ message: 'Erro ao recuperar registro criado' });
    }

    const technicianInfo = populatedRecord.technicianId 
      ? await User.findOne({ uid: populatedRecord.technicianId }).select('name email')
      : null;

    const recordWithTechnicianInfo = {
      ...populatedRecord.toObject(),
      technicianInfo: technicianInfo ? {
        name: technicianInfo.name,
        email: technicianInfo.email
      } : null
    };

    res.status(201).json({
      message: 'Registro de manutenção criado com sucesso',
      record: recordWithTechnicianInfo
    });

  } catch (error) {
    console.error('Erro ao criar registro de manutenção:', error);
    res.status(500).json({ 
      error: 'Erro ao criar registro de manutenção', 
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
});

router.get('/', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;
    
    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const user = await User.findOne({ uid });
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }

    let query: any = {};

    if (user.role === 'admin') {
      const equipments = await Equipment.find({ createdBy: uid }).select('_id');
      const equipmentIds = equipments.map(eq => eq._id);
      query.equipmentId = { $in: equipmentIds };
    } else if (user.role === 'tecnico') {
      const assignments = await TechnicianAssignment.find({ 
        technicianUid: uid,
        status: 'active'
      }).select('equipmentId');
      const equipmentIds = assignments.map(assignment => assignment.equipmentId);
      query.equipmentId = { $in: equipmentIds };
    } else {
      return res.status(403).json({ message: 'Tipo de usuário não suportado' });
    }

    const records = await MaintenanceRecord.find(query)
      .populate('equipmentId', 'name type location status')
      .sort({ createdAt: -1 });

    const recordsWithTechnicianInfo = await Promise.all(
      records.map(async (record) => {
        const technicianInfo = record.technicianId 
          ? await User.findOne({ uid: record.technicianId }).select('name email')
          : null;
        
        return {
          ...record.toObject(),
          technicianInfo: technicianInfo ? {
            name: technicianInfo.name,
            email: technicianInfo.email
          } : null
        };
      })
    );

    res.status(200).json(recordsWithTechnicianInfo);

  } catch (error) {
    console.error('Erro ao buscar registros de manutenção:', error);
    res.status(500).json({ 
      error: 'Erro ao buscar registros de manutenção', 
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
});

router.get('/:id', authenticateFirebase, async (req, res) => {
  try {
    const { id } = req.params;
    const { uid } = req;
    
    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const user = await User.findOne({ uid });
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }

    const record = await MaintenanceRecord.findById(id)
      .populate('equipmentId', 'name type location status');

    if (!record) {
      return res.status(404).json({ message: 'Registro de manutenção não encontrado' });
    }

    let hasAccess = false;
    
    if (user.role === 'admin') {
      const equipment = await Equipment.findById(record.equipmentId);
      hasAccess = equipment?.createdBy === uid;
    } else if (user.role === 'tecnico') {
      const assignment = await TechnicianAssignment.findOne({
        technicianUid: uid,
        equipmentId: record.equipmentId,
        status: 'active'
      });
      hasAccess = !!assignment;
    }

    if (!hasAccess) {
      return res.status(403).json({ message: 'Acesso negado' });
    }

    const technicianInfo = record.technicianId 
      ? await User.findOne({ uid: record.technicianId }).select('name email')
      : null;

    const recordWithTechnicianInfo = {
      ...record.toObject(),
      technicianInfo: technicianInfo ? {
        name: technicianInfo.name,
        email: technicianInfo.email
      } : null
    };

    res.status(200).json(recordWithTechnicianInfo);

  } catch (error) {
    console.error('Erro ao buscar registro de manutenção:', error);
    res.status(500).json({ 
      error: 'Erro ao buscar registro de manutenção', 
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
});

router.get('/equipment/:equipmentId', authenticateFirebase, async (req, res) => {
  try {
    const { equipmentId } = req.params;
    const { uid } = req;
    
    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const user = await User.findOne({ uid });
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }

    let hasAccess = false;
    
    if (user.role === 'admin') {
      const equipment = await Equipment.findById(equipmentId);
      hasAccess = equipment?.createdBy === uid;
    } else if (user.role === 'tecnico') {
      const assignment = await TechnicianAssignment.findOne({
        technicianUid: uid,
        equipmentId: equipmentId,
        status: 'active'
      });
      hasAccess = !!assignment;
    }

    if (!hasAccess) {
      return res.status(403).json({ message: 'Acesso negado' });
    }

    const records = await MaintenanceRecord.find({ equipmentId })
      .populate('equipmentId', 'name type location status')
      .sort({ createdAt: -1 });

    const recordsWithTechnicianInfo = await Promise.all(
      records.map(async (record) => {
        const technicianInfo = record.technicianId 
          ? await User.findOne({ uid: record.technicianId }).select('name email')
          : null;
        
        return {
          ...record.toObject(),
          technicianInfo: technicianInfo ? {
            name: technicianInfo.name,
            email: technicianInfo.email
          } : null
        };
      })
    );

    res.status(200).json(recordsWithTechnicianInfo);

  } catch (error) {
    console.error('Erro ao buscar registros do equipamento:', error);
    res.status(500).json({ 
      error: 'Erro ao buscar registros do equipamento', 
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
});

export default router;

