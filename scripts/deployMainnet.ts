import { ethers } from "hardhat";
import * as dotenv from "dotenv";

dotenv.config();

async function main() {
  const [deployer] = await ethers.getSigners();
  const treasury =
    process.env.NEXT_PUBLIC_MAINNET_TREASURY ||
    process.env.NEXT_PUBLIC_PLATFORM_TREASURY ||
    process.env.TREASURY_ADDRESS ||
    "";

  if (!treasury || !ethers.isAddress(treasury)) {
    throw new Error("Invalid or missing NEXT_PUBLIC_MAINNET_TREASURY / TREASURY_ADDRESS in .env");
  }

  const usdcAddress =
    process.env.NEXT_PUBLIC_MAINNET_USDC_ADDRESS || "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E";
  const usdtAddress =
    process.env.NEXT_PUBLIC_MAINNET_USDT_ADDRESS || "0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7";

  const adminAddress = process.env.ADMIN_MULTISIG_ADDRESS || deployer.address;
  const arbitratorAddress = process.env.ARBITRATOR_ADDRESS || deployer.address;
  const pauserAddress = process.env.PAUSER_ADDRESS || deployer.address;

  console.log("====================================================");
  console.log("Deploying GuideBloc V3 to Avalanche C-Chain (43114)");
  console.log("Deployer:", deployer.address);
  console.log("Admin:", adminAddress);
  console.log("Treasury:", treasury);
  console.log("Arbitrator:", arbitratorAddress);
  console.log("Pauser:", pauserAddress);
  console.log("USDC:", usdcAddress);
  console.log("USDT:", usdtAddress);
  console.log("====================================================");

  const tokenInits = [
    {
      token: usdcAddress,
      permitSupported: true,
      minAmount: 1_000_000n,       // $1.00 min
      perBookingCap: 50_000_000_000n, // $50,000 max per booking
      tvlCap: 1_000_000_000_000n,     // $1,000,000 TVL cap
    },
    {
      token: usdtAddress,
      permitSupported: false,
      minAmount: 1_000_000n,
      perBookingCap: 50_000_000_000n,
      tvlCap: 1_000_000_000_000n,
    },
  ];

  const GuideBlocFactory = await ethers.getContractFactory("GuideBloc");
  const deployTx = await GuideBlocFactory.getDeployTransaction(
    adminAddress,
    treasury,
    arbitratorAddress,
    pauserAddress,
    tokenInits
  );

  const [bal, feeData, estimatedGas] = await Promise.all([
    ethers.provider.getBalance(deployer.address),
    ethers.provider.getFeeData(),
    ethers.provider.estimateGas({ ...deployTx, from: deployer.address }),
  ]);

  const gasPrice = feeData.gasPrice || 20_000_000_150n;
  const minCost = estimatedGas * gasPrice;
  console.log("Balance:", ethers.formatEther(bal), "AVAX");
  console.log("Estimated gas:", estimatedGas.toString());
  console.log("Gas price:", ethers.formatUnits(gasPrice, "gwei"), "nAVAX");
  console.log("Required min cost:", ethers.formatEther(minCost), "AVAX");

  if (bal < minCost) {
    throw new Error(`Insufficient AVAX balance. Need at least ${ethers.formatEther(minCost)} AVAX`);
  }

  const overrides: Record<string, bigint> = {
    gasLimit: estimatedGas,
    gasPrice,
  };

  const gb = await GuideBlocFactory.deploy(
    adminAddress,
    treasury,
    arbitratorAddress,
    pauserAddress,
    tokenInits,
    overrides
  );
  console.log("Deploy tx submitted:", gb.deploymentTransaction()?.hash);
  await gb.waitForDeployment();
  const escrowAddress = await gb.getAddress();

  const remaining = await ethers.provider.getBalance(deployer.address);
  console.log("\n====================================================");
  console.log("AVALANCHE MAINNET DEPLOYMENT COMPLETE!");
  console.log("NEXT_PUBLIC_MAINNET_ESCROW_ADDRESS=" + escrowAddress);
  console.log("TREASURY=" + treasury);
  console.log("REMAINING_AVAX=" + ethers.formatEther(remaining));
  console.log("====================================================");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
