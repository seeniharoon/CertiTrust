// Pinata IPFS Service for CertiTrust
// Manages pinning certificate images and PDF documents to Pinata IPFS with resilient direct-fallback support

(function(window) {
  'use strict';

  /**
   * Convert a data URL (e.g. data:image/png;base64,...) to a Blob
   */
  function dataURLToBlob(dataurl) {
    if (!dataurl || typeof dataurl !== 'string') return null;
    const arr = dataurl.split(',');
    if (arr.length < 2) return null;
    const mimeMatch = arr[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  }

  /**
   * Resolves any CID, ipfs:// URI, or raw gateway URL to the active Pinata gateway URL
   */
  function resolveIpfsUrl(urlOrCid) {
    if (!urlOrCid) return '';
    const trimmed = String(urlOrCid).trim();
    
    // Base64 data URLs
    if (trimmed.startsWith('data:')) {
      return trimmed;
    }

    const gateway = (window.PINATA_GATEWAY || 'https://azure-giant-rodent-714.mypinata.cloud').replace(/\/+$/, '');

    // ipfs:// protocol
    if (trimmed.startsWith('ipfs://')) {
      const cidPath = trimmed.replace(/^ipfs:\/\//, '');
      return `${gateway}/ipfs/${cidPath}`;
    }

    // Direct HTTP/HTTPS URLs:
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }

    // IPFS CID (v0 starting with Qm..., v1 starting with bafy...)
    if (/^(Qm[1-9A-HJ-NP-Za-km-z]{44}|bafy[a-z0-9]{50,})$/i.test(trimmed)) {
      return `${gateway}/ipfs/${trimmed}`;
    }

    // Default fallback
    return trimmed;
  }

  /**
   * Helper to convert Blob or File to Base64 data URL
   */
  function blobToDataURL(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Failed to read file buffer."));
      reader.readAsDataURL(blob);
    });
  }

  /**
   * Retrieve active Pinata credentials (from window, localStorage, or config constants)
   */
  function getActiveCredentials(override = {}) {
    const jwt = override.jwt || window.PINATA_JWT || localStorage.getItem('pinata_jwt') || '';
    const apiKey = override.apiKey || window.PINATA_API_KEY || localStorage.getItem('pinata_api_key') || '';
    const apiSecret = override.apiSecret || window.PINATA_API_SECRET || localStorage.getItem('pinata_api_secret') || '';
    return {
      jwt: typeof jwt === 'string' ? jwt.replace(/\s/g, '') : '',
      apiKey: typeof apiKey === 'string' ? apiKey.trim() : '',
      apiSecret: typeof apiSecret === 'string' ? apiSecret.trim() : ''
    };
  }

  /**
   * Direct browser-to-Pinata upload using official Pinata Cloud pinning endpoint
   */
  async function directUploadToPinata(blobOrFile, filename, metadata = {}, credentials = {}) {
    const creds = getActiveCredentials(credentials);
    const headers = {};

    if (creds.jwt) {
      headers['Authorization'] = `Bearer ${creds.jwt}`;
    } else if (creds.apiKey && creds.apiSecret) {
      headers['pinata_api_key'] = creds.apiKey;
      headers['pinata_secret_api_key'] = creds.apiSecret;
    } else {
      throw new Error("No Pinata IPFS credentials available (JWT or API Key required).");
    }

    const formData = new FormData();
    formData.append('file', blobOrFile, filename);

    const pinataMetadata = {
      name: filename,
      keyvalues: {
        app: 'CertiTrust',
        uploaded_at: new Date().toISOString(),
        ...(metadata || {})
      }
    };
    formData.append('pinataMetadata', JSON.stringify(pinataMetadata));
    formData.append('pinataOptions', JSON.stringify({ cidVersion: 0 }));

    console.log(`[Pinata] Direct browser upload to Pinata Cloud for "${filename}"...`);

    const res = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
      method: 'POST',
      headers: headers,
      body: formData
    });

    if (!res.ok) {
      let msg = `Pinata upload failed (HTTP ${res.status})`;
      try {
        const errJson = await res.json();
        if (errJson && (errJson.error || errJson.message)) {
          msg = typeof errJson.error === 'object' ? (errJson.error.details || errJson.error.reason || msg) : (errJson.error || errJson.message);
        }
      } catch (e) {
        try {
          const errText = await res.text();
          if (errText) msg = errText;
        } catch (e2) {}
      }
      throw new Error(msg);
    }

    const data = await res.json();
    const gateway = (window.PINATA_GATEWAY || 'https://azure-giant-rodent-714.mypinata.cloud').replace(/\/+$/, '');
    const gatewayUrl = `${gateway}/ipfs/${data.IpfsHash}`;

    console.log(`[Pinata] ✓ Direct Pinata upload succeeded! CID: ${data.IpfsHash}`);

    return {
      success: true,
      ipfsHash: data.IpfsHash,
      gatewayUrl: gatewayUrl,
      pinSize: data.PinSize,
      timestamp: data.Timestamp
    };
  }

  /**
   * Check backend Pinata configuration status with client-side fallback
   */
  async function checkPinataStatus() {
    try {
      const res = await fetch('/api/pinata/status');
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      // Backend not running / static server
    }

    // Client-side fallback check
    const creds = getActiveCredentials();
    const hasJwt = Boolean(creds.jwt);
    const hasApiKey = Boolean(creds.apiKey && creds.apiSecret);
    const masked = creds.apiKey ? (creds.apiKey.slice(0, 4) + '••••••••' + creds.apiKey.slice(-4)) : '';

    return {
      configured: hasJwt || hasApiKey,
      gateway: (window.PINATA_GATEWAY || 'https://azure-giant-rodent-714.mypinata.cloud').replace(/\/+$/, ''),
      hasJwt: hasJwt,
      hasApiKey: hasApiKey,
      maskedApiKey: masked
    };
  }

  /**
   * Test Pinata connection (tries backend proxy first, then direct API test)
   */
  async function testPinataConnection(credentials = {}) {
    const creds = getActiveCredentials(credentials);

    // 1. Try backend test if available
    try {
      const res = await fetch('/api/pinata/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(creds)
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      // Backend not available
    }

    // 2. Direct Pinata Cloud authentication test
    try {
      const headers = {};
      if (creds.jwt) {
        headers['Authorization'] = `Bearer ${creds.jwt}`;
      } else if (creds.apiKey && creds.apiSecret) {
        headers['pinata_api_key'] = creds.apiKey;
        headers['pinata_secret_api_key'] = creds.apiSecret;
      } else {
        return { success: false, message: "No Pinata credentials provided." };
      }

      const res = await fetch('https://api.pinata.cloud/data/testAuthentication', {
        method: 'GET',
        headers: headers
      });

      if (res.ok) {
        return { success: true, message: "Pinata Connected (Direct Cloud API)" };
      } else {
        return { success: false, message: `Pinata Authentication Failed (HTTP ${res.status})` };
      }
    } catch (err) {
      return { success: false, message: "Pinata Connection Failed: " + (err.message || 'Network error') };
    }
  }

  /**
   * Save Pinata configuration to localStorage and backend
   */
  async function savePinataConfig(credentials = {}) {
    const { apiKey, apiSecret, jwt, gateway } = credentials;

    // Save to client-side localStorage & window
    if (window.updatePinataConfig) {
      window.updatePinataConfig(gateway, jwt, apiKey, apiSecret);
    }

    // Attempt backend save if available
    try {
      const res = await fetch('/api/pinata/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials)
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      // Backend offline, but local config is saved
    }

    return {
      success: true,
      message: "Pinata configuration saved locally in browser.",
      gateway: window.PINATA_GATEWAY
    };
  }

  /**
   * Low-level upload of any Blob or File to Pinata IPFS
   * Tries backend proxy, automatically falls back to direct browser upload if 404/405/offline
   */
  async function uploadBlobToPinata(blobOrFile, filename, metadata = {}) {
    if (!blobOrFile) {
      throw new Error("No file or blob provided for Pinata IPFS upload.");
    }

    const name = filename || (blobOrFile.name ? blobOrFile.name : `file_${Date.now()}`);

    // Tier 1: Try backend proxy /api/pinata/upload
    let proxyFailed = false;
    let proxyErrorStatus = null;

    try {
      const dataUrl = await blobToDataURL(blobOrFile);

      const response = await fetch('/api/pinata/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataUrl: dataUrl,
          filename: name,
          metadata: {
            app: 'CertiTrust',
            ...metadata
          }
        })
      });

      if (response.ok) {
        const data = await response.json();
        const gateway = (window.PINATA_GATEWAY || 'https://azure-giant-rodent-714.mypinata.cloud').replace(/\/+$/, '');
        const gatewayUrl = data.gatewayUrl || `${gateway}/ipfs/${data.ipfsHash}`;

        console.log(`[Pinata] ✓ Successfully pinned to IPFS via proxy! CID: ${data.ipfsHash}`);

        return {
          success: true,
          ipfsHash: data.ipfsHash,
          gatewayUrl: gatewayUrl,
          pinSize: data.pinSize,
          timestamp: data.timestamp
        };
      } else {
        proxyFailed = true;
        proxyErrorStatus = response.status;
        console.warn(`[Pinata] Backend proxy returned HTTP ${response.status}. Falling back to direct Pinata Cloud upload...`);
      }
    } catch (err) {
      proxyFailed = true;
      console.warn(`[Pinata] Backend proxy request error: ${err.message}. Falling back to direct Pinata Cloud upload...`);
    }

    // Tier 2: Direct browser Pinata upload fallback
    if (proxyFailed) {
      try {
        return await directUploadToPinata(blobOrFile, name, metadata);
      } catch (directErr) {
        console.error("[Pinata] Direct upload also failed:", directErr);
        throw directErr;
      }
    }
  }

  /**
   * Upload rendered Certificate Image (DataURL or HTMLCanvasElement or Blob) to Pinata IPFS
   */
  async function uploadCertificateImageToPinata(canvasOrDataUrl, filename, metadata = {}) {
    let blob = null;

    if (canvasOrDataUrl instanceof Blob) {
      blob = canvasOrDataUrl;
    } else if (canvasOrDataUrl && typeof canvasOrDataUrl.toBlob === 'function') {
      // HTMLCanvasElement
      blob = await new Promise(resolve => canvasOrDataUrl.toBlob(resolve, 'image/png'));
    } else if (typeof canvasOrDataUrl === 'string' && canvasOrDataUrl.startsWith('data:')) {
      // Data URL
      blob = dataURLToBlob(canvasOrDataUrl);
    } else {
      throw new Error("Invalid certificate image format. Expected Canvas, DataURL string, or Blob.");
    }

    const certName = filename || `certificate_img_${Date.now()}.png`;
    return await uploadBlobToPinata(blob, certName, {
      type: 'certificate_image',
      ...metadata
    });
  }

  /**
   * Upload Certificate PDF file to Pinata IPFS
   */
  async function uploadCertificatePdfToPinata(pdfFile, filename, metadata = {}) {
    const pdfName = filename || (pdfFile && pdfFile.name ? pdfFile.name : `certificate_${Date.now()}.pdf`);
    return await uploadBlobToPinata(pdfFile, pdfName, {
      type: 'certificate_pdf',
      ...metadata
    });
  }

  // Export to global scope
  window.PinataService = {
    dataURLToBlob,
    resolveIpfsUrl,
    uploadBlobToPinata,
    uploadCertificateImageToPinata,
    uploadCertificatePdfToPinata,
    checkPinataStatus,
    testPinataConnection,
    savePinataConfig,
    directUploadToPinata
  };

  window.resolveIpfsUrl = resolveIpfsUrl;
  window.uploadCertificateImageToPinata = uploadCertificateImageToPinata;
  window.uploadCertificatePdfToPinata = uploadCertificatePdfToPinata;

})(window);
