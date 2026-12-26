// CertiTrust Secure Local Backend Server
// Node.js HTTP Server for static file serving & secure Pinata IPFS proxy

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Load .env FIRST using the installed dotenv package — must run before any process.env access
try {
  require('dotenv').config({ path: path.join(__dirname, '.env') });
  console.log('[Server] dotenv loaded .env successfully.');
} catch (e) {
  console.warn('[Server] dotenv not available, falling back to manual .env parser.');
}

let nodemailer = null;
try {
  nodemailer = require('nodemailer');
} catch (e) {
  console.warn('[Server] Nodemailer not found. Install it with: npm install nodemailer');
}

const PORT = process.env.PORT || 3000;
const ENV_PATH = path.join(__dirname, '.env');

// In-memory OTP storage with hashing, expiration, and rate-limiting
// Map<identifier, { hash, expiresAt, attempts, lastRequestedAt }>
const otpStore = new Map();

// Helper to get SMTP transporter
function getEmailTransporter() {
  if (!nodemailer) {
    try {
      nodemailer = require('nodemailer');
    } catch (e) {
      throw new Error('Nodemailer library is not installed.');
    }
  }

  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = (process.env.SMTP_USER || process.env.GMAIL_USER || process.env.EMAIL_USER || '').trim();
  const rawPass = process.env.SMTP_PASSWORD || process.env.SMTP_PASS || process.env.GMAIL_PASS || process.env.EMAIL_PASS || process.env.GMAIL_APP_PASSWORD || '';
  const pass = rawPass.replace(/\s+/g, '').trim();

  if (!user || !pass) {
    throw new Error('SMTP credentials not configured. Please set SMTP_USER and SMTP_PASSWORD in .env.');
  }

  return nodemailer.createTransport({
    host: host,
    port: port,
    secure: port === 465, // true for 465, false for other ports
    auth: {
      user: user,
      pass: pass
    }
  });
}

// Helper: send OTP email
async function sendOtpEmailMessage(toEmail, otpCode, contextLabel = 'CertiTrust account') {
  const transporter = getEmailTransporter();
  const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@certitrust.com';

  const mailOptions = {
    from: `"CertiTrust Security" <${fromAddress}>`,
    to: toEmail,
    subject: 'CertiTrust Password Change Verification Code',
    text: `Hello,\n\nA password change was requested for your ${contextLabel}.\n\nYour OTP is:\n\n${otpCode}\n\nThis OTP expires in 5 minutes.\n\nIf you did not request this password change, please contact the CertiTrust administrator.\n\nRegards,\nCertiTrust`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 20px;">
          <div style="background: #2563eb; color: #ffffff; width: 36px; height: 36px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 18px; line-height: 36px; text-align: center;">C</div>
          <span style="font-size: 20px; font-weight: 700; color: #0f172a; margin-left: 8px;">CertiTrust</span>
        </div>
        <h2 style="font-size: 18px; color: #1e293b; margin-top: 0;">Password Change Verification Code</h2>
        <p style="color: #475569; font-size: 14px; line-height: 1.5;">
          Hello,<br><br>
          A password change was requested for your <strong>${contextLabel}</strong>.
        </p>
        <div style="margin: 24px 0; padding: 16px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; text-align: center;">
          <span style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; font-weight: 600; display: block; margin-bottom: 6px;">Your One-Time Passcode (OTP)</span>
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 0.25em; color: #2563eb; font-family: monospace;">${otpCode}</span>
        </div>
        <p style="color: #dc2626; font-size: 13px; font-weight: 500; margin: 12px 0;">
          ⏱ This OTP code is valid for 5 minutes and can only be used once.
        </p>
        <p style="color: #64748b; font-size: 13px; line-height: 1.4; border-top: 1px solid #e2e8f0; padding-top: 16px; margin-top: 20px;">
          If you did not request this password change, please contact your CertiTrust security administrator immediately.
        </p>
        <p style="color: #94a3b8; font-size: 12px; margin-top: 16px; margin-bottom: 0;">
          Regards,<br><strong>CertiTrust Security Team</strong>
        </p>
      </div>
    `
  };

  return await transporter.sendMail(mailOptions);
}

// Manual .env fallback parser (used only if dotenv is unavailable)
function loadEnv() {
  if (fs.existsSync(ENV_PATH)) {
    try {
      const content = fs.readFileSync(ENV_PATH, 'utf8');
      const lines = content.split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx !== -1) {
          const key = trimmed.slice(0, eqIdx).trim();
          const val = trimmed.slice(eqIdx + 1).trim();
          // Only set if not already set by dotenv and value is non-empty
          if (!process.env[key] && val) {
            process.env[key] = val;
          }
        }
      }
      console.log('[Server] Fallback .env parser completed.');
    } catch (e) {
      console.error('[Server] Notice loading .env:', e.message);
    }
  }
}

// Save environment variables back to .env
function saveEnv(updates) {
  let envMap = {};
  if (fs.existsSync(ENV_PATH)) {
    try {
      const content = fs.readFileSync(ENV_PATH, 'utf8');
      const lines = content.split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx !== -1) {
          const k = trimmed.slice(0, eqIdx).trim();
          const v = trimmed.slice(eqIdx + 1).trim();
          envMap[k] = v;
        }
      }
    } catch (e) {
      console.error('[Server] Could not read existing .env:', e.message);
    }
  }

  for (const [k, v] of Object.entries(updates)) {
    if (v !== undefined && v !== null) {
      envMap[k] = v;
      process.env[k] = v;
    }
  }

  const output = Object.entries(envMap).map(([k, v]) => `${k}=${v}`).join('\n') + '\n';
  fs.writeFileSync(ENV_PATH, output, 'utf8');
  console.log('[Server] .env configuration updated successfully.');
}

loadEnv(); // run fallback parser to catch any vars dotenv may have missed

// ── Startup SMTP Diagnostics (values are never logged, only boolean presence) ──
console.log('[SMTP] Checking SMTP configuration...');
console.log(`[SMTP] SMTP_USER configured:     ${Boolean(process.env.SMTP_USER && process.env.SMTP_USER.trim())}`);
console.log(`[SMTP] SMTP_PASSWORD configured: ${Boolean(process.env.SMTP_PASSWORD && process.env.SMTP_PASSWORD.trim())}`);
console.log(`[SMTP] SMTP_HOST configured:     ${Boolean(process.env.SMTP_HOST && process.env.SMTP_HOST.trim())}`);

// ── SMTP transporter startup verification (only runs when credentials are present) ──
if (
  nodemailer &&
  process.env.SMTP_USER && process.env.SMTP_USER.trim() &&
  process.env.SMTP_PASSWORD && process.env.SMTP_PASSWORD.trim()
) {
  (async () => {
    try {
      const verifyTransporter = getEmailTransporter();
      await verifyTransporter.verify();
      console.log('[SMTP] SMTP transporter configured successfully.');
    } catch (err) {
      console.error('[SMTP] SMTP transporter connection failed. Check SMTP_USER and SMTP_PASSWORD in .env.');
    }
  })();
} else {
  console.warn('[SMTP] SMTP credentials not configured. OTP emails will not be sent until SMTP_USER and SMTP_PASSWORD are set in .env.');
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

// Helper: read body as text or buffer
function getRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

// Helper: build Pinata authentication headers
function getPinataAuthHeaders(overrideConfig = {}) {
  const jwt = overrideConfig.jwt || process.env.PINATA_JWT;
  const apiKey = overrideConfig.apiKey || process.env.PINATA_API_KEY;
  const apiSecret = overrideConfig.apiSecret || process.env.PINATA_API_SECRET;

  const headers = {};
  if (jwt) {
    headers['Authorization'] = `Bearer ${String(jwt).replace(/\s/g, '')}`;
  } else if (apiKey && apiSecret) {
    headers['pinata_api_key'] = apiKey.trim();
    headers['pinata_secret_api_key'] = apiSecret.trim();
  }
  return headers;
}

// API Handler
async function handleApiRequest(req, res, parsedUrl) {
  const method = req.method.toUpperCase();
  const pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/';

  // Comprehensive CORS and Private Network Access headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept, X-Requested-With, Origin');
  res.setHeader('Access-Control-Expose-Headers', '*');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Max-Age', '86400');

  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Supabase & Per-University Config Helpers
  const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://jrwdmlihfpldwdjdcrid.supabase.co').replace(/\/+$/, '');
  const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || 'sb_publishable_DrGCnuJGI_J3mZij14GPmQ_o6_HZ2Pd';
  const KLU_UNIVERSITY_ID = 'aca56cf9-dde2-4a4f-b62f-0af2401c478f';

  async function supabaseFetch(pathWithQuery, options = {}) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathWithQuery}`, {
      ...options,
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    return { ok: res.ok, status: res.status, data };
  }

  const SESSION_SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update((process.env.PINATA_API_SECRET || 'certitrust-dev-secret') + (process.env.SUPABASE_SERVICE_ROLE_KEY || '')).digest('hex');

  function signUniversityToken(universityId, username, ttlMs = 12 * 60 * 60 * 1000) {
    const payload = { universityId, username, exp: Date.now() + ttlMs };
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
  }

  function verifyUniversityToken(token) {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    try {
      const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
      if (!payload || !payload.universityId || !payload.exp || Date.now() > payload.exp) return null;
      return payload;
    } catch (e) {
      return null;
    }
  }

  function parseCookies(req) {
    const list = {};
    const rc = req.headers.cookie;
    if (!rc) return list;
    rc.split(';').forEach(cookie => {
      const parts = cookie.split('=');
      const key = parts.shift().trim();
      const val = decodeURIComponent(parts.join('='));
      if (key) list[key] = val;
    });
    return list;
  }

  function isHttpsRequest(req) {
    return Boolean(req.socket && req.socket.encrypted) || (req.headers['x-forwarded-proto'] === 'https');
  }

  async function verifyUniversityOwnership(req, requestedUniversityId) {
    const cookies = parseCookies(req);
    const token = cookies['certitrust_session'] || '';
    const payload = verifyUniversityToken(token);
    if (!payload) {
      return { valid: false, status: 401, error: 'Unauthorized: Missing, invalid, or expired session cookie.' };
    }
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE') {
      const csrfCookie = cookies['certitrust_csrf'] || '';
      const csrfHeader = (req.headers['x-csrf-token'] || '').trim();
      if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
        return { valid: false, status: 403, error: 'Forbidden: Invalid or missing CSRF token.' };
      }
    }
    if (requestedUniversityId && String(requestedUniversityId).trim() !== payload.universityId) {
      return { valid: false, status: 403, error: 'Forbidden: Cross-university access denied.' };
    }
    const { ok, data } = await supabaseFetch(`universities?id=eq.${encodeURIComponent(payload.universityId)}&select=id,name,username,status`);
    if (!ok || !Array.isArray(data) || data.length === 0) {
      return { valid: false, status: 403, error: 'Unauthorized: University account not found.' };
    }
    return { valid: true, university: data[0] };
  }

  // POST /api/university/login - issues HttpOnly, SameSite=Strict session cookie + CSRF cookie
  if (pathname === '/api/university/login' && method === 'POST') {
    try {
      const rawBody = await getRequestBody(req);
      const { username, password } = JSON.parse(rawBody.toString('utf8'));
      if (!username || !password) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Username and password are required.' }));
        return;
      }
      const { ok, data } = await supabaseFetch(`universities?username=eq.${encodeURIComponent(String(username).trim())}&select=id,name,username,password,status`);
      if (!ok || !Array.isArray(data) || data.length === 0 || data[0].password !== password) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Invalid university credentials.' }));
        return;
      }
      const uni = data[0];
      const token = signUniversityToken(uni.id, uni.username);
      const csrfToken = crypto.randomBytes(24).toString('hex');
      const secureFlag = isHttpsRequest(req) ? '; Secure' : '';
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Set-Cookie': [
          `certitrust_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Strict; Max-Age=43200${secureFlag}`,
          `certitrust_csrf=${encodeURIComponent(csrfToken)}; Path=/; SameSite=Strict; Max-Age=43200${secureFlag}`
        ]
      });
      res.end(JSON.stringify({
        success: true,
        university: { id: uni.id, name: uni.name, username: uni.username, status: uni.status }
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: 'Login error.' }));
    }
    return;
  }

  // POST /api/university/logout - clears HttpOnly session & CSRF cookies
  if (pathname === '/api/university/logout' && method === 'POST') {
    const secureFlag = isHttpsRequest(req) ? '; Secure' : '';
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Set-Cookie': [
        `certitrust_session=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0${secureFlag}`,
        `certitrust_csrf=; Path=/; SameSite=Strict; Max-Age=0${secureFlag}`
      ]
    });
    res.end(JSON.stringify({ success: true, message: 'Logged out.' }));
    return;
  }

  async function getUniversityConfig(uniId) {
    const { ok, data } = await supabaseFetch(`university_configs?university_id=eq.${encodeURIComponent(uniId)}&select=*`);
    let row = (ok && Array.isArray(data) && data.length > 0) ? data[0] : null;
    // Preserve Kalasalingam's existing .env credentials exclusively for KLU if DB row is not yet populated
    if (uniId === KLU_UNIVERSITY_ID) {
      const envJwt = (process.env.PINATA_JWT || '').replace(/\s/g, '');
      const envKey = (process.env.PINATA_API_KEY || '').trim();
      const envSec = (process.env.PINATA_API_SECRET || '').trim();
      const envGw = (process.env.PINATA_GATEWAY || 'https://azure-giant-rodent-714.mypinata.cloud').replace(/\/+$/, '');
      if (!row) {
        row = {
          university_id: KLU_UNIVERSITY_ID,
          contract_address: '0x1CE97eD82264E3df8d3315279A0cEeb28EbAa462',
          pinata_jwt: envJwt,
          pinata_api_key: envKey,
          pinata_api_secret: envSec,
          pinata_gateway: envGw,
          status: 'Configured'
        };
      } else {
        if (!row.pinata_jwt && envJwt) row.pinata_jwt = envJwt;
        if (!row.pinata_api_key && envKey) row.pinata_api_key = envKey;
        if (!row.pinata_api_secret && envSec) row.pinata_api_secret = envSec;
        if (!row.pinata_gateway) row.pinata_gateway = envGw;
        if (!row.contract_address) row.contract_address = '0x1CE97eD82264E3df8d3315279A0cEeb28EbAa462';
      }
    }
    return row;
  }

  function buildPinataHeadersFromConfig(cfg) {
    if (!cfg) return {};
    const jwt = (cfg.pinata_jwt || '').replace(/\s/g, '');
    const apiKey = (cfg.pinata_api_key || '').trim();
    const apiSecret = (cfg.pinata_api_secret || '').trim();
    if (jwt) return { 'Authorization': `Bearer ${jwt}` };
    if (apiKey && apiSecret) return { 'pinata_api_key': apiKey, 'pinata_secret_api_key': apiSecret };
    return {};
  }

  // 0. GET / POST /api/university/config
  if (pathname === '/api/university/config' && method === 'GET') {
    const queryUniId = parsedUrl.searchParams.get('universityId');
    const auth = await verifyUniversityOwnership(req, queryUniId);
    if (!auth.valid) {
      res.writeHead(auth.status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: auth.error }));
      return;
    }
    const cfg = await getUniversityConfig(auth.university.id);
    const hasJwt = Boolean(cfg && cfg.pinata_jwt);
    const hasApiKey = Boolean(cfg && cfg.pinata_api_key && cfg.pinata_api_secret);
    const apiKey = (cfg && cfg.pinata_api_key) || '';
    const maskedKey = apiKey ? (apiKey.slice(0, 4) + '••••••••' + apiKey.slice(-4)) : '';
    const gateway = ((cfg && cfg.pinata_gateway) || 'https://azure-giant-rodent-714.mypinata.cloud').replace(/\/+$/, '');
    const contractAddress = (cfg && cfg.contract_address) || '';
    const isConfigured = Boolean(contractAddress && (hasJwt || hasApiKey));
    const status = (cfg && cfg.status) || (isConfigured ? 'Configured' : 'Not Configured');

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      universityId: auth.university.id,
      contractAddress,
      gateway,
      hasJwt,
      hasApiKey,
      maskedApiKey: maskedKey,
      configured: isConfigured,
      status
    }));
    return;
  }

  if (pathname === '/api/university/config' && method === 'POST') {
    try {
      const rawBody = await getRequestBody(req);
      const body = JSON.parse(rawBody.toString('utf8'));
      const auth = await verifyUniversityOwnership(req, body.universityId);
      if (!auth.valid) {
        res.writeHead(auth.status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: auth.error }));
        return;
      }

      const existing = await getUniversityConfig(auth.university.id) || {};
      const updates = {
        university_id: auth.university.id,
        contract_address: body.contractAddress !== undefined ? String(body.contractAddress).trim() : (existing.contract_address || ''),
        pinata_api_key: body.apiKey !== undefined && body.apiKey !== '' ? String(body.apiKey).trim() : (existing.pinata_api_key || ''),
        pinata_api_secret: body.apiSecret !== undefined && body.apiSecret !== '' ? String(body.apiSecret).trim() : (existing.pinata_api_secret || ''),
        pinata_jwt: body.jwt !== undefined && body.jwt !== '' ? String(body.jwt).replace(/\s/g, '') : (existing.pinata_jwt || ''),
        pinata_gateway: body.gateway ? String(body.gateway).trim().replace(/\/+$/, '') : (existing.pinata_gateway || 'https://azure-giant-rodent-714.mypinata.cloud'),
        updated_at: new Date().toISOString()
      };

      const hasPinata = Boolean(updates.pinata_jwt || (updates.pinata_api_key && updates.pinata_api_secret));
      if (body.apiKey || body.apiSecret || body.jwt) {
        const testHeaders = buildPinataHeadersFromConfig(updates);
        const testRes = await fetch('https://api.pinata.cloud/data/testAuthentication', { method: 'GET', headers: testHeaders });
        if (!testRes.ok) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, message: `Invalid Pinata credentials (HTTP ${testRes.status}).` }));
          return;
        }
      }

      updates.status = (updates.contract_address && hasPinata) ? 'Configured' : 'Not Configured';

      const upsertRes = await supabaseFetch('university_configs?on_conflict=university_id', {
        method: 'POST',
        headers: { 'Prefer': 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(updates)
      });

      if (!upsertRes.ok) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Failed to save configuration to database.' }));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        message: 'University configuration saved securely.',
        status: updates.status,
        contractAddress: updates.contract_address,
        gateway: updates.pinata_gateway
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: 'Failed to save configuration: ' + err.message }));
    }
    return;
  }

  // 1. GET /api/pinata/status
  if (pathname === '/api/pinata/status' && method === 'GET') {
    const queryUniId = parsedUrl.searchParams.get('universityId');
    const auth = await verifyUniversityOwnership(req, queryUniId);
    if (!auth.valid) {
      res.writeHead(auth.status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ configured: false, message: auth.error }));
      return;
    }
    const cfg = await getUniversityConfig(auth.university.id);
    const hasJwt = Boolean(cfg && cfg.pinata_jwt);
    const hasApiKey = Boolean(cfg && cfg.pinata_api_key && cfg.pinata_api_secret);
    const apiKey = (cfg && cfg.pinata_api_key) || '';
    const maskedKey = apiKey ? (apiKey.slice(0, 4) + '••••••••' + apiKey.slice(-4)) : '';
    const gateway = ((cfg && cfg.pinata_gateway) || 'https://azure-giant-rodent-714.mypinata.cloud').replace(/\/+$/, '');

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      configured: hasJwt || hasApiKey,
      gateway: gateway,
      hasJwt: hasJwt,
      hasApiKey: hasApiKey,
      maskedApiKey: maskedKey
    }));
    return;
  }

  // 2. POST /api/pinata/test
  if (pathname === '/api/pinata/test' && method === 'POST') {
    try {
      const rawBody = await getRequestBody(req);
      let payload = {};
      try {
        if (rawBody.length > 0) payload = JSON.parse(rawBody.toString('utf8'));
      } catch (e) {
        payload = {};
      }

      const auth = await verifyUniversityOwnership(req, payload.universityId);
      let headers = {};
      if (payload.jwt || (payload.apiKey && payload.apiSecret)) {
        headers = getPinataAuthHeaders(payload);
      } else if (auth.valid) {
        const cfg = await getUniversityConfig(auth.university.id);
        headers = buildPinataHeadersFromConfig(cfg);
      }
      if (Object.keys(headers).length === 0) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: "Pinata credentials not configured." }));
        return;
      }

      const pinataRes = await fetch('https://api.pinata.cloud/data/testAuthentication', {
        method: 'GET',
        headers: headers
      });

      if (pinataRes.ok) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, message: "Pinata Connected" }));
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: `Pinata Connection Failed (HTTP ${pinataRes.status})` }));
      }
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: "Pinata Connection Failed: Network error" }));
    }
    return;
  }

  // 3. POST /api/pinata/config
  if (pathname === '/api/pinata/config' && method === 'POST') {
    try {
      const rawBody = await getRequestBody(req);
      const { universityId, apiKey, apiSecret, jwt, gateway } = JSON.parse(rawBody.toString('utf8'));
      const auth = await verifyUniversityOwnership(req, universityId);
      if (!auth.valid) {
        res.writeHead(auth.status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: auth.error }));
        return;
      }

      // Validate credentials against Pinata first
      const testHeaders = getPinataAuthHeaders({ apiKey, apiSecret, jwt });
      if (Object.keys(testHeaders).length === 0) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: "Please provide either JWT or API Key + Secret." }));
        return;
      }

      const testRes = await fetch('https://api.pinata.cloud/data/testAuthentication', {
        method: 'GET',
        headers: testHeaders
      });

      if (!testRes.ok) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: `Invalid Pinata credentials (HTTP ${testRes.status}).` }));
        return;
      }

      const existing = await getUniversityConfig(auth.university.id) || {};
      const updates = {
        university_id: auth.university.id,
        contract_address: existing.contract_address || '',
        pinata_api_key: (apiKey !== undefined && apiKey !== null) ? String(apiKey).trim() : (existing.pinata_api_key || ''),
        pinata_api_secret: (apiSecret !== undefined && apiSecret !== null) ? String(apiSecret).trim() : (existing.pinata_api_secret || ''),
        pinata_jwt: (jwt !== undefined && jwt !== null) ? String(jwt).replace(/\s/g, '') : (existing.pinata_jwt || ''),
        pinata_gateway: (gateway !== undefined && gateway !== null && String(gateway).trim()) ? String(gateway).trim().replace(/\/+$/, '') : (existing.pinata_gateway || 'https://azure-giant-rodent-714.mypinata.cloud'),
        updated_at: new Date().toISOString()
      };
      updates.status = (updates.contract_address && (updates.pinata_jwt || (updates.pinata_api_key && updates.pinata_api_secret))) ? 'Configured' : 'Not Configured';

      await supabaseFetch('university_configs?on_conflict=university_id', {
        method: 'POST',
        headers: { 'Prefer': 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(updates)
      });

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        message: "Pinata configuration validated and saved securely.",
        gateway: updates.pinata_gateway
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: "Failed to save configuration: " + err.message }));
    }
    return;
  }

  // 4. POST /api/pinata/upload
  if (pathname === '/api/pinata/upload' && method === 'POST') {
    try {
      const contentType = req.headers['content-type'] || '';
      const queryUniId = parsedUrl.searchParams.get('universityId');
      const auth = await verifyUniversityOwnership(req, queryUniId);
      if (!auth.valid) {
        res.writeHead(auth.status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: auth.error }));
        return;
      }
      const cfg = await getUniversityConfig(auth.university.id);
      const authHeaders = buildPinataHeadersFromConfig(cfg);

      if (Object.keys(authHeaders).length === 0) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: "Pinata is not configured on the backend." }));
        return;
      }

      // Approach A: JSON payload with base64 dataUrl/binary
      if (contentType.includes('application/json')) {
        const rawBody = await getRequestBody(req);
        const { dataUrl, filename, metadata } = JSON.parse(rawBody.toString('utf8'));

        if (!dataUrl) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, message: "No dataUrl provided for upload." }));
          return;
        }

        const matches = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
        let mime = 'application/octet-stream';
        let buffer;

        if (matches) {
          mime = matches[1];
          buffer = Buffer.from(matches[2], 'base64');
        } else {
          buffer = Buffer.from(dataUrl, 'base64');
        }

        const fileName = filename || `cert_${Date.now()}`;
        const formData = new FormData();
        const fileBlob = new Blob([buffer], { type: mime });
        formData.append('file', fileBlob, fileName);

        const pinataMetadata = {
          name: fileName,
          keyvalues: {
            app: 'CertiTrust',
            uploaded_at: new Date().toISOString(),
            ...(metadata || {})
          }
        };
        formData.append('pinataMetadata', JSON.stringify(pinataMetadata));
        formData.append('pinataOptions', JSON.stringify({ cidVersion: 0 }));

        const pinataRes = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
          method: 'POST',
          headers: authHeaders,
          body: formData
        });

        if (!pinataRes.ok) {
          const errText = await pinataRes.text();
          res.writeHead(pinataRes.status, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, message: "Pinata upload failed" }));
          return;
        }

        const pinataData = await pinataRes.json();
        const gateway = (process.env.PINATA_GATEWAY || 'https://azure-giant-rodent-714.mypinata.cloud').replace(/\/+$/, '');
        const gatewayUrl = `${gateway}/ipfs/${pinataData.IpfsHash}`;

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          ipfsHash: pinataData.IpfsHash,
          gatewayUrl: gatewayUrl,
          pinSize: pinataData.PinSize,
          timestamp: pinataData.Timestamp
        }));
        return;
      }

      // Approach B: Multipart stream forwarding
      if (contentType.includes('multipart/form-data')) {
        const pinataHeaders = {
          ...authHeaders,
          'content-type': req.headers['content-type']
        };

        const pinataRes = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
          method: 'POST',
          headers: pinataHeaders,
          body: req,
          duplex: 'half'
        });

        const data = await pinataRes.json();
        if (!pinataRes.ok) {
          res.writeHead(pinataRes.status, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, message: "Pinata multipart upload failed" }));
          return;
        }

        const gateway = (process.env.PINATA_GATEWAY || 'https://azure-giant-rodent-714.mypinata.cloud').replace(/\/+$/, '');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          ipfsHash: data.IpfsHash,
          gatewayUrl: `${gateway}/ipfs/${data.IpfsHash}`,
          pinSize: data.PinSize,
          timestamp: data.Timestamp
        }));
        return;
      }

      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: "Unsupported Content-Type. Use application/json or multipart/form-data." }));

    } catch (err) {
      console.error("[Server] Upload error:", err.message);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: "Upload failed: " + err.message }));
    }
    return;
  }

  // 5. POST /api/send-password-reset-otp
  if (pathname === '/api/send-password-reset-otp' && method === 'POST') {
    try {
      const rawBody = await getRequestBody(req);
      let payload = {};
      try {
        payload = JSON.parse(rawBody.toString('utf8'));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: "Invalid JSON payload." }));
        return;
      }

      const { universityId, email: directEmail, contextLabel } = payload;
      let targetEmail = (directEmail || '').trim().toLowerCase();
      let institutionLabel = contextLabel || 'CertiTrust University Account';

      // If universityId provided, fetch actual registered email from Supabase to guarantee authenticity
      if (universityId) {
        const supabaseUrl = process.env.SUPABASE_URL || 'https://jrwdmlihfpldwdjdcrid.supabase.co';
        const supabaseKey = process.env.SUPABASE_KEY || 'sb_publishable_DrGCnuJGI_J3mZij14GPmQ_o6_HZ2Pd';

        try {
          const fetchRes = await fetch(`${supabaseUrl}/rest/v1/universities?id=eq.${encodeURIComponent(universityId)}&select=id,name,email,username`, {
            headers: {
              'apikey': supabaseKey,
              'Authorization': `Bearer ${supabaseKey}`
            }
          });
          if (fetchRes.ok) {
            const rows = await fetchRes.json();
            if (rows && rows.length > 0 && rows[0].email) {
              targetEmail = rows[0].email.trim().toLowerCase();
              if (rows[0].name) institutionLabel = `${rows[0].name} Registry Account`;
            }
          }
        } catch (dbErr) {
          console.warn('[Server] Notice querying Supabase for university email:', dbErr.message);
        }
      }

      if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: "A valid registered email address is required to dispatch the OTP." }));
        return;
      }

      // Rate limiting: 30 seconds cooldown between consecutive OTP requests for the same email
      const storeKey = universityId || targetEmail;
      const existing = otpStore.get(storeKey);
      const now = Date.now();
      if (existing && (now - existing.lastRequestedAt) < 30000) {
        const waitSec = Math.ceil((30000 - (now - existing.lastRequestedAt)) / 1000);
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: `Please wait ${waitSec} seconds before requesting a new OTP.` }));
        return;
      }

      // Generate cryptographically secure 6-digit OTP
      const otpCode = crypto.randomInt(100000, 999999).toString();
      // Store SHA-256 hash of OTP for secure matching
      const otpHash = crypto.createHash('sha256').update(otpCode).digest('hex');

      otpStore.set(storeKey, {
        hash: otpHash,
        targetEmail: targetEmail,
        expiresAt: now + (5 * 60 * 1000), // 5 minutes expiration
        attempts: 0,
        lastRequestedAt: now
      });

      console.log(`[Server] OTP generated for identifier: ${universityId || 'email-target'}`);

      // Check if SMTP is configured
      const smtpConfigured = Boolean(
        process.env.SMTP_USER && process.env.SMTP_USER.trim() &&
        process.env.SMTP_PASSWORD && process.env.SMTP_PASSWORD.trim()
      );

      // Compute masked email for UI display (e.g. u***@example.com)
      const parts = targetEmail.split('@');
      const maskedName = parts[0].length <= 2 ? parts[0][0] + '***' : parts[0][0] + '***' + parts[0].slice(-1);
      const maskedEmail = `${maskedName}@${parts[1]}`;

      if (smtpConfigured) {
        // Dispatch real email via SMTP
        try {
          await sendOtpEmailMessage(targetEmail, otpCode, institutionLabel);
          console.log(`[Server] OTP email dispatched successfully to registered contact.`);
        } catch (mailErr) {
          console.error(`[Server] SMTP Delivery warning:`, mailErr.message);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            message: `Unable to deliver OTP email (${mailErr.message}). Please check SMTP credentials in .env.`
          }));
          return;
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          message: "OTP verification code sent to the registered email address.",
          maskedEmail: maskedEmail,
          expiresInSeconds: 300
        }));
      } else {
        // SMTP not configured — return OTP directly so admin can use it without email
        console.log(`[Server] SMTP not configured. Returning OTP directly to admin dashboard for manual use.`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          message: "SMTP email not configured. Use the OTP code shown below.",
          maskedEmail: maskedEmail,
          expiresInSeconds: 300,
          devOtp: otpCode,
          smtpNotConfigured: true
        }));
      }
    } catch (err) {
      console.error("[Server] Error in send-password-reset-otp:", err.message);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: "Internal error processing OTP request." }));
    }
    return;
  }

  // 6. POST /api/verify-password-reset-otp
  if (pathname === '/api/verify-password-reset-otp' && method === 'POST') {
    try {
      const rawBody = await getRequestBody(req);
      let payload = {};
      try {
        payload = JSON.parse(rawBody.toString('utf8'));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: "Invalid JSON payload." }));
        return;
      }

      const { universityId, email: directEmail, otp } = payload;
      const storeKey = universityId || (directEmail || '').trim().toLowerCase();
      const codeInput = (otp || '').trim();

      if (!storeKey || !codeInput) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: "University/email identifier and OTP code are required." }));
        return;
      }

      const record = otpStore.get(storeKey);
      if (!record) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: "No active OTP request found or code was already used. Please request a new OTP." }));
        return;
      }

      const now = Date.now();
      if (now > record.expiresAt) {
        otpStore.delete(storeKey);
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: "OTP code has expired (5 minute limit). Please request a new OTP." }));
        return;
      }

      if (record.attempts >= 5) {
        otpStore.delete(storeKey);
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: "Maximum verification attempts exceeded. Please request a new OTP." }));
        return;
      }

      record.attempts += 1;
      const inputHash = crypto.createHash('sha256').update(codeInput).digest('hex');

      if (inputHash !== record.hash) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: false,
          message: `Incorrect OTP code. ${5 - record.attempts} attempts remaining.`
        }));
        return;
      }

      // One-time use: invalidate upon successful verification
      otpStore.delete(storeKey);
      console.log(`[Server] OTP successfully verified for identifier: ${universityId || 'email-target'}`);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        message: "OTP verified successfully. Password modification authorized."
      }));
    } catch (err) {
      console.error("[Server] Error in verify-password-reset-otp:", err.message);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: "Internal error verifying OTP." }));
    }
    return;
  }

  // Unhandled API Route
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: "Endpoint not found" }));
}

// Main HTTP Server
const server = http.createServer((req, res) => {
  // Set global CORS and Private Network Access headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept, X-Requested-With, Origin');
  res.setHeader('Access-Control-Expose-Headers', '*');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Max-Age', '86400');

  if (req.method.toUpperCase() === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Use WHATWG URL API instead of deprecated url.parse()
  let parsedUrl;
  try {
    parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad Request');
    return;
  }

  // Route API requests
  if (parsedUrl.pathname.startsWith('/api/')) {
    // Adapt parsedUrl to match legacy shape used by handleApiRequest
    handleApiRequest(req, res, parsedUrl);
    return;
  }

  // Static File Serving
  let reqPath = parsedUrl.pathname;
  if (reqPath === '/' || reqPath === '') reqPath = '/index.html';

  const safePath = path.normalize(decodeURIComponent(reqPath)).replace(/^(\.\.[\/\\])+/, '');
  const filePath = path.join(__dirname, safePath);

  // Prevent path traversal
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Access Denied');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`CertiTrust Server active at: http://localhost:${PORT}`);
    console.log(`Secure Pinata IPFS proxy ready under: /api/pinata/*`);
    console.log(`====================================================`);
  });
}

module.exports = (req, res) => {
  server.emit('request', req, res);
};
