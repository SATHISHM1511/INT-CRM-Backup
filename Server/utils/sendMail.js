import nodemailer from "nodemailer";


const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST ? process.env.SMTP_HOST.trim() : 'smtp.gmail.com',
  port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT.trim()) : 587,
  secure: process.env.SMTP_PORT && parseInt(process.env.SMTP_PORT) === 465 ? true : (process.env.SMTP_SECURE === 'true'),
  auth: {
    user: process.env.EMAIL_USER ? process.env.EMAIL_USER.trim() : null,
    pass: process.env.EMAIL_PASS ? process.env.EMAIL_PASS.trim() : null
  },
  tls: {
    rejectUnauthorized: false
  }
});

// Verify Transporter on Load
transporter.verify((error, success) => {
  if (error) {
    console.error("❌ SMTP Connection Error:", error);
  } else {
    console.log("✅ SMTP Transporter Verified & Ready");
    console.log(`📧 Configured: ${process.env.SMTP_HOST}:${process.env.SMTP_PORT} (${process.env.EMAIL_USER})`);
  }
});

export default async function sendMail(to, subject, htmlContent, textContent, cc) {
  console.log(`📩 Preparing to send email to: ${to} | Subject: ${subject}`);

  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.error("❌ MISSING EMAIL CREDENTIALS in .env");
    throw new Error("Missing EMAIL_USER or EMAIL_PASS");
  }

  const mailOptions = {
    from: process.env.EMAIL_USER,
    to,
    cc,
    subject,
    text: textContent,
    html: htmlContent
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`✅ Email Sent Successfully! MessageID: ${info.messageId}`);
    return info;
  } catch (error) {
    console.error(`❌ SendMail FAILED: ${error.message}`);
    throw error;
  }
}
