import { BrowserProvider, Contract, formatUnits, getAddress, verifyTypedData } from "ethers";
import artifact from "../generated/NetBatch.json";
import testnetDeployment from "./deployment.json";
import mainnetDeployment from "./deployment.mainnet.json";
import { ARC_MAINNET, ARC_TESTNET, ARC_USDC, MAX_INVOICES, TOKEN_ABI, batchDigest, invoiceFromRow, summarize, typedBatch } from "./batch.js";
import "./style.css";

const byId = id => document.getElementById(id);
const invoices = byId("invoices");
const deadline = byId("deadline");
const status = byId("status");
const receipt = byId("transaction");
const contractLink = byId("contract");
const connect = byId("connect");
const sign = byId("sign");
const approve = byId("approve");
const settle = byId("settle");
const exportBatch = byId("export");
const isTestnet = new URL(window.location.href).searchParams.get("net") === "testnet";
const network = isTestnet ? ARC_TESTNET : ARC_MAINNET;
const deployment = isTestnet ? testnetDeployment : mainnetDeployment;
const shortAddress = address => `${address.slice(0, 7)}…${address.slice(-5)}`;
const cash = units => {
  const [whole, fraction] = formatUnits(units, 6).split(".");
  return `${whole}.${fraction.padEnd(2, "0")}`;
};
let batch;
let account;
let busy = false;
let settled = false;

contractLink.textContent = network.name;
contractLink.dataset.network = isTestnet ? "testnet" : "mainnet";
if (deployment.chainId === network.id && deployment.contract) {
  contractLink.href = `${network.explorer}/address/${deployment.contract}?tab=contract`;
}
const networkSwitch = byId("network-switch");
networkSwitch.href = isTestnet ? "./" : "?net=testnet";
networkSwitch.textContent = isTestnet ? "Switch to Mainnet" : "Switch to Testnet";

function message(text, isError = false) {
  status.textContent = text;
  status.classList.toggle("error", isError);
}

function addInvoice(values = {}) {
  if (invoices.rows.length >= MAX_INVOICES) return;
  const row = invoices.insertRow();
  for (const [field, label, heading, placeholder] of [
    ["reference", "Invoice reference", "Reference", "INV-001"],
    ["payer", "Payer wallet", "Payer", "0x…"],
    ["recipient", "Recipient wallet", "Recipient", "0x…"],
    ["amount", "Invoice amount in USDC", "USDC", "0.00"],
  ]) {
    const input = document.createElement("input");
    input.name = field;
    input.ariaLabel = label;
    input.placeholder = placeholder;
    input.autocomplete = "off";
    input.spellcheck = false;
    if (field === "amount") input.inputMode = "decimal";
    input.value = values[field] ?? "";
    const cell = row.insertCell();
    cell.dataset.label = heading;
    cell.append(input);
  }
  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = "×";
  remove.ariaLabel = "Remove invoice";
  remove.className = "remove quiet";
  remove.addEventListener("click", () => {
    row.remove();
    if (!invoices.rows.length) addInvoice();
    invalidate();
  });
  row.insertCell().append(remove);
}

function currentInvoices() {
  return [...invoices.rows].map(row => invoiceFromRow(Object.fromEntries(
    [...row.querySelectorAll("input")].map(input => [input.name, input.value]),
  )));
}

function setDeadline(seconds) {
  const date = new Date(seconds * 1000);
  deadline.value = new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function render() {
  let summary;
  try { summary = summarize(batch?.invoices ?? currentInvoices()); } catch { /* Incomplete invoice form. */ }
  byId("gross").textContent = summary ? cash(summary.gross) : "—";
  byId("net").textContent = summary ? cash(summary.net) : "—";
  const bps = summary ? (summary.gross - summary.net) * 10_000n / summary.gross : null;
  byId("saved").textContent = bps === null ? "—" : `${Number(bps) / 100}%`;

  const positions = byId("positions");
  positions.replaceChildren();
  for (const [address, position] of summary?.positions ?? []) {
    const item = document.createElement("li");
    const party = document.createElement("span");
    party.textContent = shortAddress(address);
    party.title = address;
    const value = document.createElement("strong");
    value.textContent = position === 0n ? "Balanced" : `${position < 0n ? "Pays " : "Receives "}${cash(position < 0n ? -position : position)}`;
    value.className = position > 0n ? "receives" : "";
    const signature = document.createElement("span");
    signature.className = "signature";
    const hasSigned = Boolean(batch?.signatures[address]);
    signature.classList.toggle("signed", hasSigned);
    signature.textContent = hasSigned ? "Signed" : "Pending";
    item.append(party, value, signature);
    positions.append(item);
  }
  if (!positions.childElementCount) {
    const empty = document.createElement("li");
    empty.textContent = "Enter complete invoices to see the net positions.";
    positions.append(empty);
  }

  const signed = Object.keys(batch?.signatures ?? {}).length;
  const count = summary?.positions.size ?? 0;
  byId("collected").textContent = `${signed}/${count} signed`;
  connect.textContent = account ? shortAddress(account) : "Connect wallet";
  const ready = Boolean(batch && deployment.chainId === network.id && deployment.contract && account && !busy && !settled);
  sign.disabled = !ready || !summary.positions.has(account) || Boolean(batch.signatures[account]);
  approve.disabled = !ready || (summary.positions.get(account) ?? 0n) >= 0n || !batch.signatures[account];
  settle.disabled = !ready || signed !== count;
  exportBatch.disabled = !batch || busy;
  byId("prepare").disabled = busy || !summary || Boolean(batch);
  byId("add").disabled = busy || invoices.rows.length >= MAX_INVOICES;
  byId("sample").disabled = busy;
  byId("import").disabled = busy;
  connect.disabled = busy;
  deadline.disabled = busy;
  invoices.querySelectorAll("input,button").forEach(control => { control.disabled = busy; });
}

function invalidate() {
  batch = undefined;
  settled = false;
  receipt.hidden = true;
  message("");
  render();
}

function sample() {
  const addresses = ["a1", "b2", "c3"].map(suffix => `0x${suffix.padStart(40, "0")}`);
  invoices.replaceChildren();
  ["1", "0.80", "0.70"].forEach((amount, index) => addInvoice({
    reference: `DEMO-00${index + 1}`,
    payer: addresses[index],
    recipient: addresses[(index + 1) % addresses.length],
    amount,
  }));
  setDeadline(Math.floor(Date.now() / 1000) + 3600);
  invalidate();
  message("Example balances use sample addresses. Enter the participants’ wallets to create a payable batch.");
}

async function action(work) {
  if (busy) return;
  busy = true;
  render();
  try {
    await work();
  } catch (error) {
    message(error.reason ?? error.shortMessage ?? error.message, true);
  } finally {
    busy = false;
    render();
  }
}

async function walletSigner() {
  const wallet = window.ethereum;
  if (!wallet) throw new Error("Open NetBatch in a browser with an EVM wallet.");
  const [selected] = await wallet.request({ method: "eth_requestAccounts" });
  if (await wallet.request({ method: "eth_chainId" }) !== network.hexId) {
    try {
      await wallet.request({ method: "wallet_switchEthereumChain", params: [{ chainId: network.hexId }] });
    } catch (error) {
      if (error.code !== 4902) throw error;
      await wallet.request({ method: "wallet_addEthereumChain", params: [{
        chainId: network.hexId,
        chainName: network.name,
        rpcUrls: [network.rpc],
        blockExplorerUrls: [network.explorer],
        nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
      }] });
    }
  }
  if (await wallet.request({ method: "eth_chainId" }) !== network.hexId) throw new Error(`Select ${network.name}.`);
  account = getAddress(selected);
  return new BrowserProvider(wallet).getSigner(account);
}

function activeBatch() {
  if (!batch || batch.deadline <= Math.floor(Date.now() / 1000)) {
    throw new Error("Prepare a batch with a future expiry.");
  }
  return batch;
}

byId("add").onclick = () => { addInvoice(); invalidate(); };
byId("sample").onclick = sample;
invoices.addEventListener("input", invalidate);
deadline.addEventListener("input", invalidate);
byId("prepare").onclick = () => action(async () => {
  if (deployment.chainId !== network.id || !deployment.contract) throw new Error(`NetBatch is not deployed on ${network.name} yet.`);
  const expires = Math.floor(new Date(deadline.value).valueOf() / 1000);
  if (!Number.isSafeInteger(expires) || expires <= Math.floor(Date.now() / 1000)) throw new Error("Choose a future expiry.");
  batch = {
    chainId: network.id,
    contract: deployment.contract,
    invoices: summarize(currentInvoices()).invoices,
    deadline: expires,
    signatures: {},
  };
  message("Batch prepared. Export it to collect signatures from every participant.");
});
connect.onclick = () => action(async () => {
  await walletSigner();
  message(`Wallet connected to ${network.name}.`);
});
sign.onclick = () => action(async () => {
  const target = activeBatch();
  const signer = await walletSigner();
  if (!summarize(target.invoices).positions.has(account)) throw new Error("This wallet is outside the batch.");
  const { domain, types, value } = typedBatch(target);
  target.signatures[account] = await signer.signTypedData(domain, types, value);
  message("Signature collected. Export the batch to share it.");
});
approve.onclick = () => action(async () => {
  const target = activeBatch();
  const signer = await walletSigner();
  const due = -(summarize(target.invoices).positions.get(account) ?? 0n);
  if (due <= 0n || !target.signatures[account]) throw new Error("Sign the batch with a net-paying wallet first.");
  const token = new Contract(ARC_USDC, TOKEN_ABI, signer);
  if (await token.balanceOf(account) < due) throw new Error(`Insufficient USDC balance. This wallet owes ${cash(due)} USDC.`);
  if (await token.allowance(account, target.contract) !== due) await (await token.approve(target.contract, due)).wait();
  message(`Approved ${cash(due)} USDC for NetBatch.`);
});
settle.onclick = () => action(async () => {
  const target = activeBatch();
  const signer = await walletSigner();
  const { positions } = summarize(target.invoices);
  const signatures = [...positions.keys()].map(address => target.signatures[address]);
  if (signatures.some(signature => !signature)) throw new Error("Collect every participant’s signature first.");
  const token = new Contract(ARC_USDC, TOKEN_ABI, signer);
  for (const [address, position] of positions) {
    if (position >= 0n) continue;
    const [allowance, balance] = await Promise.all([token.allowance(address, target.contract), token.balanceOf(address)]);
    if (allowance < -position) throw new Error(`${shortAddress(address)} must approve ${cash(-position)} USDC.`);
    if (balance < -position) throw new Error(`${shortAddress(address)} has insufficient USDC.`);
  }
  const contract = new Contract(target.contract, artifact.abi, signer);
  const args = [target.invoices, target.deadline, signatures];
  await contract.settle.staticCall(...args);
  const confirmed = await (await contract.settle(...args)).wait();
  settled = true;
  receipt.href = `${network.explorer}/tx/${confirmed.hash}`;
  receipt.hidden = false;
  message(`Settlement confirmed. The full batch was closed on ${network.name}.`);
});

exportBatch.onclick = () => action(async () => {
  const data = new Blob([JSON.stringify(batch, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `netbatch-${batchDigest(batch).slice(2, 14)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
byId("import").onclick = () => byId("upload").click();
byId("upload").onchange = event => action(async () => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  if (file.size > 200_000) throw new Error("Choose a NetBatch JSON file under 200 KB.");
  const incoming = JSON.parse(await file.text());
  if (!deployment.contract || incoming.chainId !== network.id ||
    getAddress(incoming.contract) !== getAddress(deployment.contract) ||
    !Number.isSafeInteger(incoming.deadline) || incoming.deadline > 8_640_000_000_000 ||
    incoming.deadline <= Math.floor(Date.now() / 1000)) {
    throw new Error(`Batch must target this ${network.name} deployment and have a future expiry.`);
  }
  const { invoices: items, positions } = summarize(incoming.invoices);
  const next = { chainId: network.id, contract: deployment.contract, invoices: items, deadline: incoming.deadline, signatures: {} };
  const { domain, types, value } = typedBatch(next);
  const same = batch && batchDigest(batch) === batchDigest(next);
  if (same) Object.assign(next.signatures, batch.signatures);
  for (const [key, signature] of Object.entries(incoming.signatures ?? {})) {
    const signer = getAddress(key);
    if (!positions.has(signer) || verifyTypedData(domain, types, value, signature) !== signer) {
      throw new Error("Batch includes an invalid signature.");
    }
    next.signatures[signer] = signature;
  }
  invoices.replaceChildren();
  for (const item of items) addInvoice({
    reference: item.id,
    payer: item.payer,
    recipient: item.recipient,
    amount: cash(item.amount),
  });
  setDeadline(next.deadline);
  batch = next;
  if (!same) {
    settled = false;
    receipt.hidden = true;
  }
  message("Batch imported. Review invoices and net positions before signing.");
});

window.ethereum?.on?.("accountsChanged", accounts => {
  account = accounts[0] ? getAddress(accounts[0]) : undefined;
  render();
});
sample();
