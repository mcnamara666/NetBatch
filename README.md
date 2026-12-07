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

### Mainnet test with a 0.30 USDC budget

The same three test wallets started the next run with 0.288783775 USDC after the first run's fees. They settled six more synthetic invoices and reused the proceeds in the second batch. The table shows amounts in USDC.

| Settlement | Invoice total | Transferred | Distribution |
| --- | ---: | ---: | --- |
| [Three-party cycle](https://explorer.arc.io/tx/0x04cbd61af2ad80ff110bb73c05019c9b441fb489ec628fcea742012e882b0a34) | 0.300000 | 0.180000 | One payer sent 0.120000 and 0.060000 to the other two wallets. |
| [Two payers, one recipient](https://explorer.arc.io/tx/0x24321e2bd717384095dfaeab6efabf16d1d0377a720f5b1be6cd8bfa980887dd) | 0.169716 | 0.157716 | Two payers sent 0.098102 and 0.059614. The recipient submitted the batch and paid its gas. |

The two settlements transferred 0.337716 USDC in total. Both settlements and all three approvals succeeded and cost 0.013971675 USDC in network fees. Each payer approved its exact debit, and all allowances returned to zero. [First approval](https://explorer.arc.io/tx/0x8c3c09959aaed4ffc118cd618895b40a7ec80171aa331d8b41f53546c90e2841) · [Second approval](https://explorer.arc.io/tx/0x736c89b76827a2f57eb114d9127b4a937cd986445e1bcf0dbfb33ac84b15a6c3) · [Third approval](https://explorer.arc.io/tx/0x49666840b4a1dd5df637d2fc8b55c3e4a7213013952b01d96e124d842eac642a)

Across both runs, fees accounted for 0.025187900 of the original 0.30 USDC. The receiving wallet held 0.274811225 and the other two wallets held a combined 0.000000875, below one ERC-20 transfer unit in either wallet. Read-only calls confirmed that the contract rejected replayed invoices, an altered amount, an expired batch and missing signatures. [Receiving wallet](https://explorer.arc.io/address/0x930d723bBD2B9dB638408AB3B66E91bAC4e5c9f7) · [Exact source and bytecode match on Sourcify](https://sourcify.dev/server/v2/contract/5042/0x9aFb21905f694eb4133B96c3e5714C3f5085b165)

### Final budget reconciliation

The final run used the remaining 0.2748121 USDC for 36 mainnet transactions, including 27 settlements. It tested batches of up to 24 invoices. Across all runs, 44 transactions used the full 0.30 USDC in gas. All three native balances and their USDC allowances to NetBatch closed at zero. [All test receipts and balances](docs/mainnet-transaction-tests.md) · [Final transaction](https://explorer.arc.io/tx/0x6c23bf7276be731dc49b1edef364ce2801006a1fa05d294fec35e69793e92fca)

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
