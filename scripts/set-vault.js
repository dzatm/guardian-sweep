// Points GuardianReactive at the deployed GuardianVault (final wiring step).
// Run: npx hardhat run scripts/set-vault.js --network lasna
const fs = require("fs");
const path = require("path");
const { ethers } = require("hardhat");

const OUT = path.join(__dirname, "..", "deployments.json");

async function main() {
  const d = JSON.parse(fs.readFileSync(OUT, "utf8"));
  const reactive = await ethers.getContractAt("GuardianReactive", d.lasna.reactive);
  const tx = await reactive.setVault(d.baseSepolia.vault);
  await tx.wait();
  console.log("setVault tx:", tx.hash);
  console.log("Guardian Sweep is live. Run: npm run demo");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
