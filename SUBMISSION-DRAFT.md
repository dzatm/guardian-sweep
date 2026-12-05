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

**Proof it runs.** Local test suite (6/6) etches a mock system contract at the real `0x8888…8888` address and runs the full loop: subscription criteria → sub-threshold income ignored → callback requested → delivered through a mock proxy → exactly 20% lands in savings → unauthenticated callbacks rejected. On-chain loop hashes to be attached after testnet deployment.

## Submission checklist (fill after deploy)
- [ ] Public repo URL: https://github.com/dzatm/guardian-sweep *(to create via browser upload — see REPORT.md)*
- [ ] SweepToken (Base Sepolia): `0x…`
- [ ] GuardianReactive (Lasna): `0x…`
- [ ] GuardianVault (Base Sepolia): `0x…`
- [ ] Income tx (Base Sepolia): `0x…`
- [ ] Reactive tx (Lasna): `0x…`
- [ ] Callback tx (Base Sepolia): `0x…`
- [ ] Demo video < 3 min: *(record `npm run demo` output + explorer views)*
