import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();

let transporter = null;

async function getTransporter() {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass }
    });
    console.log('[Auth Mailer] Configured live SMTP mailer.');
  } else {
    // Ethereal / Test SMTP account fallback
    try {
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
      console.log('[Auth Mailer] Initialized Ethereal test SMTP account for authentication emails.');
    } catch (err) {
      console.warn('[Auth Mailer] Could not initialize test SMTP transporter:', err.message);
      // Create a dummy mock transport
      transporter = {
        sendMail: async (mailOptions) => {
          console.log('[Auth Mailer - Mock Delivery]', {
            to: mailOptions.to,
            subject: mailOptions.subject,
            preview: mailOptions.text
          });
          return { messageId: 'mock-' + Date.now() };
        }
      };
    }
  }
  return transporter;
}

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

/**
 * Send Email Verification link
 */
export async function sendVerificationEmail(email, name, token) {
  const verificationLink = `${CLIENT_URL}/verify-email?token=${token}&email=${encodeURIComponent(email)}`;
  const mailOptions = {
    from: `"Smart Library System" <${process.env.SMTP_FROM || 'no-reply@smartlibrary.edu'}>`,
    to: email,
    subject: 'Verify Your Email Address - Smart Library',
    text: `Hello ${name || 'User'},\n\nPlease verify your email address by visiting this link (valid for 24 hours):\n${verificationLink}\n\nIf you did not register for a Smart Library account, please disregard this message.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <h2 style="color: #6C5DD3;">Smart Library Account Verification</h2>
        <p>Hello <strong>${name || 'User'}</strong>,</p>
        <p>Thank you for registering. Please click the button below to verify your email address and activate your account. This link will expire in 24 hours.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${verificationLink}" style="background-color: #6C5DD3; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Verify Email Address</a>
        </div>
        <p style="font-size: 12px; color: #666;">Or copy and paste this link into your browser:</p>
        <p style="font-size: 12px; color: #6C5DD3; word-break: break-all;">${verificationLink}</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 11px; color: #999;">If you did not register for this account, please ignore this email.</p>
      </div>
    `
  };

  try {
    const mailer = await getTransporter();
    const info = await mailer.sendMail(mailOptions);
    console.log(`[Auth Mailer] Verification email dispatched to ${email}. MessageId: ${info.messageId}`);
    if (nodemailer.getTestMessageUrl && info.messageId && !info.messageId.startsWith('mock-')) {
      console.log(`[Auth Mailer] Ethereal Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
    }
    console.log(`[Auth Mailer DEV LINK] Verification Link: ${verificationLink}`);
    return true;
  } catch (err) {
    console.error('[Auth Mailer Error] Failed to send verification email:', err.message);
    return false;
  }
}

/**
 * Send Password Reset link
 */
export async function sendPasswordResetEmail(email, name, token) {
  const resetLink = `${CLIENT_URL}/reset-password/${token}?email=${encodeURIComponent(email)}`;
  const mailOptions = {
    from: `"Smart Library System" <${process.env.SMTP_FROM || 'no-reply@smartlibrary.edu'}>`,
    to: email,
    subject: 'Password Reset Request - Smart Library',
    text: `Hello ${name || 'User'},\n\nWe received a request to reset the password for your Smart Library account. Click this link to choose a new password (valid for 15 minutes):\n${resetLink}\n\nIf you did not request a password reset, please ignore this email. Your password will remain unchanged.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <h2 style="color: #6C5DD3;">Smart Library Password Reset</h2>
        <p>Hello <strong>${name || 'User'}</strong>,</p>
        <p>We received a request to reset your password. Click the button below to set a new password. For security reasons, this link expires in <strong>15 minutes</strong> and can only be used once.</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetLink}" style="background-color: #E53E3E; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Reset Password</a>
        </div>
        <p style="font-size: 12px; color: #666;">Or copy and paste this link into your browser:</p>
        <p style="font-size: 12px; color: #6C5DD3; word-break: break-all;">${resetLink}</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 11px; color: #999;">If you did not request this reset, your account is secure and you can disregard this email.</p>
      </div>
    `
  };

  try {
    const mailer = await getTransporter();
    const info = await mailer.sendMail(mailOptions);
    console.log(`[Auth Mailer] Password reset email dispatched to ${email}. MessageId: ${info.messageId}`);
    if (nodemailer.getTestMessageUrl && info.messageId && !info.messageId.startsWith('mock-')) {
      console.log(`[Auth Mailer] Ethereal Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
    }
    console.log(`[Auth Mailer DEV LINK] Reset Link: ${resetLink}`);
    return true;
  } catch (err) {
    console.error('[Auth Mailer Error] Failed to send password reset email:', err.message);
    return false;
  }
}
