# NetBatch

NetBatch lets a platform settle its members' accepted USDC invoices together on Arc. Each member sees the original invoices and their net position. Once all members sign, the contract transfers the net amounts between wallets and records the settlement in the same transaction.

The first use case is a marketplace where the same participants buy and sell services. A marketplace can keep its own billing records and export a proposed batch to participating wallets.

## Arc Testnet deployment

- [Verified NetBatch contract](https://explorer.testnet.arc.io/address/0xFc1e2c79E6018450C0FcDFad5317aAD4495f1d7a?tab=contract)
- [Deployment transaction](https://explorer.testnet.arc.io/tx/0x2127ea12d8c3aba7f8d39dcf00c89d6650f5e5c6ea059dd2b87241c8426bcea5)
- [Confirmed settlement](https://explorer.testnet.arc.io/tx/0x78e841f3bb2a6f562675638af921487654dc61d7412b6e158da62405c67d9ccc)

The settlement uses three synthetic invoices for 1.00, 0.80 and 0.70 test USDC. The first wallet sends 0.20 and 0.10 USDC directly to the other two. The transaction closes 2.50 USDC of invoices with 0.30 USDC in transfers. This is a technical demo with test wallets.
