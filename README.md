# NetBatch

NetBatch lets a platform settle its members' accepted USDC invoices together on Arc. Each member sees the original invoices and their net position. Once all members sign, the contract transfers the net amounts between wallets and records the settlement in the same transaction.

[Open NetBatch on Vercel](https://netbatch-arc.vercel.app/)

The first use case is a marketplace where the same participants buy and sell services. A marketplace can keep its own billing records and export a proposed batch to participating wallets.

## Arc Mainnet deployment

- [Verified NetBatch contract](https://explorer.arc.io/address/0x9aFb21905f694eb4133B96c3e5714C3f5085b165?tab=contract)
- [Wallet-signed deployment transaction](https://explorer.arc.io/tx/0x5f27dced6b98a7282ec1aca5f35ba0625055975610d43a5b42ebd2508546d010)

### Mainnet smoke test

| Transaction | Confirmed result |
| --- | --- |
| [USDC approval](https://explorer.arc.io/tx/0xd61be20cecba3b2d838b5af290441364a9cd7693204a580c3ad992ba326ce226) | The payer approved exactly 0.003 USDC. |
| [Positive net settlement](https://explorer.arc.io/tx/0x658824768dca4a1825a02662182de2e799201c224983110f44debe74e414d308) | Three invoices totaling 0.025 USDC closed with transfers of 0.002 and 0.001 USDC. |
| [Balanced settlement](https://explorer.arc.io/tx/0xd1411272b9b131e9bdaaadfe4531158beae7c579dc6fc012f0872bae459582b4) | Three invoices totaling 0.012 USDC closed with zero token transfers. |

These are technical smoke tests with funded test wallets and synthetic invoices. The three transactions used 0.011216225 USDC in network fees. An RPC simulation confirmed that replaying either settled batch returns `InvoiceAlreadySettled`.

## Arc Testnet deployment

- [Verified NetBatch contract](https://explorer.testnet.arc.io/address/0xFc1e2c79E6018450C0FcDFad5317aAD4495f1d7a?tab=contract)
- [Deployment transaction](https://explorer.testnet.arc.io/tx/0x2127ea12d8c3aba7f8d39dcf00c89d6650f5e5c6ea059dd2b87241c8426bcea5)
- [Confirmed settlement](https://explorer.testnet.arc.io/tx/0x78e841f3bb2a6f562675638af921487654dc61d7412b6e158da62405c67d9ccc)
- [Settlement submitted through the browser UI](https://explorer.testnet.arc.io/tx/0xf9da88457c5fd6d14ca927c45b40285a14b15d2f3ee1e9ec52fa94c32d397f92)

The settlement uses three synthetic invoices for 1.00, 0.80 and 0.70 test USDC. The first wallet sends 0.20 and 0.10 USDC directly to the other two. The transaction closes 2.50 USDC of invoices with 0.30 USDC in transfers. This is a technical demo with test wallets.

## Run the application

```sh
npm ci
npm run dev
```

1. Enter one or more invoice references with the payer's address, the recipient's address and the USDC amount. Use a unique opaque invoice reference per payer. Prepare the batch with an expiry.
2. Export the JSON file. Each participant imports it, reviews the invoice list and signs with an EVM wallet. The interface verifies and merges signatures from identical batches.
3. Each net payer approves their exact net amount on the selected Arc network. Once the signatures and allowances are present, submit the batch and open the Arc transaction receipt.

The app opens on Arc Mainnet. Use the network link to switch to Arc Testnet. Each network has its own draft in browser storage, including collected signatures and any submitted receipt. Load the example to preview the calculation and return to your saved draft from the same button. Prepared invoices stay locked until you choose to edit them and collect new signatures.

All signing happens in participant wallets. The contract binds signatures to the ordered invoices, their amounts, the expiry, the chain and the deployment address through EIP-712. It supports EOA and ERC-1271 signatures. The browser workflow supports EOA signatures.

The contract accepts up to 24 invoices per batch. It recalculates net positions, verifies every participant and consumes each payer-scoped invoice ID once. USDC moves directly from net payers to net recipients. A transfer failure reverts the entire batch, including previously completed transfers in the same transaction.

The invoice list, wallets and amounts are public in the settlement transaction. Keep names, line items and source invoices in the platform's billing system. The prototype uses JSON exchange for coordination and assumes the platform supplies eligible, previously accepted invoices.

## Development

```sh
npm test
npm run build
npm run demo:wallet
npm run deploy:testnet
npm run demo:testnet
```

Fund the public address printed by `demo:wallet` with [Circle's Testnet Faucet](https://faucet.circle.com/) before running the deployment or demo. The generated test wallet is stored in the ignored `.arc-test-wallet.json`. To use another test wallet, supply `NETBATCH_TESTNET_PRIVATE_KEY` through the process environment. The provided deployment script targets Arc Testnet.

Solidity code is in `contracts/NetBatch.sol`. Tests exercise the normal settlement, signature and expiry checks, replay protection, atomic rollback after a partial transfer, and a balanced cycle with zero transfers. The compiler emits the Standard JSON input used for explorer verification.

Arc uses USDC for gas, with 18 decimals in its native interface and 6 decimals in its ERC-20 interface. NetBatch uses the ERC-20 interface to transfer settlement amounts. [Arc EVM differences](https://docs.arc.io/arc/references/evm-differences.md) · [Arc connection guide](https://docs.arc.io/arc/references/connect-to-arc.md)

## Deploy from a browser wallet

Run `npm run deploy:mainnet` and open the local address the command prints. The page reads the wallet's Arc Mainnet balance, shows an upper bound for the network fee, and prepares one contract creation transaction. The wallet supplies the signature.

The local server checks the transaction input, chain, deployer and receipt before writing `src/deployment.mainnet.json`. Use the compiler's `generated/standard-input.json` for source verification, then build the public app with `npm run build` for static hosting.
