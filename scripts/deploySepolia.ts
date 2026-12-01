import { ethers } from "hardhat";
import * as dotenv from "dotenv";

dotenv.config();

async function main() {
  const [deployer] = await ethers.getSigners();
  const treasury = process.env.TREASURY_ADDRESS || "0x079D9c349741C27565ee04e31E4174F640F512aE";

  const usdcAddress = "0x2D4eC9380218C252F9468078b35F90B559331d19";
  const usdtAddress = "0xAD76726fb9de507811c2Aa6721a6D23CBffc9F67";

  console.log("====================================================");
  console.log("Deploying GuideBloc V3 to Ethereum Sepolia (11155111)");
  console.log("Deployer:", deployer.address);
  console.log("Treasury:", treasury);
  console.log("MockUSDC:", usdcAddress);
  console.log("MockUSDT:", usdtAddress);
  console.log("====================================================");

  const adminAddress = process.env.ADMIN_MULTISIG_ADDRESS || deployer.address;
  const arbitratorAddress = process.env.ARBITRATOR_ADDRESS || deployer.address;
  const pauserAddress = process.env.PAUSER_ADDRESS || deployer.address;

  const tokenInits = [
    {
      token: usdcAddress,
      permitSupported: false,
      minAmount: 100_000n,
      perBookingCap: 1_000_000_000n,
      tvlCap: 50_000_000_000n,
    },
    {
      token: usdtAddress,
      permitSupported: false,
      minAmount: 100_000n,
      perBookingCap: 1_000_000_000n,
      tvlCap: 50_000_000_000n,
    },
  ];

  const GuideBlocFactory = await ethers.getContractFactory("GuideBloc");
  const gb = await GuideBlocFactory.deploy(
    adminAddress,
    treasury,
    arbitratorAddress,
    pauserAddress,
    tokenInits
  );
  await gb.waitForDeployment();
  const escrowAddress = await gb.getAddress();

  console.log("\n====================================================");
  console.log("SEPOLIA DEPLOYMENT COMPLETE:");
  console.log("ESCROW_ADDRESS=" + escrowAddress);
  console.log("MOCK_USDC_ADDRESS=" + usdcAddress);
  console.log("MOCK_USDT_ADDRESS=" + usdtAddress);
  console.log("====================================================");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
