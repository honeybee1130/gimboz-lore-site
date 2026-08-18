// Deploy the Reliquary and seed the three demo drops.
//
//   DEPLOYER_KEY=0x... BASE_URI=https://relics.gimboz.xyz/api/relics/ \
//   VAULT=0x... npx hardhat run scripts/deploy.js --network curtis
//
// Curtis is ApeChain's testnet; faucet APE required for gas (APE is the
// native gas token). Verify RPC URLs/chain ids in hardhat.config.js against
// docs.apechain.com before mainnet.

const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  const baseURI = process.env.BASE_URI || "http://localhost:8787/api/relics/";
  const vault = process.env.VAULT || deployer.address;

  console.log(`deployer: ${deployer.address}`);
  const Reliquary = await ethers.getContractFactory("GimbozReliquary");
  const reliquary = await Reliquary.deploy(baseURI, vault);
  await reliquary.waitForDeployment();
  console.log(`GimbozReliquary: ${reliquary.target}`);

  const drops = [
    // category, maxSupply, price (APE), mintOpen, label
    [0, 50, ethers.parseEther("10"), true, "Vestment of the Split"],
    [2, 10, ethers.parseEther("2"), true, "Censer of Standing"],
    [0, 25, 0n, false, "Vestment, Sealed by the Ice King"],
  ];
  for (const d of drops) {
    const tx = await reliquary.createDrop(...d);
    await tx.wait();
    console.log(`drop created: ${d[4]}`);
  }

  // Forge recipe: 2x Vestment + 5 APE -> 1x Sealed Vestment
  const tx = await reliquary.createRecipe(1, 2, 3, ethers.parseEther("5"));
  await tx.wait();
  console.log("recipe created: 2x drop#1 + 5 APE -> drop#3");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
