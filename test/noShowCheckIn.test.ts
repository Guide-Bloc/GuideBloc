import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";
import { deployFixture, fundedBooking, warpTo, HOUR, DAY, Status } from "./helpers/fixture";

describe("Check-In, Symmetric No-Show & H+7 Auto-Refund", () => {
  const EVIDENCE_HASH = ethers.keccak256(ethers.toUtf8Bytes("ipfs://evidence-1"));
  const OBJECTION_HASH = ethers.keccak256(ethers.toUtf8Bytes("ipfs://objection-1"));

  it("allows guide to check in within [tourStart - 2h, tourEnd] and settles to guide on finalize", async () => {
    const fx = await loadFixture(deployFixture);
    const { q, id } = await fundedBooking(fx);

    // Too early (> 2h before tourStart)
    await expect(fx.gb.connect(fx.guide).checkInGuide(id)).to.be.revertedWithCustomError(
      fx.gb,
      "CheckInWindowClosed"
    );

    // Within 2h before tourStart
    await warpTo(q.tourStart - 2 * HOUR);
    await expect(fx.gb.connect(fx.guide).checkInGuide(id))
      .to.emit(fx.gb, "GuideCheckedIn")
      .withArgs(id, fx.guide.address, BigInt(q.tourStart - 2 * HOUR + 1));

    // Duplicate check-in reverts
    await expect(fx.gb.connect(fx.guide).checkInGuide(id)).to.be.revertedWithCustomError(
      fx.gb,
      "GuideAlreadyCheckedIn"
    );

    // Permissionless finalize after tourEnd + disputeWindow settles directly to guide wallet
    const disputeWindow = Number((await fx.gb.getBooking(id)).disputeWindow);
    await warpTo(q.tourEnd + disputeWindow);
    await expect(fx.gb.connect(fx.keeper).finalize(id)).to.changeTokenBalance(
      fx.usdc,
      fx.guide,
      q.amount
    );

    const b = await fx.gb.getBooking(id);
    expect(b.status).to.equal(Status.SETTLED);
    expect(await fx.gb.claimable(fx.tourist.address, q.token)).to.equal(0n);
  });

  it("refunds 100% to tourist on finalize if guide NEVER checked in", async () => {
    const fx = await loadFixture(deployFixture);
    const { q, id } = await fundedBooking(fx);

    const disputeWindow = Number((await fx.gb.getBooking(id)).disputeWindow);
    await warpTo(q.tourEnd + disputeWindow);

    await fx.gb.connect(fx.keeper).finalize(id);
    const b = await fx.gb.getBooking(id);
    expect(b.status).to.equal(Status.CANCELLED);
    expect(await fx.gb.claimable(fx.tourist.address, q.token)).to.equal(q.amount + b.platformFee);
    expect(await fx.gb.claimable(fx.guide.address, q.token)).to.equal(0n);
  });

  it("blocks guide from reporting no-show without check-in or before 30m grace period", async () => {
    const fx = await loadFixture(deployFixture);
    const { q, id } = await fundedBooking(fx);

    // Before grace period
    await warpTo(q.tourStart + 10 * 60);
    await expect(
      fx.gb.connect(fx.guide).reportNoShow(id, EVIDENCE_HASH)
    ).to.be.revertedWithCustomError(fx.gb, "GracePeriodNotElapsed");

    // After grace period, but guide never checked in
    await warpTo(q.tourStart + 31 * 60);
    await expect(
      fx.gb.connect(fx.guide).reportNoShow(id, EVIDENCE_HASH)
    ).to.be.revertedWithCustomError(fx.gb, "GuideNotCheckedIn");
  });

  it("settles to guide after 48h objection window if tourist does not object to guide no-show report", async () => {
    const fx = await loadFixture(deployFixture);
    const { q, id } = await fundedBooking(fx);

    await warpTo(q.tourStart);
    await fx.gb.connect(fx.guide).checkInGuide(id);

    await warpTo(q.tourStart + 30 * 60);
    await expect(fx.gb.connect(fx.guide).reportNoShow(id, EVIDENCE_HASH))
      .to.emit(fx.gb, "NoShowReported");

    // Cannot finalize before 48h
    await warpTo(q.tourStart + 30 * 60 + 47 * HOUR);
    await expect(fx.gb.connect(fx.keeper).finalizeNoShow(id)).to.be.revertedWithCustomError(
      fx.gb,
      "ObjectionWindowOpen"
    );

    // Permissionless finalization after 48h
    await warpTo(q.tourStart + 30 * 60 + 48 * HOUR + 5);
    const guideBalBefore = await fx.usdc.balanceOf(fx.guide.address);
    await expect(fx.gb.connect(fx.keeper).finalizeNoShow(id))
      .to.emit(fx.gb, "NoShowFinalized")
      .withArgs(id, true);

    expect((await fx.gb.getBooking(id)).status).to.equal(Status.SETTLED);
    expect((await fx.usdc.balanceOf(fx.guide.address)) - guideBalBefore).to.equal(q.amount);
  });

  it("escalates to DISPUTED when tourist objects within 48h", async () => {
    const fx = await loadFixture(deployFixture);
    const { q, id } = await fundedBooking(fx);

    await warpTo(q.tourStart);
    await fx.gb.connect(fx.guide).checkInGuide(id);

    await warpTo(q.tourStart + 35 * 60);
    await fx.gb.connect(fx.guide).reportNoShow(id, EVIDENCE_HASH);

    await warpTo(q.tourStart + 10 * HOUR);
    await expect(fx.gb.connect(fx.tourist).objectNoShow(id, OBJECTION_HASH))
      .to.emit(fx.gb, "NoShowObjected")
      .withArgs(id, fx.tourist.address, OBJECTION_HASH);

    expect((await fx.gb.getBooking(id)).status).to.equal(Status.DISPUTED);
  });

  it("supports symmetric tourist no-show report: auto-refunds 100% after 48h if guide never checked in", async () => {
    const fx = await loadFixture(deployFixture);
    const { q, id } = await fundedBooking(fx);

    await warpTo(q.tourStart + 30 * 60);
    await expect(fx.gb.connect(fx.tourist).reportNoShow(id, EVIDENCE_HASH))
      .to.emit(fx.gb, "NoShowReported");

    await warpTo(q.tourStart + 30 * 60 + 48 * HOUR + 5);
    await expect(fx.gb.connect(fx.keeper).finalizeNoShow(id))
      .to.emit(fx.gb, "NoShowFinalized")
      .withArgs(id, false);

    const b = await fx.gb.getBooking(id);
    expect(b.status).to.equal(Status.CANCELLED);
    expect(await fx.gb.claimable(fx.tourist.address, q.token)).to.equal(q.amount + b.platformFee);
  });

  it("allows permissionless H+7 auto-refund via claimExpiredRefund when nobody checked in or reported", async () => {
    const fx = await loadFixture(deployFixture);
    const { q, id } = await fundedBooking(fx);

    // Too early at H+6
    await warpTo(q.tourEnd + 6 * DAY);
    await expect(fx.gb.connect(fx.keeper).claimExpiredRefund(id)).to.be.revertedWithCustomError(
      fx.gb,
      "AutoRefundTooEarly"
    );

    // Succeeds at H+7
    await warpTo(q.tourEnd + 7 * DAY);
    await expect(fx.gb.connect(fx.keeper).claimExpiredRefund(id))
      .to.emit(fx.gb, "ExpiredBookingRefunded")
      .withArgs(id, fx.keeper.address);

    const b = await fx.gb.getBooking(id);
    expect(b.status).to.equal(Status.CANCELLED);
    expect(await fx.gb.claimable(fx.tourist.address, q.token)).to.equal(q.amount + b.platformFee);
  });

  it("mutually reschedules tourStart and tourEnd with both EIP-712 signatures", async () => {
    const fx = await loadFixture(deployFixture);
    const { q, id } = await fundedBooking(fx);

    const newStart = q.tourStart + 3 * DAY;
    const newEnd = q.tourEnd + 3 * DAY;
    const deadline = q.tourStart + DAY;

    const RESCHEDULE_TYPES = {
      MutualReschedule: [
        { name: "bookingId", type: "bytes32" },
        { name: "newTourStart", type: "uint64" },
        { name: "newTourEnd", type: "uint64" },
        { name: "deadline", type: "uint256" },
      ],
    };

    const touristSig = await fx.tourist.signTypedData(fx.domain, RESCHEDULE_TYPES, {
      bookingId: id,
      newTourStart: newStart,
      newTourEnd: newEnd,
      deadline,
    });
    const guideSig = await fx.guide.signTypedData(fx.domain, RESCHEDULE_TYPES, {
      bookingId: id,
      newTourStart: newStart,
      newTourEnd: newEnd,
      deadline,
    });

    await expect(fx.gb.reschedule(id, newStart, newEnd, deadline, touristSig, guideSig))
      .to.emit(fx.gb, "BookingRescheduled")
      .withArgs(id, newStart, newEnd);

    const updated = await fx.gb.getBooking(id);
    expect(updated.tourStart).to.equal(BigInt(newStart));
    expect(updated.tourEnd).to.equal(BigInt(newEnd));
  });

  it("supports direct 4-arg deposit(bookingId, guide, token, amount) used by Passkey Smart Account checkout", async () => {
    const fx = await loadFixture(deployFixture);
    const directId = ethers.encodeBytes32String("BK_DIRECT_TEST_1");
    const amount = ethers.parseUnits("47.30", 6);
    const tokenAddr = await fx.usdc.getAddress();

    await fx.usdc.connect(fx.tourist).approve(await fx.gb.getAddress(), amount);
    await expect(
      fx.gb.connect(fx.tourist)["deposit(bytes32,address,address,uint256)"](
        directId,
        fx.guide.address,
        tokenAddr,
        amount
      )
    ).to.emit(fx.gb, "Deposited");

    const b = await fx.gb.getBooking(directId);
    expect(b.status).to.equal(Status.FUNDED);
    expect(b.tourist).to.equal(fx.tourist.address);
    expect(b.guide).to.equal(fx.guide.address);
    expect(b.guideAmount).to.equal(ethers.parseUnits("43.00", 6));
    expect(b.platformFee).to.equal(ethers.parseUnits("4.30", 6));
    expect(b.guideAmount + b.platformFee).to.equal(amount);

    // Relayer (admin has RELAYER_ROLE) can release on completion and immediately pays BOTH guide and treasury
    await expect(
      fx.gb.connect(fx.admin).release(directId)
    ).to.changeTokenBalances(
      fx.usdc,
      [fx.guide, fx.treasury, fx.gb],
      [b.guideAmount, b.platformFee, -amount]
    );
  });
});
