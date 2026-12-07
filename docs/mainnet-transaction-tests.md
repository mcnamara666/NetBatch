# NetBatch transaction tests on Arc Mainnet

The three test wallets received [0.30 USDC in funding](https://explorer.arc.io/tx/0x4b143e2d1e50f64254427b0ac017cccdcbceed44cee71a17e4f9d447f33a5be3). Across all runs they paid exactly 0.30 USDC in network fees. At [block 35138884](https://explorer.arc.io/block/35138884) each wallet held 0 USDC.

The table includes all 44 outgoing transactions from the test wallets after funding. 31 settlements closed 311 synthetic invoices. Each row links to the Arc receipt. The net column counts USDC moved by the settlement contract.

| Receipt | Operation | Invoices | Net USDC | Fee in USDC |
| --- | --- | ---: | ---: | ---: |
| [0xd61be20c…e226](https://explorer.arc.io/tx/0xd61be20cecba3b2d838b5af290441364a9cd7693204a580c3ad992ba326ce226) | USDC allowance | — | — | 0.00138565 |
| [0x65882476…d308](https://explorer.arc.io/tx/0x658824768dca4a1825a02662182de2e799201c224983110f44debe74e414d308) | Invoice settlement | 3 | 0.003 | 0.00615935 |
| [0xd1411272…82b4](https://explorer.arc.io/tx/0xd1411272b9b131e9bdaaadfe4531158beae7c579dc6fc012f0872bae459582b4) | Invoice settlement | 3 | 0 | 0.003671225 |
| [0x8c3c0995…2841](https://explorer.arc.io/tx/0x8c3c09959aaed4ffc118cd618895b40a7ec80171aa331d8b41f53546c90e2841) | USDC allowance | — | — | 0.00138595 |
| [0x04cbd61a…0a34](https://explorer.arc.io/tx/0x04cbd61af2ad80ff110bb73c05019c9b441fb489ec628fcea742012e882b0a34) | Invoice settlement | 3 | 0.18 | 0.00490935 |
| [0x736c89b7…a6c3](https://explorer.arc.io/tx/0x736c89b76827a2f57eb114d9127b4a937cd986445e1bcf0dbfb33ac84b15a6c3) | USDC allowance | — | — | 0.00138595 |
| [0x49666840…642a](https://explorer.arc.io/tx/0x49666840b4a1dd5df637d2fc8b55c3e4a7213013952b01d96e124d842eac642a) | USDC allowance | — | — | 0.00138565 |
| [0x24321e2b…87dd](https://explorer.arc.io/tx/0x24321e2bd717384095dfaeab6efabf16d1d0377a720f5b1be6cd8bfa980887dd) | Invoice settlement | 3 | 0.157716 | 0.004904775 |
| [0x49f922da…e6b7](https://explorer.arc.io/tx/0x49f922da9e141b43dfc418ceef1282639cd235fa8d252f7173296ab0658fe6b7) | USDC allowance | — | — | 0.00138565 |
| [0xd2c9037e…165c](https://explorer.arc.io/tx/0xd2c9037ef9e55c25611b5fcb910c11d7b07f2f2d580767cb041a07aa5df5165c) | Invoice settlement | 4 | 0.04 | 0.005670475 |
| [0xebc22cf7…828a](https://explorer.arc.io/tx/0xebc22cf73218a6ca1bb8c2e4bd9d2e46c8d98c97f121e9004ee54750acbe828a) | USDC allowance | — | — | 0.00138565 |
| [0xced7f3b5…3e77](https://explorer.arc.io/tx/0xced7f3b50101df1d866af6ccc95d30663ff6c57423b46cc2b3b4c791559a3e77) | USDC allowance | — | — | 0.00138565 |
| [0xf51933ca…8793](https://explorer.arc.io/tx/0xf51933ca27ef01e7691b37dc57f0e25e6ebea5dbd3e7df72ca2b5bd7eceb8793) | Invoice settlement | 2 | 0.037228 | 0.00413805 |
| [0xc0bf13e8…a131](https://explorer.arc.io/tx/0xc0bf13e8b9e2751af471a8606777caabffa428c0d617923e7d756e96b6cca131) | Wallet transfer (0.0015 USDC) | — | — | 0.00052525 |
| [0xe23c521a…009c](https://explorer.arc.io/tx/0xe23c521af0bee185b1ad31850919c986cc3ec67ed328f26a5e8ce727d4f3009c) | Wallet transfer (0.0015 USDC) | — | — | 0.000525 |
| [0x41c4ba8f…1440](https://explorer.arc.io/tx/0x41c4ba8ffbab279af36fee026156747c85c18edc186ed9db00b7c77fa5b01440) | Wallet transfer (0.000975875 USDC) | — | — | 0.000525 |
| [0xa32682b8…e9ea](https://explorer.arc.io/tx/0xa32682b8fd85f6ed2aa4c9d7b5f4637c3e9d89c26eeb28d3c38b889aa7f3e9ea) | Wallet transfer (0.0009757 USDC) | — | — | 0.000525 |
| [0x83b64f29…7888](https://explorer.arc.io/tx/0x83b64f29fc3a4213f45309c5ef3179a6307bf547a1308f2fcf0761ddeb3d7888) | Invoice settlement | 24 | 0 | 0.019524975 |
| [0xaa59505d…a224](https://explorer.arc.io/tx/0xaa59505db313a505d14e3843360a41c86f57f190b30e016341a8a64fd0afa224) | Invoice settlement | 2 | 0 | 0.002720775 |
| [0x778e4ab5…d5d0](https://explorer.arc.io/tx/0x778e4ab57411414df043c3ccb32e92c4142ca6cfa6356e685110ec3cfe84d5d0) | Invoice settlement | 23 | 0 | 0.0191055 |
| [0xa2d39060…53d1](https://explorer.arc.io/tx/0xa2d39060ffee133b983c46cd9f7510977f206ebc5669a4cf41a00825827453d1) | Invoice settlement | 3 | 0 | 0.003670625 |
| [0x74f2b60b…a329](https://explorer.arc.io/tx/0x74f2b60baba75f888e3c295fa02d0bac30c52b8273713759ca992252e385a329) | Invoice settlement | 22 | 0 | 0.018332625 |
| [0xe139db5f…7727](https://explorer.arc.io/tx/0xe139db5f47c93375bd260c450bbca7770ad494d491ffa1e9002624b053e77727) | Invoice settlement | 4 | 0 | 0.004191375 |
| [0x52c1c5c7…1a53](https://explorer.arc.io/tx/0x52c1c5c700d804749f3646a6dd2854220a046ccf5d743970b46ea656e1381a53) | Invoice settlement | 21 | 0 | 0.01757155 |
| [0x720d1d71…2aba](https://explorer.arc.io/tx/0x720d1d716945aeb065968c713e3212d483c15eba438e56e865e836a41aac2aba) | Invoice settlement | 5 | 0 | 0.0052026 |
| [0x813bd514…8091](https://explorer.arc.io/tx/0x813bd514b4aaedf32fcef909e0cd123ce8c7c6b6b0f8ad10c3001df045e18091) | Invoice settlement | 20 | 0 | 0.016520175 |
| [0x9ed1b81d…19cf](https://explorer.arc.io/tx/0x9ed1b81df2a3c91086a6e0f6548cffeecf50945d790283a398de8486086219cf) | Invoice settlement | 6 | 0 | 0.00598615 |
| [0x66194d37…7ed8](https://explorer.arc.io/tx/0x66194d37e866d6eba15c6b67687079bf26a56ea552952add7582b8f15d007ed8) | Invoice settlement | 19 | 0 | 0.01601345 |
| [0xc7c22b8d…6233](https://explorer.arc.io/tx/0xc7c22b8d3a6575a9526afbe8bbf06dc6a450d38ba9aeb2a3a5829207ad3f6233) | Invoice settlement | 7 | 0 | 0.006747 |
| [0x3a8a3483…fae5](https://explorer.arc.io/tx/0x3a8a34833df5d5a36975a11bd738474af2e838349ff8efc6554b17fdc98dfae5) | Invoice settlement | 18 | 0 | 0.015253925 |
| [0x10bdf5c4…d142](https://explorer.arc.io/tx/0x10bdf5c4caa49d99acb9ca99980ca9ec42975c28479bbb7d6aa1c5e7b3dbd142) | Invoice settlement | 8 | 0 | 0.007319675 |
| [0x6e6529f9…4ce7](https://explorer.arc.io/tx/0x6e6529f9b0db057bd01de984641e9fea3527749b1383e0387a8e57840da24ce7) | Invoice settlement | 17 | 0 | 0.0144684 |
| [0xfd00fbbf…b748](https://explorer.arc.io/tx/0xfd00fbbf39133f5388def544e9ec46f1ecefb88bf2a3898227e9d145b739b748) | Invoice settlement | 9 | 0 | 0.008302675 |
| [0xa113af7f…0ba1](https://explorer.arc.io/tx/0xa113af7fb55dacd8fe78e0a9e38e72f323b1340e9e3c554f8861528175260ba1) | Invoice settlement | 16 | 0 | 0.013388825 |
| [0x2f50708c…3e2f](https://explorer.arc.io/tx/0x2f50708ceae70d991c51b678f47d47e85d7f46b726fc383f6c3703341cba3e2f) | Invoice settlement | 10 | 0 | 0.009062975 |
| [0x267dca15…6cf4](https://explorer.arc.io/tx/0x267dca157a9da012b81ffb324e322baab30901f337c73edeaf8e423661b16cf4) | Invoice settlement | 15 | 0 | 0.0129352 |
| [0xba4207ec…4a48](https://explorer.arc.io/tx/0xba4207ece67f8b01ecf98b380ad103cd54e15acbd4af7741c1219933cf004a48) | Invoice settlement | 11 | 0 | 0.0098345 |
| [0x74ea031f…07b9](https://explorer.arc.io/tx/0x74ea031f8dc9b04544a7e2710d6d18cad1fb929bc8e60abc0b336c60cf1007b9) | Invoice settlement | 14 | 0 | 0.012152125 |
| [0xe897dfcc…169b](https://explorer.arc.io/tx/0xe897dfccd06e5bc1e56e94aa79764c8071f0a9492605419f19e6b159a2db169b) | Invoice settlement | 12 | 0 | 0.010322875 |
| [0x53494c17…6eca](https://explorer.arc.io/tx/0x53494c177a9f7861eb4fabd4a843875dcacf37399af8a04c7b62b3e82b9f6eca) | Invoice settlement | 2 | 0 | 0.002721075 |
| [0x1e7bd85d…5931](https://explorer.arc.io/tx/0x1e7bd85db268ab527140a358bfbeb550d792fb9de815b64c76dc3bc5819a5931) | Invoice settlement | 3 | 0 | 0.003669725 |
| [0xc3ac2a69…b350](https://explorer.arc.io/tx/0xc3ac2a69862553ccb49c67342f3776dccedc2a7d6127d98d54b8c00e7162b350) | Invoice settlement | 2 | 0 | 0.002721075 |
| [0xe61d9214…1f3f](https://explorer.arc.io/tx/0xe61d92148d6122ab9d779762b3691f3da297f14e29448e013e6673ebce701f3f) | Contract call `MAX_INVOICES` | — | — | 0.00050327471916504 |
| [0x6c23bf72…2fca](https://explorer.arc.io/tx/0x6c23bf7276be731dc49b1edef364ce2801006a1fa05d294fec35e69793e92fca) | Contract call `usdc` | — | — | 0.00050325028083496 |

## Closing balances

Balances and allowances were checked against chain ID 5042 after the final receipt. USDC pays for gas on Arc.

| Test wallet | Native USDC | Allowance to NetBatch |
| --- | ---: | ---: |
| [0x348534990b7e412bBd833e98403213cb7b02A687](https://explorer.arc.io/address/0x348534990b7e412bBd833e98403213cb7b02A687) | 0 | 0 |
| [0x930d723bBD2B9dB638408AB3B66E91bAC4e5c9f7](https://explorer.arc.io/address/0x930d723bBD2B9dB638408AB3B66E91bAC4e5c9f7) | 0 | 0 |
| [0x13b12e4d1a2A839D7E6Ae4eC3b069D5E952BF415](https://explorer.arc.io/address/0x13b12e4d1a2A839D7E6Ae4eC3b069D5E952BF415) | 0 | 0 |
