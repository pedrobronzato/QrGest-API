import nodemailer from 'nodemailer';
import { EMAIL_PASS, EMAIL_USER } from '.';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: EMAIL_USER,
    pass: EMAIL_PASS
  }
});

export const sendInviteEmail = async (to: string, technicianName: string, category: string) => {
  const inviteLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/register?email=${encodeURIComponent(to)}&role=tecnico&category=${encodeURIComponent(category)}`;
  
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: to,
    subject: 'Convite para Registro - Sistema QRGest',
    html: `
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Convite para Registro</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f4f4f4;
          }
          .container {
            background-color: #ffffff;
            padding: 30px;
            border-radius: 10px;
            box-shadow: 0 0 10px rgba(0,0,0,0.1);
          }
          .header {
            text-align: center;
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 2px solid #007bff;
          }
          .logo {
            font-size: 24px;
            font-weight: bold;
            color: #007bff;
            margin-bottom: 10px;
          }
          .invite-button {
            display: inline-block;
            background-color: #007bff;
            color: white;
            padding: 15px 30px;
            text-decoration: none;
            border-radius: 5px;
            font-weight: bold;
            margin: 20px 0;
            transition: background-color 0.3s;
          }
          .invite-button:hover {
            background-color: #0056b3;
          }
          .details {
            background-color: #f8f9fa;
            padding: 20px;
            border-radius: 5px;
            margin: 20px 0;
          }
          .footer {
            text-align: center;
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #ddd;
            font-size: 12px;
            color: #666;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="logo">QRGest</div>
            <h1>Convite para Registro</h1>
          </div>
          
          <p>Olá <strong>${technicianName}</strong>,</p>
          
          <p>Você foi convidado para se registrar no sistema QRGest como técnico especializado em <strong>${category}</strong>.</p>
          
          <div class="details">
            <h3>Detalhes do Convite:</h3>
            <ul>
              <li><strong>Nome:</strong> ${technicianName}</li>
              <li><strong>Email:</strong> ${to}</li>
              <li><strong>Categoria:</strong> ${category}</li>
              <li><strong>Função:</strong> Técnico</li>
            </ul>
          </div>
          
          <p>Para completar seu registro, clique no botão abaixo:</p>
          
          <div style="text-align: center;">
            <a href="${inviteLink}" class="invite-button">Registrar-se Agora</a>
          </div>
          
          <p><strong>Importante:</strong> Este link é válido por tempo limitado. Se você não conseguir acessar, entre em contato com o administrador do sistema.</p>
          
          <div class="footer">
            <p>Este é um email automático do sistema QRGest. Por favor, não responda a este email.</p>
            <p>Se você não solicitou este convite, pode ignorar este email.</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  try {
    const result = await transporter.sendMail(mailOptions);
    console.log('Email enviado com sucesso:', result.messageId);
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error('Erro ao enviar email:', error);
    throw error;
  }
};

export default transporter;
