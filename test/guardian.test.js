const { expect } = require("chai");
const { ethers } = require("hardhat");

const SYSTEM_ADDR = "0x8888888888888888888888888888888888888888";
const BASE_SEPOLIA = 84532n;
const TRANSFER_TOPIC = ethers.id("Transfer(address,address,uint256)");
const REACTIVE_IGNORE =
  0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313adn;

function transferLog(tokenAddr, from, to, value) {
  return {
    chainId: BASE_SEPOLIA,
    contractAddress: tokenAddr,
    topic0: BigInt(TRANSFER_TOPIC),
    topic1: BigInt(from),
    topic2: BigInt(to),
    topic3: 0n,
    data: ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [value]),
    blockNumber: 1n,
    opCode: 3n,
    blockHash: 0n,
    txHash: 0n,
    logIndex: 0n,
  };
}

describe("Guardian Sweep — full reactive loop (local)", function () {
  let owner, user, payer;
  let token, vault, reactive, mockSystem, mockProxy;

  const THRESHOLD = ethers.parseEther("10");
  const SAVINGS_BPS = 2000n; // 20%

  before(async function () {
    [owner, user, payer] = await ethers.getSigners();

    // Etch the mock system contract at the real SYSTEM address so the
    // reactive contract's hardcoded calls land on it.
    const MockSystem = await ethers.getContractFactory("MockSystem");
    const mockImpl = await MockSystem.deploy();
    const code = await ethers.provider.getCode(await mockImpl.getAddress());
    await ethers.provider.send("hardhat_setCode", [SYSTEM_ADDR, code]);
    mockSystem = MockSystem.attach(SYSTEM_ADDR);

    const SweepToken = await ethers.getContractFactory("SweepToken");
    token = await SweepToken.deploy();

    const MockProxy = await ethers.getContractFactory("MockProxy");
    mockProxy = await MockProxy.deploy();

    // Deployment order per Reactive docs: reactive first, then the callback
    // contract (which bakes in the reactive address), then set the recipient.
    const GuardianReactive = await ethers.getContractFactory("GuardianReactive");
    reactive = await GuardianReactive.deploy(
      BASE_SEPOLIA,
      await token.getAddress(),
      user.address,
      THRESHOLD,
      { value: ethers.parseEther("1") }
    );

    const GuardianVault = await ethers.getContractFactory("GuardianVault");
    vault = await GuardianVault.deploy(
      await mockProxy.getAddress(),
      await reactive.getAddress(),
      await token.getAddress(),
      SAVINGS_BPS,
      { value: ethers.parseEther("1") }
    );

    await reactive.setVault(await vault.getAddress());

    // Fund the user's spending bucket with 1,000 SWEEP.
    await token.mint(user.address, ethers.parseEther("1000"));
    await token.connect(user).approve(await vault.getAddress(), ethers.parseEther("1000"));
    await vault.connect(user).deposit(ethers.parseEther("1000"));
  });

  it("subscribes to Transfer events to the user on Base Sepolia", async function () {
    expect(await mockSystem.subscriptionCount()).to.equal(1n);
    const sub = await mockSystem.subscriptions(0);
    expect(sub.subscriber).to.equal(await reactive.getAddress());
    expect(sub.chainId).to.equal(BASE_SEPOLIA);
    expect(sub.contractAddr).to.equal(await token.getAddress());
    expect(sub.topic0).to.equal(BigInt(TRANSFER_TOPIC));
    expect(sub.topic1).to.equal(REACTIVE_IGNORE);
    expect(sub.topic2).to.equal(BigInt(user.address));
  });

  it("ignores income below the threshold", async function () {
    const sys = await impersonateSystem();
    await reactive
      .connect(sys)
      .react(transferLog(await token.getAddress(), payer.address, user.address, ethers.parseEther("5")));
    expect(await mockSystem.callbackRequestCount()).to.equal(0n);
  });

  it("requests a callback on income at/above the threshold", async function () {
    const sys = await impersonateSystem();
    const income = ethers.parseEther("100");
    await expect(
      reactive
        .connect(sys)
        .react(transferLog(await token.getAddress(), payer.address, user.address, income))
    )
      .to.emit(reactive, "IncomeDetected")
      .withArgs(user.address, income);

    expect(await mockSystem.callbackRequestCount()).to.equal(1n);
    const req = await mockSystem.lastCallback();
    expect(req.chainId).to.equal(BASE_SEPOLIA);
    expect(req.recipient).to.equal(await vault.getAddress());
    expect(req.gasLimit).to.equal(1_000_000n);
  });

  it("delivers the callback and auto-saves 20% of the income", async function () {
    const req = await mockSystem.lastCallback();
    // The real proxy overwrites the first argument with the reactive
    // contract's address; reproduce that here.
    const payload = await vault.autoSave.populateTransaction(
      await reactive.getAddress(),
      user.address,
      ethers.parseEther("100")
    );
    await mockProxy.deliver(await vault.getAddress(), payload.data);

    expect(await vault.spendingOf(user.address)).to.equal(ethers.parseEther("980"));
    expect(await vault.savingsOf(user.address)).to.equal(ethers.parseEther("20"));
  });

  it("rejects callbacks that do not come through the proxy", async function () {
    await expect(
      vault.autoSave(await reactive.getAddress(), user.address, ethers.parseEther("100"))
    ).to.be.revertedWithCustomError(vault, "NotAuthorized");
  });

  it("lets the user withdraw from both buckets", async function () {
    const before = await token.balanceOf(user.address);
    await vault.connect(user).withdraw(ethers.parseEther("80"), ethers.parseEther("20"));
    expect(await token.balanceOf(user.address)).to.equal(before + ethers.parseEther("100"));
    expect(await vault.spendingOf(user.address)).to.equal(ethers.parseEther("900"));
    expect(await vault.savingsOf(user.address)).to.equal(0n);
  });

  async function impersonateSystem() {
    await ethers.provider.send("hardhat_impersonateAccount", [SYSTEM_ADDR]);
    await ethers.provider.send("hardhat_setBalance", [
      SYSTEM_ADDR,
      "0x" + ethers.parseEther("10").toString(16),
    ]);
    return ethers.getSigner(SYSTEM_ADDR);
  }
});
