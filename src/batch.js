import { TypedDataEncoder, ZeroAddress, ZeroHash, getAddress, id, parseUnits } from "ethers";

export const ARC_TESTNET = {
  id: 5042002,
  hexId: "0x4cef52",
  name: "Arc Testnet",
  rpc: "https://rpc.testnet.arc.io",
  explorer: "https://explorer.testnet.arc.io",
};

export const ARC_USDC = "0x3600000000000000000000000000000000000000";
export const MAX_INVOICES = 24;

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
