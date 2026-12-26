// Environment check: allow localhost, local LAN IPs, and production HTTPS/Vercel domains
const hostname = window.location.hostname;
const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1' ||
                    hostname === '0.0.0.0' || hostname === '::1' || hostname === '[::1]' ||
                    hostname === '' || (window.location && window.location.protocol === 'file:');
const isLocalIP = /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
                  /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
                  /^172\.(?:1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname);
const isProduction = hostname.endsWith('.vercel.app') || window.location.protocol === 'https:';

if (!isLocalhost && !isLocalIP && !isProduction) {
    document.documentElement.innerHTML = `
        <div style="font-family: system-ui, -apple-system, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; width: 100vw; background-color: #0f172a; color: #f8fafc; text-align: center; box-sizing: border-box; padding: 2rem; position: fixed; top: 0; left: 0; z-index: 9999999;">
            <div style="background-color: #1e293b; padding: 2.5rem; border-radius: 12px; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.3); border: 1px solid #334155; max-width: 500px; width: 100%;">
                <div style="background-color: rgba(239, 68, 68, 0.1); color: #ef4444; width: 64px; height: 64px; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 1.5rem auto;">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                </div>
                <h1 style="font-size: 1.5rem; font-weight: 700; margin-bottom: 0.75rem; color: #f1f5f9; margin-top: 0;">Local Development Environment Regulated</h1>
                <p style="font-size: 0.875rem; color: #94a3b8; margin-bottom: 1.5rem; line-height: 1.5;">
                    Security protocols require this portal to be run strictly in a local development/LAN network environment.
                </p>
                <div style="background-color: #0f172a; padding: 1rem; border-radius: 8px; border: 1px solid #1e293b; font-family: monospace; font-size: 0.875rem; color: #38bdf8; word-break: break-all;">
                    http://localhost:3000
                </div>
                <p style="font-size: 0.75rem; color: #64748b; margin-top: 1.5rem; line-height: 1.4; margin-bottom: 0;">
                    Please run a web server (e.g. <code>npx http-server</code>) in your project workspace directory and access the system via loopback or local LAN.
                </p>
            </div>
        </div>
    `;
    window.stop ? window.stop() : document.execCommand("Stop");
    throw new Error("Execution halted: Local development environment required.");
}

// Supabase Configuration Client-Side Variables
// You can directly modify these variables or they can be overridden in the browser's localStorage

const DEFAULT_SUPABASE_URL = "https://jrwdmlihfpldwdjdcrid.supabase.co";
const DEFAULT_SUPABASE_KEY = "sb_publishable_DrGCnuJGI_J3mZij14GPmQ_o6_HZ2Pd";

// Fall back check for dynamic overrides via system settings UI
window.SUPABASE_URL = localStorage.getItem('supabase_url') || DEFAULT_SUPABASE_URL;
window.SUPABASE_KEY = localStorage.getItem('supabase_anon_key') || DEFAULT_SUPABASE_KEY;

// Provide utility to update credentials
function updateSupabaseConfig(url, key) {
    if (url) localStorage.setItem('supabase_url', url.trim());
    if (key) localStorage.setItem('supabase_anon_key', key.trim());
    
    window.SUPABASE_URL = localStorage.getItem('supabase_url') || DEFAULT_SUPABASE_URL;
    window.SUPABASE_KEY = localStorage.getItem('supabase_anon_key') || DEFAULT_SUPABASE_KEY;
}

function resetSupabaseConfig() {
    localStorage.removeItem('supabase_url');
    localStorage.removeItem('supabase_anon_key');
    window.SUPABASE_URL = DEFAULT_SUPABASE_URL;
    window.SUPABASE_KEY = DEFAULT_SUPABASE_KEY;
}

// ----------------------------------------------------
// Pinata IPFS Configuration (Configure via .env on server or System Settings UI)
// ----------------------------------------------------
const DEFAULT_PINATA_GATEWAY = "https://azure-giant-rodent-714.mypinata.cloud";
const DEFAULT_PINATA_JWT = "";
const DEFAULT_PINATA_API_KEY = "";
const DEFAULT_PINATA_API_SECRET = "";

window.PINATA_GATEWAY = DEFAULT_PINATA_GATEWAY.replace(/\/+$/, '');
window.PINATA_JWT = "";
window.PINATA_API_KEY = "";
window.PINATA_API_SECRET = "";
window.UNIVERSITY_CONFIG_STATUS = "Not Configured";

function updatePinataConfig(gateway) {
    if (gateway) {
        window.PINATA_GATEWAY = gateway.trim().replace(/\/+$/, '');
    }
}

function clearUniversityConfig() {
    localStorage.removeItem('pinata_gateway');
    localStorage.removeItem('pinata_jwt');
    localStorage.removeItem('pinata_api_key');
    localStorage.removeItem('pinata_api_secret');
    localStorage.removeItem('contract_address');
    sessionStorage.removeItem('university_session_token');
    window.PINATA_GATEWAY = DEFAULT_PINATA_GATEWAY;
    window.PINATA_JWT = "";
    window.PINATA_API_KEY = "";
    window.PINATA_API_SECRET = "";
    window.CONTRACT_ADDRESS = "";
    window.UNIVERSITY_CONFIG_STATUS = "Not Configured";
}

function resetPinataConfig() {
    clearUniversityConfig();
}

function getCsrfToken() {
    const match = document.cookie.match(/(?:^|;\s*)certitrust_csrf=([^;]*)/);
    return match ? decodeURIComponent(match[1]) : '';
}

async function loadUniversityConfig(universityId) {
    clearUniversityConfig();
    if (!universityId) return null;
    try {
        const res = await fetch(`/api/university/config?universityId=${encodeURIComponent(universityId)}`, {
            credentials: 'same-origin'
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (data && data.success) {
            window.CONTRACT_ADDRESS = data.contractAddress || "";
            window.PINATA_GATEWAY = (data.gateway || DEFAULT_PINATA_GATEWAY).replace(/\/+$/, '');
            window.UNIVERSITY_CONFIG_STATUS = data.status || "Not Configured";
        }
        return data;
    } catch (e) {
        console.warn("[Config] Could not load university config:", e.message);
        return null;
    }
}

// ----------------------------------------------------
// Ethereum Sepolia Blockchain & Smart Contract Configuration
// ----------------------------------------------------
// Deployed AcademicCredential Smart Contract on Ethereum Sepolia
const DEFAULT_CONTRACT_ADDRESS = "0x1CE97eD82264E3df8d3315279A0cEeb28EbAa462";
const SEPOLIA_CHAIN_ID = "0xaa36a7"; // Decimal 11155111

// Actual ABI of deployed AcademicCredential contract
const DEFAULT_CONTRACT_ABI = [
  {
    "inputs": [],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "string", "name": "certificateId", "type": "string" },
      { "indexed": true, "internalType": "string", "name": "certificateHash", "type": "string" },
      { "indexed": false, "internalType": "string", "name": "studentName", "type": "string" },
      { "indexed": false, "internalType": "string", "name": "university", "type": "string" },
      { "indexed": true, "internalType": "address", "name": "issuer", "type": "address" },
      { "indexed": false, "internalType": "string", "name": "ipfsCID", "type": "string" },
      { "indexed": false, "internalType": "uint256", "name": "timestamp", "type": "uint256" }
    ],
    "name": "CertificateIssued",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "string", "name": "certificateId", "type": "string" },
      { "indexed": true, "internalType": "address", "name": "revokedBy", "type": "address" },
      { "indexed": false, "internalType": "string", "name": "reason", "type": "string" },
      { "indexed": false, "internalType": "uint256", "name": "timestamp", "type": "uint256" }
    ],
    "name": "CertificateRevoked",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "address", "name": "previousOwner", "type": "address" },
      { "indexed": true, "internalType": "address", "name": "newOwner", "type": "address" }
    ],
    "name": "OwnershipTransferred",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "address", "name": "universityAddress", "type": "address" },
      { "indexed": false, "internalType": "string", "name": "universityName", "type": "string" }
    ],
    "name": "UniversityAuthorized",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "address", "name": "universityAddress", "type": "address" }
    ],
    "name": "UniversityRevoked",
    "type": "event"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "universityAddress", "type": "address" },
      { "internalType": "string", "name": "universityName", "type": "string" }
    ],
    "name": "authorizeUniversity",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getAllCertificates",
    "outputs": [
      {
        "components": [
          { "internalType": "string", "name": "certificateId", "type": "string" },
          { "internalType": "string", "name": "studentName", "type": "string" },
          { "internalType": "string", "name": "registrationNumber", "type": "string" },
          { "internalType": "string", "name": "degree", "type": "string" },
          { "internalType": "string", "name": "department", "type": "string" },
          { "internalType": "string", "name": "university", "type": "string" },
          { "internalType": "uint256", "name": "graduationYear", "type": "uint256" },
          { "internalType": "string", "name": "certificateHash", "type": "string" },
          { "internalType": "string", "name": "ipfsCID", "type": "string" },
          { "internalType": "address", "name": "issuer", "type": "address" },
          { "internalType": "uint256", "name": "timestamp", "type": "uint256" },
          { "internalType": "bool", "name": "valid", "type": "bool" },
          { "internalType": "string", "name": "revokeReason", "type": "string" }
        ],
        "internalType": "struct AcademicCredential.Certificate[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "string", "name": "certificateId", "type": "string" }
    ],
    "name": "getCertificate",
    "outputs": [
      {
        "components": [
          { "internalType": "string", "name": "certificateId", "type": "string" },
          { "internalType": "string", "name": "studentName", "type": "string" },
          { "internalType": "string", "name": "registrationNumber", "type": "string" },
          { "internalType": "string", "name": "degree", "type": "string" },
          { "internalType": "string", "name": "department", "type": "string" },
          { "internalType": "string", "name": "university", "type": "string" },
          { "internalType": "uint256", "name": "graduationYear", "type": "uint256" },
          { "internalType": "string", "name": "certificateHash", "type": "string" },
          { "internalType": "string", "name": "ipfsCID", "type": "string" },
          { "internalType": "address", "name": "issuer", "type": "address" },
          { "internalType": "uint256", "name": "timestamp", "type": "uint256" },
          { "internalType": "bool", "name": "valid", "type": "bool" },
          { "internalType": "string", "name": "revokeReason", "type": "string" }
        ],
        "internalType": "struct AcademicCredential.Certificate",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "universityAddress", "type": "address" }
    ],
    "name": "getUniversityCertificates",
    "outputs": [
      {
        "components": [
          { "internalType": "string", "name": "certificateId", "type": "string" },
          { "internalType": "string", "name": "studentName", "type": "string" },
          { "internalType": "string", "name": "registrationNumber", "type": "string" },
          { "internalType": "string", "name": "degree", "type": "string" },
          { "internalType": "string", "name": "department", "type": "string" },
          { "internalType": "string", "name": "university", "type": "string" },
          { "internalType": "uint256", "name": "graduationYear", "type": "uint256" },
          { "internalType": "string", "name": "certificateHash", "type": "string" },
          { "internalType": "string", "name": "ipfsCID", "type": "string" },
          { "internalType": "address", "name": "issuer", "type": "address" },
          { "internalType": "uint256", "name": "timestamp", "type": "uint256" },
          { "internalType": "bool", "name": "valid", "type": "bool" },
          { "internalType": "string", "name": "revokeReason", "type": "string" }
        ],
        "internalType": "struct AcademicCredential.Certificate[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "universityAddress", "type": "address" }
    ],
    "name": "isAuthorizedUniversity",
    "outputs": [
      { "internalType": "bool", "name": "", "type": "bool" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "components": [
          { "internalType": "string", "name": "certificateId", "type": "string" },
          { "internalType": "string", "name": "studentName", "type": "string" },
          { "internalType": "string", "name": "registrationNumber", "type": "string" },
          { "internalType": "string", "name": "degree", "type": "string" },
          { "internalType": "string", "name": "department", "type": "string" },
          { "internalType": "string", "name": "university", "type": "string" },
          { "internalType": "uint256", "name": "graduationYear", "type": "uint256" },
          { "internalType": "string", "name": "certificateHash", "type": "string" },
          { "internalType": "string", "name": "ipfsCID", "type": "string" }
        ],
        "internalType": "struct AcademicCredential.CertificateInput",
        "name": "input",
        "type": "tuple"
      }
    ],
    "name": "issueCertificate",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "owner",
    "outputs": [
      { "internalType": "address", "name": "", "type": "address" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "string", "name": "certificateId", "type": "string" },
      { "internalType": "string", "name": "reason", "type": "string" }
    ],
    "name": "revokeCertificate",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "universityAddress", "type": "address" }
    ],
    "name": "revokeUniversity",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "newOwner", "type": "address" }
    ],
    "name": "transferOwnership",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "", "type": "address" }
    ],
    "name": "universityNames",
    "outputs": [
      { "internalType": "string", "name": "", "type": "string" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "string", "name": "certificateId", "type": "string" },
      { "internalType": "string", "name": "certificateHash", "type": "string" }
    ],
    "name": "verifyCertificate",
    "outputs": [
      { "internalType": "bool", "name": "exists", "type": "bool" },
      { "internalType": "bool", "name": "isValid", "type": "bool" },
      { "internalType": "bool", "name": "hashMatches", "type": "bool" },
      {
        "components": [
          { "internalType": "string", "name": "certificateId", "type": "string" },
          { "internalType": "string", "name": "studentName", "type": "string" },
          { "internalType": "string", "name": "registrationNumber", "type": "string" },
          { "internalType": "string", "name": "degree", "type": "string" },
          { "internalType": "string", "name": "department", "type": "string" },
          { "internalType": "string", "name": "university", "type": "string" },
          { "internalType": "uint256", "name": "graduationYear", "type": "uint256" },
          { "internalType": "string", "name": "certificateHash", "type": "string" },
          { "internalType": "string", "name": "ipfsCID", "type": "string" },
          { "internalType": "address", "name": "issuer", "type": "address" },
          { "internalType": "uint256", "name": "timestamp", "type": "uint256" },
          { "internalType": "bool", "name": "valid", "type": "bool" },
          { "internalType": "string", "name": "revokeReason", "type": "string" }
        ],
        "internalType": "struct AcademicCredential.Certificate",
        "name": "certificate",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
];

// Global window exposure with localStorage overrides
// DEFAULT_CONTRACT_ADDRESS is always exposed as window.DEFAULT_CONTRACT_ADDRESS so that
// the Public Verification Portal can always reach the CURRENTLY DEPLOYED contract,
// independent of any stale value previously saved in localStorage by the admin settings UI.
window.DEFAULT_CONTRACT_ADDRESS = DEFAULT_CONTRACT_ADDRESS;
window.SEPOLIA_CHAIN_ID = SEPOLIA_CHAIN_ID;
window.CONTRACT_ABI = DEFAULT_CONTRACT_ABI;

// Self-healing guard: if the address saved in localStorage differs from the known
// DEFAULT (i.e. an old/wrong contract address was stored), silently clear it so
// BOTH the University Dashboard AND the Public Verification Portal use the correct
// currently deployed contract. The admin can re-save a new address if needed.
(function() {
    const stored = localStorage.getItem('contract_address');
    if (stored && stored.toLowerCase() !== DEFAULT_CONTRACT_ADDRESS.toLowerCase()) {
        console.warn(
            '[CertiTrust] Stale contract address detected in localStorage:',
            stored,
            '\u2192 Clearing and using current deployed contract:',
            DEFAULT_CONTRACT_ADDRESS
        );
        localStorage.removeItem('contract_address');
    }
    window.CONTRACT_ADDRESS = localStorage.getItem('contract_address') || DEFAULT_CONTRACT_ADDRESS;
})();

function updateContractConfig(address, abi) {
    if (address) {
        localStorage.setItem('contract_address', address.trim());
        window.CONTRACT_ADDRESS = address.trim();
    }
    if (abi) {
        window.CONTRACT_ABI = abi;
    }
}

function resetContractConfig() {
    localStorage.removeItem('contract_address');
    window.CONTRACT_ADDRESS = DEFAULT_CONTRACT_ADDRESS;
    window.CONTRACT_ABI = DEFAULT_CONTRACT_ABI;
}


