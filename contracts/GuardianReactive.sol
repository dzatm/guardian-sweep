// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { ISystemContract } from "../lib/reactive-lib-omni/src/interfaces/ISystemContract.sol";
import { IReactive } from "../lib/reactive-lib-omni/src/interfaces/IReactive.sol";
import { AbstractReactive } from "../lib/reactive-lib-omni/src/base/AbstractReactive.sol";

/// @title GuardianReactive — the Reactive-side half of Guardian Sweep (Lasna testnet).
/// @notice Subscribes to ERC-20 `Transfer` events on Base Sepolia where the recipient is
///         the user's income address. Every income at or above the threshold triggers a
///         callback into GuardianVault.autoSave on Base Sepolia, which moves a fixed
///         share of the income into the user's savings bucket. Set it, forget it:
///         no keeper, no cron, no server.
contract GuardianReactive is AbstractReactive {
    /// @notice keccak256("Transfer(address,address,uint256)")
    uint256 internal constant TRANSFER_TOPIC_0 =
        0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef;

    uint64 internal constant CALLBACK_GAS_LIMIT = 1_000_000;

    address public immutable owner;
    uint256 public immutable originChainId;
    address public immutable token;
    address public immutable user;
    uint256 public immutable threshold;

    /// @notice GuardianVault on the origin/destination chain. Set after deployment,
    ///         because the vault needs this contract's address first (see docs:
    ///         "Deployment Order").
    address public vault;

    event IncomeDetected(address indexed user, uint256 amount);
    event VaultSet(address indexed vault);

    constructor(
        uint256 originChainId_,
        address token_,
        address user_,
        uint256 threshold_
    ) payable {
        owner = msg.sender;
        originChainId = originChainId_;
        token = token_;
        user = user_;
        threshold = threshold_;

        // Watch every Transfer of `token` on the origin chain where `to == user`.
        // topic1 (from) stays open; topic2 (to) is pinned to the user.
        SYSTEM.subscribe(
            originChainId_,
            token_,
            TRANSFER_TOPIC_0,
            REACTIVE_IGNORE,
            uint256(uint160(user_)),
            REACTIVE_IGNORE
        );
    }

    /// @notice Point this contract at the deployed GuardianVault. Owner-only, set once
    ///         the vault exists (it is deployed second, with this address baked in).
    function setVault(address vault_) external {
        require(msg.sender == owner, "owner");
        vault = vault_;
        emit VaultSet(vault_);
    }

    /// @inheritdoc IReactive
    function react(LogRecord memory log_) external onlySystem {
        // Defensive routing: only our token's Transfer logs with the standard
        // 3-topic shape (from, to, value) are income. Anything else falls through.
        if (log_.topic0 != TRANSFER_TOPIC_0 || log_.opCode != 3) return;
        if (log_.contractAddress != token) return;
        if (address(uint160(log_.topic2)) != user) return;

        uint256 amount = abi.decode(log_.data, (uint256));
        if (amount < threshold) return;

        emit IncomeDetected(user, amount);

        // The proxy overwrites the first argument with this contract's address;
        // address(0) is a placeholder that never survives delivery.
        bytes memory payload = abi.encodeWithSignature(
            "autoSave(address,address,uint256)",
            address(0),
            user,
            amount
        );

        SYSTEM.requestCallbackV_1_0(
            ISystemContract.CallbackConfiguration_V_1_0({
                chainId: originChainId,
                recipient: vault,
                gasLimit: CALLBACK_GAS_LIMIT,
                payload: payload
            })
        );
    }
}
