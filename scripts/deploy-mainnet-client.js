const byId = id => document.getElementById(id);
const connect = byId("connect");
const send = byId("send");
const status = byId("status");
const link = byId("proof");
const savedKey = "netbatch.mainnet.deployment";
let config;
let wallet;
let account;
let quote;
let locked = false;
let recovering = false;

function message(text, isError = false) {
  status.textContent = text;
  status.classList.toggle("error", isError);
}

function showProof(path) {
  link.href = `${config.network.explorer}/${path}`;
  link.hidden = false;
}

function displayUsdc(value) {
  const scale = 10n ** 12n;
  const micros = (BigInt(value) + scale - 1n) / scale;
  return `${micros / 1_000_000n}.${(micros % 1_000_000n).toString().padStart(6, "0")} USDC`;
}

async function api(path, options) {
  const response = await fetch(path, options);
  const value = await response.json();
  if (!response.ok) throw new Error(value.error);
  return value;
}

async function record(pending) {
  await api("/api/transaction", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(pending),
  });
  sessionStorage.removeItem(savedKey);
}

async function refresh() {
  config = await api("/api/state");
  if (config.deployment.contract || config.pending) {
    locked = true;
    connect.disabled = true;
    send.disabled = true;
    if (config.deployment.contract) {
      message(`Деплой подтверждён: ${config.deployment.contract}`);
      showProof(`address/${config.deployment.contract}`);
    } else {
      message(config.error || "Транзакция отправлена. Ждём подтверждение Arc Mainnet.", Boolean(config.error));
      showProof(`tx/${config.pending}`);
    }
    return;
  }
  const saved = sessionStorage.getItem(savedKey);
  if (!saved || recovering) return;
  locked = true;
  recovering = true;
  try {
    await record(JSON.parse(saved));
  } finally {
    recovering = false;
  }
}

async function selectNetwork() {
  const { network } = config;
  if (await wallet.request({ method: "eth_chainId" }) === network.hexId) return;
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
  if (await wallet.request({ method: "eth_chainId" }) !== network.hexId) {
    throw new Error("Выбери Arc Mainnet в кошельке.");
  }
}

connect.onclick = async () => {
  connect.disabled = true;
  send.disabled = true;
  try {
    wallet = window.ethereum;
    if (!wallet) throw new Error("Открой эту страницу в браузере с MetaMask, Rabby или другим EVM-кошельком.");
    [account] = await wallet.request({ method: "eth_requestAccounts" });
    if (!account) throw new Error("В кошельке не выбран адрес.");
    await selectNetwork();
    quote = await api(`/api/quote?from=${encodeURIComponent(account)}`);
    byId("wallet").textContent = account;
    byId("balance").textContent = displayUsdc(quote.balance);
    byId("fee").textContent = displayUsdc(quote.maxCost);
    if (BigInt(quote.balance) < BigInt(quote.maxCost)) {
      throw new Error("Недостаточно USDC на Arc Mainnet для максимальной комиссии.");
    }
    message("Готово к подписи. Проверь сеть и комиссию в кошельке.");
    send.disabled = locked;
  } catch (error) {
    message(error.message, true);
  } finally {
    connect.disabled = locked;
  }
};

send.onclick = async () => {
  send.disabled = true;
  connect.disabled = true;
  try {
    await refresh();
    if (locked) return;
    await selectNetwork();
    const [active] = await wallet.request({ method: "eth_accounts" });
    if (active?.toLowerCase() !== account.toLowerCase()) throw new Error("Адрес изменился. Подключи выбранный кошелёк заново.");
    if (await wallet.request({ method: "eth_chainId" }) !== config.network.hexId) {
      throw new Error("Выбери Arc Mainnet в кошельке.");
    }
    const hash = await wallet.request({
      method: "eth_sendTransaction",
      params: [{
        from: account,
        data: config.data,
        value: "0x0",
        gas: quote.gas,
        maxFeePerGas: quote.maxFeePerGas,
        maxPriorityFeePerGas: quote.maxPriorityFeePerGas,
        chainId: config.network.hexId,
      }],
    });
    locked = true;
    const submitted = { hash, from: account };
    sessionStorage.setItem(savedKey, JSON.stringify(submitted));
    showProof(`tx/${hash}`);
    message("Транзакция отправлена. Ждём подтверждение Arc Mainnet.");
    await record(submitted);
  } catch (error) {
    message(error.message, true);
  } finally {
    connect.disabled = locked;
  }
};

try {
  await refresh();
  if (!locked) {
    connect.disabled = false;
    message("Подключи кошелёк, чтобы увидеть расчёт комиссии.");
  }
  setInterval(() => { void refresh().catch(() => {}); }, 3_000);
} catch (error) {
  message(error.message, true);
}
