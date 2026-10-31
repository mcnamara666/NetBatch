import { readFile, writeFile } from "node:fs/promises";
import { Contract, ContractFactory, JsonRpcProvider, NonceManager, Wallet, formatUnits, id, parseUnits } from "ethers";
import { ARC_TESTNET, ARC_USDC, TOKEN_ABI, summarize, typedBatch } from "../src/batch.js";

const walletPath = new URL("../.arc-test-wallet.json", import.meta.url);
const deploymentPath = new URL("../src/deployment.json", import.meta.url);
const provider = new JsonRpcProvider(ARC_TESTNET.rpc);

async function wallet() {
  const envKey = process.env.NETBATCH_TESTNET_PRIVATE_KEY;
  if (envKey) return new Wallet(envKey, provider);
  try {
    const { privateKey } = JSON.parse(await readFile(walletPath, "utf8"));
    return new Wallet(privateKey, provider);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    const fresh = Wallet.createRandom();
    await writeFile(walletPath, JSON.stringify({ privateKey: fresh.privateKey }), { flag: "wx", mode: 0o600 });
    return fresh.connect(provider);
  }
}

async function mined(tx) {
  const result = await tx.wait();
  if (result?.status !== 1) throw new Error("Transaction did not succeed.");
  return result;
}

async function deployment() {
  const artifact = JSON.parse(await readFile(new URL("../generated/NetBatch.json", import.meta.url), "utf8"));
  const config = JSON.parse(await readFile(deploymentPath, "utf8"));
  return { artifact, config };
}

async function main() {
  const deployer = await wallet();
  if ((await provider.getNetwork()).chainId !== BigInt(ARC_TESTNET.id)) {
    throw new Error("RPC is not Arc Testnet.");
  }
  const nativeBalance = await provider.getBalance(deployer.address);
  const command = process.argv[2];
  if (command === "wallet") {
    console.log(JSON.stringify({ address: deployer.address, testUSDC: formatUnits(nativeBalance, 18) }));
    return;
  }
  if (!nativeBalance) throw new Error(`Arc Testnet wallet needs test USDC: ${deployer.address}`);

  const { artifact, config } = await deployment();
  const token = new Contract(ARC_USDC, TOKEN_ABI, new NonceManager(deployer));
  if (await token.decimals() !== 6n) throw new Error("Arc USDC ERC-20 interface should have 6 decimals.");
  if (command === "deploy") {
    if (config.contract && await provider.getCode(config.contract) !== "0x") {
      console.log(JSON.stringify(config));
      return;
    }
    const factory = new ContractFactory(artifact.abi, artifact.bytecode, deployer);
    const contract = await factory.deploy(ARC_USDC);
    const receipt = await mined(contract.deploymentTransaction());
    const result = { chainId: ARC_TESTNET.id, contract: await contract.getAddress(), deploymentTx: receipt.hash };
    if (await provider.getCode(result.contract) === "0x") throw new Error("No deployed code was found.");
    await writeFile(deploymentPath, JSON.stringify(result, null, 2) + "\n");
    console.log(JSON.stringify(result));
    return;
  }
  if (command !== "settle" || !config.contract) throw new Error("Deploy NetBatch before settling the demo.");

  const participants = [deployer, Wallet.createRandom(), Wallet.createRandom()];
  const [a, b, c] = participants.map(signer => signer.address);
  const reference = id(crypto.randomUUID());
  const invoices = [
    { id: id(reference + "-A"), payer: a, recipient: b, amount: parseUnits("1", 6).toString() },
    { id: id(reference + "-B"), payer: b, recipient: c, amount: parseUnits("0.8", 6).toString() },
    { id: id(reference + "-C"), payer: c, recipient: a, amount: parseUnits("0.7", 6).toString() },
  ];
  const { gross, net } = summarize(invoices);
  const deadline = Math.floor(Date.now() / 1000) + 3600;
  const { domain, types, value } = typedBatch({ ...config, invoices, deadline });
  const signatures = await Promise.all(participants.map(signer => signer.signTypedData(domain, types, value)));
  const contract = new Contract(config.contract, artifact.abi, token.runner);
  if (await contract.usdc() !== ARC_USDC) throw new Error("Unexpected settlement token.");
  await mined(await token.approve(config.contract, net));
  const receipt = await mined(await contract.settle(invoices, deadline, signatures));
  const event = receipt.logs
    .filter(log => log.address.toLowerCase() === config.contract.toLowerCase())
    .map(log => contract.interface.parseLog(log))
    .find(log => log?.name === "BatchSettled");
  if (!event || event.args.gross !== gross || event.args.net !== net) throw new Error("Unexpected settlement event.");
  console.log(JSON.stringify({
    transaction: receipt.hash,
    grossUSDC: formatUnits(gross, 6),
    netUSDC: formatUnits(net, 6),
    recipientBalances: await Promise.all([b, c].map(async address => formatUnits(await token.balanceOf(address), 6))),
    batch: event.args.batch,
  }));
}

try {
  await main();
} catch (error) {
  console.error(error.shortMessage ?? error.message);
  process.exitCode = 1;
} finally {
  provider.destroy();
}
