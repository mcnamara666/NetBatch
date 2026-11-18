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
  throw new Error("Unknown Arc command.");
}

try {
  await main();
} catch (error) {
  console.error(error.shortMessage ?? error.message);
  process.exitCode = 1;
} finally {
  provider.destroy();
}
