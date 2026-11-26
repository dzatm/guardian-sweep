// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { IPayable } from "../lib/reactive-lib-omni/src/interfaces/IPayable.sol";
import { AbstractCallback } from "../lib/reactive-lib-omni/src/base/AbstractCallback.sol";
import { SweepToken } from "./SweepToken.sol";

/// @title GuardianVault — the destination-side half of Guardian Sweep (Base Sepolia).
/// @notice Users keep a spending bucket and a savings bucket of SweepToken here.
///         When the GuardianReactive contract on Lasna sees an incoming transfer to the
///         user's income address, it calls back into `autoSave`, which moves a fixed
///         share of that income from the spending bucket into the savings bucket.
///         The user never runs a bot: the rule lives on-chain and fires by itself.
contract GuardianVault is AbstractCallback {
    SweepToken public immutable token;

    /// @notice Share of every detected income that gets saved, in basis points (2000 = 20%).
    uint256 public immutable savingsBps;

    mapping(address => uint256) public spendingOf;
    mapping(address => uint256) public savingsOf;

    event Deposited(address indexed user, uint256 amount);
    event AutoSaved(address indexed user, uint256 income, uint256 saved);
    event Withdrawn(address indexed user, uint256 fromSpending, uint256 fromSavings);

    constructor(
        IPayable callbackProxy_,
        address callbackSender_,
        SweepToken token_,
        uint256 savingsBps_
    ) payable AbstractCallback(callbackProxy_, callbackSender_) {
        require(savingsBps_ <= 10_000, "bps");
        token = token_;
        savingsBps = savingsBps_;
    }

    /// @notice Put tokens into your spending bucket. Requires a prior ERC-20 approval.
    function deposit(uint256 amount) external {
        require(token.transferFrom(msg.sender, address(this), amount), "transfer");
        spendingOf[msg.sender] += amount;
        emit Deposited(msg.sender, amount);
    }

    /// @notice The callback entry point. Only the Reactive callback proxy may call it,
    ///         and only on behalf of the authorized GuardianReactive contract.
    /// @param reactive_ Injected by the proxy: the reactive contract that asked for this call.
    /// @param user_     Whose income was detected.
    /// @param income_   The size of the incoming transfer that triggered the reaction.
    function autoSave(address reactive_, address user_, uint256 income_)
        external
        onlyServiceProvider
        onlyCallbackSender(reactive_)
    {
        uint256 want = (income_ * savingsBps) / 10_000;
        uint256 available = spendingOf[user_];
        uint256 saved = want > available ? available : want;
        if (saved > 0) {
            spendingOf[user_] = available - saved;
            savingsOf[user_] += saved;
        }
        emit AutoSaved(user_, income_, saved);
    }

    /// @notice Take tokens back out of either bucket.
    function withdraw(uint256 fromSpending, uint256 fromSavings) external {
        require(spendingOf[msg.sender] >= fromSpending, "spending");
        require(savingsOf[msg.sender] >= fromSavings, "savings");
        spendingOf[msg.sender] -= fromSpending;
        savingsOf[msg.sender] -= fromSavings;
        uint256 total = fromSpending + fromSavings;
        if (total > 0) require(token.transfer(msg.sender, total), "transfer");
        emit Withdrawn(msg.sender, fromSpending, fromSavings);
    }

    /// @notice Settles outstanding callback debt from this contract's own balance.
    function coverDebt() external {
        _coverDebt();
    }
}
