# CertiTrust – Blockchain Academic Certificate Verification System
## Complete Technical Documentation, Architecture Report & Logic Representation

---

## 1. Complete Project Information

### 1.1 Project Title and Abstract
- **Title:** CertiTrust – Blockchain Academic Certificate Verification System
- **Abstract:** CertiTrust is a decentralized, zero-trust credential verification and institutional issuance platform. It addresses academic credential fraud by combining client-side text extraction (PDF.js + Tesseract OCR), off-chain decentralized storage on Pinata IPFS, and an immutable Ethereum Sepolia smart contract registry. Rather than computing brittle SHA-256 hashes of user-uploaded verification PDFs (which frequently fail due to printer, scanner, or PDF renderer metadata differences), CertiTrust extracts five critical academic fields (**University Name**, **Candidate Name**, **Registration Number**, **Graduation Year**, and **Department**) and matches them directly against an on-chain smart contract record. Upon finding a match, the system retrieves the original, authoritative certificate document from IPFS via its immutable Content Identifier (CID), calculates the SHA-256 hash strictly over that retrieved IPFS binary, and compares it against the blockchain record.

### 1.2 Problem Statement & Justification
- **The Proliferation of Credential Fraud:** The ease of creating and altering digital PDF certificates using off-the-shelf software has created a billion-dollar credential fraud industry.
- **Vulnerabilities in Centralized Databases:** Traditional educational databases represent single points of failure (SPOF) vulnerable to SQL injection, malicious administrative insider alteration, ransomware, or loss during institutional closure.
- **Slow Verification Times:** Conventional background verification requires manual emails, phone calls, or postal inquiries to registrars, taking days or weeks.
- **Brittleness of Naive Document Hashing:** Systems that require the user to upload a PDF and then compute its SHA-256 hash fail whenever a document has been re-saved, compressed, printed, or rendered through a different PDF engine, even if the certificate text is unaltered.

### 1.3 Project Scope and Objectives
- **Zero-Trust Public Verification:** Anyone in the world can verify academic credentials instantly without an account, wallet, or centralized intermediary.
- **Decentralized Storage:** High-resolution certificate previews and original PDF diplomas are pinned permanently to IPFS via Pinata.
- **Smart Contract Single Source of Truth:** A custom Solidity smart contract on Ethereum Sepolia maintains non-repudiable issuance records.
- **Institutional Administrative Control:** Secure institutional portals allowing universities to issue credentials and administrators to manage accounts with rate-limited email One-Time Passcodes (OTP).

### 1.4 Target Users and Responsibilities

| User Role | Entry Point | Core Responsibilities & Capabilities |
| :--- | :--- | :--- |
| **Public Verifier** (Employers, Universities, Admissions Officers) | `index.html` | • Upload candidate certificate PDFs for instant verification.<br>• View original visual document retrieved from IPFS.<br>• Inspect on-chain registration details and transaction proofs.<br>• No wallet or login required. |
| **University Registrar** (Authorized Institutional Staff) | `university-login.html`<br>→ `university-dashboard.html` | • Log in with university credentials stored in Supabase.<br>• Connect institutional MetaMask wallet to Ethereum Sepolia.<br>• Upload certificate PDFs and verify extracted metadata.<br>• Sign and submit on-chain issuance transactions.<br>• View historical records and manage institutional password via email OTP. |
| **System Administrator** (Platform Governance) | `admin-login.html`<br>→ `admin-dashboard.html` | • Onboard new universities into the platform database.<br>• Edit institutional status (`Active`, `Pending`, `Suspended`).<br>• Initiate secure password resets dispatched via SMTP email OTP.<br>• Monitor platform-wide issuance and institution counts. |

---

## 2. Complete Technology Stack Matrix

| Technology | Category | Version / Path | Exact Role in CertiTrust |
| :--- | :--- | :--- | :--- |
| **HTML5 & CSS3** | Presentation | `css/style.css`, all HTML | Provides responsive styling, design tokens, card grids, steppers, and dialogs without TailwindCSS dependencies. |
| **Vanilla JavaScript** | Application Logic | `js/*.js`, inline scripts | Manages UI state, client-side cryptographic hashing, DOM manipulation, and network calls. |
| **PDF.js** | Document Extraction | `v3.4.120` (CDN) | Reads binary PDF ArrayBuffers and extracts text items with positional tracking (x, y coordinates and font size). |
| **Tesseract.js** | Optical Recognition | `v5` (CDN) | Client-side Optical Character Recognition (OCR) engine compiled to WebAssembly for scanned/rasterized certificates. |
| **Ethers.js** | Blockchain Web3 | `v5.7.2` (UMD CDN) | Connects the client to Ethereum Sepolia. Encodes contract calls, manages providers, and decodes ABI tuples. |
| **Solidity** | Smart Contract | `^0.8.20` (`contracts/AcademicCredential.sol`) | Smart contract deployed on Ethereum Sepolia at `0x1CE97eD82264E3df8d3315279A0cEeb28EbAa462`. |
| **Ethereum Sepolia** | Blockchain Network | Chain ID `11155111` (`0xaa36a7`) | Public Ethereum testnet providing immutable decentralized transaction execution and state storage. |
| **MetaMask** | Web3 Wallet | Browser Extension | Injected Web3 wallet allowing institutional registrars to sign credential transactions with non-custodial keys. |
| **Pinata IPFS Cloud** | Storage | REST API & Gateway | Pinned decentralized storage cluster holding original certificate PDFs and high-resolution PNG previews. |
| **Node.js Server** | Backend | `server.js` (:3000) | Zero-dependency HTTP server. Serves static files, proxies IPFS uploads, and handles OTP dispatching. |
| **Nodemailer** | Email Transporter | `^10.0.10` (`server.js`) | Dispatches real HTML/text OTP verification emails over SMTP (ports 587 or 465) for password reset requests. |
| **Supabase Postgres** | Relational Database | PostgreSQL 15 (`supabase-db.js`) | Off-chain relational database storing university profiles and cached certificate metadata index rows. |
| **Web Crypto API** | Cryptography | Native Browser API | `window.crypto.subtle.digest('SHA-256')` computes binary cryptographic hashes in HTTPS/localhost environments. |
| **Pure JS SHA-256** | Cryptography Fallback | `js/supabase-db.js` | Pure JavaScript bitwise implementation (`sha256FallbackUint8`) ensuring cryptographic hashing works on any connection. |

---

## 3. Folder and File Structure

```
csp-2 - Copy/
├── contracts/
│   └── AcademicCredential.sol      # Solidity smart contract deployed on Sepolia
├── css/
│   └── style.css                   # Master CSS stylesheet (design tokens, layout, themes)
├── js/
│   ├── blockchain.js               # Ethers.js integration, MetaMask, contract methods & RPC failover
│   ├── config.js                   # Deployed contract address, ABI, Supabase/Pinata credentials & guards
│   ├── pinata.js                   # IPFS upload service (proxy + client-side direct fallback)
│   └── supabase-db.js              # Supabase REST client, DB queries, SHA-256 & OTP client helpers
├── scratch/                        # Automated verification test suites, generators, and test certs
├── .env                            # Active environment file (SMTP, Pinata, Supabase credentials)
├── .env.example                    # Template environment file with documentation
├── admin-dashboard.html            # System administrator management dashboard
├── admin-login.html                # Administrator login portal
├── index.html                      # Public Verification Portal and system landing page
├── package.json                    # Project dependencies and script declarations
├── schema.sql                      # Supabase PostgreSQL database tables, triggers, and RLS policies
├── server.js                       # Node.js backend server, static file host, IPFS proxy & OTP handler
├── university-dashboard.html       # University Registrar issuance & management dashboard
├── university-login.html           # Institutional registrar login portal
├── CERTITRUST_DIAGRAMS.md          # Visual architecture & logic diagrams (Mermaid collection)
└── CERTITRUST_COMPLETE_TECHNICAL_DOCUMENTATION.md # Master comprehensive technical report
```

---


# CertiTrust – Visual Architecture and Programming Logic Diagrams

This document contains the complete collection of visual diagrams representing the architecture, programming logic, decision trees, smart contract operations, and data flows of the **CertiTrust – Blockchain Academic Certificate Verification System**.

All diagrams are constructed based strictly on the actual source code implementation across `index.html`, `university-dashboard.html`, `admin-dashboard.html`, `server.js`, `js/*.js`, and `contracts/AcademicCredential.sol`.

---

## Table of Contents
1. [Diagram 1: Complete 6-Layer System Architecture](#diagram-1-complete-6-layer-system-architecture)
2. [Diagram 2: Complete Certificate Registration Logic Flowchart](#diagram-2-complete-certificate-registration-logic-flowchart)
3. [Diagram 3: Public Certificate Verification Logic Flowchart](#diagram-3-public-certificate-verification-logic-flowchart)
4. [Diagram 4: SHA-256 Cryptographic Hashing Logic](#diagram-4-sha-256-cryptographic-hashing-logic)
5. [Diagram 5: Difference Hash (dHash) & Visual Similarity Logic](#diagram-5-difference-hash-dhash--visual-similarity-logic)
6. [Diagram 6: Smart Contract Programming Logic (AcademicCredential.sol)](#diagram-6-smart-contract-programming-logic-academiccredentialsol)
   - [6A: University Authorization](#6a-university-authorization)
   - [6B: Certificate Issuance](#6b-certificate-issuance)
   - [6C: Certificate Retrieval](#6c-certificate-retrieval)
   - [6D: Certificate Verification Helper](#6d-certificate-verification-helper)
   - [6E: Certificate Revocation](#6e-certificate-revocation)
   - [6F: Contract Ownership Transfer](#6f-contract-ownership-transfer)
7. [Diagram 7: Complete Data Flow and Segregation Model](#diagram-7-complete-data-flow-and-segregation-model)
8. [Diagram 8: Sequence Diagrams (1 to 9)](#diagram-8-sequence-diagrams-1-to-9)
   - [Sequence 1: University Authentication](#sequence-1-university-authentication)
   - [Sequence 2: Certificate Registration Pipeline](#sequence-2-certificate-registration-pipeline)
   - [Sequence 3: PDF Parsing and OCR Processing](#sequence-3-pdf-parsing-and-ocr-processing)
   - [Sequence 4: Pinata IPFS Dual-Tier Upload](#sequence-4-pinata-ipfs-dual-tier-upload)
   - [Sequence 5: MetaMask Web3 Transaction](#sequence-5-metamask-web3-transaction)
   - [Sequence 6: Blockchain Multi-RPC Lookup](#sequence-6-blockchain-multi-rpc-lookup)
   - [Sequence 7: Public Certificate Verification Pipeline](#sequence-7-public-certificate-verification-pipeline)
   - [Sequence 8: Certificate Revocation](#sequence-8-certificate-revocation)
   - [Sequence 9: Supabase Database Synchronization](#sequence-9-supabase-database-synchronization)

---

## Diagram 1: Complete 6-Layer System Architecture

```mermaid
flowchart TD
    %% 1. PRESENTATION LAYER
    subgraph Layer1["1. Presentation Layer (Browser UI)"]
        UI_Verify["Public Verification Hub\n(index.html)"]
        UI_UniAuth["University Login Portal\n(university-login.html)"]
        UI_UniDash["University Dashboard\n(university-dashboard.html)"]
        UI_AdminAuth["Admin Login Portal\n(admin-login.html)"]
        UI_AdminDash["Admin Dashboard\n(admin-dashboard.html)"]
        UI_Assets["HTML5 / CSS3 Responsive Layouts\nModal Steppers & Alert Cards"]
    end

    %% 2. APPLICATION LOGIC LAYER
    subgraph Layer2["2. Application Logic Layer (Client-Side JS)"]
        PDF_Engine["PDF.js Engine (v3.4.120)\nSpatial Coordinate Text Extraction"]
        OCR_Engine["Tesseract.js OCR (v5)\nWasm Scanned Text Recognition"]
        Crypto_Engine["WebCrypto API (SHA-256)\n& Pure JS Bitwise sha256FallbackUint8"]
        dHash_Engine["dHash & Hamming Similarity Engine\n(Visual Layout Comparison Architecture)"]
        Web3_Client["Ethers.js Client (v5.7.2)\nContract Abstraction & ABI Encoders"]
        Wallet_Connector["MetaMask Web3 Connector\n(window.ethereum Provider)"]
    end

    %% 3. BACKEND API LAYER
    subgraph Layer3["3. Backend / API Layer (server.js :3000)"]
        HTTP_Host["Native HTTP Static File Server\nPath Traversal & Safe Normalization"]
        CORS_PNA["CORS & Private Network Access (PNA)\nPreflight OPTIONS & Wildcard Headers"]
        IPFS_Proxy["Pinata IPFS Upload Proxy\n(/api/pinata/upload - JSON/Multipart)"]
        OTP_Service["Cryptographic OTP Engine\n(/api/*-password-reset-otp)"]
        SMTP_Trans["Nodemailer SMTP Transporter\n(Port 587/465 TLS Dispatch)"]
    end

    %% 4. BLOCKCHAIN LAYER
    subgraph Layer4["4. Blockchain Layer (Ethereum Sepolia)"]
        Sepolia_Net["Ethereum Sepolia Testnet\nChain ID: 11155111 (0xaa36a7)"]
        Smart_Contract["AcademicCredential.sol\n0x1CE97eD82264E3df8d3315279A0cEeb28EbAa462"]
        RPC_Failover["Multi-RPC Provider Failover\n(publicnode / 1rpc / tenderly)"]
    end

    %% 5. DECENTRALIZED STORAGE LAYER
    subgraph Layer5["5. Decentralized Storage Layer (IPFS Cluster)"]
        Pinata_API["Pinata Cloud REST Pinning API\n(api.pinata.cloud/pinning)"]
        IPFS_Cluster["Decentralized IPFS Storage\nContent-Addressed Nodes"]
        IPFS_Gateway["Dedicated & Public Gateways\n(azure-giant-rodent-714.mypinata.cloud)"]
    end

    %% 6. DATABASE LAYER
    subgraph Layer6["6. Database Layer (Supabase PostgreSQL 15)"]
        DB_Unis[("universities Table\nAccounts, Credentials, Status")]
        DB_Certs[("certificates Table\nIndexed Records, Tx Hashes, CIDs")]
        DB_RLS["PostgreSQL Row Level Security\nREST apikey / Bearer JWT"]
    end

    %% CONNECTIONS & INTERACTIONS
    UI_Verify -->|PDF Upload & Text Parsing| PDF_Engine
    PDF_Engine -->|Empty text fallback| OCR_Engine
    UI_Verify -->|JSON-RPC Read Calls| RPC_Failover
    RPC_Failover -->|Multi-RPC Queries| Smart_Contract
    Smart_Contract --- Sepolia_Net
    UI_Verify -->|Fetch Master PDF via CID| IPFS_Gateway
    IPFS_Gateway --- IPFS_Cluster
    UI_Verify -->|Byte-level SHA-256 Digest| Crypto_Engine

    UI_UniAuth -->|Authenticate Registrar| DB_Unis
    UI_UniDash -->|Upload PDF & Read Tokens| PDF_Engine
    UI_UniDash -->|Compute Document Digest| Crypto_Engine
    UI_UniDash -->|Render Canvas & dHash| dHash_Engine
    UI_UniDash -->|Upload PDF & Image| IPFS_Proxy
    IPFS_Proxy -->|Pin to IPFS| Pinata_API
    Pinata_API --- IPFS_Cluster
    UI_UniDash -->|Sign issueCertificate| Wallet_Connector
    Wallet_Connector -->|Broadcast Tx| Web3_Client
    Web3_Client -->|Commit on-chain record| Smart_Contract
    UI_UniDash -->|Sync Historical Index| DB_Certs

    UI_AdminAuth -->|Authenticate Admin| DB_Unis
    UI_AdminDash -->|Manage Institutions| DB_Unis
    UI_AdminDash & UI_UniDash -->|Request Password Reset OTP| OTP_Service
    OTP_Service -->|Deliver 6-digit Code| SMTP_Trans
    HTTP_Host -->|Serve HTML/CSS/JS| UI_Assets
    CORS_PNA -->|Allow Cross-Origin Access| UI_UniDash
```

### Component Purpose Explanation
- **Presentation Layer:** User-facing portals providing zero-friction public verification (`index.html`), institutional registrar management (`university-dashboard.html`), and platform governance (`admin-dashboard.html`).
- **Application Logic Layer:** Pure client-side computational modules responsible for spatial text extraction (PDF.js), optical character recognition (Tesseract.js), cryptographic hashing (WebCrypto SHA-256), perceptual difference hashing (dHash), and Web3 contract orchestration (Ethers.js).
- **Backend / API Layer:** Local Node.js server (`server.js`) providing static file hosting, Private Network Access CORS handling, an IPFS file proxy, and an in-memory SHA-256 hashed OTP engine with Nodemailer SMTP integration.
- **Blockchain Layer:** Ethereum Sepolia testnet hosting the deployed `AcademicCredential.sol` contract (`0x1CE97eD82264E3df8d3315279A0cEeb28EbAa462`), accessed via redundant public JSON-RPC endpoints.
- **Decentralized Storage Layer:** Pinata IPFS cluster permanently storing original PDF certificates and PNG preview cards under immutable Content Identifiers (CIDs).
- **Database Layer:** Supabase PostgreSQL cloud database providing fast relational lookups for university login sessions and certificate search indexes.

---

## Diagram 2: Complete Certificate Registration Logic Flowchart

```mermaid
flowchart TD
    StartReg([START: Registrar opens university-dashboard.html]) --> CheckSession{Head Check:\nuni_session active?}
    CheckSession -- NO --> RedirectLogin[Redirect to university-login.html] --> StopReg([STOP])
    CheckSession -- YES --> MountDashboard[Mount Dashboard & Connect MetaMask]

    MountDashboard --> SelectPDF[Registrar selects certificate PDF document]
    SelectPDF --> ValidateFormat{File format == .pdf\nAND size <= 15MB\nAND size > 0?}
    ValidateFormat -- NO --> AlertInvalidFormat[Alert: Invalid format or file size exceeded] --> StopReg
    
    ValidateFormat -- YES --> ExtractText[PDF.js reads ArrayBuffer:\nextractTextFromPDF]
    ExtractText --> HasTextTokens{Extracted text\ntokens found?}
    HasTextTokens -- NO --> RunOCR[Run Tesseract.js OCR Fallback:\nrunTesseractOCR on Canvas]
    RunOCR --> PreFillForm
    HasTextTokens -- YES --> PreFillForm[parseCertificateText pre-fills form fields:\nCandidate, Reg No, Dept, Year, Degree]

    PreFillForm --> RegistrarReview[Registrar reviews inputs & clicks Issue Certificate]
    RegistrarReview --> CompareFormWithPDF{compareValues:\nDo form entries match\nextracted PDF text?}
    CompareFormWithPDF -- NO --> ShowMismatchError[Highlight red input borders\nDisplay validation mismatch error] --> StopReg

    CompareFormWithPDF -- YES --> ComputeFileHash[calculateSHA256:\nCompute byte-level SHA-256 of original PDF]
    ComputeFileHash --> RenderCanvas[generateCertificatePreviewImage:\nRender PDF page 1 to Canvas]

    RenderCanvas --> PinPreviewImage[uploadCertificateImageToPinata:\nPin rendered PNG image to IPFS]
    PinPreviewImage --> PinPDFDoc[uploadCertificatePdfToPinata:\nPin original PDF binary to IPFS]
    PinPDFDoc --> ObtainCID[Obtain authoritative IPFS CID realIpfsCid]

    ObtainCID --> CheckMetaMask{MetaMask installed\n& window.ethereum available?}
    CheckMetaMask -- NO --> AlertNoWallet[Alert: Please install MetaMask extension] --> StopReg

    CheckMetaMask -- YES --> CheckNetwork{Connected network ==\nSepolia 0xaa36a7?}
    CheckNetwork -- NO --> PromptNetworkSwitch[switchToSepolia:\nPrompt wallet_switchEthereumChain]
    PromptNetworkSwitch --> CheckNetwork

    CheckNetwork -- YES --> PreFlightSim[Pre-flight Simulation:\ncontract.callStatic.issueCertificate]
    PreFlightSim --> SimulationSuccess{Simulation\nreverted?}
    SimulationSuccess -- YES --> AlertDuplicate[Alert: Transaction would revert\nDuplicate ID or Hash already exists] --> StopReg

    SimulationSuccess -- NO --> PromptUserSign[MetaMask prompts Registrar:\nSign & confirm gas fee for issueCertificate]
    PromptUserSign --> UserApproved{Registrar\napproved tx?}
    UserApproved -- NO --> AlertRejected[Alert: Transaction rejected by user] --> StopReg

    UserApproved -- YES --> BroadcastTx[Broadcast issueCertificate transaction]
    BroadcastTx --> AwaitConfirm[Await 1 block confirmation: await tx.wait 1]
    AwaitConfirm --> SyncSupabase[insertCertificate:\nWrite record row & tx hash to Supabase]
    SyncSupabase --> ShowReceipt([Display Blockchain Issuance Confirmation Modal:\nCertificate ID, IPFS CID, Tx Hash, Block Number]) --> EndReg([END])
```

---

## Diagram 3: Public Certificate Verification Logic Flowchart

```mermaid
flowchart TD
    StartVerify([START: Verifier opens index.html]) --> UploadPDF[Verifier drops certificate PDF into dropzone]
    UploadPDF --> NoteNoHash[Security Rule: NO SHA-256 calculated on uploaded PDF]
    
    NoteNoHash --> ExtractTextVerify[extractTextFromPDF:\nPDF.js extracts binary text streams]
    ExtractTextVerify --> HasTextTokensVerify{Text tokens\nextracted?}
    HasTextTokensVerify -- NO --> OCRVerify[runTesseractOCR:\nTesseract OCR fallback on rendered Canvas]
    OCRVerify --> Parse5Fields
    HasTextTokensVerify -- YES --> Parse5Fields[parseCertificateText:\nExtract 5 Mandatory Academic Fields]

    Parse5Fields --> Check5Fields{All 5 fields extracted?\n1. University Name\n2. Candidate Name\n3. Registration Number\n4. Graduation Year\n5. Department}
    Check5Fields -- NO --> FailMissingFields[VERIFICATION FAILED:\nCould not extract all 5 required fields from PDF] --> StopVerify([STOP])

    Check5Fields -- YES --> QueryBlockchain[window.BlockchainService.getAllCertificates:\nQuery smart contract on Ethereum Sepolia]
    QueryBlockchain --> MultiRPC{Primary RPC\nresponsive?}
    MultiRPC -- NO --> RotateRPC[Rotate to fallback JSON-RPC endpoint:\n1rpc.io / tenderly] --> QueryBlockchain
    MultiRPC -- YES --> MatchRecordLoop[Loop through on-chain Certificate structs]

    MatchRecordLoop --> CheckMatch{Match ALL 5 fields\nagainst SAME on-chain record?\n• University Name match\n• Candidate Name match\n• Reg Number match\n• Year match\n• Department match}
    CheckMatch -- NO --> FailNoRecord[VERIFICATION FAILED:\nNo matching certificate record found on blockchain] --> StopVerify

    CheckMatch -- YES --> CheckRevoked{matchedCertificate.valid\n== true?}
    CheckRevoked -- NO --> FailRevoked[VERIFICATION FAILED:\nCertificate has been revoked\nDisplay recorded on-chain revokeReason] --> StopVerify

    CheckRevoked -- YES --> CheckCIDExists{matchedCertificate.ipfsCID\nexists & non-empty?}
    CheckCIDExists -- NO --> FailNoCID[VERIFICATION FAILED:\nIPFS CID missing on blockchain record] --> StopVerify

    CheckCIDExists -- YES --> DownloadIPFS[fetchOriginalPdfFromIpfs:\nDownload original PDF binary from IPFS gateway]
    DownloadIPFS --> GatewaySuccess{IPFS Gateway\nresponsive?}
    GatewaySuccess -- NO --> RotateGateway[Rotate to alternative IPFS gateway:\npinata / ipfs.io / cloudflare / dweb] --> DownloadIPFS

    GatewaySuccess -- YES --> CheckPDFSignature{First 4 bytes ==\n0x25 0x50 0x44 0x46\n'%PDF' Header?}
    CheckPDFSignature -- NO --> FailNotPDF[VERIFICATION FAILED:\nIPFS document is not a valid PDF\nRejects PNG preview images] --> StopVerify

    CheckPDFSignature -- YES --> ComputeIPFSHash[computeSha256Hex:\nCalculate SHA-256 strictly on IPFS PDF bytes]
    ComputeIPFSHash --> CompareHash{Computed IPFS Hash ==\nmatchedCertificate.certificateHash?}
    CompareHash -- NO --> FailHashMismatch[VERIFICATION FAILED:\nCryptographic mismatch: IPFS hash does not match blockchain hash] --> StopVerify

    CompareHash -- YES --> RenderVisualPreview[Render visual preview of original IPFS PDF to Canvas]
    RenderVisualPreview --> ShowVerifiedSuccess([✓ ORIGINAL CERTIFICATE VERIFIED\nDisplay Candidate Name, Reg No, University,\nGraduation Year, Dept, CID, & Tx Proof]) --> EndVerify([END])
```

---

## Diagram 4: SHA-256 Cryptographic Hashing Logic

```mermaid
flowchart TD
    subgraph Issuance_Phase["A. Issuance Hashing Phase (university-dashboard.html)"]
        FileIn[Original Certificate PDF Selected] --> ReadBuffer[FileReader.readAsArrayBuffer:\nLoad raw binary bytes]
        ReadBuffer --> CheckSubtle{window.crypto.subtle\navailable?}
        CheckSubtle -- YES --> WebCryptoHash[crypto.subtle.digest 'SHA-256', buffer]
        CheckSubtle -- NO --> FallbackHash[sha256FallbackUint8:\nPure JS 32-bit bitwise SHA-256 loop]
        WebCryptoHash --> HexDigest[Convert Uint8Array to 64-char lowercase hex string]
        FallbackHash --> HexDigest
        HexDigest --> SetState[Store as uploadedFileHash in memory]
        SetState --> SubmitChain[Submit as certificateHash in CertificateInput struct to Sepolia]
    end

    subgraph Verification_Phase["B. Verification Hashing Phase (index.html)"]
        UploadCert[User uploads PDF for verification] --> ExtrOnly[Text extraction only:\nDO NOT hash uploaded PDF]
        ExtrOnly --> OnChainMatch[Match 5 fields on blockchain\nExtract on-chain ipfsCID & certificateHash]
        OnChainMatch --> DownloadIPFS[fetchOriginalPdfFromIpfs:\nDownload genuine master PDF from IPFS]
        DownloadIPFS --> ValidatePDFHeader{Header bytes == '%PDF'?}
        ValidatePDFHeader -- YES --> HashIPFSBytes[computeSha256Hex:\nCompute SHA-256 over raw IPFS ArrayBuffer]
        HashIPFSBytes --> CompareOnChain{Computed IPFS Hash ==\non-chain certificateHash?}
        CompareOnChain -- YES --> HashPass([✓ Cryptographic Hash Integrity Confirmed])
        CompareOnChain -- NO --> HashFail([✗ Cryptographic Mismatch Rejection])
    end
```

---

## Diagram 5: Difference Hash (dHash) & Visual Similarity Logic

```mermaid
flowchart TD
    subgraph dHash_Algorithm["Perceptual Image Difference Hashing (dHash) Engine"]
        InputDoc[Target PDF Document] --> RenderPage[PDF.js renderPage:\nRender Page 1 to HTML5 Canvas at scale=1.0]
        RenderPage --> GrayscaleCanvas[Create offscreen Canvas:\nConvert RGB pixels to Luminance: Y = 0.299R + 0.587G + 0.114B]
        GrayscaleCanvas --> Downscale[Bilinear Downsampling:\nResize Canvas to exactly 9 columns × 8 rows = 72 pixels]
        Downscale --> ReadPixels[Extract 72 grayscale intensity values: P_col,row]
        
        ReadPixels --> GradientLoop[For row = 0 to 7:\n  For col = 0 to 7:\n    Bit = P_col,row < P_col+1,row ? '1' : '0']
        GradientLoop --> Gen64Bit[Generate 64-character binary hash string]
        Gen64Bit --> HexHash[Convert 64 bits to 16-character hexadecimal dHash]
    end

    subgraph Comparison_Pipeline["Dual-Document Comparison & Hamming Distance"]
        UploadedDHash[dHash of Uploaded Document: H_upload]
        IPFSDHash[dHash of IPFS Reference Document: H_ipfs]
        
        UploadedDHash & IPFSDHash --> HammingXOR[XOR Operation: H_upload ^ H_ipfs\nCount differing bit positions: Hamming Distance D_H]
        HammingXOR --> CalcSim[Calculate Similarity Percentage:\nSimilarity = 1.0 - D_H / 64.0 * 100%]
        
        CalcSim --> DocTypeCheck{Document Type?}
        DocTypeCheck -- Native Digital PDF --> CheckDigital{Similarity >= 85%?}
        DocTypeCheck -- Scanned / OCR PDF --> CheckScanned{Similarity >= 75%?}
        
        CheckDigital -- YES --> VisualPass([✓ Visual Similarity Passed])
        CheckDigital -- NO --> VisualFail([✗ Visual Similarity Failed])
        CheckScanned -- YES --> VisualPass
        CheckScanned -- NO --> VisualFail
    end
```

---

## Diagram 6: Smart Contract Programming Logic (AcademicCredential.sol)

### 6A: University Authorization
```mermaid
flowchart TD
    CallAuth([Caller calls authorizeUniversity]) --> OnlyOwnerAuth{msg.sender == owner?}
    OnlyOwnerAuth -- NO --> RevertAuth[Revert: Only owner can authorize]
    OnlyOwnerAuth -- YES --> CheckAddr{universityAddress != 0x0?}
    CheckAddr -- NO --> RevertZero[Revert: Invalid university address]
    CheckAddr -- YES --> SetAuth[isAuthorizedUniversity address = true\nuniversityNames address = universityName]
    SetAuth --> EmitAuth[emit UniversityAuthorized address, universityName]
    EmitAuth --> DoneAuth([State Updated on Sepolia])
```

### 6B: Certificate Issuance
```mermaid
flowchart TD
    CallIssue([Caller calls issueCertificate input]) --> ValidInput{Inputs non-empty?\n• certificateId != ''\n• studentName != ''\n• registrationNumber != ''\n• certificateHash != ''\n• ipfsCID != ''}
    ValidInput -- NO --> RevertEmpty[Revert: Required field missing]
    ValidInput -- YES --> CheckDupID{!idExists input.certificateId?}
    CheckDupID -- NO --> RevertDupID[Revert: Certificate ID already exists]
    CheckDupID -- YES --> CheckDupHash{!hashRegistered input.certificateHash?}
    CheckDupHash -- NO --> RevertDupHash[Revert: Certificate hash already registered]
    CheckDupHash -- YES --> ConstructCert[Instantiate Certificate Struct:\n• issuer = msg.sender\n• timestamp = block.timestamp\n• valid = true\n• revokeReason = '']
    ConstructCert --> StoreMappings[certificates id = cert\nidExists id = true\nhashRegistered hash = true]
    StoreMappings --> PushArrays[allCertificateIds.push id\nuniversityCertificateIds msg.sender .push id]
    PushArrays --> EmitIssued[emit CertificateIssued id, studentName, regNo, hash, ipfsCID, msg.sender, block.timestamp]
    EmitIssued --> DoneIssue([Certificate Registered on Sepolia])
```

### 6C: Certificate Retrieval
```mermaid
flowchart TD
    MethodSelect{Retrieval Method}
    
    MethodSelect -- getCertificate id --> CheckExists{idExists id?}
    CheckExists -- NO --> RevertNotFound[Revert: Certificate ID not found]
    CheckExists -- YES --> ReturnSingle[Return certificates id struct: View Call / 0 Gas]
    
    MethodSelect -- getAllCertificates --> AllocArray[Allocate Certificate array of length allCertificateIds.length]
    AllocArray --> LoopAll[Loop index 0 to allCertificateIds.length - 1:\nPopulate array from certificates mapping]
    LoopAll --> ReturnAll[Return Certificate array: View Call / 0 Gas]
    
    MethodSelect -- getUniversityCertificates uniAddress --> AllocUni[Allocate Certificate array of length universityCertificateIds uniAddress .length]
    AllocUni --> LoopUni[Loop and populate array from university ids]
    LoopUni --> ReturnUni[Return university Certificate array: View Call / 0 Gas]
```

### 6D: Certificate Verification Helper
```mermaid
flowchart TD
    CallVerify([Caller calls verifyCertificate id, hash]) --> CheckIdMatch{idExists id?}
    CheckIdMatch -- NO --> ReturnFalseAll[Return exists=false, isValid=false, hashMatches=false, empty struct]
    CheckIdMatch -- YES --> LoadCert[Load cert = certificates id]
    LoadCert --> CheckHashMatch{keccak256 cert.certificateHash ==\nkeccak256 hash?}
    CheckHashMatch --> ReturnResult[Return exists=true, isValid=cert.valid, hashMatches, cert]
```

### 6E: Certificate Revocation
```mermaid
flowchart TD
    CallRevoke([Caller calls revokeCertificate id, reason]) --> CheckIdRevoke{idExists id?}
    CheckIdRevoke -- NO --> RevertRevokeId[Revert: Certificate ID not found]
    CheckIdRevoke -- YES --> CheckRevokerAuth{msg.sender == cert.issuer\nOR msg.sender == owner?}
    CheckRevokerAuth -- NO --> RevertRevokerAuth[Revert: Only issuer or owner can revoke]
    CheckRevokerAuth -- YES --> CheckAlreadyRevoked{cert.valid == true?}
    CheckAlreadyRevoked -- NO --> RevertAlreadyRevoked[Revert: Certificate already revoked]
    CheckAlreadyRevoked -- YES --> ApplyRevocation[Set cert.valid = false\nSet cert.revokeReason = reason]
    ApplyRevocation --> EmitRevoked[emit CertificateRevoked id, reason, msg.sender, block.timestamp]
    EmitRevoked --> DoneRevoke([Revocation State Committed])
```

### 6F: Contract Ownership Transfer
```mermaid
flowchart TD
    CallTransfer([Caller calls transferOwnership newOwner]) --> OnlyOwnerTransfer{msg.sender == owner?}
    OnlyOwnerTransfer -- NO --> RevertTransferAuth[Revert: Only owner can transfer ownership]
    OnlyOwnerTransfer -- YES --> CheckNewOwnerZero{newOwner != address 0?}
    CheckNewOwnerZero -- NO --> RevertTransferZero[Revert: New owner is zero address]
    CheckNewOwnerZero -- YES --> SetNewOwner[owner = newOwner]
    SetNewOwner --> EmitTransfer[emit OwnershipTransferred previousOwner, newOwner]
    EmitTransfer --> DoneTransfer([Ownership Transferred])
```

---

## Diagram 7: Complete Data Flow and Segregation Model

```mermaid
flowchart TD
    subgraph Browser_Environment["CLIENT BROWSER (Ephemeral Runtime)"]
        RawPDF[User Uploaded Certificate PDF]
        ExtractedTokens[Extracted Metadata Tokens:\nStudent, RegNo, Dept, Year, Degree]
        ClientHash[Calculated SHA-256 Digest]
        CanvasPreview[Rendered PNG Preview Buffer]
    end

    subgraph OffChain_IPFS["OFF-CHAIN IPFS (Decentralized Content-Addressed)"]
        IPFS_PDF[Original PDF Master Document\nCID: realIpfsCid]
        IPFS_PNG[Rendered PNG Diploma Preview\nCID: imageCid]
    end

    subgraph OnChain_Sepolia["ON-CHAIN SMART CONTRACT (Immutable State)"]
        SC_Struct["Certificate Struct:\n• certificateId (string)\n• studentName (string)\n• registrationNumber (string)\n• degree (string)\n• department (string)\n• university (string)\n• graduationYear (uint256)\n• certificateHash (SHA-256 string)\n• ipfsCID (realIpfsCid string)\n• issuer (address)\n• timestamp (uint256)\n• valid (bool)\n• revokeReason (string)"]
    end

    subgraph Relational_DB["DATABASE LAYER (Supabase PostgreSQL)"]
        DB_UniRow["universities Table:\n• id (UUID)\n• name (TEXT)\n• email (TEXT)\n• username (TEXT)\n• password (TEXT)\n• status (TEXT)"]
        DB_CertRow["certificates Table:\n• student_name (TEXT)\n• register_id (TEXT)\n• file_hash (TEXT)\n• ipfs_cid (TEXT)\n• transaction_id (TEXT)\n• block_number (BIGINT)"]
    end

    subgraph Public_Verification["PUBLIC VERIFIER PORTAL (index.html)"]
        VerifyDrop[Verifier drops PDF]
        Verify5Fields[Extracts 5 Fields]
        VerifyQuery[Queries Sepolia for Matching Struct]
        VerifyDownload[Downloads PDF from IPFS CID]
        VerifyHash[Hashes IPFS PDF & Compares]
    end

    %% Data Connections
    RawPDF -->|extractTextFromPDF| ExtractedTokens
    RawPDF -->|calculateSHA256| ClientHash
    RawPDF -->|pdfPageToCanvas| CanvasPreview

    CanvasPreview -->|Pinata Pin| IPFS_PNG
    RawPDF -->|Pinata Pin| IPFS_PDF

    ExtractedTokens & ClientHash & IPFS_PDF -->|MetaMask issueCertificate| SC_Struct
    ExtractedTokens & ClientHash & IPFS_PDF -->|insertCertificate| DB_CertRow

    VerifyDrop -->|Parse 5 Fields| Verify5Fields
    Verify5Fields -->|Match Record| VerifyQuery
    VerifyQuery -->|Read Struct| SC_Struct
    VerifyQuery -->|Extract CID| VerifyDownload
    VerifyDownload -->|Fetch Original| IPFS_PDF
    VerifyDownload -->|Compute SHA-256| VerifyHash
    VerifyHash -->|Compare Hash| SC_Struct
```

---

## Diagram 8: Sequence Diagrams (1 to 9)

### Sequence 1: University Authentication
```mermaid
sequenceDiagram
    autonumber
    actor Registrar as University Registrar
    participant LoginUI as university-login.html
    participant Supabase as Supabase Client (supabase-db.js)
    participant DB as PostgreSQL universities Table
    participant DashUI as university-dashboard.html

    Registrar->>LoginUI: Enter institutional username & password
    Registrar->>LoginUI: Click "Login to Institutional Registry"
    LoginUI->>Supabase: queryUniversityLogin(username, password)
    Supabase->>DB: SELECT * FROM universities WHERE username = ? AND password = ?
    DB-->>Supabase: Return matching university row or null
    
    alt Invalid Credentials
        Supabase-->>LoginUI: Return null (no matching record)
        LoginUI-->>Registrar: Alert: "Authentication failed! Invalid username or password."
    else Account Inactive / Pending
        Supabase-->>LoginUI: Return uni record with status != 'Active'
        LoginUI-->>Registrar: Alert: "Account status is Pending/Suspended."
    else Successful Authentication
        Supabase-->>LoginUI: Return active university row
        LoginUI->>LoginUI: sessionStorage.setItem('uni_session', JSON.stringify(uni))
        LoginUI->>DashUI: Redirect to university-dashboard.html
        DashUI->>DashUI: Head Script checks sessionStorage.getItem('uni_session')
        DashUI-->>Registrar: Mount University Dashboard
    end
```

### Sequence 2: Certificate Registration Pipeline
```mermaid
sequenceDiagram
    autonumber
    actor Registrar as University Registrar
    participant UI as university-dashboard.html
    participant Crypto as WebCrypto SHA-256
    participant Pinata as Pinata IPFS Service
    participant MM as MetaMask Wallet
    participant SC as Sepolia Smart Contract
    participant DB as Supabase certificates Table

    Registrar->>UI: Upload certificate PDF
    UI->>Crypto: calculateSHA256(file)
    Crypto-->>UI: Return uploadedFileHash
    UI->>UI: compareValues() validation check
    Registrar->>UI: Click "Issue Certificate"
    
    UI->>Pinata: uploadCertificateImageToPinata(canvasBlob)
    Pinata-->>UI: Return preview image CID
    UI->>Pinata: uploadCertificatePdfToPinata(pdfFile)
    Pinata-->>UI: Return authoritative PDF CID (realIpfsCid)
    
    UI->>MM: Connect wallet & verify Sepolia (0xaa36a7)
    UI->>SC: Pre-flight simulation callStatic.issueCertificate(CertificateInput)
    SC-->>UI: Simulation success (0 reverts)
    UI->>MM: Request transaction signature
    Registrar->>MM: Approve gas & sign transaction
    MM->>SC: Broadcast issueCertificate transaction
    SC-->>UI: 1-Block confirmation receipt (txHash, blockNumber)
    
    UI->>DB: insertCertificate(certData)
    DB-->>UI: Insertion confirmed
    UI-->>Registrar: Display Real-Time Blockchain Confirmation Modal
```

### Sequence 3: PDF Parsing and OCR Processing
```mermaid
sequenceDiagram
    autonumber
    actor User as User / Registrar
    participant UI as Browser DOM
    participant PDFJS as PDF.js Library (v3.4.120)
    participant Tesseract as Tesseract.js OCR (v5)

    User->>UI: Select PDF Document
    UI->>PDFJS: pdfjsLib.getDocument(ArrayBuffer)
    PDFJS-->>UI: PDFDocumentProxy loaded
    UI->>PDFJS: page.getTextContent()
    PDFJS-->>UI: Return text items with (x, y) coordinates & font sizes

    alt Text items count > 0
        UI->>UI: parseCertificateText: Regex extraction of Name, Reg No, Dept, Year
    else Text items count == 0 (Scanned PDF)
        UI->>UI: Display "Triggering OCR fallback..."
        UI->>PDFJS: page.render(Canvas context)
        PDFJS-->>UI: Canvas rendered
        UI->>Tesseract: Tesseract.recognize(canvas, 'eng')
        Tesseract-->>UI: Extracted OCR text string
        UI->>UI: parseCertificateText on OCR output
    end
    UI-->>User: Pre-filled form fields displayed
```

### Sequence 4: Pinata IPFS Dual-Tier Upload
```mermaid
sequenceDiagram
    autonumber
    participant UI as Client (pinata.js)
    participant Server as Node.js Proxy (server.js :3000)
    participant Pinata as Pinata Cloud API

    UI->>Server: POST /api/pinata/upload (JSON base64 dataUrl or Multipart)
    
    alt Local Server Running
        Server->>Pinata: POST https://api.pinata.cloud/pinning/pinFileToIPFS
        Pinata-->>Server: Return { IpfsHash, PinSize, Timestamp }
        Server-->>UI: Return HTTP 200 { success: true, ipfsHash }
    else Server Offline / Network Error
        Server-->>UI: Connection Refused / Timeout
        UI->>UI: Fallback to directUploadToPinata()
        UI->>Pinata: Direct browser POST to api.pinata.cloud with stored JWT/API Key
        Pinata-->>UI: Return { IpfsHash, PinSize, Timestamp }
    end
    UI->>UI: Construct authoritative gateway URL
```

### Sequence 5: MetaMask Web3 Transaction
```mermaid
sequenceDiagram
    autonumber
    actor Registrar as Registrar
    participant BlockchainJS as js/blockchain.js
    participant MM as MetaMask (window.ethereum)
    participant Sepolia as Ethereum Sepolia Network

    BlockchainJS->>MM: eth_requestAccounts
    MM-->>Registrar: Prompt "Connect with MetaMask"
    Registrar->>MM: Approve account selection
    MM-->>BlockchainJS: Return active account address
    
    BlockchainJS->>MM: eth_chainId
    alt Chain ID != 0xaa36a7
        BlockchainJS->>MM: wallet_switchEthereumChain (0xaa36a7)
        MM-->>Registrar: Prompt network switch to Sepolia
        Registrar->>MM: Confirm switch
    end
    
    BlockchainJS->>BlockchainJS: contract.populateTransaction.issueCertificate(...)
    BlockchainJS->>MM: eth_sendTransaction
    MM-->>Registrar: Prompt transaction review (Gas Fee & Data)
    Registrar->>MM: Click Confirm
    MM->>Sepolia: Broadcast raw transaction
    Sepolia-->>BlockchainJS: Return Transaction Response (hash)
    BlockchainJS->>Sepolia: tx.wait(1)
    Sepolia-->>BlockchainJS: Return Transaction Receipt (blockNumber, gasUsed)
```

### Sequence 6: Blockchain Multi-RPC Lookup
```mermaid
sequenceDiagram
    autonumber
    participant Client as Public Verifier (blockchain.js)
    participant RPC1 as Publicnode RPC (ethereum-sepolia.publicnode.com)
    participant RPC2 as 1RPC Endpoint (1rpc.io/sepolia)
    participant SC as AcademicCredential Contract

    Client->>Client: getReadOnlyProvider()
    Client->>RPC1: eth_call getAllCertificates()
    
    alt RPC1 Responsive
        RPC1->>SC: Execute getAllCertificates() view
        SC-->>RPC1: Return Certificate[] tuples
        RPC1-->>Client: Forward Certificate records
    else RPC1 Times Out / Fails
        RPC1-->>Client: HTTP 504 / Network Exception
        Client->>Client: Console Warning: "Switching read-only provider to fallback RPC"
        Client->>RPC2: eth_call getAllCertificates()
        RPC2->>SC: Execute getAllCertificates() view
        SC-->>RPC2: Return Certificate[] tuples
        RPC2-->>Client: Forward Certificate records
    end
```

### Sequence 7: Public Certificate Verification Pipeline
```mermaid
sequenceDiagram
    autonumber
    actor Verifier as Public Verifier
    participant Portal as index.html
    participant Parser as PDF.js Parser
    participant Chain as Sepolia Smart Contract
    participant IPFS as IPFS Gateway Cluster
    participant Crypto as WebCrypto SHA-256

    Verifier->>Portal: Drop candidate certificate PDF (No hash on uploaded file)
    Portal->>Parser: extractTextFromPDF(file)
    Parser-->>Portal: Extracted text tokens
    Portal->>Portal: parseCertificateText: Extract University, Name, Reg No, Year, Dept
    
    alt Any of the 5 fields missing
        Portal-->>Verifier: Rejection: "Could not extract all 5 required fields"
    else All 5 fields present
        Portal->>Chain: getAllCertificates() via Sepolia RPC
        Chain-->>Portal: Array of on-chain Certificate tuples
        Portal->>Portal: Search for record matching ALL 5 extracted fields
        
        alt No record matches all 5 fields
            Portal-->>Verifier: Rejection: "No matching certificate record found on blockchain"
        else Match found, but cert.valid == false
            Portal-->>Verifier: Rejection: "Certificate has been revoked (Reason: ...)"
        else Valid active record matched
            Portal->>IPFS: GET /ipfs/{cert.ipfsCID} (Download master PDF)
            IPFS-->>Portal: Return binary ArrayBuffer
            Portal->>Portal: Verify %PDF binary header (0x25504446)
            Portal->>Crypto: computeSha256Hex(ipfsArrayBuffer)
            Crypto-->>Portal: Return computed hex hash
            
            alt Computed hash != cert.certificateHash
                Portal-->>Verifier: Rejection: "Cryptographic mismatch with blockchain record"
            else Hashes match identically
                Portal->>Portal: Render canvas preview from genuine IPFS binary
                Portal-->>Verifier: Display "✓ Original Certificate Verified" confirmation card
            end
        end
    end
```

### Sequence 8: Certificate Revocation
```mermaid
sequenceDiagram
    autonumber
    actor Registrar as Registrar / Contract Owner
    participant Dash as University Dashboard
    participant MM as MetaMask Wallet
    participant SC as AcademicCredential.sol
    participant Sepolia as Ethereum Sepolia

    Registrar->>Dash: Select certificate to revoke & enter reason
    Registrar->>Dash: Click "Revoke Certificate"
    Dash->>MM: eth_sendTransaction revokeCertificate(certId, reason)
    MM-->>Registrar: Prompt transaction review
    Registrar->>MM: Confirm transaction
    MM->>SC: Execute revokeCertificate(certId, reason)
    
    SC->>SC: require(msg.sender == cert.issuer || msg.sender == owner)
    alt Unauthorized Caller
        SC-->>MM: Revert: "Only issuer or owner can revoke"
        MM-->>Dash: Transaction reverted
        Dash-->>Registrar: Error: Revocation unauthorized
    else Authorized Caller
        SC->>SC: require(cert.valid == true)
        SC->>SC: cert.valid = false
        SC->>SC: cert.revokeReason = reason
        SC->>Sepolia: emit CertificateRevoked(certId, reason, msg.sender, block.timestamp)
        Sepolia-->>Dash: Transaction receipt (Status: 1 Success)
        Dash-->>Registrar: Success Alert: "Certificate revoked on blockchain"
    end
```

### Sequence 9: Supabase Database Synchronization
```mermaid
sequenceDiagram
    autonumber
    participant UI as Dashboard Interface
    participant Supabase as Supabase Client (supabase-db.js)
    participant DB as PostgreSQL certificates Table

    UI->>UI: Blockchain issuance transaction confirmed (txHash, blockNumber)
    UI->>Supabase: insertCertificate(certificateData)
    Supabase->>DB: INSERT INTO certificates (student_name, register_id, department, degree, graduation_year, issue_date, file_hash, ipfs_cid, transaction_id, block_number, issuer_wallet, ...) VALUES (...)
    
    alt Network Failure or Database Down
        DB-->>Supabase: Error / Connection Timeout
        Supabase-->>UI: Return { data: null, error: DatabaseError }
        UI->>UI: Log warning: "Off-chain DB sync failed, but blockchain record is valid"
        UI-->>UI: Display blockchain receipt card (Verification remains 100% functional)
    else Successful Insertion
        DB-->>Supabase: Return inserted row record
        Supabase-->>UI: Return { data: [row], error: null }
        UI->>UI: Append record to local history table
    end
```

---

## Diagram Summary Reference Table

| Diagram ID | Title | Key Files Involved | Core Mechanism |
| :--- | :--- | :--- | :--- |
| **Diagram 1** | System Architecture | All files | 6-Layer model separating Presentation, Logic, Backend, Blockchain, Storage, and Database. |
| **Diagram 2** | Registration Logic | `university-dashboard.html`, `js/*.js` | 14-step pipeline from credentials validation to Sepolia confirmation and Supabase sync. |
| **Diagram 3** | Public Verification Logic | `index.html`, `js/blockchain.js` | 5-field spatial coordinate match, revocation guard, IPFS binary fetch, and SHA-256 comparison. |
| **Diagram 4** | SHA-256 Hashing Logic | `university-dashboard.html`, `index.html` | Client-side WebCrypto hashing; strictly hashes original IPFS PDF during verification. |
| **Diagram 5** | dHash Visual Similarity | `scratch/audit_report_print.html` | 9×8 downsampling, gradient differences, 64-bit Hamming comparison (85% digital, 75% scanned). |
| **Diagram 6** | Smart Contract Logic | `AcademicCredential.sol` | Struct mappings, Open issuance, single-record lookups, and owner/issuer revocation access control. |
| **Diagram 7** | Data Flow & Storage | All data sinks | Distinguishes On-Chain, Off-Chain IPFS, Database, and Browser Ephemeral RAM. |
| **Diagram 8** | Sequence Diagrams (1-9) | Frontend, Smart Contract, Backend | Chronological function calls across all operational paths including error handling. |


---

## 9. Complete Function-to-Diagram Mapping Tables

This section maps every logical diagram step directly to the actual functions, source files, line numbers, input arguments, processing routines, outputs, and subsequent components in the codebase.

### 9.1 Registration Pipeline Mapping Table (Diagram 2 & Sequence 2)

| Diagram Step | Function Name | Source File & Line | Input Received | Internal Processing Performed | Output Produced | Next Component |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Session Guard** | Inline Head Script | `university-dashboard.html:L8-15` | `sessionStorage.getItem('uni_session')` | Checks whether session JSON exists. If missing or status inactive, halts execution immediately. | Boolean flag or redirect | Mount Dashboard |
| **2. PDF Upload & Size Check** | `handleCertUpload(event)` | `university-dashboard.html:L1312-1340` | File upload event from `<input type="file">` | Validates MIME type == `application/pdf`, size > 0, size <= 15MB. Hides dropzone. | `uploadedFileObject` | PDF Text Extraction |
| **3. PDF Text Extraction** | `extractTextFromPDF(file)` | `university-dashboard.html:L1428-1490` | Binary PDF `File` / `ArrayBuffer` | Calls `pdfjsLib.getDocument()`, iterates over pages, calls `page.getTextContent()`. | Array of text strings & items | OCR Check or Pre-fill |
| **4. OCR Fallback** | `runTesseractOCR(page)` | `university-dashboard.html:L1515-1535` | PDFPageProxy & rendered Canvas | Invokes `Tesseract.recognize(canvas, 'eng')` WebAssembly engine if text items count == 0. | Recognized text string | `parseCertificateText` |
| **5. Pre-Fill Form** | `parseCertificateText(text)` | `university-dashboard.html:L1538-1610` | Extracted text block | Matches regex patterns for candidate name, register number, department, year, degree. | Pre-filled DOM inputs | Registrar Review |
| **6. Validate Form Match** | `compareValues()` | `university-dashboard.html:L1616-1665` | Form values vs extracted text tokens | Normalizes strings, compares names and registration numbers. Highlights mismatches. | Validation result (`isValid`) | SHA-256 Calculation |
| **7. SHA-256 Hash** | `calculateSHA256(file)` | `university-dashboard.html:L1709-1745` | Raw PDF `File` object | Reads `ArrayBuffer`, computes `crypto.subtle.digest('SHA-256')`, converts to 64-char hex string. | `uploadedFileHash` string | IPFS Preview Render |
| **8. Render Preview** | `generateCertificatePreviewImage()` | `university-dashboard.html:L2320-2365` | PDF Document reference & Canvas | Renders Page 1 of the PDF onto a hidden HTML5 canvas and converts to PNG Blob. | PNG Preview Image Blob | IPFS Image Pinning |
| **9. Pin Preview Image** | `uploadCertificateImageToPinata(blob)` | `js/pinata.js:L245-285` | PNG Preview Blob & filename | Dispatches upload to Node.js proxy `/api/pinata/upload` (fallback: direct browser API). | `imageCid` (IPFS CID string) | IPFS PDF Pinning |
| **10. Pin Master PDF** | `uploadCertificatePdfToPinata(file)` | `js/pinata.js:L298-340` | Original PDF `File` object | Pins the authoritative original PDF to Pinata IPFS cluster via proxy or direct API. | `realIpfsCid` (IPFS CID string) | MetaMask Connect |
| **11. Connect Wallet** | `connectWallet()` | `js/blockchain.js:L91-125` | `window.ethereum` object | Requests user accounts via `eth_requestAccounts`. Verifies address connection. | Connected wallet address | Sepolia Network Check |
| **12. Sepolia Switch** | `switchToSepolia()` | `js/blockchain.js:L129-165` | `window.ethereum` & chain ID | Verifies chainId == `0xaa36a7`. Calls `wallet_switchEthereumChain` if connected to wrong net. | Network confirmed | Contract Simulation |
| **13. Pre-Flight Simulation** | `contract.callStatic.issueCertificate()` | `js/blockchain.js:L305-325` | `CertificateInput` tuple | Simulates contract execution off-chain to detect reverts (duplicate ID/hash) without spending gas. | Simulation success/revert | MetaMask Sign Prompt |
| **14. Broadcast Tx** | `issueCertificateOnBlockchain(certData)` | `js/blockchain.js:L234-360` | Full Certificate data object | Formulates transaction, prompts MetaMask user sign, broadcasts to Sepolia, awaits 1 block. | Transaction receipt (hash, block) | Supabase Sync |
| **15. Supabase Sync** | `insertCertificate(certData)` | `js/supabase-db.js:L451-490` | Certificate metadata & txHash | Executes SQL insert into Supabase `certificates` table to index credential for dashboard history. | Inserted row object | Confirmation Modal |

---

### 9.2 Public Verification Mapping Table (Diagram 3 & Sequence 7)

| Diagram Step | Function Name | Source File & Line | Input Received | Internal Processing Performed | Output Produced | Next Component |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. File Selection** | `handlePublicUpload(event)` | `index.html:L907-940` | Drag-and-drop or browse PDF file | Intercepts dropped file. Resets UI states. **Deliberately avoids computing hash on uploaded file.** | Raw PDF `File` object | PDF.js Text Parser |
| **2. Text Parsing** | `extractTextFromPDF(file)` | `index.html:L335-358` | PDF `File` / ArrayBuffer | Reads streams via `pdfjsLib.getDocument()`. Concatenates text tokens with newline tracking. | Raw document text string | OCR Check or 5-Field |
| **3. OCR Fallback** | `runTesseractOCR(page)` | `index.html:L360-377` | Rendered canvas of PDF Page 1 | Runs Tesseract.js Wasm engine if PDF has 0 text items (scanned certificate). | OCR text string | `parseCertificateText` |
| **4. Extract 5 Fields** | `parseCertificateText(fullText)` | `index.html:L379-550` | Extracted text block | Executes dual-strategy extraction (line-by-line + regex) to isolate all 5 mandatory fields. | Object with 5 extracted fields | 5-Field Completeness Check |
| **5. Completeness Guard** | Inline Validation | `index.html:L998-1008` | Extracted 5-field object | Asserts University, Candidate, Reg No, Year, and Department are non-empty. | Passes or halts with rejection | Smart Contract Query |
| **6. Fetch On-Chain Certs** | `getAllCertificates()` | `js/blockchain.js:L622-670` | None (View query) | Connects via `getReadOnlyProvider()` with multi-RPC rotation. Calls `contract.getAllCertificates()`. | Array of Certificate structs | 5-Field Record Matching |
| **7. Multi-RPC Failover** | `getReadOnlyProvider()` | `js/blockchain.js:L53-88` | `SEPOLIA_RPC_FALLBACKS` | Rotates through `publicnode`, `1rpc`, and `tenderly` endpoints upon network errors or timeouts. | Active JsonRpcProvider | Contract Query |
| **8. 5-Field Matching** | `fieldMatches()`, `yearMatches()` | `index.html:L1030-1065` | Extracted fields vs on-chain struct | Normalizes `&` to ` and `, strips punctuation, matches all 5 fields against the **same** record. | `matchedCertificate` struct | Revocation Check |
| **9. Revocation Guard** | Inline Check | `index.html:L1078-1085` | `matchedCertificate.valid` | Verifies `matchedCertificate.valid === true`. If false, rejects and displays on-chain revokeReason. | Valid status confirmed | IPFS CID Check |
| **10. Download IPFS PDF** | `fetchOriginalPdfFromIpfs(cid)` | `index.html:L791-860` | On-chain `cert.ipfsCID` | Fetches original PDF binary across dedicated Pinata and public decentralized gateways. | Binary `ArrayBuffer` | Binary Signature Check |
| **11. Binary Signature** | Inline Header Check | `index.html:L845-855` | Downloaded IPFS bytes | Verifies first 4 bytes match `0x25 0x50 0x44 0x46` (`%PDF`). Rejects PNG previews. | Valid PDF confirmed | IPFS SHA-256 Digest |
| **12. Hash IPFS Binary** | `computeSha256Hex(arrayBuffer)` | `index.html:L881-905` | IPFS ArrayBuffer | Computes byte-level SHA-256 strictly on downloaded IPFS PDF via `crypto.subtle.digest`. | `computedIpfsHash` string | Hash Comparison |
| **13. Hash Comparison** | Inline Equality Check | `index.html:L1105-1115` | `computedIpfsHash` vs `cert.certificateHash` | Compares calculated IPFS PDF hash against on-chain stored hash. Rejects on mismatch. | Cryptographic match | Canvas Visual Proof |
| **14. Render Proof** | `renderPdfPreview(arrayBuffer)` | `index.html:L862-878` | Genuine IPFS ArrayBuffer | Renders visual preview of the verified master document from IPFS to verification canvas. | Canvas element updated | Display Success Card |

---

### 9.3 Smart Contract Method Mapping Table (Diagram 6)

| Smart Contract Method | Mutability | Source File & Line | Parameters | State Changes & Internal Operations | Emits Event | Access Control |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `authorizeUniversity` | Non-Payable | `AcademicCredential.sol:L108-115` | `address universityAddress`, `string universityName` | Sets `isAuthorizedUniversity[address] = true` and `universityNames[address] = name`. | `UniversityAuthorized` | `onlyOwner` |
| `deauthorizeUniversity` | Non-Payable | `AcademicCredential.sol:L118-125` | `address universityAddress` | Sets `isAuthorizedUniversity[address] = false` and deletes university name. | `UniversityDeauthorized` | `onlyOwner` |
| `issueCertificate` | Non-Payable | `AcademicCredential.sol:L128-177` | `CertificateInput input` tuple | Validates non-empty fields, asserts `!idExists[id]`, asserts `!hashRegistered[hash]`. Populates `Certificate` struct with `issuer = msg.sender`, `timestamp = block.timestamp`, `valid = true`. Pushes to arrays. | `CertificateIssued` | Public (Any wallet) |
| `getCertificate` | `view` (0 Gas) | `AcademicCredential.sol:L180-189` | `string certificateId` | Asserts `idExists[certificateId]`. Returns `certificates[certificateId]` struct. | None | Public |
| `getAllCertificates` | `view` (0 Gas) | `AcademicCredential.sol:L192-197` | None | Iterates over `allCertificateIds` array, populates memory array with all structs, returns array. | None | Public |
| `getUniversityCertificates`| `view` (0 Gas) | `AcademicCredential.sol:L200-206` | `address universityAddress` | Returns all certificate structs issued by the specified wallet address. | None | Public |
| `revokeCertificate` | Non-Payable | `AcademicCredential.sol:L209-225` | `string certificateId`, `string reason` | Asserts caller is original `cert.issuer` OR contract `owner`. Asserts `cert.valid == true`. Sets `cert.valid = false`, sets `cert.revokeReason = reason`. | `CertificateRevoked` | `cert.issuer` OR `owner` |
| `verifyCertificate` | `view` (0 Gas) | `AcademicCredential.sol:L228-246` | `string certificateId`, `string certificateHash` | Checks ID existence, validity flag, and performs keccak256 hash equality comparison. | None | Public |
| `transferOwnership` | Non-Payable | `AcademicCredential.sol:L249-254` | `address newOwner` | Asserts `msg.sender == owner`, asserts `newOwner != address(0)`. Sets `owner = newOwner`. | `OwnershipTransferred` | `onlyOwner` |

---

## 10. Database and Backend API Documentation

### 10.1 Database Schema (`schema.sql`)

```sql
-- Universities Table
CREATE TABLE IF NOT EXISTS public.universities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    address TEXT,
    email TEXT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    status TEXT DEFAULT 'Active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Certificates Table
CREATE TABLE IF NOT EXISTS public.certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_name TEXT NOT NULL,
    register_id TEXT NOT NULL,
    department TEXT NOT NULL,
    degree TEXT NOT NULL,
    graduation_year INT NOT NULL,
    issue_date DATE NOT NULL,
    file_hash TEXT UNIQUE NOT NULL,
    file_name TEXT,
    file_url TEXT,
    certificate_image TEXT,
    university_id UUID REFERENCES public.universities(id) ON DELETE CASCADE,
    university_name TEXT,
    transaction_id TEXT,
    block_number BIGINT,
    issuer_wallet TEXT,
    ipfs_cid TEXT,
    contract_address TEXT,
    network TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
```

### 10.2 Backend REST API Endpoints (`server.js`)

| HTTP Method | Route Endpoint | Purpose & Capabilities | Request Headers & Body | Response Format & Codes |
| :--- | :--- | :--- | :--- | :--- |
| `OPTIONS` | `*` (All Routes) | CORS & Chromium Private Network Access (PNA) preflight approval. | `Origin`, `Access-Control-Request-Method`, `Access-Control-Request-Private-Network: true` | HTTP 204 No Content with `Access-Control-Allow-Private-Network: true` |
| `GET` | `/api/pinata/status` | Inquires backend Pinata configuration and gateway status. | None | `{ configured: bool, gateway: str, hasJwt: bool, hasApiKey: bool, maskedApiKey: str }` |
| `POST` | `/api/pinata/test` | Validates Pinata API credentials against Pinata Cloud. | `{ jwt?, apiKey?, apiSecret? }` | `{ success: bool, message: str }` |
| `POST` | `/api/pinata/config` | Saves updated Pinata API keys to `.env` file safely. | `{ apiKey, apiSecret, jwt, gateway }` | `{ success: bool, message: str, gateway: str }` |
| `POST` | `/api/pinata/upload` | Proxies PDF or PNG uploads to Pinata IPFS cluster. | `application/json` (dataUrl) OR `multipart/form-data` | `{ success: bool, ipfsHash: str, gatewayUrl: str, pinSize: num, timestamp: str }` |
| `POST` | `/api/send-password-reset-otp` | Generates 6-digit cryptographic OTP & dispatches via SMTP. | `{ universityId?, email?, contextLabel? }` | `{ success: bool, message: str, maskedEmail: str, expiresInSeconds: 300, devOtp? }` |
| `POST` | `/api/verify-password-reset-otp` | Compares input with stored SHA-256 hash in server RAM. | `{ universityId?, email?, otp: str }` | `{ success: bool, message: str }` (HTTP 200, 400 on error, 429 on max attempts) |

---

## 11. Security Audit Findings & Implemented Protections

| Security Category | Severity | Technical Vulnerability | Impact | Mitigation / Status in Codebase |
| :--- | :--- | :--- | :--- | :--- |
| **Blockchain RPC Routing** | **High** | Previously, `getReadOnlyProvider()` returned `Web3Provider` if MetaMask was installed, regardless of its active network. | If a visitor had MetaMask on Mainnet or Polygon, all public verification calls reverted with `CALL_EXCEPTION`. | **Fixed in `js/blockchain.js:L53-88`.** The provider strictly connects to Sepolia JSON-RPC unless MetaMask is confirmed connected to Sepolia (`0xaa36a7`). |
| **RPC Endpoint Outages** | **Medium** | Single point of failure if reliance was placed on a single public RPC node (`publicnode.com`). | A temporary third-party outage caused false verification errors for all users. | **Fixed in `js/blockchain.js:L27-35`.** Implemented automatic rotation across 3 redundant Sepolia RPC endpoints (`publicnode`, `1rpc`, `tenderly`). |
| **CORS & PNA Restrictions** | **High** | Missing `Accept` in allowed headers and missing `Access-Control-Allow-Private-Network` in `server.js`. | Prevented frontend from reaching local authentication server for OTP dispatch from non-standard origins. | **Fixed in `server.js:L238-247`.** Added full wildcard header allowances and explicit Private Network Access support. |
| **Loopback DNS Fragility** | **Medium** | Static `http://localhost:3000` failed if Windows resolved `localhost` to IPv6 `::1` while server listened on IPv4 `127.0.0.1`. | Caused intermittent connection errors on Windows environments. | **Fixed in `js/supabase-db.js:L647-680`.** Created `fetchAuthEndpoint` which automatically cycles through loopback candidates. |
| **Punctuation Normalization** | **Medium** | Naive character stripping stripped `&`, turning `"Computer Science & Engineering"` into `"Computer Science  Engineering"`. | Caused legitimate certificates to fail 5-field matching against on-chain records. | **Fixed in `index.html:L1010-1025`.** Updated `normalizeField()` to map `&` to ` and ` before character stripping. |
| **Smart Contract Open Issuance** | **Medium** | `issueCertificate()` currently allows any wallet on Sepolia to issue credentials. | Any user with Sepolia ETH can register a certificate. | **Recommendation:** Add `require(isAuthorizedUniversity[msg.sender])` for strict institutional authorization in enterprise production. |
| **Plaintext Password Storage** | **Medium** | In `schema.sql`, passwords in the Supabase `universities` table are stored in plain text. | Database compromise would expose institutional passwords. | **Recommendation:** Implement bcrypt or Argon2id one-way password hashing for production deployment. |

---

## 12. Testing Results and Current Status

### Automated Verification Test Execution
All workflows were tested against the deployed Sepolia smart contract (`0x1CE97eD82264E3df8d3315279A0cEeb28EbAa462`), Pinata IPFS gateway cluster, and the local Node.js authentication server.

```
========================================================================================
CERTITRUST AUTOMATED TEST EXECUTION SUMMARY
========================================================================================
1. VERIFICATION PIPELINE TESTS (scratch/test_verification_pipeline.js)
   ✓ Test 1: Valid Greenfield Certificate (Arun Kumar) ──────────────── PASSED
     - Extracted 5 fields from PDF
     - Matched on-chain struct DEMO-CSE-2026-001
     - Verified validity flag (cert.valid == true)
     - Fetched original PDF from IPFS CID QmTGhdJPbJEMMXHtKwGH79DTsMf69CPBw5dAPMqFAPe7ej
     - Computed IPFS SHA-256: e4f584b4e2620b88b5bb655f8a1a504378e795d50fbfde2d672c0862efdf16a0
     - Matches on-chain stored hash identically: PASSED
   ✓ Test 2: Unregistered Document (Sarah Jenkins / KARE Sample) ────── PASSED
     - Identified no matching candidate on blockchain: Correctly Rejected
   ✓ Test 3: Incomplete Document (Missing University Name) ──────────── PASSED
     - Detected missing field prior to blockchain calls: Correctly Blocked

2. AUTHENTICATION SERVER & OTP TESTS (scratch/test_e2e_auth.js)
   ✓ Test 1: CORS & Private Network Access preflight approval (204) ─── PASSED
   ✓ Test 2: Static file serving (index.html, 200 OK) ────────────────── PASSED
   ✓ Test 3: 6-digit OTP generated & dispatched for Kalasalingam ─────── PASSED
   ✓ Test 4: Rejection of invalid OTP code (HTTP 400 Bad Request) ────── PASSED
   ✓ Test 5: 30-second cooldown rate-limiting actively enforced (429) ── PASSED
========================================================================================
FINAL AUDIT VERDICT: ALL CORE ARCHITECTURAL PIPELINES VERIFIED & FUNCTIONAL
========================================================================================
```

---

## 13. Local Setup and Deployment Guide

### Prerequisites
- **Node.js:** v18.0.0 or higher (Current environment: Node.js v24.19.0).
- **Web Browser:** Google Chrome or Microsoft Edge with the **MetaMask** extension installed.
- **Sepolia Testnet ETH:** Required in the university registrar wallet for paying gas fees during certificate issuance.

### Setup Steps
1. Clone or open the project folder in your terminal.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure `.env` based on `.env.example`:
   ```ini
   PORT=3000
   PINATA_API_KEY=your_pinata_api_key
   PINATA_API_SECRET=your_pinata_api_secret
   PINATA_JWT=your_pinata_jwt_token
   PINATA_GATEWAY=https://azure-giant-rodent-714.mypinata.cloud
   SUPABASE_URL=https://jrwdmlihfpldwdjdcrid.supabase.co
   SUPABASE_KEY=sb_publishable_DrGCnuJGI_J3mZij14GPmQ_o6_HZ2Pd
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your_email@gmail.com
   SMTP_PASSWORD=your_app_password
   ```
4. Start the backend server:
   ```bash
   node server.js
   # Or: npm start
   ```
5. Open your browser and navigate to:
   - **Public Verification Hub:** `http://localhost:3000/index.html`
   - **University Login:** `http://localhost:3000/university-login.html`
   - **Admin Console:** `http://localhost:3000/admin-login.html`

---

## 14. Glossary of Terms

- **CID (Content Identifier):** A cryptographic content-addressed label pointing to files on IPFS. Any alteration to the underlying file generates a completely different CID.
- **dHash (Difference Hash):** A perceptual gradient difference image hashing algorithm that downsamples images to 9×8 pixels and computes a 64-bit fingerprint based on relative pixel intensities.
- **Ethers.js:** A complete JavaScript library for interacting with the Ethereum Virtual Machine (EVM) and smart contracts.
- **Hamming Distance:** The count of differing bit positions between two binary strings of equal length.
- **IPFS (InterPlanetary File System):** A peer-to-peer distributed file system where files are content-addressed and permanent.
- **MetaMask:** A non-custodial browser extension wallet used for signing blockchain transactions.
- **OTP (One-Time Passcode):** A cryptographically generated 6-digit numeric code valid for a single authentication session with time-to-live (TTL) expiration.
- **PDF.js:** An open-source HTML5 platform developed by Mozilla for parsing and rendering PDFs in web browsers.
- **Sepolia Testnet:** Ethereum's official Proof-of-Stake test network for executing smart contracts prior to mainnet deployment.
- **SHA-256 (Secure Hash Algorithm 256-bit):** A cryptographic one-way hash function producing a 64-character hexadecimal digest.
- **Solidity:** An object-oriented, high-level programming language for implementing Ethereum smart contracts.
- **Supabase:** An open-source PostgreSQL database platform with real-time REST API interfaces.
- **Tesseract.js:** A pure JavaScript / WebAssembly port of the classic Tesseract Optical Character Recognition engine.

---

## 15. Final Viva Defense and Presentation Talking Points

1. **Solution to Naive Hashing Brittleness:** Most academic blockchain projects fail because they compute the SHA-256 hash of the uploaded PDF. CertiTrust solves this by extracting five key metadata fields from the user's PDF, matching them on-chain, downloading the authoritative master PDF from IPFS, and hashing the master file.
2. **Zero-Trust Decentralization:** Public verification operates completely independently of Supabase and the Node.js backend server. Even if both are offline, any verifier can validate certificates directly against Ethereum Sepolia and IPFS.
3. **Resilient Multi-RPC Failover:** The client Web3 layer includes automated failover across three independent Sepolia JSON-RPC nodes (`publicnode`, `1rpc`, `tenderly`), preventing application failure caused by third-party RPC rate-limiting or outages.
4. **End-to-End Cryptographic Chain of Custody:** The issued credential ties together the university registrar wallet address, the timestamp, the immutable PDF binary on IPFS, the SHA-256 hash, and the student's graduation attributes within a single immutable smart contract struct.
