// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {SignatureChecker} from "@openzeppelin/contracts/utils/cryptography/SignatureChecker.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @notice Settles a set of fixed invoices after every party approves its exact contents.
contract NetBatch is EIP712, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant MAX_INVOICES = 24;
    bytes32 public constant BATCH_TYPEHASH = keccak256("Batch(bytes32 invoicesHash,uint64 deadline)");
    IERC20 public immutable usdc;

    struct Invoice {
        bytes32 id;
        address payer;
        address recipient;
        uint128 amount;
    }

    mapping(address payer => mapping(bytes32 id => bool)) public consumed;

    error UnsupportedToken();
    error InvalidInvoiceCount();
    error InvalidInvoice(uint256 index);
    error Expired();
    error WrongSignatureCount();
    error InvalidSignature(address participant);
    error InvoiceAlreadySettled(address payer, bytes32 id);

    event InvoiceSettled(bytes32 indexed batch, address indexed payer, bytes32 indexed invoiceId);
    event BatchSettled(bytes32 indexed batch, uint256 invoiceCount, uint256 gross, uint256 net);

    constructor(address token) EIP712("NetBatch", "1") {
        if (token.code.length == 0) revert UnsupportedToken();
        usdc = IERC20(token);
    }
}
