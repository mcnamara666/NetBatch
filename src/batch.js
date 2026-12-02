import { TypedDataEncoder, ZeroAddress, ZeroHash, getAddress, id, parseUnits } from "ethers";

export const ARC_MAINNET = {
  id: 5042,
  hexId: "0x13b2",
  name: "Arc Mainnet",
  rpc: "https://rpc.mainnet.arc.io",
  explorer: "https://explorer.arc.io",
};

export const ARC_TESTNET = {
  id: 5042002,
  hexId: "0x4cef52",
  name: "Arc Testnet",
  rpc: "https://rpc.testnet.arc.io",
  explorer: "https://explorer.testnet.arc.io",
};

export const ARC_USDC = "0x3600000000000000000000000000000000000000";
export const MAX_INVOICES = 24;
export const BATCH_TYPES = {
  Batch: [
    { name: "invoices", type: "Invoice[]" },
    { name: "deadline", type: "uint64" },
  ],
  Invoice: [
    { name: "id", type: "bytes32" },
    { name: "payer", type: "address" },
    { name: "recipient", type: "address" },
    { name: "amount", type: "uint128" },
  ],
};

export function invoiceId(reference) {
  const value = reference.trim();
  if (!value) throw new Error("Enter an invoice reference.");
  return /^0x[0-9a-f]{64}$/i.test(value) ? value.toLowerCase() : id(value);
}

export function invoiceFromRow({ reference, payer, recipient, amount }) {
  if (!/^\d+(\.\d{1,6})?$/.test(amount.trim())) {
    throw new Error("Enter a USDC amount with up to six decimal places.");
  }
  return { id: invoiceId(reference), payer, recipient, amount: parseUnits(amount, 6).toString() };
}

export function summarize(rawInvoices) {
  if (!Array.isArray(rawInvoices) || rawInvoices.length < 1 || rawInvoices.length > MAX_INVOICES) {
    throw new Error(`A batch needs 1–${MAX_INVOICES} invoices.`);
  }

  const positions = new Map();
  const references = new Set();
  let gross = 0n;

  const invoices = rawInvoices.map((invoice, index) => {
    const payer = getAddress(invoice.payer.trim());
    const recipient = getAddress(invoice.recipient.trim());
    const reference = invoice.id.toLowerCase();
    if (typeof invoice.amount !== "string" || !/^\d+$/.test(invoice.amount)) {
      throw new Error(`Invoice ${index + 1} needs an amount in whole token units.`);
    }
    const amount = BigInt(invoice.amount);
    if (payer === recipient || payer === ZeroAddress || recipient === ZeroAddress ||
      !/^0x[0-9a-f]{64}$/.test(reference) || reference === ZeroHash ||
      amount <= 0n || amount >= (1n << 128n)) {
      throw new Error(`Invoice ${index + 1} contains an invalid address, reference, or amount.`);
    }
    const key = `${payer}:${reference}`;
    if (references.has(key)) throw new Error(`Invoice ${index + 1} repeats a payer's reference.`);
    references.add(key);
    positions.set(payer, (positions.get(payer) ?? 0n) - amount);
    positions.set(recipient, (positions.get(recipient) ?? 0n) + amount);
    gross += amount;
    return { id: reference, payer, recipient, amount: amount.toString() };
  });

  let net = 0n;
  for (const position of positions.values()) if (position < 0n) net -= position;
  return { invoices, positions, gross, net };
}

export function typedBatch({ chainId, contract, invoices, deadline }) {
  return {
    domain: { name: "NetBatch", version: "1", chainId, verifyingContract: getAddress(contract) },
    types: BATCH_TYPES,
    value: { invoices, deadline },
  };
}

export function batchDigest(batch) {
  const { domain, types, value } = typedBatch(batch);
  return TypedDataEncoder.hash(domain, types, value);
}

export const TOKEN_ABI = [
  "function approve(address spender, uint256 value) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address owner) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function transfer(address destination, uint256 amount) returns (bool)",
];
