import { createServer } from "node:http";
import { readFile, rename, writeFile } from "node:fs/promises";
import { Contract, ContractFactory, JsonRpcProvider, getAddress, getCreateAddress, parseUnits, toQuantity } from "ethers";
import { ARC_MAINNET, ARC_USDC } from "../src/batch.js";

const port = 4186;
const origin = `http://127.0.0.1:${port}`;
const deploymentFile = new URL("../src/deployment.mainnet.json", import.meta.url);
const deploymentTemp = new URL("../generated/deployment.mainnet.tmp", import.meta.url);
const pendingFile = new URL("../.arc-mainnet-pending.json", import.meta.url);
const artifact = JSON.parse(await readFile(new URL("../generated/NetBatch.json", import.meta.url), "utf8"));
const html = await readFile(new URL("./deploy-mainnet.html", import.meta.url), "utf8");
const client = await readFile(new URL("./deploy-mainnet-client.js", import.meta.url), "utf8");
const provider = new JsonRpcProvider(ARC_MAINNET.rpc);
if ((await provider.getNetwork()).chainId !== BigInt(ARC_MAINNET.id)) throw new Error("RPC is not Arc Mainnet.");
const factory = new ContractFactory(artifact.abi, artifact.bytecode);
const { data } = await factory.getDeployTransaction(ARC_USDC);
let deployment = JSON.parse(await readFile(deploymentFile, "utf8"));
let pending;
try {
  pending = JSON.parse(await readFile(pendingFile, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
let pendingFailure;
let checking = false;
let recording = false;

async function checkPending() {
  if (deployment.contract || !pending || checking || pendingFailure) return;
  checking = true;
  try {
    const tx = await provider.getTransaction(pending.hash);
    if (!tx) return;
    if (tx.to !== null || tx.from !== pending.from || tx.value !== 0n ||
        tx.chainId !== BigInt(ARC_MAINNET.id) || tx.data.toLowerCase() !== data.toLowerCase()) {
      pendingFailure = "Эта транзакция не совпадает с подготовленным деплоем NetBatch.";
      return;
    }
    const receipt = await provider.getTransactionReceipt(pending.hash);
    if (!receipt) return;
    if (receipt.status !== 1 || receipt.contractAddress !== getCreateAddress(tx)) {
      pendingFailure = "Сеть не подтвердила создание контракта.";
      return;
    }
    const target = new Contract(receipt.contractAddress, artifact.abi, provider);
    if (await target.usdc() !== ARC_USDC) {
      pendingFailure = "Адрес расчётного USDC в контракте отличается от ожидаемого.";
      return;
    }
    const next = {
      chainId: ARC_MAINNET.id,
      contract: receipt.contractAddress,
      deploymentTx: receipt.hash,
      deployer: tx.from,
      block: receipt.blockNumber,
    };
    await writeFile(deploymentTemp, JSON.stringify(next, null, 2) + "\n");
    await rename(deploymentTemp, deploymentFile);
    deployment = next;
    console.log(JSON.stringify(deployment));
  } catch (error) {
    console.warn("Arc RPC check will retry:", error.shortMessage ?? error.message);
  } finally {
    checking = false;
  }
}

async function getQuote(from) {
  const [estimate, fee, balance] = await Promise.all([
    provider.estimateGas({ from, data, value: 0n }),
    provider.getFeeData(),
    provider.getBalance(from),
  ]);
  const gas = (estimate * 110n + 99n) / 100n;
  const floor = parseUnits("20", "gwei");
  const suggested = fee.maxFeePerGas ?? fee.gasPrice ?? floor;
  const maxFee = suggested < floor ? floor : suggested;
  const priority = fee.maxPriorityFeePerGas ?? parseUnits("1", "gwei");
  return {
    gas: toQuantity(gas),
    maxFeePerGas: toQuantity(maxFee),
    maxPriorityFeePerGas: toQuantity(priority > maxFee ? maxFee : priority),
    maxCost: (gas * maxFee).toString(),
    balance: balance.toString(),
  };
}

function respond(response, status, value, type = "application/json; charset=utf-8") {
  response.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  });
  response.end(type.startsWith("application/json") ? JSON.stringify(value) : value);
}

async function requestJson(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1024) throw new Error("Invalid request.");
  }
  return JSON.parse(body);
}

const server = createServer(async (request, response) => {
  if (request.headers.host !== `127.0.0.1:${port}`) return respond(response, 403, { error: "Local access only." });
  if (request.method === "POST" && request.headers.origin !== origin) {
    return respond(response, 403, { error: "Local access only." });
  }
  try {
    const url = new URL(request.url, origin);
    if (request.method === "GET" && url.pathname === "/") {
      return respond(response, 200, html, "text/html; charset=utf-8");
    }
    if (request.method === "GET" && url.pathname === "/deploy.js") {
      return respond(response, 200, client, "text/javascript; charset=utf-8");
    }
    if (request.method === "GET" && url.pathname === "/api/state") {
      return respond(response, 200, { network: ARC_MAINNET, data, deployment, pending: pending?.hash, error: pendingFailure });
    }
    if (request.method === "GET" && url.pathname === "/api/quote") {
      if (pending || deployment.contract) return respond(response, 409, { error: "Транзакция уже отправлена." });
      return respond(response, 200, await getQuote(getAddress(url.searchParams.get("from"))));
    }
    if (request.method === "POST" && url.pathname === "/api/transaction") {
      const { hash, from } = await requestJson(request);
      if (typeof hash !== "string" || !/^0x[0-9a-f]{64}$/i.test(hash)) throw new Error("Invalid transaction hash.");
      const address = getAddress(from);
      if (pending?.hash === hash) return respond(response, 200, { accepted: true });
      if (pending || deployment.contract || recording) return respond(response, 409, { error: "Транзакция уже отправлена." });
      recording = true;
      try {
        const next = { hash, from: address };
        await writeFile(pendingFile, JSON.stringify(next, null, 2) + "\n", { mode: 0o600 });
        pending = next;
      } finally {
        recording = false;
      }
      return respond(response, 200, { accepted: true });
    }
    return respond(response, 404, { error: "Not found." });
  } catch (error) {
    return respond(response, 400, { error: error.shortMessage ?? error.message });
  }
});

server.listen(port, "127.0.0.1", () => console.log(`Mainnet deployment page: ${origin}/`));
setInterval(() => { void checkPending(); }, 2_500).unref();
