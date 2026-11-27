const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const ROOT_DIR = __dirname;

// Simple .env parser
const envPath = path.join(ROOT_DIR, '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  });
}

const PORT = process.env.PORT || 3000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

function resolveLocalPath(reqPath) {
  let cleanPath = decodeURIComponent(reqPath).replace(/^\/+/, '');
  
  if (cleanPath === '' || cleanPath.endsWith('/')) {
    cleanPath += 'index.html';
  }

  const directPath = path.join(ROOT_DIR, cleanPath);
  if (fs.existsSync(directPath) && fs.statSync(directPath).isFile()) {
    return directPath;
  }

  const htmlPath = path.join(ROOT_DIR, `${cleanPath}.html`);
  if (fs.existsSync(htmlPath) && fs.statSync(htmlPath).isFile()) {
    return htmlPath;
  }

  const dirIndexPath = path.join(ROOT_DIR, cleanPath, 'index.html');
  if (fs.existsSync(dirIndexPath) && fs.statSync(dirIndexPath).isFile()) {
    return dirIndexPath;
  }

  return null;
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  // Set CORS headers for API requests
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  // API Contact Form Endpoint (POST /api/contact)
  if (req.method === 'POST' && (pathname === '/api/contact' || pathname === '/contact-submit')) {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 1e6) { // 1MB payload limit
        req.destroy();
      }
    });

    req.on('end', async () => {
      try {
        let data = {};
        const contentType = req.headers['content-type'] || '';
        if (contentType.includes('application/json')) {
          data = JSON.parse(body || '{}');
        } else {
          const querystring = require('querystring');
          data = querystring.parse(body);
        }

        const name = (data.name || '').trim();
        const email = (data.email || '').trim();
        const phone = (data.phone || '').trim();
        const subject = (data.subject || 'Portfolio Inquiry').trim();
        const message = (data.message || '').trim();

        if (!name || !email || !message) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ 
            success: false, 
            message: 'Name, email, and message are required fields.' 
          }));
        }

        // Initialize nodemailer with user's SMTP credentials
        const nodemailer = require('nodemailer');
        const transporter = nodemailer.createTransport({
          host: process.env.MAIL_HOST || 'smtp.gmail.com',
          port: parseInt(process.env.MAIL_PORT || '587', 10),
          secure: false, // TLS
          auth: {
            user: process.env.MAIL_USERNAME || 'hariprasathkandhasamy99@gmail.com',
            pass: process.env.MAIL_PASSWORD || 'yrlvcmzdzealovdv'
          },
          tls: {
            rejectUnauthorized: false
          }
        });

        const fromAddress = process.env.MAIL_FROM_ADDRESS || 'hariprasathkandhasamy99@gmail.com';
        const fromName = process.env.MAIL_FROM_NAME || 'Hariprasath Portfolio';
        const toAddress = process.env.MAIL_USERNAME || 'hariprasathkandhasamy99@gmail.com';

        const mailOptions = {
          from: `"${fromName}" <${fromAddress}>`,
          to: toAddress,
          replyTo: `"${name}" <${email}>`,
          subject: `[Portfolio Inquiry] ${subject} - ${name}`,
          text: `New Portfolio Message Received\n\nName: ${name}\nEmail: ${email}\nPhone: ${phone || 'N/A'}\nSubject: ${subject}\n\nMessage:\n${message}\n\nSent at: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`,
          html: `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <style>
                body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0c0c0e; color: #f5f5f7; margin: 0; padding: 24px; }
                .card { max-width: 620px; margin: 0 auto; background: #18181b; border: 1px solid #27272a; border-radius: 18px; overflow: hidden; padding: 32px; box-shadow: 0 20px 40px rgba(0,0,0,0.5); }
                .header { border-bottom: 1px solid #27272a; padding-bottom: 20px; margin-bottom: 24px; }
                .badge { font-size: 11px; text-transform: uppercase; letter-spacing: 0.15em; font-weight: 700; color: #6366f1; background: rgba(99, 102, 241, 0.12); padding: 4px 10px; border-radius: 999px; border: 1px solid rgba(99, 102, 241, 0.25); display: inline-block; margin-bottom: 12px; }
                h1 { margin: 0 0 6px 0; font-size: 22px; color: #ffffff; font-weight: 700; }
                .sub { margin: 0; color: #a1a1aa; font-size: 14px; }
                .field-row { margin-bottom: 18px; }
                .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; color: #71717a; font-weight: 700; margin-bottom: 4px; }
                .value { font-size: 15px; color: #ffffff; font-weight: 500; }
                .msg-box { background: #27272a; border-radius: 12px; padding: 18px; margin: 24px 0; color: #e4e4e7; font-size: 15px; line-height: 1.6; white-space: pre-wrap; }
                .footer { border-top: 1px solid #27272a; padding-top: 18px; font-size: 12px; color: #71717a; display: flex; justify-content: space-between; }
                a { color: #38bdf8; text-decoration: none; }
              </style>
            </head>
            <body>
              <div class="card">
                <div class="header">
                  <span class="badge">Portfolio Contact Form</span>
                  <h1>New Message from ${name}</h1>
                  <p class="sub">Submitted via Portfolio Website Contact Form</p>
                </div>

                <div class="field-row">
                  <div class="label">Sender Name</div>
                  <div class="value">${name}</div>
                </div>

                <div class="field-row">
                  <div class="label">Email Address</div>
                  <div class="value"><a href="mailto:${email}">${email}</a></div>
                </div>

                ${phone ? `
                <div class="field-row">
                  <div class="label">Phone / WhatsApp</div>
                  <div class="value"><a href="https://wa.me/${phone.replace(/[^0-9]/g, '')}">${phone}</a></div>
                </div>
                ` : ''}

                <div class="field-row">
                  <div class="label">Inquiry Subject</div>
                  <div class="value">${subject}</div>
                </div>

                <div class="label">Message</div>
                <div class="msg-box">${message}</div>

                <div class="footer">
                  <span>To: Hariprasath B K</span>
                  <span>${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</span>
                </div>
              </div>
            </body>
            </html>
          `
        };

        const info = await transporter.sendMail(mailOptions);
        console.log(`[Mail Sent] Message ID: ${info.messageId} from ${email}`);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ 
          success: true, 
          message: 'Thank you! Your message has been sent successfully. Hariprasath will reply to your email shortly.' 
        }));
      } catch (err) {
        console.error('[Mail Send Error]:', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ 
          success: false, 
          message: 'Unable to deliver message right now. Please message directly on WhatsApp: +91 80565 64031' 
        }));
      }
    });
    return;
  }

  // Next.js optimized image handler: /_next/image?url=...
  if (pathname === '/_next/image') {
    const targetImageUrl = parsedUrl.query.url;
    if (targetImageUrl) {
      try {
        const decodedUrl = decodeURIComponent(targetImageUrl);
        const resolvedImage = resolveLocalPath(decodedUrl);
        if (resolvedImage) {
          const ext = path.extname(resolvedImage).toLowerCase();
          const contentType = MIME_TYPES[ext] || 'image/jpeg';
          res.writeHead(200, {
            'Content-Type': contentType,
            'Cache-Control': 'public, max-age=86400'
          });
          return fs.createReadStream(resolvedImage).pipe(res);
        }
      } catch (e) {
        console.error('Error resolving next image:', e.message);
      }
    }
  }

  // Redirect legacy /industries route to the combined Work & Industries page
  if (req.method === 'GET' && (pathname === '/industries' || pathname === '/industries.html')) {
    res.writeHead(302, { Location: '/work#sectors' });
    return res.end();
  }

  // Standard static file resolution
  const localFile = resolveLocalPath(pathname);
  if (localFile) {
    const ext = path.extname(localFile).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=3600'
    });
    return fs.createReadStream(localFile).pipe(res);
  }

  // SPA Route Fallback: serve index.html for page navigation
  const indexPath = path.join(ROOT_DIR, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache'
    });
    return fs.createReadStream(indexPath).pipe(res);
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('404 Not Found');
});

function startServer(portToTry) {
  server.listen(portToTry, () => {
    console.log(`\n======================================================`);
    console.log(`🚀 Full Stack Developer Portfolio running at: http://localhost:${portToTry}`);
    console.log(`📧 Contact Form Mailer Endpoint: POST http://localhost:${portToTry}/api/contact`);
    console.log(`======================================================\n`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`Port ${portToTry} in use, trying ${portToTry + 1}...`);
      startServer(portToTry + 1);
    } else {
      console.error('Server error:', err);
    }
  });
}

startServer(Number(PORT));
