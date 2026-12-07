import { BrowserProvider, Contract, JsonRpcProvider, formatUnits, getAddress, verifyTypedData } from "ethers";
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
const prepare = byId("prepare");
const edit = byId("edit");
const sampleButton = byId("sample");
const newButton = byId("new");
const isTestnet = new URL(window.location.href).searchParams.get("net") === "testnet";
const network = isTestnet ? ARC_TESTNET : ARC_MAINNET;
const deployment = isTestnet ? testnetDeployment : mainnetDeployment;
const workspaceKey = `netbatch.workspace.1.${network.id}.${deployment.contract}`;
const invoiceFields = [
  ["reference", "Invoice reference", "Reference", "INV-001"],
  ["payer", "Payer wallet", "Payer", "0x…"],
  ["recipient", "Recipient wallet", "Recipient", "0x…"],
  ["amount", "Invoice amount in USDC", "USDC", "0.00"],
];
const exampleNames = ["Studio", "Relay", "Harbor"];
const exampleAddresses = ["a1", "b2", "c3"].map(suffix => `0x${suffix.padStart(40, "0")}`);
const exampleRows = ["1.00", "0.80", "0.70"].map((amount, index) => ({
  reference: `DEMO-00${index + 1}`,
  payer: exampleAddresses[index],
  recipient: exampleAddresses[(index + 1) % exampleAddresses.length],
  amount,
}));
const shortAddress = address => `${address.slice(0, 7)}…${address.slice(-5)}`;
const expires = batch => batch.deadline <= Math.floor(Date.now() / 1000);
const addressPattern = /^0x[0-9a-f]{40}$/i;
const transactionPattern = /^0x[0-9a-f]{64}$/i;
const settlementStates = new Set(["pending", "confirmed", "failed"]);

let batch;
let account;
let busy = false;
let example = false;
let execution;
let checkingReceipt = false;
let readProvider;

contractLink.textContent = network.name;
contractLink.dataset.network = isTestnet ? "testnet" : "mainnet";
if (deployment.chainId === network.id && deployment.contract) {
  contractLink.href = `${network.explorer}/address/${deployment.contract}?tab=contract`;
}
const networkSwitch = byId("network-switch");
networkSwitch.href = isTestnet ? "./" : "?net=testnet";
networkSwitch.textContent = isTestnet ? "Switch to Mainnet" : "Switch to Testnet";
byId("brand").href = isTestnet ? "?net=testnet" : "./";
const proof = byId("proof-primary");
proof.href = `${network.explorer}/tx/${isTestnet
  ? "0x78e841f3bb2a6f562675638af921487654dc61d7412b6e158da62405c67d9ccc"
  : "0x658824768dca4a1825a02662182de2e799201c224983110f44debe74e414d308"}`;
byId("proof-label").textContent = `Verified on ${network.name}`;
const balancedProof = byId("proof-balanced");
balancedProof.hidden = isTestnet;
if (!isTestnet) balancedProof.href = `${network.explorer}/tx/0xd1411272b9b131e9bdaaadfe4531158beae7c579dc6fc012f0872bae459582b4`;

function cash(units) {
  const [whole, fraction] = formatUnits(units, 6).split(".");
  return `${whole}.${fraction.padEnd(2, "0")}`;
}

function message(text, isError = false) {
  status.textContent = text;
  status.classList.toggle("error", isError);
}

function addInvoice(values = {}) {
  if (invoices.rows.length >= MAX_INVOICES) return;
  const row = invoices.insertRow();
  for (const [field, label, heading, placeholder] of invoiceFields) {
    const input = document.createElement("input");
    input.name = field;
    input.ariaLabel = label;
    input.placeholder = placeholder;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.value = typeof values?.[field] === "string" ? values[field] : "";
    if (field === "amount") input.inputMode = "decimal";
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
    draftChanged();
  });
  row.insertCell().append(remove);
  return row;
}

function draftRows() {
  return [...invoices.rows].map(row => Object.fromEntries([...row.querySelectorAll("input")]
    .map(input => [input.name, input.value])));
}

function enteredRows(rows) {
  return rows.filter(row => invoiceFields.some(([field]) => typeof row?.[field] === "string" && row[field].trim()));
}

function summarizeDraft(rows) {
  const entered = enteredRows(rows);
  if (!entered.length) throw new Error("Add at least one invoice to prepare a batch.");
  return summarize(entered.map((row, index) => {
    const label = `Invoice ${index + 1}`;
    if (!row.reference.trim()) throw new Error(`${label} needs a reference.`);
    if (!addressPattern.test(row.payer.trim())) throw new Error(`${label} needs a valid payer wallet address.`);
    if (!addressPattern.test(row.recipient.trim())) throw new Error(`${label} needs a valid recipient wallet address.`);
    try {
      return invoiceFromRow(row);
    } catch (error) {
      throw new Error(`${label}. ${error.message}`);
    }
  }));
}

function setDeadline(seconds) {
  const date = new Date(seconds * 1000);
  deadline.value = new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function useFreshDeadline() {
  setDeadline(Math.floor(Date.now() / 1000) + 3600);
}

function restoreRows(rows) {
  invoices.replaceChildren();
  for (const row of rows.slice(0, MAX_INVOICES)) addInvoice(row);
  if (!invoices.rows.length) addInvoice();
}

function invoiceRows(items) {
  return items.map(item => ({
    reference: item.id,
    payer: item.payer,
    recipient: item.recipient,
    amount: cash(item.amount),
  }));
}

function normalizeBatch(incoming, allowExpired = false) {
  if (!incoming || !deployment.contract || incoming.chainId !== network.id ||
    !addressPattern.test(incoming.contract) || getAddress(incoming.contract) !== getAddress(deployment.contract) ||
    !Number.isSafeInteger(incoming.deadline) || incoming.deadline > 8_640_000_000_000 ||
    incoming.deadline <= 0 || (!allowExpired && expires(incoming))) {
    throw new Error(`Batch must target this ${network.name} deployment and have a valid expiry.`);
  }
  const { invoices: items, positions } = summarize(incoming.invoices);
  const normalized = { chainId: network.id, contract: deployment.contract, invoices: items, deadline: incoming.deadline, signatures: {} };
  const { domain, types, value } = typedBatch(normalized);
  for (const [key, signature] of Object.entries(incoming.signatures ?? {})) {
    const signer = getAddress(key);
    if (!positions.has(signer) || verifyTypedData(domain, types, value, signature) !== signer) {
      throw new Error("Batch includes an invalid signature.");
    }
    normalized.signatures[signer] = signature;
  }
  return normalized;
}

function saveWorkspace() {
  if (example) return;
  try {
    localStorage.setItem(workspaceKey, JSON.stringify({ rows: draftRows(), deadline: deadline.value, batch, execution }));
  } catch { /* The workspace remains usable when browser storage is unavailable. */ }
}

function restoreWorkspace() {
  example = false;
  batch = undefined;
  execution = undefined;
  let rows = [];
  let expiry;
  try {
    const saved = JSON.parse(localStorage.getItem(workspaceKey) ?? "null");
    if (Array.isArray(saved?.rows)) rows = saved.rows;
    if (typeof saved?.deadline === "string") expiry = saved.deadline;
    if (saved?.batch) {
      batch = normalizeBatch(saved.batch, true);
      try {
        if (JSON.stringify(summarizeDraft(rows).invoices) !== JSON.stringify(batch.invoices)) rows = invoiceRows(batch.invoices);
      } catch {
        rows = invoiceRows(batch.invoices);
      }
      const record = saved.execution;
      if (record && transactionPattern.test(record.hash) && settlementStates.has(record.status) &&
        record.digest === batchDigest(batch)) execution = record;
    }
  } catch {
    batch = undefined;
    execution = undefined;
  }
  restoreRows(rows);
  if (batch) setDeadline(batch.deadline);
  else if (expiry) deadline.value = expiry;
  else useFreshDeadline();
  message("");
  render();
}

function showPositions(summary) {
  const positions = byId("positions");
  positions.replaceChildren();
  for (const [index, [address, position]] of [...(summary?.positions ?? [])].entries()) {
    const item = document.createElement("li");
    const party = document.createElement("span");
    party.className = example ? "party-name" : "party-address";
    party.textContent = example ? exampleNames[index] : shortAddress(address);
    if (!example) party.title = address;
    const value = document.createElement("strong");
    value.textContent = position === 0n ? "Balanced" : `${position < 0n ? "Pays " : "Receives "}${cash(position < 0n ? -position : position)}`;
    value.className = position > 0n ? "receives" : "";
    item.append(party, value);
    if (batch) {
      const signature = document.createElement("span");
      const hasSigned = Boolean(batch.signatures[address]);
      signature.className = hasSigned ? "signature signed" : "signature";
      signature.textContent = hasSigned ? "Signed" : "Pending";
      item.append(signature);
    }
    positions.append(item);
  }
  if (!positions.childElementCount) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "No net positions yet.";
    positions.append(empty);
  }
}

function render() {
  const rows = draftRows();
  byId("workspace").classList.toggle("example-mode", example);
  let summary;
  try {
    summary = batch ? summarize(batch.invoices) : summarizeDraft(example ? exampleRows : rows);
  } catch { /* Show the empty totals until input is valid. */ }
  byId("gross").textContent = summary ? cash(summary.gross) : "—";
  byId("net").textContent = summary ? cash(summary.net) : "—";
  const bps = summary ? (summary.gross - summary.net) * 10_000n / summary.gross : null;
  byId("saved").textContent = bps === null ? "—" : `${Number(bps) / 100}%`;
  byId("invoice-count").textContent = enteredRows(rows).length;
  showPositions(summary);

  const signed = Object.keys(batch?.signatures ?? {}).length;
  const count = summary?.positions.size ?? 0;
  const pending = execution?.status === "pending";
  const confirmed = execution?.status === "confirmed";
  const expired = Boolean(batch && expires(batch));
  const usable = Boolean(batch && deployment.chainId === network.id && deployment.contract && !busy && !pending && !confirmed && !expired);
  const position = summary?.positions.get(account) ?? 0n;

  let phase = "Draft";
  let title = "Prepare a batch";
  let hint = "Add at least one invoice. NetBatch will calculate who pays and who receives.";
  if (example) {
    phase = "Example";
    title = "How netting works";
    hint = "This example closes 2.50 USDC in invoices with 0.30 USDC in transfers. Open your draft to use your own invoices.";
  } else if (pending) {
    phase = "Submitted";
    title = "Awaiting confirmation";
    hint = "The transaction is in progress. This workspace checks for the receipt.";
  } else if (confirmed) {
    phase = "Settled";
    title = "Batch closed";
    hint = `All invoices in this batch were settled on ${network.name}.`;
  } else if (expired) {
    phase = "Expired";
    title = "Signatures expired";
    hint = "Edit the invoices to choose a new expiry and collect fresh signatures.";
  } else if (batch && signed === count) {
    phase = "Ready";
    title = "Approve and settle";
    hint = summary.net === 0n
      ? "Every position balances. Any wallet can submit the signed batch."
      : "Each net payer approves their exact amount. Then any wallet can submit the signed batch.";
  } else if (batch) {
    phase = "Signing";
    title = "Collect signatures";
    hint = "Export this batch to every participant. Import their signed copies to combine approvals.";
  }
  const chip = byId("batch-state");
  chip.textContent = phase;
  chip.dataset.state = phase.toLowerCase();
  byId("workflow-title").textContent = title;
  byId("workflow-hint").textContent = hint;
  byId("collected").textContent = batch && !confirmed ? `${signed} / ${count} signed` : "";
  byId("wallet-actions").hidden = !batch || pending || confirmed;
  receipt.hidden = !execution;
  if (execution) {
    receipt.href = `${network.explorer}/tx/${execution.hash}`;
    receipt.textContent = confirmed ? "View confirmed transaction ↗" : "View transaction on Arc Explorer ↗";
  }

  connect.textContent = account ? shortAddress(account) : "Connect wallet";
  connect.title = account ?? "";
  connect.disabled = busy;
  sign.disabled = !usable || !account || !summary.positions.has(account) || Boolean(batch.signatures[account]);
  approve.disabled = !usable || position >= 0n || !batch.signatures[account];
  settle.disabled = !usable || !account || signed !== count;
  exportBatch.disabled = !batch || busy || pending;
  prepare.hidden = example || Boolean(batch);
  prepare.disabled = busy;
  edit.hidden = !batch || pending || confirmed;
  edit.disabled = busy;
  byId("add").disabled = busy || example || Boolean(batch) || invoices.rows.length >= MAX_INVOICES;
  sampleButton.textContent = example ? "Back to draft" : "Load example";
  sampleButton.disabled = busy || pending;
  byId("import").disabled = busy || pending;
  newButton.hidden = example || (!batch && !enteredRows(rows).length);
  newButton.disabled = busy || pending;
  deadline.disabled = busy || example || Boolean(batch);
  for (const input of invoices.querySelectorAll("input")) {
    input.readOnly = example || Boolean(batch);
    input.disabled = busy;
  }
  for (const button of invoices.querySelectorAll("button")) button.disabled = busy || example || Boolean(batch);
}

function draftChanged() {
  message("");
  saveWorkspace();
  render();
}

function toggleExample() {
  if (example) {
    restoreWorkspace();
    return;
  }
  saveWorkspace();
  example = true;
  batch = undefined;
  execution = undefined;
  restoreRows(exampleRows.map((row, index) => ({
    ...row,
    payer: exampleNames[index],
    recipient: exampleNames[(index + 1) % exampleNames.length],
  })));
  deadline.value = "";
  message("");
  render();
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
    saveWorkspace();
    render();
  }
}

async function walletSigner() {
  const wallet = window.ethereum;
  if (!wallet) throw new Error("Open NetBatch in a browser with an EVM wallet.");
  await wallet.request({ method: "eth_requestAccounts" });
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
  const [selected] = await wallet.request({ method: "eth_accounts" });
  if (!selected) throw new Error("Select an account in your wallet.");
  account = getAddress(selected);
  return new BrowserProvider(wallet).getSigner(account);
}

function activeBatch() {
  if (!batch || expires(batch)) throw new Error("Prepare a batch with a future expiry.");
  return batch;
}

function recordReceipt(result) {
  if (!result || !execution || batchDigest(batch) !== execution.digest) return;
  const contractInterface = new Contract(deployment.contract, artifact.abi).interface;
  const event = result.logs
    .filter(log => log.address.toLowerCase() === deployment.contract.toLowerCase())
    .map(log => contractInterface.parseLog(log))
    .find(log => log?.name === "BatchSettled" && log.args.batch === execution.digest);
  execution = { ...execution, hash: result.hash, status: result.status === 1 && event ? "confirmed" : "failed" };
  if (execution.status === "confirmed") {
    message(`Settlement confirmed on ${network.name}.`);
  } else {
    message("The submitted transaction did not settle this batch. Review the receipt before trying again.", true);
  }
  saveWorkspace();
  render();
}

async function checkPendingReceipt() {
  if (checkingReceipt || execution?.status !== "pending" || busy) return;
  checkingReceipt = true;
  const pending = execution;
  try {
    readProvider ??= new JsonRpcProvider(network.rpc);
    const result = await readProvider.getTransactionReceipt(pending.hash);
    if (execution === pending && result) recordReceipt(result);
  } catch { /* Leave the pending receipt accessible and retry on the next poll. */ }
  finally { checkingReceipt = false; }
}

byId("add").onclick = () => {
  const row = addInvoice();
  draftChanged();
  row?.querySelector("input").focus();
};
sampleButton.onclick = toggleExample;
newButton.onclick = () => {
  if ((batch || enteredRows(draftRows()).length) && !window.confirm("Start a new draft and clear this saved workspace?")) return;
  batch = undefined;
  execution = undefined;
  restoreRows([]);
  useFreshDeadline();
  draftChanged();
};
edit.onclick = () => {
  const count = Object.keys(batch.signatures).length;
  if (count && !window.confirm("Start an editable draft and clear the signatures stored here?")) return;
  batch = undefined;
  execution = undefined;
  useFreshDeadline();
  draftChanged();
};
invoices.addEventListener("input", draftChanged);
deadline.addEventListener("input", draftChanged);

prepare.onclick = () => action(async () => {
  if (example || deployment.chainId !== network.id || !deployment.contract) throw new Error(`NetBatch is not ready on ${network.name}.`);
  const preview = summarizeDraft(draftRows());
  const expiry = Math.floor(new Date(deadline.value).valueOf() / 1000);
  if (!Number.isSafeInteger(expiry) || expires({ deadline: expiry })) throw new Error("Choose a future expiry.");
  batch = { chainId: network.id, contract: deployment.contract, invoices: preview.invoices, deadline: expiry, signatures: {} };
  restoreRows(enteredRows(draftRows()));
  message("Batch prepared. Export it to collect signatures.");
});
connect.onclick = () => action(async () => {
  await walletSigner();
  message(`Wallet connected to ${network.name}.`);
});
sign.onclick = () => action(async () => {
  const target = activeBatch();
  const signer = await walletSigner();
  const signerAddress = await signer.getAddress();
  if (!summarize(target.invoices).positions.has(signerAddress)) throw new Error("This wallet is outside the batch.");
  const { domain, types, value } = typedBatch(target);
  target.signatures[signerAddress] = await signer.signTypedData(domain, types, value);
  message("Signature collected. Export the batch to share it.");
});
approve.onclick = () => action(async () => {
  const target = activeBatch();
  const signer = await walletSigner();
  const payer = await signer.getAddress();
  const due = -(summarize(target.invoices).positions.get(payer) ?? 0n);
  if (due <= 0n || !target.signatures[payer]) throw new Error("Sign the batch with a net-paying wallet first.");
  const token = new Contract(ARC_USDC, TOKEN_ABI, signer);
  if (await token.balanceOf(payer) < due) throw new Error(`Insufficient USDC balance. This wallet owes ${cash(due)} USDC.`);
  if (await token.allowance(payer, target.contract) !== due) await (await token.approve(target.contract, due)).wait();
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
  const submitted = await contract.settle(...args);
  execution = { hash: submitted.hash, digest: batchDigest(target), status: "pending" };
  message("Transaction submitted. Waiting for the receipt.");
  saveWorkspace();
  render();
  try {
    recordReceipt(await submitted.wait(1, 25_000));
  } catch (error) {
    if (error.receipt) recordReceipt(error.receipt);
    else if (error.code !== "TIMEOUT") throw error;
  }
});

exportBatch.onclick = () => action(async () => {
  const data = new Blob([JSON.stringify(batch, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `netbatch-${batchDigest(batch).slice(2, 14)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
byId("import").onclick = () => byId("upload").click();
byId("upload").onchange = event => action(async () => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  if (file.size > 200_000) throw new Error("Choose a NetBatch JSON file under 200 KB.");
  const next = normalizeBatch(JSON.parse(await file.text()));
  if (example) restoreWorkspace();
  const same = batch && batchDigest(batch) === batchDigest(next);
  if (!same && (batch || enteredRows(draftRows()).length) &&
    !window.confirm("Replace the current workspace with this imported batch?")) return;
  if (same) next.signatures = { ...batch.signatures, ...next.signatures };
  else {
    execution = undefined;
    restoreRows(invoiceRows(next.invoices));
    setDeadline(next.deadline);
  }
  batch = next;
  message("Batch imported. Review the invoices and net positions.");
});

function updateAccount(accounts) {
  account = accounts[0] ? getAddress(accounts[0]) : undefined;
  render();
}

window.ethereum?.on?.("accountsChanged", updateAccount);
window.ethereum?.request({ method: "eth_accounts" }).then(updateAccount).catch(() => {});
restoreWorkspace();
void checkPendingReceipt();
setInterval(() => {
  if (!example && !busy) {
    if (batch && expires(batch) && byId("batch-state").dataset.state !== "expired" &&
      execution?.status !== "confirmed" && execution?.status !== "pending") render();
    void checkPendingReceipt();
  }
}, 4_000);
