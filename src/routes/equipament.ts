import express from 'express';
import Equipment from '../models/Equipament';
import User from '../models/User';
import TechnicianAssignment from '../models/TechnicianAssignment';
import AvailableEquipment from '../models/AvailableEquipment';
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

router.get('/available-equipments', async (req, res) => {
  try {
    const equipments = await AvailableEquipment.find({ active: true });

    const availableEquipments = {
      electrical: equipments.filter(eq => eq.category === 'electrical').map(eq => ({
        id: eq.id,
        name: eq.name,
        specificFields: eq.specificFields
      })),
      mechanical: equipments.filter(eq => eq.category === 'mechanical').map(eq => ({
        id: eq.id,
        name: eq.name,
        specificFields: eq.specificFields
      })),
      hydraulic: equipments.filter(eq => eq.category === 'hydraulic').map(eq => ({
        id: eq.id,
        name: eq.name,
        specificFields: eq.specificFields
      }))
    };

    res.status(200).json(availableEquipments);
  } catch (error) {
    console.log(error, 'error');
    res.status(500).json({ error: 'Erro ao buscar equipamentos disponíveis', details: error });
  }
});

router.post('/available-equipments', authenticateFirebase, async (req, res) => {
  try {
    const { id, name, category, specificFields } = req.body;
    
    const { uid } = req;
    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const user = await User.findOne({ uid });
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Acesso negado. Apenas administradores podem adicionar tipos de equipamentos.' });
    }

    const existing = await AvailableEquipment.findOne({ id });
    if (existing) {
      return res.status(400).json({ error: 'Já existe um equipamento disponível com este ID' });
    }

    const availableEquipment = new AvailableEquipment({
      id,
      name,
      category,
      specificFields,
      active: true
    });

    const saved = await availableEquipment.save();
    res.status(201).json(saved);
  } catch (error) {
    console.log(error, 'error');
    res.status(500).json({ error: 'Erro ao criar equipamento disponível', details: error });
  }
});

router.put('/available-equipments/:id', authenticateFirebase, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, category, specificFields, active } = req.body;
    
    const { uid } = req;
    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const user = await User.findOne({ uid });
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Acesso negado. Apenas administradores podem editar tipos de equipamentos.' });
    }

    const updated = await AvailableEquipment.findOneAndUpdate(
      { id },
      { name, category, specificFields, active },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ error: 'Equipamento disponível não encontrado' });
    }

    res.status(200).json(updated);
  } catch (error) {
    console.log(error, 'error');
    res.status(500).json({ error: 'Erro ao atualizar equipamento disponível', details: error });
  }
});

router.delete('/available-equipments/:id', authenticateFirebase, async (req, res) => {
  try {
    const { id } = req.params;
    
    const { uid } = req;
    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const user = await User.findOne({ uid });
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Acesso negado. Apenas administradores podem remover tipos de equipamentos.' });
    }

    const updated = await AvailableEquipment.findOneAndUpdate(
      { id },
      { active: false },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ error: 'Equipamento disponível não encontrado' });
    }

    res.status(200).json({ message: 'Equipamento disponível desativado com sucesso' });
  } catch (error) {
    console.log(error, 'error');
    res.status(500).json({ error: 'Erro ao remover equipamento disponível', details: error });
  }
});

router.post('/seed-available-equipments', async (req, res) => {
  try {
    const defaultEquipments = [
      {
        id: 'motor_50hp',
        name: 'Motor Elétrico 50HP',
        category: 'electrical',
        specificFields: [
          { id: 'voltage', name: 'Voltagem (V)', type: 'number', required: true },
          { id: 'current', name: 'Corrente (A)', type: 'number', required: true },
          { id: 'frequency', name: 'Frequência (Hz)', type: 'number', required: false },
          { id: 'protection_ip', name: 'Grau de Proteção IP', type: 'text', required: false },
        ],
        active: true
      },
      {
        id: 'transformer',
        name: 'Transformador',
        category: 'electrical',
        specificFields: [
          { id: 'primary_voltage', name: 'Tensão Primária (V)', type: 'number', required: true },
          { id: 'secondary_voltage', name: 'Tensão Secundária (V)', type: 'number', required: true },
          { id: 'power_kva', name: 'Potência (kVA)', type: 'number', required: true },
          { id: 'insulation_class', name: 'Classe de Isolamento', type: 'text', required: false },
        ],
        active: true
      },
      {
        id: 'pump_centrifugal',
        name: 'Bomba Centrífuga',
        category: 'mechanical',
        specificFields: [
          { id: 'flow_rate', name: 'Vazão (L/min)', type: 'number', required: true },
          { id: 'head_pressure', name: 'Altura Manométrica (m)', type: 'number', required: true },
          { id: 'rotation_speed', name: 'Rotação (RPM)', type: 'number', required: false },
          { id: 'material', name: 'Material', type: 'text', required: false },
        ],
        active: true
      },
      {
        id: 'compressor',
        name: 'Compressor de Ar',
        category: 'mechanical',
        specificFields: [
          { id: 'pressure', name: 'Pressão (bar)', type: 'number', required: true },
          { id: 'volume', name: 'Volume do Tanque (L)', type: 'number', required: true },
          { id: 'power', name: 'Potência (HP)', type: 'number', required: true },
          { id: 'oil_capacity', name: 'Capacidade de Óleo (L)', type: 'number', required: false },
        ],
        active: true
      },
      {
        id: 'hydraulic_cylinder',
        name: 'Cilindro Hidráulico',
        category: 'hydraulic',
        specificFields: [
          { id: 'bore_diameter', name: 'Diâmetro do Êmbolo (mm)', type: 'number', required: true },
          { id: 'rod_diameter', name: 'Diâmetro da Haste (mm)', type: 'number', required: true },
          { id: 'stroke', name: 'Curso (mm)', type: 'number', required: true },
          { id: 'working_pressure', name: 'Pressão de Trabalho (bar)', type: 'number', required: true },
        ],
        active: true
      }
    ];

    const results = {
      created: 0,
      skipped: 0,
      errors: [] as Array<{ id: string; error: string }>
    };

    for (const equipment of defaultEquipments) {
      try {
        const existing = await AvailableEquipment.findOne({ id: equipment.id });
        if (existing) {
          results.skipped++;
        } else {
          await AvailableEquipment.create(equipment);
          results.created++;
        }
      } catch (error: any) {
        results.errors.push({ id: equipment.id, error: error.message });
      }
    }

    res.status(200).json({
      message: 'Processo de população concluído',
      results
    });
  } catch (error) {
    console.log(error, 'error');
    res.status(500).json({ error: 'Erro ao popular equipamentos disponíveis', details: error });
  }
});

router.post('/register', authenticateFirebase, async (req, res) => {
  try {
    const {
      name,
      installationDate,
      type,
      location,
      status,
      selectedEquipment,
      specificFields,
      onlyOnSiteMaintenance = false
    } = req.body;
    let parsedInstallationDate = installationDate;
    if (typeof installationDate === 'string' && installationDate.includes('/')) {
      const [day, month, year] = installationDate.split('/');
      parsedInstallationDate = new Date(`${year}-${month}-${day}`);
    }

    console.log(req.body, 'req.body');
    const equipment = new Equipment({
      name,
      installationDate: parsedInstallationDate,
      type,
      location,
      status,
      selectedEquipment,
      createdBy: req.uid,
      details: specificFields,
      onlyOnSiteMaintenance,
    });

    const saved = await equipment.save();
    res.status(201).json(saved);
  } catch (error) {
    console.log(error, 'error');
    res.status(500).json({ error: 'Error creating equipment', details: error });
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

    let equipments;

    if (user.role === 'admin') {
      equipments = await Equipment.find({ createdBy: uid }).sort({ createdAt: -1 });
    } else if (user.role === 'tecnico') {
      const assignments = await TechnicianAssignment.find({ 
        technicianUid: uid,
        status: 'active'
      }).populate('equipmentId');

      equipments = assignments
        .map(assignment => assignment.equipmentId)
        .filter(equipment => equipment !== null);
    } else {
      return res.status(403).json({ message: 'Tipo de usuário não suportado' });
    }

    console.log(equipments, 'equipments');
    const equipmentsWithTechnicians = await Promise.all(
      equipments.map(async (equipment) => {
        const equipmentId = typeof equipment === 'string' ? equipment : equipment._id;
        
        const assignments = await TechnicianAssignment.find({
          equipmentId: equipmentId,
          status: 'active'
        });

        const technicians = await Promise.all(
          assignments.map(async (assignment) => {
            const technician = await User.findOne({ uid: assignment.technicianUid });
            return {
              uid: technician?.uid,
              name: technician?.name,
              email: technician?.email,
              phone: technician?.phone,
              category: technician?.category,
              assignedAt: assignment.assignedAt
            };
          })
        );

        if (typeof equipment === 'string') {
          const fullEquipment = await Equipment.findById(equipmentId);
          return {
            ...fullEquipment?.toObject(),
            technicians: technicians
          };
        } else {
          return {
            ...equipment.toObject(),
            technicians: technicians
          };
        }
      })
    );

    console.log(equipmentsWithTechnicians, 'equipmentsWithTechnicians');

    res.status(200).json(equipmentsWithTechnicians);
  } catch (error) {
    console.log(error, 'error');
    res.status(500).json({ error: 'Error fetching equipments', details: error });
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

    let equipment;

    if (user.role === 'admin') {
      equipment = await Equipment.findOne({ _id: id, createdBy: uid });
    } else if (user.role === 'tecnico') {
      const assignment = await TechnicianAssignment.findOne({
        technicianUid: uid,
        equipmentId: id,
        status: 'active'
      });

      if (!assignment) {
        return res.status(403).json({ message: 'Acesso negado. Você não tem permissão para acessar este equipamento.' });
      }

      equipment = await Equipment.findById(id);
    } else {
      return res.status(403).json({ message: 'Tipo de usuário não suportado' });
    }
    
    if (!equipment) {
      return res.status(404).json({ error: 'Equipment not found' });
    }

    const assignments = await TechnicianAssignment.find({
      equipmentId: equipment._id,
      status: 'active'
    });

    const technicians = await Promise.all(
      assignments.map(async (assignment) => {
        const technician = await User.findOne({ uid: assignment.technicianUid });
        return {
          uid: technician?.uid,
          name: technician?.name,
          email: technician?.email,
          phone: technician?.phone,
          category: technician?.category,
          assignedAt: assignment.assignedAt,
          notes: assignment.notes
        };
      })
    );

    const equipmentWithTechnicians = {
      ...equipment.toObject(),
      technicians: technicians
    };
    
    res.status(200).json(equipmentWithTechnicians);
  } catch (error) {
    console.log(error, 'error');
    res.status(500).json({ error: 'Error fetching equipment', details: error });
  }
});

export default router;
