// Deploys GuardianVault on Base Sepolia (step 3) with the real callback proxy
// and the already-deployed GuardianReactive baked in, then prints the final
// setVault command for Lasna.
// Run: npx hardhat run scripts/deploy-vault.js --network baseSepolia
const fs = require("fs");
const path = require("path");
const { ethers } = require("hardhat");

const OUT = path.join(__dirname, "..", "deployments.json");
const BASE_SEPOLIA_PROXY = "0x476F44b11F5C942c58f4c8E3d0300E5710743585";

function load() {
  return fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
}
function save(d) {
  fs.writeFileSync(OUT, JSON.stringify(d, null, 2) + "\n");
}

async function main() {
  const d = load();
  const tokenAddr = d.baseSepolia && d.baseSepolia.token;
  const reactiveAddr = d.lasna && d.lasna.reactive;
  if (!tokenAddr || !reactiveAddr) throw new Error("Run deploy:base-sepolia and deploy:lasna first.");

  const savingsBps = BigInt(process.env.SAVINGS_BPS || "2000");
  const fund = ethers.parseEther(process.env.VAULT_FUND_ETH || "0.05");

  const GuardianVault = await ethers.getContractFactory("GuardianVault");
  const vault = await GuardianVault.deploy(BASE_SEPOLIA_PROXY, reactiveAddr, tokenAddr, savingsBps, {
    value: fund,
  });
  await vault.waitForDeployment();
  const vaultAddr = await vault.getAddress();
  console.log("GuardianVault (Base Sepolia):", vaultAddr);

  d.baseSepolia.vault = vaultAddr;
  d.baseSepolia.savingsBps = savingsBps.toString();
  save(d);
  console.log("\nFinal wiring (Lasna):");
  console.log(`  npx hardhat run scripts/set-vault.js --network lasna`);
  console.log("Then: npm run demo");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
