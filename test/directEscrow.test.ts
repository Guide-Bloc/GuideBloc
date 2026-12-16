import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";
import {
  deployFixture,
  makeQuote,
  fundedBooking,
  warpTo,
  USDC,
  Status,
} from "./helpers/fixture";

describe("Security Hardening", () => {
  it("rejects empty guideSig on deposit(Quote, bytes)", async () => {
    const fx = await loadFixture(deployFixture);
    const q = await makeQuote(fx, { amount: USDC(50) });
    await fx.usdc.connect(fx.tourist).approve(fx.gbAddr, q.amount);

    await expect(
      fx.gb.connect(fx.tourist).deposit(q, "0x")
    ).to.be.revertedWithCustomError(fx.gb, "InvalidSignature");
  });

  it("removes unsafe direct deposit(bytes32,address,address,uint256) and adminCancelSplit", async () => {
    const fx = await loadFixture(deployFixture);
    expect((fx.gb as any)["deposit(bytes32,address,address,uint256)"]).to.equal(undefined);
    expect((fx.gb as any).adminCancelSplit).to.equal(undefined);
  });

  it("blocks admin from calling release, releaseToGuide, refund, or refundTourist", async () => {
    const fx = await loadFixture(deployFixture);
    const { q, id } = await fundedBooking(fx, { amount: USDC(100) });
    await warpTo(q.tourStart);

    await expect(fx.gb.connect(fx.admin).release(id)).to.be.revertedWithCustomError(fx.gb, "NotParty");
    await expect(fx.gb.connect(fx.admin).releaseToGuide(id)).to.be.revertedWithCustomError(fx.gb, "NotParty");
    await expect(fx.gb.connect(fx.admin).refund(id)).to.be.revertedWithCustomError(fx.gb, "NotGuide");
    await expect(fx.gb.connect(fx.admin).refundTourist(id)).to.be.revertedWithCustomError(fx.gb, "NotGuide");
  });

  it("credits claimable (pull-pattern) on release and refund so blacklisted parties cannot block", async () => {
    const fx = await loadFixture(deployFixture);
    const { q, id } = await fundedBooking(fx, { amount: USDC(100) });

    // Blacklist guide on USDC; guide refund must still succeed and credit tourist's claimable
    await fx.usdc.setBlacklisted(fx.guide.address, true);
    await expect(fx.gb.connect(fx.guide).refund(id))
      .to.emit(fx.gb, "Settled")
      .withArgs(id, Status.CANCELLED, USDC(100), 0, 0);

    expect(await fx.gb.claimable(fx.tourist.address, fx.usdcAddr)).to.equal(USDC(100));
    await fx.gb.connect(fx.tourist).withdraw(fx.usdcAddr);
    expect(await fx.gb.claimable(fx.tourist.address, fx.usdcAddr)).to.equal(0);

    // Also test release credits claimable instead of immediate push
    const { q: q2, id: id2 } = await fundedBooking(fx, {
      amount: USDC(100),
      salt: ethers.zeroPadValue(ethers.toBeHex(999), 32),
    });
    await warpTo(q2.tourStart);
    await fx.gb.connect(fx.tourist).release(id2);
    expect((await fx.gb.getBooking(id2)).status).to.equal(Status.SETTLED);
    expect(await fx.gb.claimable(fx.guide.address, fx.usdcAddr)).to.be.gt(0);
  });

  it("uses 1 USDC dispute bond floor, returns bond on 50:50 ruling, and splits bond 50:50 on expiry", async () => {
    const fx = await loadFixture(deployFixture);
    // Cheap $10 tour: 5% = 0.5 USDC -> floor = 1 USDC (not 10 USDC)
    const { q, id } = await fundedBooking(fx, {
      amount: USDC(10),
      salt: ethers.zeroPadValue(ethers.toBeHex(1001), 32),
    });
    await warpTo(q.tourStart);
    await expect(fx.gb.connect(fx.tourist).openDispute(id))
      .to.emit(fx.gb, "DisputeOpened")
      .withArgs(id, fx.tourist.address, USDC(1), (v: any) => v > 0);

    // 50:50 ruling returns bond to opener
    await expect(fx.gb.connect(fx.arbitrator).resolveDispute(id, 5000))
      .to.emit(fx.gb, "BondSettled")
      .withArgs(id, fx.tourist.address, USDC(1));

    // Expired dispute splits bond 50:50 between opener and counterparty
    const { q: q2, id: id2 } = await fundedBooking(fx, {
      amount: USDC(100),
      salt: ethers.zeroPadValue(ethers.toBeHex(1002), 32),
    });
    await warpTo(q2.tourStart);
    await fx.gb.connect(fx.tourist).openDispute(id2); // 5% of 100 = 5 USDC bond
    const b2 = await fx.gb.getBooking(id2);
    await warpTo(BigInt(b2.disputedAt) + BigInt(b2.arbitrationWindow));

    await expect(fx.gb.connect(fx.keeper).resolveExpiredDispute(id2))
      .to.emit(fx.gb, "BondSettled")
      .withArgs(id2, fx.tourist.address, USDC(2.5))
      .and.to.emit(fx.gb, "BondSettled")
      .withArgs(id2, fx.guide.address, USDC(2.5));
  });
});
