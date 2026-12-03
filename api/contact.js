const nodemailer = require('nodemailer');

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const name = (body.name || '').trim();
    const email = (body.email || '').trim();
    const phone = (body.phone || '').trim();
    const subject = (body.subject || 'Portfolio Inquiry').trim();
    const message = (body.message || '').trim();

    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and message are required fields.'
      });
    }

    const user = process.env.MAIL_USERNAME;
    const pass = process.env.MAIL_PASSWORD;
    if (!user || !pass) {
      return res.status(500).json({
        success: false,
        message: 'Mail server environment variables are not configured.'
      });
    }

    const transporter = nodemailer.createTransport({
      host: process.env.MAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.MAIL_PORT || '587', 10),
      secure: false,
      auth: { user, pass },
      tls: { rejectUnauthorized: false }
    });

    const fromAddress = process.env.MAIL_FROM_ADDRESS || user;
    const fromName = process.env.MAIL_FROM_NAME || 'Hariprasath Portfolio';

    await transporter.sendMail({
      from: `"${fromName}" <${fromAddress}>`,
      to: user,
      replyTo: `"${name}" <${email}>`,
      subject: `[Portfolio Inquiry] ${subject} - ${name}`,
      text: `New Portfolio Message Received\n\nName: ${name}\nEmail: ${email}\nPhone: ${phone || 'N/A'}\nSubject: ${subject}\n\nMessage:\n${message}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#0c0c0e; color:#f5f5f7; padding:24px;">
          <div style="max-width:600px; margin:0 auto; background:#18181b; border:1px solid #27272a; border-radius:16px; padding:28px;">
            <h2 style="margin:0 0 8px; color:#fff;">New Message from ${escapeHtml(name)}</h2>
            <p style="margin:0 0 18px; color:#a1a1aa; font-size:14px;">Submitted via Portfolio Contact Form</p>
            <p><strong>Email:</strong> <a href="mailto:${escapeHtml(email)}" style="color:#38bdf8;">${escapeHtml(email)}</a></p>
            ${phone ? `<p><strong>Phone / WhatsApp:</strong> ${escapeHtml(phone)}</p>` : ''}
            <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
            <div style="background:#27272a; border-radius:12px; padding:16px; margin-top:16px; white-space:pre-wrap; color:#e4e4e7;">${escapeHtml(message)}</div>
          </div>
        </div>
      `
    });

    return res.status(200).json({
      success: true,
      message: 'Thank you! Your message has been sent successfully. Hariprasath will reply to your email shortly.'
    });
  } catch (err) {
    console.error('[api/contact error]:', err);
    return res.status(500).json({
      success: false,
      message: 'Unable to deliver message right now. Please message directly on WhatsApp: +91 80565 64031'
    });
  }
};
