// Supabase Database Wrapper for CertiTrust
// Interacts with Supabase CDN client

let cachedClient = null;
let cachedUrl = null;
let cachedKey = null;

function getSupabaseClient() {
  if (!window.supabase) {
    console.error("Supabase SDK is not loaded. Ensure http CDN script is loaded.");
    return null;
  }
  
  if (!cachedClient || cachedUrl !== window.SUPABASE_URL || cachedKey !== window.SUPABASE_KEY) {
    cachedUrl = window.SUPABASE_URL;
    cachedKey = window.SUPABASE_KEY;
    try {
      cachedClient = window.supabase.createClient(cachedUrl, cachedKey);
    } catch (e) {
      console.error("Error creating Supabase client: ", e);
      return null;
    }
  }
  return cachedClient;
}

// SHA-256 helper with secure context detector & pure JS fallback
async function calculateSHA256(file) {
  const arrayBuffer = await file.arrayBuffer();
  
  // Use native cryptographic engine if available (HTTPS or localhost contexts)
  if (window.crypto && window.crypto.subtle) {
    try {
      const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      return '0x' + hashHex;
    } catch (e) {
      console.warn("WebCrypto digest failed, falling back to JS library:", e);
    }
  }

  // Pure JavaScript SHA-256 implementation fallback (runs on raw HTTP LAN IP sessions)
  return sha256FallbackUint8(new Uint8Array(arrayBuffer));
}

function sha256FallbackUint8(buffer) {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  let H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];

  const l = buffer.length;
  const bitLen = l * 8;
  const padLen = 64 - ((l + 9) % 64);
  const totalLen = l + 1 + (padLen === 64 ? 0 : padLen) + 8;
  
  const padded = new Uint8Array(totalLen);
  padded.set(buffer);
  padded[l] = 0x80;
  
  const view = new DataView(padded.buffer);
  const lenHigh = Math.floor(bitLen / 0x100000000);
  const lenLow = bitLen % 0x100000000;
  view.setUint32(totalLen - 8, lenHigh);
  view.setUint32(totalLen - 4, lenLow);
  
  const W = new Uint32Array(64);
  
  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
        W[i] = view.getUint32(offset + (i * 4));
    }
    for (let i = 16; i < 64; i++) {
        const s0 = (rotateRight(W[i-15], 7) ^ rotateRight(W[i-15], 18) ^ (W[i-15] >>> 3));
        const s1 = (rotateRight(W[i-2], 17) ^ rotateRight(W[i-2], 19) ^ (W[i-2] >>> 10));
        W[i] = (W[i-16] + s0 + W[i-7] + s1) | 0;
    }
    
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
        const S1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + K[i] + W[i]) | 0;
        const S0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;
        
        h = g;
        g = f;
        f = e;
        e = (d + temp1) | 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) | 0;
    }
    
    H[0] = (H[0] + a) | 0;
    H[1] = (H[1] + b) | 0;
    H[2] = (H[2] + c) | 0;
    H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0;
    H[5] = (H[5] + f) | 0;
    H[6] = (H[6] + g) | 0;
    H[7] = (H[7] + h) | 0;
  }
  
  function rotateRight(val, amt) {
    return (val >>> amt) | (val << (32 - amt));
  }
  
  const hexParts = [];
  for (let i = 0; i < 8; i++) {
    let hex = (H[i] >>> 0).toString(16);
    while (hex.length < 8) hex = '0' + hex;
    hexParts.push(hex);
  }
  return '0x' + hexParts.join('');
}

// Dynamic UI Supabase Connection Setup Box
function injectSupabaseSettingsModal() {
  // Check if already injected
  if (document.getElementById('supabase-config-modal')) return;

  /* 
  // Add floats trigger button
  const configBtn = document.createElement('button');
  configBtn.id = 'supabase-settings-trigger';
  configBtn.innerHTML = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
  `;
  configBtn.style.position = 'fixed';
  configBtn.style.bottom = '20px';
  configBtn.style.right = '20px';
  configBtn.style.zIndex = '9999';
  configBtn.style.backgroundColor = 'var(--primary)';
  configBtn.style.color = 'white';
  configBtn.style.border = 'none';
  configBtn.style.borderRadius = '50px';
  configBtn.style.width = '46px';
  configBtn.style.height = '46px';
  configBtn.style.display = 'flex';
  configBtn.style.alignItems = 'center';
  configBtn.style.justifyContent = 'center';
  configBtn.style.cursor = 'pointer';
  configBtn.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.15)';
  configBtn.style.transition = 'transform 0.2s';
  configBtn.onmouseover = () => configBtn.style.transform = 'scale(1.08)';
  configBtn.onmouseout = () => configBtn.style.transform = 'scale(1)';
  configBtn.onclick = () => {
    document.getElementById('supabase-config-modal').style.display = 'flex';
  };
  document.body.appendChild(configBtn);
  */

  // Add settings modal
  const modal = document.createElement('div');
  modal.id = 'supabase-config-modal';
  modal.className = 'modal-overlay';
  modal.style.display = 'none';
  modal.style.position = 'fixed';
  modal.style.top = '0';
  modal.style.left = '0';
  modal.style.width = '100%';
  modal.style.height = '100%';
  modal.style.backgroundColor = 'rgba(15, 23, 42, 0.6)';
  modal.style.backdropFilter = 'blur(4px)';
  modal.style.zIndex = '10000';
  modal.style.justifyContent = 'center';
  modal.style.alignItems = 'center';

  modal.innerHTML = `
    <div class="modal-card" style="width: 100%; max-width: 500px; background: white; border-radius: var(--radius-lg); overflow: hidden; box-shadow: var(--shadow-lg);">
      <div class="modal-header" style="padding: 1.25rem 1.5rem; border-bottom: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center;">
        <h3 class="text-base font-bold" style="margin: 0; color: var(--text-main); display: flex; align-items: center; gap: 0.5rem;">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color: var(--primary)"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg> 
          Supabase Connection Settings
        </h3>
        <button id="close-db-config" style="background: none; border: none; cursor: pointer; color: var(--text-light); font-size: 1.5rem; line-height: 1;">&times;</button>
      </div>
      <div class="modal-body" style="padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem;">
        <div style="font-size: 0.75rem; line-height: 1.5; color: var(--text-muted); background-color: var(--bg-light); padding: 0.75rem; border-radius: var(--radius-md); border-left: 3px solid var(--primary);">
          Configure connection details to your project database. The defaults are automatically loaded from configuration files on local workspaces.
        </div>
        <div class="form-group" style="margin-bottom: 0px;">
          <label class="form-label" style="font-size: 0.8125rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.375rem; display: block;">Supabase URL</label>
          <input type="text" id="config-db-url" class="form-control" style="width:100%; box-sizing:border-box;" placeholder="https://your-project.supabase.co">
        </div>
        <div class="form-group" style="margin-bottom: 0px;">
          <label class="form-label" style="font-size: 0.8125rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.375rem; display: block;">Anon / Publishable API Key</label>
          <input type="password" id="config-db-key" class="form-control" style="width:100%; box-sizing:border-box;" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...">
        </div>
      </div>
      <div class="modal-footer" style="padding: 1.25rem 1.5rem; border-top: 1px solid var(--border-color); display: flex; justify-content: flex-end; gap: 0.75rem; background-color: var(--bg-light);">
        <button class="btn btn-secondary" id="config-db-reset" style="padding: 0.5rem 1rem; font-size: 0.875rem;">Reset Default</button>
        <button class="btn btn-primary" id="config-db-save" style="padding: 0.5rem 1rem; font-size: 0.875rem;">Save Settings</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  // Setup event listeners
  document.getElementById('close-db-config').onclick = () => modal.style.display = 'none';
  document.getElementById('config-db-url').value = window.SUPABASE_URL || '';
  document.getElementById('config-db-key').value = window.SUPABASE_KEY || '';

  document.getElementById('config-db-save').onclick = () => {
    const url = document.getElementById('config-db-url').value.trim();
    const key = document.getElementById('config-db-key').value.trim();
    if (!url || !key) {
      alert('Supabase URL and API Key are required.');
      return;
    }
    updateSupabaseConfig(url, key);
    modal.style.display = 'none';
    alert('Supabase connection details saved successfully! Refreshing details...');
    window.location.reload();
  };

  document.getElementById('config-db-reset').onclick = () => {
    resetSupabaseConfig();
    document.getElementById('config-db-url').value = window.SUPABASE_URL;
    document.getElementById('config-db-key').value = window.SUPABASE_KEY;
    modal.style.display = 'none';
    alert('Connection details reset to code defaults! Refreshing details...');
    window.location.reload();
  };
}

// ----------------------------------------------------
// DATABASE OPERATION API FOR APPS
// ----------------------------------------------------

// 1. Verify Certificate Verification (by SHA-256 Hash matches)
async function verifyCertificateHashInDb(fileHash) {
  const client = getSupabaseClient();
  if (!client) return { error: "Database not connected" };

  try {
    const { data, error } = await client
      .from('certificates')
      .select('*, universities(*)')
      .eq('file_hash', fileHash)
      .maybeSingle(); // maybeSingle returns null if no rows found instead of error code PGRST116
    
    return { data, error };
  } catch (err) {
    return { error: err.message };
  }
}

// 1b. Verify Certificate Verification (by exact details match)
async function verifyCertificateDetailsInDb({ student_name, register_id, department, graduation_year, university_id }) {
  const client = getSupabaseClient();
  if (!client) return { error: "Database not connected" };

  try {
    const { data: certs, error } = await client
      .from('certificates')
      .select('*, universities(*)')
      .eq('university_id', university_id)
      .eq('graduation_year', graduation_year);
    
    if (error) return { error };

    const matchedCert = certs ? certs.find(cert => {
      return compareValuesInDb(cert.student_name, student_name, 'name') &&
             compareValuesInDb(cert.register_id, register_id, 'regId') &&
             compareValuesInDb(cert.department, department, 'department');
    }) : null;
    
    return { data: matchedCert || null, error: null };
  } catch (err) {
    return { error: err.message };
  }
}

// 1c. Verify Certificate by student fields only — no university_id needed.
//     Queries by register_id and graduation_year, then client-side matches
//     all other fields. Returns the certificate record with universities join
//     so the caller can compare university names directly.
async function verifyCertificateByFieldsInDb({ student_name, register_id, department, graduation_year }) {
  const client = getSupabaseClient();
  if (!client) return { error: "Database not connected" };

  try {
    let query = client.from('certificates').select('*, universities(*)');
    if (graduation_year && !isNaN(parseInt(graduation_year))) {
      query = query.eq('graduation_year', parseInt(graduation_year));
    }

    let { data: certs, error } = await query;

    // Fallback: if no rows returned for that specific year, try fetching all certificates to compare
    if ((!certs || certs.length === 0) && graduation_year) {
      const allRes = await client.from('certificates').select('*, universities(*)');
      if (allRes.data && allRes.data.length > 0) {
        certs = allRes.data;
      }
    }

    if (error && (!certs || certs.length === 0)) return { error };

    const matchedCert = certs ? certs.find(cert => {
      const matchName = compareValuesInDb(cert.student_name, student_name, 'name');
      const matchReg  = compareValuesInDb(cert.register_id, register_id, 'regId');
      const matchDept = compareValuesInDb(cert.department, department, 'department');
      const matchYear = !graduation_year || String(cert.graduation_year) === String(graduation_year);
      return matchName && matchReg && matchDept && matchYear;
    }) : null;

    return { data: matchedCert || null, error: null };
  } catch (err) {
    return { error: err.message };
  }
}

// Robust comparison helper function inside DB library
function compareValuesInDb(dbValue, extractedValue, type) {
  if (!dbValue || !extractedValue || extractedValue === "Field not found") return false;

  const cleanDb        = dbValue.toLowerCase().trim().replace(/\s+/g, ' ');
  const cleanExtracted = extractedValue.toLowerCase().trim().replace(/\s+/g, ' ');

  if (type === 'name') {
    // Strip ALL whitespace before comparing.
    // PDF.js / OCR may insert spaces inside large bold text (e.g. 'AAAA' → 'A AAA').
    // Also handles minor casing differences between form entry and extracted text.
    const normalDb        = cleanDb.replace(/\s/g, '');
    const normalExtracted = cleanExtracted.replace(/\s/g, '');
    return normalDb === normalExtracted;
  }

  if (type === 'regId') {
    // Strip all non-alphanumeric for IDs (hyphens, spaces, dots treated as noise)
    return cleanDb.replace(/[^a-z0-9]/g, '') === cleanExtracted.replace(/[^a-z0-9]/g, '');
  }

  if (type === 'department') {
    // Allow partial containment match
    return cleanExtracted === cleanDb ||
           cleanExtracted.includes(cleanDb) ||
           cleanDb.includes(cleanExtracted);
  }

  return cleanDb === cleanExtracted;
}

// 2. Authenticate University Login Credentials
async function queryUniversityLogin(username, password) {
  const client = getSupabaseClient();
  if (!client) return { error: "Database not connected" };

  try {
    const { data, error } = await client
      .from('universities')
      .select('*')
      .eq('username', username)
      .eq('password', password)
      .maybeSingle();

    return { data, error };
  } catch (err) {
    return { error: err.message };
  }
}

// 3. Fetch Universites for Admin lists
async function getUniversitiesList() {
  const client = getSupabaseClient();
  if (!client) return { error: "Database not connected" };

  try {
    // Select universities joined with certificates to calculate counts
    const { data, error } = await client
      .from('universities')
      .select('*, certificates(id)')
      .order('name');
    
    return { data, error };
  } catch (err) {
    return { error: err.message };
  }
}

// 4. Create New University
async function insertUniversity(uniData) {
  const client = getSupabaseClient();
  if (!client) return { error: "Database not connected" };

  try {
    const { data, error } = await client
      .from('universities')
      .insert([uniData])
      .select();
    
    return { data, error };
  } catch (err) {
    return { error: err.message };
  }
}

// 5. Update University Credentials
async function updateUniversityData(id, updates) {
  const client = getSupabaseClient();
  if (!client) return { error: "Database not connected" };

  try {
    const { data, error } = await client
      .from('universities')
      .update(updates)
      .eq('id', id)
      .select();
    
    return { data, error };
  } catch (err) {
    return { error: err.message };
  }
}

// 6. Delete University Registration
async function removeUniversity(id) {
  const client = getSupabaseClient();
  if (!client) return { error: "Database not connected" };

  try {
    const { error } = await client
      .from('universities')
      .delete()
      .eq('id', id);
    
    return { error };
  } catch (err) {
    return { error: err.message };
  }
}

// 7. Register newly issued Certificate
async function insertCertificate(certData) {
  const client = getSupabaseClient();
  if (!client) return { error: "Database not connected" };

  try {
    let { data, error } = await client
      .from('certificates')
      .insert([certData])
      .select();
    
    // Fallback 1: If database table still has NOT NULL constraints on deprecated columns
    if (error && error.code === '23502' && (error.message && (error.message.includes('transaction_id') || error.message.includes('block_number')))) {
      const compatPayload = {
        ...certData,
        transaction_id: certData.transaction_id || '',
        block_number: certData.block_number !== undefined ? certData.block_number : 0
      };
      const retryRes = await client
        .from('certificates')
        .insert([compatPayload])
        .select();
      return retryRes;
    }

    // Fallback 2: If custom blockchain or university columns do not exist in the database table yet
    if (error && (error.code === '42703' || (error.message && error.message.includes('column')))) {
      console.warn("[Supabase] Some optional columns may not exist in certificates table. Retrying with available columns...", error.message);
      const coreWithUni = {
        university_id: certData.university_id,
        student_name: certData.student_name,
        register_id: certData.register_id,
        department: certData.department,
        degree: certData.degree,
        graduation_year: certData.graduation_year,
        issue_date: certData.issue_date,
        file_hash: certData.file_hash,
        file_name: certData.file_name,
        file_url: certData.file_url,
        certificate_image: certData.certificate_image,
        university_name: certData.university_name || null,
        university: certData.university || null,
        transaction_id: certData.transaction_id || null,
        block_number: certData.block_number || null
      };
      let retryRes = await client
        .from('certificates')
        .insert([coreWithUni])
        .select();
      
      if (retryRes.error && (retryRes.error.code === '42703' || (retryRes.error.message && retryRes.error.message.includes('column')))) {
        const strictCore = {
          university_id: certData.university_id,
          student_name: certData.student_name,
          register_id: certData.register_id,
          department: certData.department,
          degree: certData.degree,
          graduation_year: certData.graduation_year,
          issue_date: certData.issue_date,
          file_hash: certData.file_hash,
          file_name: certData.file_name,
          file_url: certData.file_url,
          certificate_image: certData.certificate_image,
          transaction_id: certData.transaction_id || null,
          block_number: certData.block_number || null
        };
        retryRes = await client
          .from('certificates')
          .insert([strictCore])
          .select();
      }
      return retryRes;
    }

    return { data, error };
  } catch (err) {
    return { error: err.message };
  }
}

// 8. Fetch Certificates registered under University
async function getCertificatesByUniversity(universityId) {
  const client = getSupabaseClient();
  if (!client) return { error: "Database not connected" };

  try {
    const { data, error } = await client
      .from('certificates')
      .select('*')
      .eq('university_id', universityId)
      .order('created_at', { ascending: false });
    
    return { data, error };
  } catch (err) {
    return { error: err.message };
  }
}

// 8b. Remove Certificate record
async function removeCertificate(id) {
  const client = getSupabaseClient();
  if (!client) return { error: "Database not connected" };

  try {
    const { error } = await client
      .from('certificates')
      .delete()
      .eq('id', id);
    
    return { error };
  } catch (err) {
    return { error: err.message };
  }
}

// 9. Load overall KPI Metrics
async function getOverallMetrics() {
  const client = getSupabaseClient();
  if (!client) return { error: "Database not connected", data: null };

  try {
    const { count: univCount, error: err1 } = await client
      .from('universities')
      .select('*', { count: 'exact', head: true });

    const { count: certCount, error: err2 } = await client
      .from('certificates')
      .select('*', { count: 'exact', head: true });
    
    if (err1 || err2) throw err1 || err2;

    return { 
      data: {
        universitiesCount: univCount || 0,
        certificatesCount: certCount || 0
      },
      error: null
    };
  } catch (err) {
    return { error: err.message, data: null };
  }
}

// 10. Compatibility Aliases
async function getUniversityCertificates(universityId) {
  return await getCertificatesByUniversity(universityId);
}

async function registerCertificate(certData) {
  return await insertCertificate(certData);
}

// 11. Robust error formatter helper
function formatSupabaseError(error) {
  if (!error) return "Unknown API error";
  if (typeof error === 'string') return error;
  
  if (error.message) {
    let msg = error.message;
    if (error.details) msg += ` | Details: ${error.details}`;
    if (error.hint) msg += ` | Hint: ${error.hint}`;
    if (error.code) msg += ` (Code: ${error.code})`;
    return msg;
  }
  
  if (error instanceof Error) {
    return error.message;
  }
  
  try {
    const stringified = JSON.stringify(error);
    if (stringified && stringified !== '{}') return stringified;
  } catch (e) {}
  
  try {
    const keys = Object.keys(error);
    if (keys.length > 0) {
      return keys.map(k => `${k}: ${typeof error[k] === 'object' ? JSON.stringify(error[k]) : error[k]}`).join(', ');
    }
  } catch (e) {}
  
  return String(error);
}

// ----------------------------------------------------
// OTP SECURITY SERVICE (SECURE BACKEND DELIVERY)
// ----------------------------------------------------

// Helper: get the base URL of the backend server.js instance
function getBackendApiBase() {
  if (typeof window !== 'undefined' && window.location && window.location.port === '3000') {
    return '';
  }
  const hostname = (typeof window !== 'undefined' && window.location && window.location.hostname) ? window.location.hostname : 'localhost';
  return `http://${hostname}:3000`;
}

// Resilient API dispatcher that automatically cycles through loopback candidates
async function fetchAuthEndpoint(endpoint, payload) {
  const candidates = [];
  if (typeof window !== 'undefined' && window.location) {
    if (window.location.port === '3000') {
      candidates.push('');
    }
    const currentHost = window.location.hostname;
    if (currentHost && currentHost !== 'localhost' && currentHost !== '127.0.0.1') {
      candidates.push(`http://${currentHost}:3000`);
    }
  }
  candidates.push('http://localhost:3000');
  candidates.push('http://127.0.0.1:3000');

  const uniqueCandidates = [...new Set(candidates)];
  let lastNetworkError = null;

  for (const base of uniqueCandidates) {
    const targetUrl = `${base}${endpoint}`;
    try {
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      return res;
    } catch (err) {
      lastNetworkError = err;
      console.warn(`[OTP Client] Connection to ${targetUrl} failed: ${err.message}. Trying next candidate...`);
    }
  }

  throw lastNetworkError || new Error("Failed to connect to authentication server across all loopback addresses.");
}

// Request 6-digit OTP code dispatched to university's registered institutional email
async function requestPasswordResetOTP(params) {
  const { universityId, email, contextLabel } = params;
  try {
    const res = await fetchAuthEndpoint('/api/send-password-reset-otp', {
      universityId: universityId || undefined,
      email: email || undefined,
      contextLabel: contextLabel || undefined
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      return {
        success: false,
        message: data.message || "Unable to send OTP email. Please check the email configuration or try again."
      };
    }

    return {
      success: true,
      message: data.message,
      maskedEmail: data.maskedEmail,
      expiresInSeconds: data.expiresInSeconds || 300,
      devOtp: data.devOtp || null,
      smtpNotConfigured: data.smtpNotConfigured || false
    };
  } catch (err) {
    console.error("[OTP Client] Network error sending OTP:", err);
    return {
      success: false,
      message: "Unable to reach the authentication server. Please ensure server.js is running (run: node server.js)."
    };
  }
}

// Verify 6-digit OTP code against backend cryptographic store
async function verifyPasswordResetOTP(params) {
  const { universityId, email, otp } = params;
  try {
    const res = await fetchAuthEndpoint('/api/verify-password-reset-otp', {
      universityId: universityId || undefined,
      email: email || undefined,
      otp: otp ? String(otp).trim() : ''
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      return {
        success: false,
        message: data.message || "Invalid or expired OTP code."
      };
    }

    return {
      success: true,
      message: data.message
    };
  } catch (err) {
    console.error("[OTP Client] Network error verifying OTP:", err);
    return {
      success: false,
      message: "Unable to reach the authentication server for verification. Please ensure server.js is running (run: node server.js)."
    };
  }
}

// Expose on window object
window.getBackendApiBase = getBackendApiBase;
window.fetchAuthEndpoint = fetchAuthEndpoint;
window.requestPasswordResetOTP = requestPasswordResetOTP;
window.verifyPasswordResetOTP = verifyPasswordResetOTP;

