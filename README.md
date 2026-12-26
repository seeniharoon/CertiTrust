# CertiTrust — Blockchain-Based Academic Certificate Verification System

CertiTrust is a decentralized academic credential issuance and verification platform built on **Ethereum (Sepolia Testnet)**, **IPFS (Pinata)**, **Supabase**, and **Node.js**. It enables universities to issue tamper-evident academic certificates with on-chain cryptographic proof and allows employers or verifiers to validate credentials in real time.

## Problem Statement

Paper and traditional digital academic certificates are vulnerable to forgery, alteration, and slow manual verification processes. Employers and institutions lack a fast, trustless way to verify whether a degree or transcript is authentic, issued by an authorized university, and not revoked.

## Objectives

- Provide an immutable, on-chain registry for academic certificate hashes and metadata.
- Store original certificate PDFs in decentralized storage (IPFS via Pinata) with SHA-256 integrity hashing.
- Support automated certificate data extraction from uploaded PDFs.
- Offer dedicated portals for **Verifiers/Public** (`index.html`), **Universities** (`university-dashboard.html`), and **System Admins** (`admin-dashboard.html`).

## Key Features

- **On-Chain Certificate Issuance & Revocation**: Universities connected via MetaMask can issue and revoke certificates on the `AcademicCredential` smart contract deployed on Ethereum Sepolia.
- **Instant Verification**: Verifiers can check a certificate by Certificate ID or by uploading the PDF, comparing its SHA-256 hash against the blockchain record.
- **IPFS Document Storage**: Certificate PDFs are pinned to IPFS via Pinata, with configurable gateway URLs.
- **Supabase Integration**: Stores institutional records, verification logs, and application metadata (`schema.sql`).
- **OTP Email Delivery**: Node.js backend (`server.js`) supports SMTP-based OTP delivery using `nodemailer`.
- **PDF & OCR Extraction**: Extracts text and metadata from uploaded certificate PDFs using `pdf-parse` and `pdfjs-dist`.

## System Architecture

1. **Frontend**: Vanilla HTML, CSS (`css/style.css`), and modular JavaScript (`js/config.js`, `js/blockchain.js`, `js/pinata.js`, `js/supabase-db.js`).
2. **Backend**: Node.js server (`server.js`) serving static assets and API endpoints (Pinata proxy, OTP email delivery, health/config).
3. **Blockchain**: Solidity smart contract (`contracts/AcademicCredential.sol`) deployed on Ethereum Sepolia (`0x1CE97eD82264E3df8d3315279A0cEeb28EbAa462`, Chain ID `11155111`).
4. **Storage & Database**: IPFS (Pinata) for certificate files and Supabase (PostgreSQL) for off-chain records.

## Technologies Used

- **Smart Contract**: Solidity `^0.8.20`
- **Blockchain Interaction**: `ethers.js` (`^5.7.2`), MetaMask
- **Backend**: Node.js, `dotenv`, `nodemailer`, `pdf-parse`, `pdfjs-dist`
- **Database**: Supabase (PostgreSQL)
- **Decentralized Storage**: IPFS (Pinata API & Gateway)
- **Frontend**: HTML5, CSS3, JavaScript (ES6+)

## Smart Contract Details (`contracts/AcademicCredential.sol`)

- **Network**: Ethereum Sepolia Testnet (Chain ID: `11155111` / `0xaa36a7`)
- **Contract Address**: `0x1CE97eD82264E3df8d3315279A0cEeb28EbAa462`
- **Key Functions**:
  - `authorizeUniversity(address, string)` / `revokeUniversity(address)` — Owner-only university management.
  - `issueCertificate(CertificateInput)` — Registers a new certificate with its SHA-256 hash and IPFS CID.
  - `verifyCertificate(string certificateId, string certificateHash)` — Returns existence, validity, hash match, and certificate details.
  - `revokeCertificate(string certificateId, string reason)` — Allows the issuer or contract owner to revoke a certificate.

## Installation & Setup

### 1. Clone the Repository
```bash
git clone https://github.com/<your-username>/CertiTrust.git
cd CertiTrust
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
```
Configure the following in `.env`:
- `PORT` (default `3000`)
- `PINATA_API_KEY`, `PINATA_API_SECRET`, `PINATA_JWT`, `PINATA_GATEWAY`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`

> **Security Note**: Never commit your `.env` file or any private keys, wallet seed phrases, or Pinata/SMTP secrets.

### 4. Database Setup
Run `schema.sql` in your Supabase SQL Editor to create the required tables.

### 5. Run the Application
```bash
npm start
```
Open your browser and navigate to `http://localhost:3000`.

## Screenshots

*(Add screenshots of the Verification Portal, University Dashboard, and Admin Dashboard here.)*

## Future Enhancements

- Multi-chain support for additional EVM-compatible networks.
- Batch certificate issuance via CSV/JSON upload.
- Role-based access control enhancements and automated institution onboarding.

## License

This project is licensed under the **ISC License**.

