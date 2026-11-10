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
    bytes32 public constant INVOICE_TYPEHASH =
        keccak256("Invoice(bytes32 id,address payer,address recipient,uint128 amount)");
    bytes32 public constant BATCH_TYPEHASH =
        keccak256("Batch(Invoice[] invoices,uint64 deadline)Invoice(bytes32 id,address payer,address recipient,uint128 amount)");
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

    /// @return digest The exact EIP-712 digest each participant must sign.
    function batchDigest(Invoice[] calldata invoices, uint64 deadline) public view returns (bytes32 digest) {
        bytes32[] memory hashes = new bytes32[](invoices.length);
        for (uint256 i; i < invoices.length; ++i) {
            Invoice calldata invoice = invoices[i];
            hashes[i] = keccak256(abi.encode(INVOICE_TYPEHASH, invoice.id, invoice.payer, invoice.recipient, invoice.amount));
        }
        return _hashTypedDataV4(keccak256(abi.encode(BATCH_TYPEHASH, keccak256(abi.encodePacked(hashes)), deadline)));
    }

    /// @notice Participant order is first appearance as payer, then recipient, in invoice order.
    /// @return parties Participants in signature order.
    /// @return positions Incoming minus outgoing USDC in the token's smallest units.
    /// @return gross Total invoice value.
    /// @return net Total USDC to transfer after netting.
    function preview(Invoice[] calldata invoices)
        public
        pure
        returns (address[] memory parties, int256[] memory positions, uint256 gross, uint256 net)
    {
        uint256 length = invoices.length;
        if (length == 0 || length > MAX_INVOICES) revert InvalidInvoiceCount();
        address[] memory accounts = new address[](length * 2);
        int256[] memory balances = new int256[](length * 2);
        uint256 count;

        for (uint256 i; i < length; ++i) {
            Invoice calldata invoice = invoices[i];
            if (
                invoice.id == bytes32(0) || invoice.payer == address(0) || invoice.recipient == address(0)
                    || invoice.payer == invoice.recipient || invoice.amount == 0
            ) revert InvalidInvoice(i);

            uint256 payer = _indexOf(accounts, count, invoice.payer);
            if (payer == count) accounts[count++] = invoice.payer;
            uint256 recipient = _indexOf(accounts, count, invoice.recipient);
            if (recipient == count) accounts[count++] = invoice.recipient;
            balances[payer] -= int256(uint256(invoice.amount));
            balances[recipient] += int256(uint256(invoice.amount));
            gross += invoice.amount;
        }

        parties = new address[](count);
        positions = new int256[](count);
        for (uint256 i; i < count; ++i) {
            parties[i] = accounts[i];
            positions[i] = balances[i];
            if (balances[i] < 0) net += uint256(-balances[i]);
        }
    }

    /// @notice Anyone may submit a signed batch. Net payers approve only what they owe.
    function settle(Invoice[] calldata invoices, uint64 deadline, bytes[] calldata signatures)
        external
        nonReentrant
        returns (bytes32 digest)
    {
        if (deadline <= block.timestamp) revert Expired();
        (address[] memory parties, int256[] memory positions, uint256 gross, uint256 net) = preview(invoices);
        if (signatures.length != parties.length) revert WrongSignatureCount();
        digest = batchDigest(invoices, deadline);

        for (uint256 i; i < parties.length; ++i) {
            if (!SignatureChecker.isValidSignatureNow(parties[i], digest, signatures[i])) {
                revert InvalidSignature(parties[i]);
            }
        }

        for (uint256 i; i < invoices.length; ++i) {
            Invoice calldata invoice = invoices[i];
            if (consumed[invoice.payer][invoice.id]) revert InvoiceAlreadySettled(invoice.payer, invoice.id);
            consumed[invoice.payer][invoice.id] = true;
            emit InvoiceSettled(digest, invoice.payer, invoice.id);
        }

        _transferNet(parties, positions);
        emit BatchSettled(digest, invoices.length, gross, net);
    }

    function _indexOf(address[] memory accounts, uint256 count, address target) private pure returns (uint256 index) {
        while (index < count && accounts[index] != target) ++index;
    }

    function _transferNet(address[] memory parties, int256[] memory positions) private {
        uint256 receiver;
        for (uint256 payer; payer < parties.length; ++payer) {
            if (positions[payer] >= 0) continue;

            while (positions[payer] < 0) {
                while (positions[receiver] <= 0) ++receiver;
                int256 debt = -positions[payer];
                int256 payment = debt < positions[receiver] ? debt : positions[receiver];
                positions[payer] += payment;
                positions[receiver] -= payment;
                usdc.safeTransferFrom(parties[payer], parties[receiver], uint256(payment));
            }
        }
    }
}
