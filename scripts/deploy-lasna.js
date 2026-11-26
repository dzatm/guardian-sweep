// Deploys GuardianReactive on Lasna (step 2), then GuardianVault back on
// Base Sepolia (step 3) and wires the vault into the reactive contract.
// Run: npx hardhat run scripts/deploy-lasna.js --network lasna
// Env: USER_ADDRESS (income address to watch; defaults to deployer),
//      THRESHOLD_SWEEP (default 10), SAVINGS_BPS (default 2000),
//      REACTIVE_FUND_LREACT (default 5), VAULT_FUND_ETH (default 0.05)
const fs = require("fs");
const path = require("path");
const { ethers } = require("hardhat");

const OUT = path.join(__dirname, "..", "deployments.json");
const BASE_SEPOLIA_CHAIN_ID = 84532n;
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
  if (!tokenAddr) throw new Error("Deploy SweepToken first (deploy:base-sepolia).");

  const [deployer] = await ethers.getSigners();
  const user = process.env.USER_ADDRESS || deployer.address;
  const threshold = ethers.parseEther(process.env.THRESHOLD_SWEEP || "10");
  const fund = ethers.parseEther(process.env.REACTIVE_FUND_LREACT || "5");

  const GuardianReactive = await ethers.getContractFactory("GuardianReactive");
  const reactive = await GuardianReactive.deploy(BASE_SEPOLIA_CHAIN_ID, tokenAddr, user, threshold, {
    value: fund,
  });
  await reactive.waitForDeployment();
  const reactiveAddr = await reactive.getAddress();
  console.log("GuardianReactive (Lasna):", reactiveAddr);

  d.lasna = { reactive: reactiveAddr, user, threshold: threshold.toString() };
  save(d);
  console.log("Next: npm run deploy:vault  (Base Sepolia)");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
