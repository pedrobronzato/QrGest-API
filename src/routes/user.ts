import express from 'express';
import User from '../models/User';
import Equipment, { IEquipment } from '../models/Equipament';
import TechnicianAssignment from '../models/TechnicianAssignment';
import { authenticateFirebase } from '../middleware/auth';
import firebaseAdmin from '../config/firebase';
import { sendInviteEmail } from '../config/email';

const router = express.Router();

router.post('/register', async (req, res) => {
  console.log(req.body, 'req.body');
  const { uid, name, role, email, phone, category } = req.body;

  console.log(uid, name, role, email, phone, category);

  if (!uid || !name || !role) {
    return res.status(400).json({ message: 'Campos obrigatórios faltando' });
  }

  if (phone && !/^[\d\s\-\+\(\)]+$/.test(phone)) {
    return res.status(400).json({ 
      message: 'Formato de telefone inválido. Use apenas números, espaços, hífens, parênteses e +' 
    });
  }

  try {
    const userExists = await User.findOne({ uid });
    if (userExists) {
      return res.status(409).json({ message: 'Usuário já registrado' });
    }

    const newUser = new User({ 
      uid, 
      name, 
      role, 
      email: email || undefined,
      phone: phone || undefined,
      category: category || undefined
    });
    await newUser.save();

    return res.status(201).json({ message: 'Usuário registrado com sucesso', user: newUser });
  } catch (err) {
    return res.status(500).json({ message: 'Erro ao registrar usuário', error: err });
  }
});

router.get('/profile', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;
    
    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const user = await User.findOne({ uid });
    
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }

    const userData = {
      uid: user.uid,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    };

    if (user.role === 'tecnico') {
      const assignments = await TechnicianAssignment.find({ 
        technicianUid: user.uid,
        status: 'active'
      }).populate('equipmentId');

      const equipmentsData = assignments
        .map(assignment => {
          const equipment = assignment.equipmentId as any;
          if (!equipment || !['active', 'maintenance'].includes(equipment.status)) {
            return null;
          }

          return {
            id: equipment._id,
            name: equipment.name,
            type: equipment.type,
            status: equipment.status,
            location: equipment.location,
            installationDate: equipment.installationDate,
            selectedEquipment: equipment.selectedEquipment,
            assignedAt: assignment.assignedAt,
            onlyOnSiteMaintenance: equipment.onlyOnSiteMaintenance
          };
        })
        .filter(equipment => equipment !== null);

      const equipments = await Promise.all(
        equipmentsData.map(async (equipment) => {
          const equipmentAssignments = await TechnicianAssignment.find({
            equipmentId: equipment.id,
            status: 'active'
          });

          const technicians = await Promise.all(
            equipmentAssignments.map(async (assignment) => {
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

          return {
            ...equipment,
            technicians: technicians
          };
        })
      );

      return res.status(200).json({
        ...userData,
        equipments: equipments
      });
    }

    return res.status(200).json(userData);

  } catch (err) {
    console.error('Erro ao buscar dados do usuário:', err);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
});

router.get('/equipments', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;
    
    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const user = await User.findOne({ uid });
    
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }

    if (user.role !== 'tecnico') {
      return res.status(403).json({ message: 'Acesso negado. Apenas técnicos podem acessar esta rota.' });
    }

    const assignments = await TechnicianAssignment.find({ 
      technicianUid: user.uid,
      status: 'active'
    }).populate('equipmentId');

    const equipmentsData = assignments
      .map(assignment => {
        const equipment = assignment.equipmentId as any;
        if (!equipment || !['active', 'maintenance'].includes(equipment.status)) {
          return null;
        }
        return {
          id: equipment._id,
          name: equipment.name,
          type: equipment.type,
          status: equipment.status,
          location: equipment.location,
          installationDate: equipment.installationDate,
          selectedEquipment: equipment.selectedEquipment,
          details: equipment.details,
          assignedAt: assignment.assignedAt
        };
      })
      .filter(equipment => equipment !== null);

    const equipments = await Promise.all(
      equipmentsData.map(async (equipment) => {
        const equipmentAssignments = await TechnicianAssignment.find({
          equipmentId: equipment.id,
          status: 'active'
        });

        const technicians = await Promise.all(
          equipmentAssignments.map(async (assignment) => {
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

        return {
          ...equipment,
          technicians: technicians
        };
      })
    );

    return res.status(200).json({
      message: 'Equipamentos carregados com sucesso',
      equipments: equipments,
      total: equipments.length
    });

  } catch (err) {
    console.error('Erro ao buscar equipamentos do técnico:', err);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
});

router.post('/assign-technician', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;
    const { technicianUid, equipmentId } = req.body;

    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const admin = await User.findOne({ uid });
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Acesso negado. Apenas admins podem fazer atribuições.' });
    }

    if (!technicianUid || !equipmentId) {
      return res.status(400).json({ message: 'Técnico e equipamento são obrigatórios' });
    }

    const technician = await User.findOne({ uid: technicianUid, role: 'tecnico' });
    if (!technician) {
      return res.status(404).json({ message: 'Técnico não encontrado' });
    }

    const equipment = await Equipment.findById(equipmentId);
    if (!equipment) {
      return res.status(404).json({ message: 'Equipamento não encontrado' });
    }

    const existingAssignment = await TechnicianAssignment.findOne({
      technicianUid,
      equipmentId,
      status: 'active'
    });

    if (existingAssignment) {
      return res.status(409).json({ message: 'Técnico já está associado a este equipamento' });
    }

    const assignment = new TechnicianAssignment({
      technicianUid,
      equipmentId,
      assignedBy: uid
    });

    await assignment.save();

    return res.status(201).json({
      message: 'Técnico associado com sucesso',
      assignment
    });

  } catch (err) {
    console.error('Erro ao associar técnico:', err);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
});

router.get('/assignments', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;

    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const admin = await User.findOne({ uid });
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Acesso negado. Apenas admins podem visualizar atribuições.' });
    }

    const assignments = await TechnicianAssignment.find({ status: 'active' })
      .populate('equipmentId')
      .sort({ assignedAt: -1 });

    const formattedAssignments = await Promise.all(
      assignments.map(async (assignment) => {
        const assignedByUser = await User.findOne({ uid: assignment.assignedBy });
        
        return {
          id: assignment._id,
          technicianUid: assignment.technicianUid,
          equipment: assignment.equipmentId,
          assignedBy: assignedByUser ? {
            uid: assignedByUser.uid,
            name: assignedByUser.name
          } : assignment.assignedBy,
          assignedAt: assignment.assignedAt,
          notes: assignment.notes
        };
      })
    );

    return res.status(200).json({
      message: 'Atribuições carregadas com sucesso',
      assignments: formattedAssignments
    });

  } catch (err) {
    console.error('Erro ao buscar atribuições:', err);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
});

router.delete('/assignments/:assignmentId', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;
    const { assignmentId } = req.params;

    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const admin = await User.findOne({ uid });
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Acesso negado. Apenas admins podem remover atribuições.' });
    }

    const assignment = await TechnicianAssignment.findById(assignmentId);
    if (!assignment) {
      return res.status(404).json({ message: 'Atribuição não encontrada' });
    }

    assignment.status = 'inactive';
    await assignment.save();

    return res.status(200).json({
      message: 'Atribuição removida com sucesso'
    });

  } catch (err) {
    console.error('Erro ao remover atribuição:', err);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
});

router.post('/assign-by-email', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;
    const { email, equipmentId, category, notes } = req.body;

    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const admin = await User.findOne({ uid });
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Acesso negado. Apenas admins podem fazer atribuições.' });
    }

    if (!email || !equipmentId || !category) {
      return res.status(400).json({ message: 'Email, equipamento e categoria são obrigatórios' });
    }

    const equipment = await Equipment.findById(equipmentId);
    if (!equipment) {
      return res.status(404).json({ message: 'Equipamento não encontrado' });
    }

    let technicians = await User.find({ role: 'tecnico' });
    let matchingTechnicians = [];

    if (email) {
      try {
        const firebaseUser = await firebaseAdmin.auth().getUserByEmail(email);
        const firebaseUid = firebaseUser.uid;

        const localUser = await User.findOne({ uid: firebaseUid, role: 'tecnico' });
        
        if (localUser) {
          if (localUser.category && localUser.category.toLowerCase() === category.toLowerCase()) {
            matchingTechnicians = [localUser];
          } else if (localUser.name.toLowerCase().includes(category.toLowerCase())) {
            matchingTechnicians = [localUser];
          } else {
            return res.status(400).json({ 
              message: `Técnico encontrado com email ${email}, mas não corresponde à categoria ${category}`,
              technician: {
                uid: localUser.uid,
                name: localUser.name,
                category: localUser.category
              }
            });
          }
        } else {
          return res.status(404).json({ 
            message: `Usuário com email ${email} não encontrado ou não é um técnico registrado` 
          });
        }
      } catch (firebaseError) {
        console.error('Erro ao buscar usuário no Firebase:', firebaseError);
        return res.status(404).json({ 
          message: `Usuário com email ${email} não encontrado no sistema` 
        });
      }
    } else {
      matchingTechnicians = technicians.filter(tech => 
        tech.category && tech.category.toLowerCase() === category.toLowerCase()
      );

      if (matchingTechnicians.length === 0) {
        const fallbackTechnicians = technicians.filter(tech => 
          tech.name.toLowerCase().includes(category.toLowerCase())
        );
        if (fallbackTechnicians.length > 0) {
          matchingTechnicians.push(...fallbackTechnicians);
        }
      }
    }

    if (matchingTechnicians.length === 0) {
      return res.status(404).json({ 
        message: `Nenhum técnico encontrado com a categoria: ${category}` 
      });
    }

    if (matchingTechnicians.length > 1) {
      return res.status(400).json({ 
        message: `Múltiplos técnicos encontrados com a categoria ${category}. Especifique melhor.`,
        technicians: matchingTechnicians.map(t => ({ uid: t.uid, name: t.name }))
      });
    }

    const technician = matchingTechnicians[0];

    const existingAssignment = await TechnicianAssignment.findOne({
      technicianUid: technician.uid,
      equipmentId,
      status: 'active'
    });

    if (existingAssignment) {
      return res.status(409).json({ 
        message: `Técnico ${technician.name} já está associado a este equipamento` 
      });
    }

    const assignment = new TechnicianAssignment({
      technicianUid: technician.uid,
      equipmentId,
      assignedBy: uid,
      notes: notes || `Associado por categoria: ${category}`
    });

    await assignment.save();

    return res.status(201).json({
      message: `Técnico ${technician.name} associado com sucesso ao equipamento ${equipment.name}`,
      assignment: {
        id: assignment._id,
        technician: {
          uid: technician.uid,
          name: technician.name
        },
        equipment: {
          id: equipment._id,
          name: equipment.name
        },
        category,
        assignedAt: assignment.assignedAt,
        notes: assignment.notes
      }
    });

  } catch (err) {
    console.error('Erro ao associar técnico por email:', err);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
});

router.get('/technicians-by-category/:category', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;
    const { category } = req.params;

    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const admin = await User.findOne({ uid });
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Acesso negado. Apenas admins podem visualizar técnicos.' });
    }

    const technicians = await User.find({ 
      role: 'tecnico'
    });

    const matchingTechnicians = technicians.filter(tech => 
      tech.name.toLowerCase().includes(category.toLowerCase())
    );

    return res.status(200).json({
      message: `Técnicos encontrados para categoria: ${category}`,
      category,
      technicians: matchingTechnicians.map(t => ({
        uid: t.uid,
        name: t.name,
        createdAt: t.createdAt
      })),
      total: matchingTechnicians.length
    });

  } catch (err) {
    console.error('Erro ao buscar técnicos por categoria:', err);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
});

router.get('/categories', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;

    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const admin = await User.findOne({ uid });
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Acesso negado. Apenas admins podem visualizar categorias.' });
    }

    const technicians = await User.find({ role: 'tecnico' });

    const categories = new Set<string>();
    
    technicians.forEach(tech => {
      if (tech.category) {
        categories.add(tech.category);
      } else {
        const name = tech.name.toLowerCase();
        if (name.includes('eletricista') || name.includes('elétrico')) {
          categories.add('Eletricista');
        }
        if (name.includes('mecânico') || name.includes('mecanico')) {
          categories.add('Mecânico');
        }
        if (name.includes('hidráulico') || name.includes('hidraulico')) {
          categories.add('Hidráulico');
        }
        if (name.includes('técnico') || name.includes('tecnico')) {
          categories.add('Técnico Geral');
        }
      }
    });

    return res.status(200).json({
      message: 'Categorias disponíveis',
      categories: Array.from(categories).sort(),
      total: categories.size
    });

  } catch (err) {
    console.error('Erro ao buscar categorias:', err);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
});

router.put('/technician/:technicianUid/category', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;
    const { technicianUid } = req.params;
    const { category } = req.body;

    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const admin = await User.findOne({ uid });
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Acesso negado. Apenas admins podem atualizar categorias.' });
    }

    if (!category) {
      return res.status(400).json({ message: 'Categoria é obrigatória' });
    }

    const validCategories = ['eletricista', 'mecânico', 'hidráulico', 'técnico geral', 'refrigeração', 'automação'];
    if (!validCategories.includes(category.toLowerCase())) {
      return res.status(400).json({ 
        message: 'Categoria inválida. Categorias válidas: eletricista, mecânico, hidráulico, técnico geral, refrigeração, automação' 
      });
    }

    const technician = await User.findOne({ uid: technicianUid, role: 'tecnico' });
    if (!technician) {
      return res.status(404).json({ message: 'Técnico não encontrado' });
    }

    technician.category = category;
    await technician.save();

    return res.status(200).json({
      message: `Categoria do técnico ${technician.name} atualizada com sucesso`,
      technician: {
        uid: technician.uid,
        name: technician.name,
        category: technician.category
      }
    });

  } catch (err) {
    console.error('Erro ao atualizar categoria do técnico:', err);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
});

router.get('/user-by-email/:email', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;
    const { email } = req.params;

    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const admin = await User.findOne({ uid });
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Acesso negado. Apenas admins podem buscar usuários.' });
    }

    if (!email) {
      return res.status(400).json({ message: 'Email é obrigatório' });
    }

    try {
      const firebaseUser = await firebaseAdmin.auth().getUserByEmail(email);
      const firebaseUid = firebaseUser.uid;

      const localUser = await User.findOne({ uid: firebaseUid });
      
      if (localUser) {
        return res.status(200).json({
          message: 'Usuário encontrado',
          user: {
            uid: localUser.uid,
            name: localUser.name,
            email: localUser.email,
            phone: localUser.phone,
            role: localUser.role,
            category: localUser.category,
            createdAt: localUser.createdAt
          }
        });
      } else {
        return res.status(404).json({ 
          message: `Usuário com email ${email} encontrado no Firebase, mas não registrado no sistema local`,
          firebaseUser: {
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName
          }
        });
      }
    } catch (firebaseError) {
      console.error('Erro ao buscar usuário no Firebase:', firebaseError);
      return res.status(404).json({ 
        message: `Usuário com email ${email} não encontrado no sistema` 
      });
    }

  } catch (err) {
    console.error('Erro ao buscar usuário por email:', err);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
});

router.put('/update-phone', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;
    const { phone } = req.body;

    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    if (!phone) {
      return res.status(400).json({ message: 'Telefone é obrigatório' });
    }

    if (!/^[\d\s\-\+\(\)]+$/.test(phone)) {
      return res.status(400).json({ 
        message: 'Formato de telefone inválido. Use apenas números, espaços, hífens, parênteses e +' 
      });
    }

    const user = await User.findOne({ uid });
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }

    user.phone = phone;
    await user.save();

    return res.status(200).json({
      message: 'Telefone atualizado com sucesso',
      user: {
        uid: user.uid,
        name: user.name,
        phone: user.phone
      }
    });

  } catch (err) {
    console.error('Erro ao atualizar telefone:', err);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
});

router.get('/technicians/search', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;
    const { email } = req.query;

    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const admin = await User.findOne({ uid });
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Acesso negado. Apenas admins podem buscar técnicos.' });
    }

    if (!email || typeof email !== 'string') {
      return res.status(400).json({ message: 'Email é obrigatório' });
    }

    try {
      const firebaseUser = await firebaseAdmin.auth().getUserByEmail(decodeURIComponent(email));
      const firebaseUid = firebaseUser.uid;

      const localUser = await User.findOne({ uid: firebaseUid, role: 'tecnico' });
      
      if (localUser) {
        return res.status(200).json({
            uid: localUser.uid,
            name: localUser.name,
            email: localUser.email,
            phone: localUser.phone,
            role: localUser.role,
            category: localUser.category,
            createdAt: localUser.createdAt
        });
      } else {
        const userExists = await User.findOne({ uid: firebaseUid });
        if (userExists) {
          return res.status(400).json({ 
            message: `Usuário encontrado, mas não é um técnico. Papel atual: ${userExists.role}`,
            user: {
              uid: userExists.uid,
              name: userExists.name,
              email: userExists.email,
              role: userExists.role
            }
          });
        } else {
          return res.status(404).json({ 
            message: `Técnico com email ${email} não encontrado no sistema`,
            firebaseUser: {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName
            }
          });
        }
      }
    } catch (firebaseError) {
      console.error('Erro ao buscar usuário no Firebase:', firebaseError);
      return res.status(404).json({ 
        message: `Usuário com email ${email} não encontrado no sistema` 
      });
    }

  } catch (err) {
    console.error('Erro ao buscar técnico por email:', err);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
});

router.post('/send-invite', authenticateFirebase, async (req, res) => {
  try {
    const { uid } = req;
    const { email, technicianName, category } = req.body;

    if (!uid) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const admin = await User.findOne({ uid });
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ message: 'Acesso negado. Apenas admins podem enviar convites.' });
    }

    if (!email || !technicianName || !category) {
      return res.status(400).json({ 
        message: 'Email, nome do técnico e categoria são obrigatórios' 
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ 
        message: 'Formato de email inválido' 
      });
    }

    try {
      const firebaseUser = await firebaseAdmin.auth().getUserByEmail(email);
      const localUser = await User.findOne({ uid: firebaseUser.uid });
      
      if (localUser) {
        return res.status(409).json({ 
          message: `Usuário com email ${email} já está registrado no sistema`,
          user: {
            uid: localUser.uid,
            name: localUser.name,
            role: localUser.role
          }
        });
      }
    } catch (firebaseError) {
      console.log('Usuário não encontrado no Firebase, enviando convite...');
    }

    try {
      const emailResult = await sendInviteEmail(email, technicianName, category);
      
      return res.status(200).json({
        message: `Convite enviado com sucesso para ${email}`,
        email: email,
        technicianName: technicianName,
        category: category,
        messageId: emailResult.messageId
      });
    } catch (emailError) {
      console.error('Erro ao enviar email:', emailError);
      return res.status(500).json({ 
        message: 'Erro ao enviar email de convite. Verifique as configurações de email.' 
      });
    }

  } catch (err) {
    console.error('Erro ao enviar convite:', err);
    return res.status(500).json({ message: 'Erro interno do servidor' });
  }
});

export default router;
