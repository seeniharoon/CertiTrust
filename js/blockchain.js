

// Blockchain Service for CertiTrust
// Connects MetaMask and Ethereum Sepolia to AcademicCredential Smart Contract
// Using ethers.js (v5)

(function (window) {
  'use strict';

  let currentAccount = null;
  let currentChainId = null;
  let cachedProvider = null;
  let cachedSigner = null;
  let cachedContract = null;

  /**
   * Check if MetaMask / window.ethereum is available
   */
  function isMetaMaskInstalled() {
    return typeof window.ethereum !== 'undefined' && Boolean(window.ethereum.isMetaMask);
  }

  /**
   * Normalizes chainId to lowercase hex string with 0x prefix
   */
  function normalizeChainId(chainId) {
    if (!chainId) return '';
    if (typeof chainId === 'number') {
      return '0x' + chainId.toString(16).toLowerCase();
    }
    const str = String(chainId).toLowerCase().trim();
    if (str.startsWith('0x')) return str;
    const num = parseInt(str, 10);
    return isNaN(num) ? str : '0x' + num.toString(16).toLowerCase();
  }

  /**
   * Verify if the active network is Ethereum Sepolia
   * Sepolia chainId is 0xaa36a7 (decimal 11155111)
   */
  function isSepoliaNetwork(chainId) {
    const target = normalizeChainId(window.SEPOLIA_CHAIN_ID || '0xaa36a7');
    const current = normalizeChainId(chainId);
    return current === target || current === '0xaa36a7' || current === '11155111';
  }

  /**
   * Obtain ethers.js Web3Provider instance
   */
  function getProvider() {
    if (!isMetaMaskInstalled()) {
      throw new Error("MetaMask is not installed. Please install MetaMask to interact with Ethereum Sepolia.");
    }
    if (!window.ethers) {
      throw new Error("ethers.js library is not loaded in the browser. Check script includes.");
    }
    if (!cachedProvider) {
      cachedProvider = new ethers.providers.Web3Provider(window.ethereum, "any");
    }
    return cachedProvider;
  }

  /**
   * Obtain Signer instance
   */
  async function getSigner() {
    const provider = getProvider();
    cachedSigner = provider.getSigner();
    return cachedSigner;
  }

  /**
   * Obtain ethers.js Provider instance (MetaMask Web3Provider or public Sepolia JSON-RPC)
   */
  function getReadOnlyProvider() {
    if (!window.ethers) {
      throw new Error("ethers.js library is not loaded in the browser. Check script includes.");
    }
    if (isMetaMaskInstalled()) {
      try {
        if (!cachedProvider) {
          cachedProvider = new ethers.providers.Web3Provider(window.ethereum, "any");
        }
        return cachedProvider;
      } catch (e) {
        console.warn("[Blockchain] Could not initialize MetaMask Web3Provider, falling back to public RPC:", e);
      }
    }
    return new ethers.providers.JsonRpcProvider('https://ethereum-sepolia.publicnode.com');
  }

  /**
   * Obtain AcademicCredential Contract instance connected to Signer (for write operations)
   * or Provider (for read operations)
   */
  async function getContract(withSigner = true) {
    const contractAddress = window.CONTRACT_ADDRESS;
    const contractAbi = window.CONTRACT_ABI;

    if (!contractAddress || contractAddress === "PASTE_REMIX_CONTRACT_ADDRESS_HERE") {
      throw new Error("Smart contract address is not configured. Please provide a valid deployed contract address in js/config.js.");
    }

    if (!contractAbi || !Array.isArray(contractAbi) || contractAbi.length === 0) {
      throw new Error("Smart contract ABI is not configured.");
    }

    if (withSigner) {
      const signer = await getSigner();
      cachedContract = new ethers.Contract(contractAddress, contractAbi, signer);
    } else {
      const provider = getReadOnlyProvider();
      cachedContract = new ethers.Contract(contractAddress, contractAbi, provider);
    }

    return cachedContract;
  }

  /**
   * Connect MetaMask wallet
   * Requests eth_requestAccounts and validates Sepolia network
   */
  async function connectWallet() {
    if (!isMetaMaskInstalled()) {
      throw new Error("MetaMask is not detected. Please install the MetaMask browser extension.");
    }

    const provider = getProvider();
    const accounts = await provider.send("eth_requestAccounts", []);
    if (!accounts || accounts.length === 0) {
      throw new Error("No accounts found. Please unlock your MetaMask wallet.");
    }

    currentAccount = accounts[0];

    const network = await provider.getNetwork();
    currentChainId = normalizeChainId(network.chainId);

    console.log(`[Blockchain] Connected Wallet: ${currentAccount} on Chain ID: ${currentChainId}`);

    // Update state listeners
    initEventListeners();

    return {
      account: currentAccount,
      chainId: currentChainId,
      isSepolia: isSepoliaNetwork(currentChainId)
    };
  }

  /**
   * Switch MetaMask active network to Ethereum Sepolia
   */
  async function switchToSepolia() {
    if (!isMetaMaskInstalled()) {
      throw new Error("MetaMask is not installed.");
    }

    const targetChainIdHex = '0xaa36a7';

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: targetChainIdHex }],
      });
      currentChainId = targetChainIdHex;
      return true;
    } catch (switchError) {
      // Error code 4902 indicates that the chain has not been added to MetaMask
      if (switchError.code === 4902 || (switchError.data && switchError.data.originalError && switchError.data.originalError.code === 4902)) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: targetChainIdHex,
                chainName: 'Sepolia test network',
                nativeCurrency: {
                  name: 'Sepolia ETH',
                  symbol: 'SEP',
                  decimals: 18,
                },
                rpcUrls: ['https://rpc.sepolia.org', 'https://ethereum-sepolia.publicnode.com'],
                blockExplorerUrls: ['https://sepolia.etherscan.io'],
              },
            ],
          });
          currentChainId = targetChainIdHex;
          return true;
        } catch (addError) {
          throw new Error("Failed to add Ethereum Sepolia network to MetaMask: " + addError.message);
        }
      } else if (switchError.code === 4001) {
        throw new Error("Network switch rejected by user. Please switch MetaMask to Ethereum Sepolia Network.");
      } else {
        throw new Error("Could not switch to Ethereum Sepolia: " + switchError.message);
      }
    }
  }

  /**
   * Check if a university wallet address is authorized on the smart contract (informational)
   */
  async function checkUniversityAuthorized(walletAddress) {
    if (!walletAddress) return true;
    try {
      const contract = await getContract(false);
      if (typeof contract.isAuthorizedUniversity === 'function') {
        const isAuthorized = await contract.isAuthorizedUniversity(walletAddress);
        console.log(`[Blockchain] Authorization status for ${walletAddress}: ${isAuthorized}`);
        return Boolean(isAuthorized);
      }
      return true;
    } catch (err) {
      console.warn("[Blockchain] Authorization check notice:", err.message);
      return true;
    }
  }

  /**
   * Issue certificate on Ethereum Sepolia via AcademicCredential.issueCertificate(CertificateInput input)
   * 
   * CertificateInput tuple:
   * {
   *   certificateId: string,
   *   studentName: string,
   *   registrationNumber: string,
   *   degree: string,
   *   department: string,
   *   university: string,
   *   graduationYear: uint256,
   *   certificateHash: string,
   *   ipfsCID: string
   * }
   */
  async function issueCertificateOnBlockchain(certData, onProgress) {
    // 1. Check wallet connection
    if (!currentAccount) {
      if (typeof onProgress === 'function') onProgress('Connecting MetaMask...');
      await connectWallet();
    }

    // 2. Check network
    const provider = getProvider();
    const network = await provider.getNetwork();
    currentChainId = normalizeChainId(network.chainId);

    if (!isSepoliaNetwork(currentChainId)) {
      if (typeof onProgress === 'function') onProgress('Switching network to Sepolia...');
      await switchToSepolia();
    }

    // 3. Construct and validate the exact CertificateInput tuple structure
    const certId = String(certData.certificateId || '').trim();
    const studentName = String(certData.studentName || '').trim();
    const regNumber = String(certData.registrationNumber || certData.registerNumber || '').trim();
    const degree = String(certData.degree || '').trim();
    const department = String(certData.department || '').trim();
    const university = String(certData.university || '').trim();
    const certHash = String(certData.certificateHash || certData.fileHash || '').trim();
    const ipfsCid = String(certData.ipfsCID || certData.ipfsHash || '').trim();
    const gradYearNum = parseInt(certData.graduationYear || certData.year || 2026, 10);

    if (!certId) throw new Error("Certificate ID cannot be empty.");
    if (!studentName) throw new Error("Student name cannot be empty.");
    if (!regNumber) throw new Error("Registration number cannot be empty.");
    if (!degree) throw new Error("Degree cannot be empty.");
    if (!department) throw new Error("Department cannot be empty.");
    if (!university) throw new Error("University name cannot be empty.");
    if (isNaN(gradYearNum) || gradYearNum < 1900) throw new Error("Graduation year is invalid.");
    if (!certHash) throw new Error("Certificate SHA-256 hash cannot be empty.");
    if (!ipfsCid) throw new Error("IPFS CID cannot be empty.");

    const certificateInput = {
      certificateId: certId,
      studentName: studentName,
      registrationNumber: regNumber,
      degree: degree,
      department: department,
      university: university,
      graduationYear: ethers.BigNumber.from(gradYearNum),
      certificateHash: certHash,
      ipfsCID: ipfsCid
    };

    // 4. Verify wallet balance on Ethereum Sepolia
    const balance = await provider.getBalance(currentAccount);
    if (balance.isZero()) {
      throw new Error("Insufficient Sepolia ETH to submit this certificate. Please obtain Sepolia testnet ETH in your MetaMask wallet.");
    }

    // 5. Obtain contract instance with Signer
    const contract = await getContract(true);

    // 6. Pre-flight check: duplicate Certificate ID on-chain
    try {
      const existingCert = await contract.getCertificate(certId);
      if (existingCert && existingCert.certificateId && existingCert.certificateId.length > 0) {
        throw new Error(`Certificate ID '${certId}' already exists on the blockchain.`);
      }
    } catch (checkErr) {
      if (checkErr.message && checkErr.message.includes("already exists")) {
        throw checkErr;
      }
      // Revert with "Certificate ID not found" indicates certificate ID does not exist yet (expected).
    }

    // 7. Gas estimation & callStatic simulation to catch contract reverts early
    let gasEstimate = null;
    try {
      gasEstimate = await contract.estimateGas.issueCertificate(certificateInput);
    } catch (gasErr) {
      console.error("[BLOCKCHAIN ISSUANCE DEBUG] Gas estimation error:", gasErr);
      let revertReason = gasErr.reason || "";
      try {
        await contract.callStatic.issueCertificate(certificateInput);
      } catch (staticErr) {
        console.error("[BLOCKCHAIN ISSUANCE DEBUG] callStatic simulation error:", staticErr);
        revertReason = staticErr.reason || staticErr.errorArgs?.[0] || staticErr.data?.message || staticErr.message || revertReason;
      }

      if (revertReason.includes("Certificate ID already exists")) {
        throw new Error(`Certificate ID '${certId}' already exists on the blockchain.`);
      }
      if (revertReason.includes("Certificate SHA-256 hash already registered")) {
        throw new Error("This certificate's SHA-256 hash is already registered on the blockchain.");
      }
      if (revertReason.includes("insufficient funds")) {
        throw new Error("Insufficient Sepolia ETH to submit this certificate.");
      }
      if (revertReason) {
        throw new Error(`Blockchain execution reverted: ${revertReason}`);
      }
      throw new Error(`Blockchain transaction pre-check failed: ${gasErr.message || gasErr}`);
    }

    // 8. Console debugging block
    console.log(
      `[BLOCKCHAIN ISSUANCE DEBUG]\n` +
      `Network: Ethereum Sepolia\n` +
      `Chain ID: ${currentChainId}\n` +
      `Wallet: ${currentAccount}\n` +
      `Contract Address: ${window.CONTRACT_ADDRESS}\n` +
      `Certificate ID: ${certificateInput.certificateId}\n` +
      `Certificate Input: ${JSON.stringify(certificateInput, (k, v) => (ethers.BigNumber.isBigNumber(v) ? v.toString() : v), 2)}\n` +
      `ETH Balance: ${ethers.utils.formatEther(balance)} ETH\n` +
      `Gas Estimate: ${gasEstimate ? gasEstimate.toString() : 'N/A'}`
    );

    // 9. Notify UI: Step 5 is active (Waiting for MetaMask confirmation)
    if (typeof onProgress === 'function') {
      onProgress('Waiting for MetaMask Confirmation');
    }

    // 10. Send transaction to Ethereum Sepolia
    let tx;
    try {
      const txOptions = {};
      if (gasEstimate) {
        txOptions.gasLimit = gasEstimate.mul(120).div(100);
      }
      tx = await contract.issueCertificate(certificateInput, txOptions);
      console.log(`[BLOCKCHAIN ISSUANCE DEBUG] Transaction submitted! Hash: ${tx.hash}`);
    } catch (txErr) {
      console.error("[Blockchain] Transaction submission error:", txErr);
      if (
        txErr.code === 4001 ||
        txErr.code === "ACTION_REJECTED" ||
        (txErr.message && (txErr.message.includes("user rejected") || txErr.message.includes("User denied") || txErr.message.includes("rejected transaction")))
      ) {
        throw new Error("Transaction cancelled by user.");
      }
      if (txErr.reason) {
        throw new Error(`Blockchain execution reverted: ${txErr.reason}`);
      }
      throw new Error(`Failed to submit transaction: ${txErr.message || txErr}`);
    }

    // 11. Notify UI: User confirmed in MetaMask, Step 5 completed, Step 6 active
    if (typeof onProgress === 'function') {
      onProgress(`Confirming on Ethereum Sepolia (Tx: ${tx.hash.substring(0, 10)}...)`);
    }

    // 12. Wait for real blockchain confirmation (1 block confirmation)
    const receipt = await tx.wait(1);
    console.log(`[BLOCKCHAIN ISSUANCE DEBUG] ✓ Confirmed on Ethereum Sepolia in block ${receipt.blockNumber}! Status: ${receipt.status}`);

    if (receipt.status !== 1) {
      throw new Error(`Transaction failed on Ethereum Sepolia in block ${receipt.blockNumber}.`);
    }

    return {
      success: true,
      transactionHash: tx.hash,
      txHash: tx.hash,
      blockNumber: receipt.blockNumber,
      issuerWallet: currentAccount,
      contractAddress: window.CONTRACT_ADDRESS,
      network: "Ethereum Sepolia",
      receipt: receipt
    };
  }

  /**
   * Check if a Certificate ID already exists on the deployed contract
   */
  async function checkCertificateExists(certificateId) {
    if (!certificateId) return false;
    try {
      const cleanId = String(certificateId).trim();
      const contract = await getContract(false);
      const res = await contract.verifyCertificate(cleanId, "");
      const exists = res.exists !== undefined ? res.exists : res[0];
      return Boolean(exists);
    } catch (err) {
      try {
        const cleanId = String(certificateId).trim();
        const contract = await getContract(false);
        const cert = await contract.getCertificate(cleanId);
        return Boolean(cert && cert.certificateId && cert.certificateId.trim().length > 0);
      } catch (e2) {
        return false;
      }
    }
  }

  /**
   * Query certificate details from the deployed contract by Certificate ID
   */
  async function getCertificateFromBlockchain(certificateId) {
    const contract = await getContract(false);
    return await contract.getCertificate(certificateId);
  }

  /**
   * Verify certificate on the deployed contract
   * Returns: { exists: bool, isValid: bool, hashMatches: bool, certificate: Certificate }
   */
  async function verifyCertificateOnBlockchain(certificateId, certificateHash) {
    const contract = await getContract(false);
    const result = await contract.verifyCertificate(certificateId, certificateHash);

    // Normalize tuple indexes & named properties according to contract ABI
    const exists = result.exists !== undefined ? Boolean(result.exists) : Boolean(result[0]);
    const isValid = result.isValid !== undefined ? Boolean(result.isValid) : Boolean(result[1]);
    const hashMatches = result.hashMatches !== undefined ? Boolean(result.hashMatches) : Boolean(result[2]);
    const certRaw = result.certificate !== undefined ? result.certificate : result[3];

    let certificate = null;
    if (certRaw && (certRaw.certificateId || certRaw[0])) {
      certificate = {
        certificateId: certRaw.certificateId || certRaw[0] || '',
        studentName: certRaw.studentName || certRaw[1] || '',
        registrationNumber: certRaw.registrationNumber || certRaw[2] || '',
        degree: certRaw.degree || certRaw[3] || '',
        department: certRaw.department || certRaw[4] || '',
        university: certRaw.university || certRaw[5] || '',
        graduationYear: certRaw.graduationYear || certRaw[6] || 0,
        certificateHash: certRaw.certificateHash || certRaw[7] || '',
        ipfsCID: certRaw.ipfsCID || certRaw[8] || '',
        issuer: certRaw.issuer || certRaw[9] || '',
        timestamp: certRaw.timestamp || certRaw[10] || 0,
        valid: certRaw.valid !== undefined ? Boolean(certRaw.valid) : Boolean(certRaw[11]),
        revokeReason: certRaw.revokeReason || certRaw[12] || ''
      };
    }

    return {
      exists,
      isValid,
      hashMatches,
      certificate
    };
  }

  /**
   * Listen for MetaMask account & chain changes
   */
  let listenersAttached = false;
  function initEventListeners() {
    if (listenersAttached || !window.ethereum) return;
    listenersAttached = true;

    window.ethereum.on('accountsChanged', (accounts) => {
      console.log('[Blockchain] Account changed:', accounts);
      currentAccount = accounts.length > 0 ? accounts[0] : null;
      cachedSigner = null;
      cachedContract = null;
      if (typeof window.onMetaMaskAccountChanged === 'function') {
        window.onMetaMaskAccountChanged(currentAccount);
      }
    });

    window.ethereum.on('chainChanged', (chainId) => {
      console.log('[Blockchain] Chain changed:', chainId);
      currentChainId = normalizeChainId(chainId);
      cachedProvider = null;
      cachedSigner = null;
      cachedContract = null;
      if (typeof window.onMetaMaskChainChanged === 'function') {
        window.onMetaMaskChainChanged(currentChainId);
      }
    });
  }

  /**
   * Validate format of an Ethereum address
   */
  function isValidAddress(address) {
    if (!address || typeof address !== 'string') return false;
    const trimmed = address.trim();
    if (window.ethers && window.ethers.utils && window.ethers.utils.isAddress) {
      return window.ethers.utils.isAddress(trimmed);
    }
    return /^0x[a-fA-F0-9]{40}$/.test(trimmed);
  }

  /**
   * Dynamically update contract address, reset cached contract instance,
   * and persist in localStorage so it is remembered.
   */
  function setContractAddress(newAddress) {
    if (!isValidAddress(newAddress)) {
      throw new Error("Invalid Ethereum address format.");
    }
    const cleanAddress = newAddress.trim();
    window.CONTRACT_ADDRESS = cleanAddress;
    localStorage.setItem('contract_address', cleanAddress);
    cachedContract = null;
    console.log("[Blockchain] Smart contract address updated dynamically to:", cleanAddress);
    return cleanAddress;
  }

  /**
   * Test contract address connection on Ethereum Sepolia
   */
  async function testContractConnection(targetAddress) {
    const addressToTest = targetAddress ? targetAddress.trim() : window.CONTRACT_ADDRESS;
    if (!isValidAddress(addressToTest)) {
      return { success: false, message: "Invalid Ethereum address format (must be 0x followed by 40 hex characters)." };
    }

    try {
      let provider = null;
      let chainId = '0xaa36a7';

      if (isMetaMaskInstalled()) {
        try {
          provider = getProvider();
          const network = await provider.getNetwork();
          chainId = normalizeChainId(network.chainId);
          if (!isSepoliaNetwork(chainId)) {
            return { success: false, message: "MetaMask is not connected to Ethereum Sepolia (Chain ID: 0xaa36a7). Please switch network." };
          }
        } catch (e) {
          provider = getReadOnlyProvider();
        }
      } else {
        provider = getReadOnlyProvider();
      }

      // Verify bytecode exists on Sepolia at this address
      const code = await provider.getCode(addressToTest);
      if (!code || code === '0x' || code === '0x0') {
        return { success: false, message: "No smart contract found at this address on Ethereum Sepolia." };
      }

      // Test calling read method from AcademicCredential contract
      const contractAbi = window.CONTRACT_ABI;
      const testContract = new ethers.Contract(addressToTest, contractAbi, provider);

      let ownerAddr = null;
      try {
        if (typeof testContract.owner === 'function') {
          ownerAddr = await testContract.owner();
        }
      } catch (e) {
        // Contract exists even if owner() call returns differently
      }

      return {
        success: true,
        message: "Contract Connected",
        contractAddress: addressToTest,
        network: "Ethereum Sepolia",
        chainId: chainId,
        owner: ownerAddr
      };
    } catch (err) {
      return { success: false, message: "Contract test failed: " + (err.message || err) };
    }
  }

  // Export to global scope
  window.BlockchainService = {
    isMetaMaskInstalled,
    connectWallet,
    switchToSepolia,
    checkUniversityAuthorized,
    checkCertificateExists,
    issueCertificateOnBlockchain,
    getCertificateFromBlockchain,
    verifyCertificateOnBlockchain,
    getProvider,
    getSigner,
    getContract,
    getCurrentAccount: () => currentAccount,
    getCurrentChainId: () => currentChainId,
    isSepoliaNetwork,
    isValidAddress,
    setContractAddress,
    testContractConnection
  };

  // Compatibility aliases
  window.connectMetaMask = connectWallet;
  window.issueCertificateOnBlockchain = issueCertificateOnBlockchain;

})(window);
