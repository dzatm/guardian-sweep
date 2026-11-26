// End-to-end demo on Base Sepolia:
//   1. mint SWEEP to the user, deposit into the spending bucket
//   2. a payer sends the user an income transfer >= threshold
//   3. poll the vault until the reactive callback lands (AutoSaved)
// Run: npx hardhat run scripts/demo.js --network baseSepolia
const fs = require("fs");
const path = require("path");
const { ethers } = require("hardhat");

const OUT = path.join(__dirname, "..", "deployments.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const d = JSON.parse(fs.readFileSync(OUT, "utf8"));
  const [deployer] = await ethers.getSigners();
  const user = d.lasna.user;

  const token = await ethers.getContractAt("SweepToken", d.baseSepolia.token);
  const vault = await ethers.getContractAt("GuardianVault", d.baseSepolia.vault);

  const depositAmt = ethers.parseEther("1000");
  const income = ethers.parseEther(process.env.DEMO_INCOME || "100");

  console.log("1) Minting + depositing", ethers.formatEther(depositAmt), "SWEEP for", user);
  await (await token.mint(user, depositAmt)).wait();
  // The demo user is the deployer by default; if USER_ADDRESS differs, fund
  // that account and run the approve/deposit from it instead.
  const signer = user.toLowerCase() === deployer.address.toLowerCase() ? deployer : null;
  if (!signer) throw new Error("Demo expects USER_ADDRESS == deployer. See README.");
  await (await token.approve(d.baseSepolia.vault, depositAmt)).wait();
  await (await vault.deposit(depositAmt)).wait();

  const savingsBefore = await vault.savingsOf(user);
  console.log("   savings before:", ethers.formatEther(savingsBefore));

  console.log("2) Sending income transfer of", ethers.formatEther(income), "SWEEP to user…");
  await (await token.mint(deployer.address, income)).wait();
  const tx = await token.transfer(user, income);
  await tx.wait();
  console.log("   income tx:", tx.hash);

  console.log("3) Waiting for the reactive callback (Lasna -> Base Sepolia)…");
  for (let i = 0; i < 30; i++) {
    await sleep(5000);
    const savings = await vault.savingsOf(user);
    if (savings > savingsBefore) {
      console.log("   AutoSaved! savings now:", ethers.formatEther(savings), "SWEEP");
      console.log("   spending:", ethers.formatEther(await vault.spendingOf(user)), "SWEEP");
      return;
    }
    process.stdout.write(".");
  }
  console.log("\n   No callback yet — check the reactive contract balance/debt on Lasna.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
