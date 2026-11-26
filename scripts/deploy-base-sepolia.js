// Deploys SweepToken on Base Sepolia (step 1 of 3).
// Run: npx hardhat run scripts/deploy-base-sepolia.js --network baseSepolia
const fs = require("fs");
const path = require("path");
const { ethers } = require("hardhat");

const OUT = path.join(__dirname, "..", "deployments.json");

function load() {
  return fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
}
function save(d) {
  fs.writeFileSync(OUT, JSON.stringify(d, null, 2) + "\n");
}

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const SweepToken = await ethers.getContractFactory("SweepToken");
  const token = await SweepToken.deploy();
  await token.waitForDeployment();
  const tokenAddr = await token.getAddress();
  console.log("SweepToken (Base Sepolia):", tokenAddr);

  const d = load();
  d.baseSepolia = { ...(d.baseSepolia || {}), token: tokenAddr };
  save(d);
  console.log("Next: npm run deploy:lasna");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
