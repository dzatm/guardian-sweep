// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { ISystemContract } from "../../lib/reactive-lib-omni/src/interfaces/ISystemContract.sol";

/// @title MockSystem — a local stand-in for the Reactive system contract (0x8888...8888).
/// @notice Tests etch this contract's code at the real system address with
///         `hardhat_setCode`, so GuardianReactive's hardcoded SYSTEM calls land here.
///         It records subscriptions and callback requests instead of delivering them.
contract MockSystem is ISystemContract {
    struct Subscription {
        address subscriber;
        uint256 chainId;
        address contractAddr;
        uint256 topic0;
        uint256 topic1;
        uint256 topic2;
        uint256 topic3;
    }

    Subscription[] public subscriptions;
    CallbackConfiguration_V_1_0[] public callbackRequests;

    receive() external payable {}

    function debt(address) external pure returns (uint256) {
        return 0;
    }

    function subscribe(
        uint256 chainId_,
        address contract_,
        uint256 topic0_,
        uint256 topic1_,
        uint256 topic2_,
        uint256 topic3_
    ) external {
        subscriptions.push(
            Subscription(msg.sender, chainId_, contract_, topic0_, topic1_, topic2_, topic3_)
        );
    }

    function unsubscribe(uint256, address, uint256, uint256, uint256, uint256) external {}

    function requestCallback(CallbackVersion, bytes memory) external {}

    function requestCallbackV_1_0(CallbackConfiguration_V_1_0 memory config_) external {
        callbackRequests.push(config_);
    }

    function subscriptionCount() external view returns (uint256) {
        return subscriptions.length;
    }

    function callbackRequestCount() external view returns (uint256) {
        return callbackRequests.length;
    }

    function lastCallback() external view returns (CallbackConfiguration_V_1_0 memory) {
        return callbackRequests[callbackRequests.length - 1];
    }
}
