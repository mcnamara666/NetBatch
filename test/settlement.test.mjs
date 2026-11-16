import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test, before, after } from "node:test";
import ganache from "ganache";
import { BrowserProvider, ContractFactory, Wallet, id, parseUnits } from "ethers";
import { batchDigest, summarize, typedBatch } from "../src/batch.js";

let rpc;
let provider;
let token;
let netBatch;
let config;
let accounts;
let signers;
let sequence = 0;
const amount = value => parseUnits(value, 6);
const revertsWith = name => error => error.revert?.name === name;

before(async () => {
  rpc = ganache.provider({ logging: { quiet: true }, chain: { hardfork: "shanghai" } });
  provider = new BrowserProvider(rpc, undefined, { cacheTimeout: -1, pollingInterval: 30 });
  accounts = Object.values(rpc.getInitialAccounts()).slice(0, 4).map(({ secretKey }) => new Wallet(secretKey));
  signers = await Promise.all(accounts.map(({ address }) => provider.getSigner(address)));
  async function deploy(name, args = []) {
    const artifact = JSON.parse(await readFile(new URL(`../generated/${name}.json`, import.meta.url), "utf8"));
    const contract = await new ContractFactory(artifact.abi, artifact.bytecode, signers[0]).deploy(...args);
    return contract.waitForDeployment();
  }
  token = await deploy("MockUSDC");
  netBatch = await deploy("NetBatch", [await token.getAddress()]);
  config = { contract: await netBatch.getAddress(), chainId: 1337 };
});

after(async () => {
  provider?.destroy();
  await rpc?.disconnect();
});

function invoice(payer, recipient, total) {
  return {
    id: id(`invoice-${++sequence}`),
    payer: accounts[payer].address,
    recipient: accounts[recipient].address,
    amount: amount(total).toString(),
  };
}

async function signed(invoices, deadline = Math.floor(Date.now() / 1000) + 3600) {
  const { positions } = summarize(invoices);
  const { domain, types, value } = typedBatch({ ...config, invoices, deadline });
  const signatures = await Promise.all([...positions.keys()].map(address =>
    accounts.find(account => account.address === address).signTypedData(domain, types, value)));
  return [invoices, deadline, signatures];
}

test("closes 2.50 USDC in invoices with 0.30 USDC and rejects a replay", async () => {
  const invoices = [invoice(0, 1, "1"), invoice(1, 2, "0.8"), invoice(2, 0, "0.7")];
  const batch = await signed(invoices);
  assert.equal(await netBatch.batchDigest(invoices, batch[1]), batchDigest({ ...config, invoices, deadline: batch[1] }));
  const preview = await netBatch.preview(invoices);
  assert.deepEqual([...preview.positions], [amount("-0.3"), amount("0.2"), amount("0.1")]);
  assert.equal(preview.gross, amount("2.50"));
  assert.equal(preview.net, amount("0.30"));

  await (await token.mint(accounts[0].address, amount("0.3"))).wait();
  await (await token.approve(config.contract, amount("0.3"))).wait();
  const receipt = await (await netBatch.connect(signers[3]).settle(...batch)).wait();
  const balances = await Promise.all(accounts.slice(0, 3).map(account => token.balanceOf(account.address)));
  assert.deepEqual(balances, [0n, amount("0.2"), amount("0.1")]);
  assert.equal(await token.balanceOf(config.contract), 0n);
  assert.equal(receipt.status, 1);
  for (const item of invoices) assert.equal(await netBatch.consumed(item.payer, item.id), true);
  await assert.rejects(() => netBatch.settle.staticCall(...batch), revertsWith("InvoiceAlreadySettled"));
});

test("rejects modified invoices, wrong signers, and expired authorizations", async () => {
  const invoices = [invoice(0, 1, "1"), invoice(1, 2, "0.8"), invoice(2, 0, "0.7")];
  const [items, deadline, signatures] = await signed(invoices);
  const modified = [{ ...items[0], amount: amount("1.1") }, ...items.slice(1)];
  await assert.rejects(() => netBatch.settle.staticCall(modified, deadline, signatures), revertsWith("InvalidSignature"));
  await assert.rejects(
    () => netBatch.settle.staticCall(items, deadline, [...signatures].reverse()),
    revertsWith("InvalidSignature"),
  );
  await assert.rejects(() => netBatch.settle.staticCall(items, 1, signatures), revertsWith("Expired"));
});

test("rolls back earlier transfers and consumed invoice IDs if a second payer is underfunded", async () => {
  const invoices = [invoice(0, 3, "0.4"), invoice(1, 3, "0.5")];
  const batch = await signed(invoices);
  await (await token.mint(accounts[0].address, amount("0.4"))).wait();
  await (await token.approve(config.contract, amount("0.4"))).wait();
  await (await token.connect(signers[1]).approve(config.contract, amount("0.5"))).wait();
  const before = await Promise.all(accounts.map(account => token.balanceOf(account.address)));
  const failed = await netBatch.settle(...batch, { gasLimit: 700_000 });
  await assert.rejects(() => failed.wait(), { code: "CALL_EXCEPTION" });
  const after = await Promise.all(accounts.map(account => token.balanceOf(account.address)));
  assert.deepEqual(after, before);
  assert.equal(await token.allowance(accounts[0].address, config.contract), amount("0.4"));
  for (const item of invoices) assert.equal(await netBatch.consumed(item.payer, item.id), false);
});

test("settles a balanced cycle with signatures alone", async () => {
  const invoices = [invoice(0, 1, "1"), invoice(1, 2, "1"), invoice(2, 0, "1")];
  const receipt = await (await netBatch.settle(...await signed(invoices))).wait();
  const event = receipt.logs.map(log => netBatch.interface.parseLog(log)).find(log => log.name === "BatchSettled");
  assert.equal(event.args.net, 0n);
  assert.equal(receipt.logs.length, 4);
});
