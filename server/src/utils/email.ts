import nodemailer from "nodemailer";
import config from "../config/env";

const transporter = config.smtp.host
  ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
      },
    })
  : null;

type EmailOptions = {
  to: string;
  subject: string;
  html: string;
};

export const sendEmail = async ({
  to,
  subject,
  html,
}: EmailOptions): Promise<void> => {
  if (!transporter) {
    throw new Error(
      "SMTP is not configured. Check your environment variables.",
    );
  }

  try {
    await transporter.sendMail({
      from: config.smtp.from,
      to,
      subject,
      html,
    });

    console.log(`Email sent successfully: ${subject} -> ${to}`);
  } catch (error) {
    console.error("Email delivery failed:", error);
    throw error;
  }
};
