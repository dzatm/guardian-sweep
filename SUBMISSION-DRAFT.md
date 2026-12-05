# DoraHacks submission draft — Reactive Omni Buildathon

**Event:** Reactive Omni Buildathon (DoraHacks) — https://dorahacks.io/hackathon/reactive-omni-buildathon/detail
**Track:** Set It and Forget It
**Deadline:** 5 Dec 2026, 20:00 UTC (6 Dec 03:00 WIB)
**Prize:** 1st $2,000 / runner-up $250, paid in REACT
**DoraHacks account:** dzatm (https://dorahacks.io/builder/dzatm) — register for the event from this account.

## Project title
Guardian Sweep — your income saves itself

## One-liner
A reactive contract watches your income address on Base Sepolia and automatically moves 20% of every incoming transfer into a savings bucket. No bot, no keeper, no server.

## Description (paste-ready)
Guardian Sweep is a set-it-and-forget-it savings automation built on Reactive Network.

**The problem.** Saving a fixed share of every income is a rule everyone agrees with and nobody executes consistently. Keeper bots can do it, but they must stay alive, funded, and trusted — for a personal rule, that's backwards.

**The build.** Three contracts:
- `SweepToken` (Base Sepolia) — a minimal ERC-20 standing in for any income token.
- `GuardianReactive` (Lasna) — subscribes to `Transfer` events where the recipient is the user's income address (topic2 pinned at subscribe time). On income ≥ threshold it requests a callback via `requestCallbackV_1_0`.
- `GuardianVault` (Base Sepolia) — holds spending/savings buckets. Its `autoSave` callback is guarded by both `onlyServiceProvider` (real proxy only) and `onlyCallbackSender` (our reactive contract only), and moves `savingsBps` (default 20%) of the detected income into savings.

**Why Reactive is the engine, not an add-on.** The trigger lives on one chain's logs; the action must happen without any human or bot in the loop. Remove the reactive contract and the loop does not exist.

**Proof it runs.** Local test suite (6/6) etches a mock system contract at the real `0x8888…8888` address and runs the full loop: subscription criteria → sub-threshold income ignored → callback requested → delivered through a mock proxy → exactly 20% lands in savings → unauthenticated callbacks rejected.

**Live on testnet (deployed 5 Dec 2026).** The full cross-chain loop has fired on-chain six times: income `Transfer` on Base Sepolia → `IncomeDetected` on Lasna → `AutoSaved` callback on Base Sepolia moving exactly 20% to savings (1000 SWEEP → 200 saved ×2; 100 SWEEP → 20 saved ×4). The latest demo run (5 Dec 2026, captured in the demo video) fired three callbacks in one session; vault end state: spending 1520 SWEEP, savings 480 SWEEP — all without any bot, keeper, or human in the loop.

## Submission checklist (filled after deploy)
- [x] Public repo URL: https://github.com/dzatm/guardian-sweep
- [x] SweepToken (Base Sepolia): `0x74559C11d27b0522854D6431e1374780e147124f` — deploy tx `0x68f20636bbfce2c96acf936bb6b608727e3f58f12b546912582b9d7cc6121211`
- [x] GuardianReactive (Lasna): `0x088e8ce77eC19EA5953a35074e7D010DE0a77b06` — deploy tx `0xc066f5a2f78bc8e254cffc0e86e15b9d3fe144a41cd8919198e165d6408d38f7`, setVault tx `0x74a232803632ea3c2db9d0e698493306b91da28a35694badbbacd1e7874c896b`
- [x] GuardianVault (Base Sepolia): `0x8405C4506c8f0EB083Bde2D075eEFf8c2f161261` — deploy tx `0xf92de64a8052878a8eae0a2726b0a4e0ee90ad82d151aaffc0e2975d80ff345e`
- [x] Income tx (Base Sepolia): `0x1008431f84388edba853c2567c10beb1b92c441968bf2675e25c555cc8795bc3` (100 SWEEP transfer; initial 1000 SWEEP mint also triggered the loop)
- [x] Reactive txs (Lasna, `IncomeDetected`): `0x07902b4de0f63d45c78176f6c2a3691db0d1f9d340812b0211fc914d30fff60f`, `0x20a00fb0a87b29e8c18e0e4f5a7c85d2e64311f4a0f17881c169914273eb5319`, `0xadf0939800fb764da547901975e7f3442b7ba6c1d39b83a9c6d71fe90e4a910c`
- [x] Callback txs (Base Sepolia, `AutoSaved`): `0x4a75ed15273b391a7d90cf3da03dec1948b1e929f040780d81bc9544965431b1` (1000 → 200 saved), `0x59a877a4cf78c41da5960ec82b16a9a4a70c52497d5f03f07bd55ee2c304a91f` (100 → 20 saved), `0xdc7bc248aed621560656149b269a5baad64e8e9f3433ac36f016e3537a217a2e` (100 → 20 saved)
- [x] Demo-video run (5 Dec 2026): income tx `0xb5121698173e5d683658fac71f6cf8b97ca078239e1eaea2a1b6dc35254b86fe` (100 SWEEP); `AutoSaved` callbacks `0xe2a429eeb735aeb56ed9ee763229f98fcb8b722b65db94eaa51fad72d4dce149` (1000 → 200 saved), `0x3cdf4b0491aa02296252e6be30783bac947c1fb336878feefc314fdccb6ab208` (100 → 20 saved), `0x7527a3fdeac5da4edb41a29628922f8398ede0ea9e571165ec99c0959c8549c4` (100 → 20 saved). End state: spending 1520 SWEEP, savings 480 SWEEP. Raw terminal log: `demo-run.log`.
- [x] Demo video < 3 min: `demo-video.mp4` in repo root (71 s, 1920×1080, H.264) — upload to DoraHacks/YouTube pending.
