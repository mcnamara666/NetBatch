import { mkdir, readFile, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import solc from "solc";

const sources = {
  "contracts/NetBatch.sol": {
    content: await readFile(new URL("../contracts/NetBatch.sol", import.meta.url), "utf8"),
  },
};

if (process.argv.includes("--test")) {
  sources["test/MockUSDC.sol"] = {
    content: await readFile(new URL("../test/MockUSDC.sol", import.meta.url), "utf8"),
  };
}

const settings = {
  optimizer: { enabled: true, runs: 200 },
  evmVersion: "shanghai",
  outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] } },
};

const dependencies = {};
const input = { language: "Solidity", sources, settings };
const output = JSON.parse(solc.compile(JSON.stringify(input), {
  import(path) {
    if (!path.startsWith("@openzeppelin/contracts/")) return { error: "Unsupported Solidity import" };
    const content = readFileSync(new URL(`../node_modules/${path}`, import.meta.url), "utf8");
    dependencies[path] = { content };
    return { contents: content };
  },
}));

for (const diagnostic of output.errors ?? []) {
  if (diagnostic.severity === "error") console.error(diagnostic.formattedMessage);
}
if (output.errors?.some(diagnostic => diagnostic.severity === "error")) process.exit(1);

const generated = new URL("../generated/", import.meta.url);
await mkdir(generated, { recursive: true });
for (const [file, name] of [["contracts/NetBatch.sol", "NetBatch"], ["test/MockUSDC.sol", "MockUSDC"]]) {
  const contract = output.contracts[file]?.[name];
  if (!contract) continue;
  const artifact = {
    contractName: name,
    abi: contract.abi,
    bytecode: `0x${contract.evm.bytecode.object}`,
    compiler: solc.version(),
  };
  await writeFile(new URL(`${name}.json`, generated), JSON.stringify(artifact, null, 2));
}
await writeFile(
  new URL("standard-input.json", generated),
  JSON.stringify({ ...input, sources: { ...sources, ...dependencies } }, null, 2),
);
