# Guardian Sweep

**Set it and forget it: your income saves itself.**

Guardian Sweep is a personal savings automation built on [Reactive Network](https://reactive.network) for the **Reactive Omni Buildathon** (track: *Set It and Forget It*). It watches incoming token transfers on Base Sepolia and, the moment income lands, automatically moves a fixed share of it into a savings bucket — no bot to run, no cron job, no server to babysit. The rule lives on-chain and fires by itself.

## How it works

```
 Base Sepolia (origin + destination)            Lasna (Reactive testnet)
┌──────────────────────────────────┐          ┌────────────────────────────┐
│ SweepToken                       │  log     │ GuardianReactive           │
│   Transfer(from, user, 100) ─────┼─────────▶│  react(): amount ≥ 10 ?    │
│                                  │          │  requestCallbackV_1_0      │
│ GuardianVault                    │ callback │                            │
│   autoSave(user, 100) ◀──────────┼──────────┤                            │
│   spending 1000 → 980            │          └────────────────────────────┘
│   savings    0 → 20  (20%)       │
└──────────────────────────────────┘
```

1. **You set the rule once.** Deposit tokens into `GuardianVault` (spending bucket) and pick a savings rate (default 20%) and an income threshold (default 10 SWEEP).
2. **Income lands.** Anyone sends you SWEEP on Base Sepolia. `GuardianReactive` on Lasna is subscribed to `Transfer` events where `to == you`.
3. **The sweep happens by itself.** The reactive contract requests a callback; the vault moves 20% of that income from your spending bucket to your savings bucket and emits `AutoSaved`. You did nothing. There is no step 4.

Why this needs Reactive: the trigger (a transfer on Base Sepolia) and the action (a vault update on Base Sepolia) are separated by a network that watches logs and posts callbacks autonomously. A traditional keeper bot could do this too — but you'd have to keep it alive, funded, and trusted. Here the automation is a contract: auditable, unstoppable, and it costs nothing while idle.

## Contracts

| Contract | Chain | Role |
| --- | --- | --- |
| `SweepToken` | Base Sepolia | Minimal ERC-20 for the demo (any ERC-20 works) |
| `GuardianReactive` | Lasna | Subscribes to income transfers, requests the callback |
| `GuardianVault` | Base Sepolia | Spending/savings buckets; `autoSave` is the callback target, guarded by `onlyServiceProvider` + `onlyCallbackSender` |

Built on `reactive-lib-omni` (`AbstractReactive` / `AbstractCallback`), system contract `0x8888888888888888888888888888888888888888`, Base Sepolia callback proxy `0x476F44b11F5C942c58f4c8E3d0300E5710743585`.

## Run it

```bash
npm install
npm test            # full loop against a mocked system contract + proxy
```

Deploy (needs a testnet deployer key in `.env`, Base Sepolia ETH, and lREACT — see `.env.example`; lREACT comes from sending Base Sepolia ETH to the faucet contract `0x2afaFD298b23b62760711756088F75B7409f5967`, 1 ETH → 100 lREACT):

```bash
npm run deploy:base-sepolia   # 1. SweepToken
npm run deploy:lasna          # 2. GuardianReactive (subscribes on deploy)
npx hardhat run scripts/deploy-vault.js --network baseSepolia  # 3. GuardianVault
npx hardhat run scripts/set-vault.js --network lasna           # 4. wire vault into reactive
npm run demo                  # 5. deposit → income transfer → watch AutoSaved
```

Deployment order matters: the vault bakes in the reactive contract's address immutably, so the reactive contract goes first and learns the vault address through `setVault`.

## Tests

`test/guardian.test.js` etches a mock system contract at the real `0x8888…8888` address and runs the whole loop locally: subscription criteria, sub-threshold income ignored, callback requested with the right config, callback delivered through a mock proxy moving exactly 20% to savings, unauthenticated callbacks rejected, withdrawals from both buckets. 6/6 passing.

## License

MIT
