const nodemailer = require('nodemailer');

let transporter;

if (process.env.SMTP_HOST) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER
      ? {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        }
      : undefined,
  });
} else {
  transporter = nodemailer.createTransport({
    jsonTransport: true,
  });
  console.warn('[mail] SMTP configuration missing; emails will be logged in JSON transport.');
}

module.exports = transporter;
