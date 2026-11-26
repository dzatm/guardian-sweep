// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

/// @title MockProxy — a local stand-in for the Base Sepolia callback proxy.
/// @notice GuardianVault is constructed with this contract as its service provider,
///         so tests can deliver callbacks exactly the way the real proxy does:
///         call the vault with the reactive contract's address as first argument.
contract MockProxy {
    receive() external payable {}

    function debt(address) external pure returns (uint256) {
        return 0;
    }

    /// @notice Deliver a callback payload to `target`, as the real proxy would.
    function deliver(address target, bytes calldata payload) external returns (bool ok) {
        (ok, ) = target.call(payload);
    }
}
