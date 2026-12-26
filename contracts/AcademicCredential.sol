// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title AcademicCredential
 * @dev Deployed Smart Contract for CertiTrust Academic Certificate Issuance & Verification.
 * Deployed on Ethereum Sepolia at: 0x1CE97eD82264E3df8d3315279A0cEeb28EbAa462
 * Chain ID: 11155111 (0xaa36a7)
 */
contract AcademicCredential {

    address public owner;

    struct CertificateInput {
        string certificateId;
        string studentName;
        string registrationNumber;
        string degree;
        string department;
        string university;
        uint256 graduationYear;
        string certificateHash;
        string ipfsCID;
    }

    struct Certificate {
        string certificateId;
        string studentName;
        string registrationNumber;
        string degree;
        string department;
        string university;
        uint256 graduationYear;
        string certificateHash;
        string ipfsCID;
        address issuer;
        uint256 timestamp;
        bool valid;
        string revokeReason;
    }

    // Mapping from university wallet => authorization status
    mapping(address => bool) public isAuthorizedUniversity;

    // Mapping from university wallet => university name
    mapping(address => string) public universityNames;

    // Mapping from certificate ID => Certificate
    mapping(string => Certificate) private certificates;

    // List of all certificate IDs
    string[] private allCertificateIds;

    // Mapping from university wallet => list of issued certificate IDs
    mapping(address => string[]) private universityCertificateIds;

    // Mapping from SHA-256 hash => existence check
    mapping(string => bool) private hashRegistered;

    // Mapping from certificate ID => existence check
    mapping(string => bool) private idExists;

    // Events
    event UniversityAuthorized(address indexed universityAddress, string universityName);
    event UniversityRevoked(address indexed universityAddress);
    event CertificateIssued(
        string indexed certificateId,
        string indexed certificateHash,
        string studentName,
        string university,
        address indexed issuer,
        string ipfsCID,
        uint256 timestamp
    );
    event CertificateRevoked(
        string indexed certificateId,
        address indexed revokedBy,
        string reason,
        uint256 timestamp
    );
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only contract owner can execute this");
        _;
    }

    constructor() {
        owner = msg.sender;
        isAuthorizedUniversity[msg.sender] = true;
        universityNames[msg.sender] = "Contract Deployer";
    }

    function transferOwnership(address newOwner) public onlyOwner {
        require(newOwner != address(0), "New owner is zero address");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function authorizeUniversity(address universityAddress, string memory universityName) public onlyOwner {
        require(universityAddress != address(0), "Invalid address");
        isAuthorizedUniversity[universityAddress] = true;
        universityNames[universityAddress] = universityName;
        emit UniversityAuthorized(universityAddress, universityName);
    }

    function revokeUniversity(address universityAddress) public onlyOwner {
        require(isAuthorizedUniversity[universityAddress], "University not authorized");
        isAuthorizedUniversity[universityAddress] = false;
        emit UniversityRevoked(universityAddress);
    }

    /**
     * @notice Issue a new certificate using CertificateInput tuple.
     * Open issuance: any institutional registrar wallet connected via MetaMask can issue credentials.
     */
    function issueCertificate(CertificateInput memory input) public {
        require(bytes(input.certificateId).length > 0, "Certificate ID cannot be empty");
        require(bytes(input.studentName).length > 0, "Student name cannot be empty");
        require(bytes(input.registrationNumber).length > 0, "Registration number cannot be empty");
        require(bytes(input.certificateHash).length > 0, "Certificate hash cannot be empty");
        require(bytes(input.ipfsCID).length > 0, "IPFS CID cannot be empty");
        require(!idExists[input.certificateId], "Certificate ID already exists on-chain");
        require(!hashRegistered[input.certificateHash], "Certificate SHA-256 hash already registered");

        certificates[input.certificateId] = Certificate({
            certificateId: input.certificateId,
            studentName: input.studentName,
            registrationNumber: input.registrationNumber,
            degree: input.degree,
            department: input.department,
            university: input.university,
            graduationYear: input.graduationYear,
            certificateHash: input.certificateHash,
            ipfsCID: input.ipfsCID,
            issuer: msg.sender,
            timestamp: block.timestamp,
            valid: true,
            revokeReason: ""
        });

        idExists[input.certificateId] = true;
        hashRegistered[input.certificateHash] = true;
        allCertificateIds.push(input.certificateId);
        universityCertificateIds[msg.sender].push(input.certificateId);

        emit CertificateIssued(
            input.certificateId,
            input.certificateHash,
            input.studentName,
            input.university,
            msg.sender,
            input.ipfsCID,
            block.timestamp
        );
    }

    function getCertificate(string memory certificateId)
        public
        view
        returns (Certificate memory)
    {
        require(idExists[certificateId], "Certificate ID not found");
        return certificates[certificateId];
    }

    function getAllCertificates() public view returns (Certificate[] memory) {
        Certificate[] memory result = new Certificate[](allCertificateIds.length);
        for (uint256 i = 0; i < allCertificateIds.length; i++) {
            result[i] = certificates[allCertificateIds[i]];
        }
        return result;
    }

    function getUniversityCertificates(address universityAddress)
        public
        view
        returns (Certificate[] memory)
    {
        string[] memory ids = universityCertificateIds[universityAddress];
        Certificate[] memory result = new Certificate[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            result[i] = certificates[ids[i]];
        }
        return result;
    }

    function verifyCertificate(string memory certificateId, string memory certificateHash)
        public
        view
        returns (
            bool exists,
            bool isValid,
            bool hashMatches,
            Certificate memory certificate
        )
    {
        if (!idExists[certificateId]) {
            Certificate memory emptyCert;
            return (false, false, false, emptyCert);
        }
        Certificate memory cert = certificates[certificateId];
        bool _exists = true;
        bool _isValid = cert.valid;
        bool _hashMatches = (keccak256(bytes(cert.certificateHash)) == keccak256(bytes(certificateHash)));
        return (_exists, _isValid, _hashMatches, cert);
    }

    function revokeCertificate(string memory certificateId, string memory reason) public {
        require(idExists[certificateId], "Certificate ID not found");
        Certificate storage cert = certificates[certificateId];
        require(cert.valid, "Certificate is already revoked");
        require(msg.sender == cert.issuer || msg.sender == owner, "Only the issuer or owner can revoke this certificate");

        cert.valid = false;
        cert.revokeReason = reason;

        emit CertificateRevoked(certificateId, msg.sender, reason, block.timestamp);
    }
}
