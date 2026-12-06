import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../utils/logger';

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export async function sendMail(options: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<{ delivered: boolean; previewOnly: boolean }> {
  const tx = getTransporter();
  if (!tx) {
    logger.info(
      { to: options.to, subject: options.subject },
      'SMTP not configured; email recorded in server log only'
    );
    return { delivered: false, previewOnly: true };
  }

  try {
    await tx.sendMail({
      from: env.SMTP_FROM,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    });
    return { delivered: true, previewOnly: false };
  } catch (error) {
    logger.error({ error, to: options.to, subject: options.subject }, 'Email delivery failed');
    return { delivered: false, previewOnly: false };
  }
}
