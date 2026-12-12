import nodemailer from 'nodemailer';
import config from '../config/env';

const transporter = config.smtp.host ?
    nodemailer.createTransport(
        { host: config.smtp.host,
            port: config.smtp.port,
            auth: { user: config.smtp.user, pass: config.smtp.pass },
        }): null;

type EmailOptions = { to: string; subject: string; html: string };

export const sendEmail = async ({ to, subject, html}: EmailOptions): Promise<void> =>
    { if(!transporter) {
       console.log(`[email skipped, no SMTP host] ${subject} -> ${to}`); 
       return;
    }
    try {
        await transporter.sendMail({ from: config.smtp.from, to, subject, html });
    } catch (error) {
        console.error('Email failed', error)
    }
    }