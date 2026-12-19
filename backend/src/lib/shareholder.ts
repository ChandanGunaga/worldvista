import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { HttpError } from "./http";
import { creditIncome, getSettings, hasActivePackage } from "./compensation";

type Tx = Prisma.TransactionClient;
const D = Prisma.Decimal;
const ZERO = new D(0);

/** Rate per referral-tree level on the eligible monthly shareholder reward (not the purchase amount). */
/** Shareholder reward level income is disabled ("Coming soon") until further notice. */
export const LEVEL_INCOME_ENABLED = false;

export const LEVEL_RATES = [0, 1, 0.5, 0.5, 0.5, 0.5, 0.25, 0.25, 0.25, 0.25, 0.25, 0.1, 0.1, 0.1, 0.1, 0.1];

const RANK_UNLOCK: Record<string, number> = {
  Explorer: 5,
  Pathfinder: 10,
  Navigator: 15,
  Ambassador: 15,
  "Travel Elite": 15,
  "Crown Legend": 15,
};

export function unlockedLevels(rankNames: string[]) {
  let n = 3;
  for (const name of rankNames) n = Math.max(n, RANK_UNLOCK[name] ?? 0);
  return n;
}

export function addMonths(date: Date, months: number, tzOffsetMinutes: number) {
  const local = new Date(date.getTime() + tzOffsetMinutes * 60e3);
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth() + months;
  const day = local.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const nextLocal = Date.UTC(y, m, Math.min(day, last), local.getUTCHours(), local.getUTCMinutes(), local.getUTCSeconds(), local.getUTCMilliseconds());
  return new Date(nextLocal - tzOffsetMinutes * 60e3);
}

export async function openHolding(
  tx: Tx,
  input: { userId: string; packageId: string; activationId: string; amount: Prisma.Decimal; monthlyRate: Prisma.Decimal; monthlyReward: Prisma.Decimal; durationMonths: number; startedAt: Date; tzOffsetMinutes: number },
) {
  const existing = await tx.shareholderHolding.findUnique({ where: { activationId: input.activationId } });
  if (existing) return existing;
  return tx.shareholderHolding.create({
    data: {
      userId: input.userId,
      packageId: input.packageId,
      activationId: input.activationId,
      amount: input.amount,
      monthlyRate: input.monthlyRate,
      monthlyReward: input.monthlyReward,
      durationMonths: input.durationMonths,
      startedAt: input.startedAt,
      nextPayoutAt: addMonths(input.startedAt, 1, input.tzOffsetMinutes),
    },
  });
}

export async function cancelHolding(activationId: string, reason: string) {
  await prisma.shareholderHolding.updateMany({
    where: { activationId, status: "ACTIVE" },
    data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason },
  });
}

/** Claims are open from the 1st through the 3rd of each month in the configured timezone. */
function claimWindow(date: Date, tzOffsetMinutes: number) {
  const local = new Date(date.getTime() + tzOffsetMinutes * 60_000);
  return local.getUTCDate() >= 1 && local.getUTCDate() <= 3;
}

export async function shareholderClaimWindow(date = new Date()) {
  const s = await getSettings();
  return claimWindow(date, s.tzOffsetMinutes);
}

const CLOSED_MSG = "Monthly rewards can be claimed only from the 1st through the 3rd of each month (UAE time)";

async function payOne(holdingId: string, userId: string) {
  const s = await getSettings();
  await prisma.$transaction(async (tx) => {
    const h = await tx.shareholderHolding.findUnique({
      where: { id: holdingId },
      include: { user: { select: { id: true, memberId: true, status: true, role: true } }, package: true, activation: { select: { id: true, receiptNo: true } } },
    });
    if (!h || h.userId !== userId || h.status !== "ACTIVE") throw new HttpError(404, "Active shareholder package not found");
    if (!claimWindow(new Date(), s.tzOffsetMinutes)) throw new HttpError(400, CLOSED_MSG);
    if (h.nextPayoutAt > new Date()) throw new HttpError(400, "This monthly reward is not due yet");
    if (h.monthsPaid >= h.durationMonths) throw new HttpError(409, "All monthly rewards for this package have already been claimed");

    const monthIndex = h.monthsPaid + 1;
    const reward = new D(h.monthlyReward).toDecimalPlaces(2);
    const dup = await tx.shareholderPayout.findUnique({ where: { holdingId_monthIndex: { holdingId: h.id, monthIndex } } });
    if (dup) return;

    let holderIncomeId: string | undefined;
    if (h.user.role === "MEMBER" && h.user.status === "ACTIVE" && reward.greaterThan(0)) {
      const entry = await creditIncome(tx, {
        userId: h.userId,
        type: "SHAREHOLDER",
        amount: reward,
        activationId: h.activationId,
        idemKey: `SH:${h.id}:${monthIndex}`,
        calc: {
          rule: "shareholder-monthly",
          package: h.package.name,
          amount: h.amount.toFixed(2),
          monthlyRate: h.monthlyRate.toString(),
          monthlyReward: reward.toFixed(2),
          month: monthIndex,
          durationMonths: h.durationMonths,
          receipt: h.activation.receiptNo,
        },
        memo: `Shareholder monthly reward · ${h.package.name} · month ${monthIndex}/${h.durationMonths}`,
      });
      holderIncomeId = entry.id;
    }

    await tx.shareholderPayout.create({ data: { holdingId: h.id, monthIndex, reward, holderIncomeId } });

    if (LEVEL_INCOME_ENABLED && reward.greaterThan(0)) {
      let childId = h.userId;
      for (let level = 1; level <= 15; level++) {
        const child = await tx.user.findUnique({ where: { id: childId }, select: { sponsorId: true } });
        const sponsorId = child?.sponsorId;
        if (!sponsorId) break;
        const sponsor = await tx.user.findUnique({
          where: { id: sponsorId },
          select: { id: true, memberId: true, status: true, role: true, rankAchievements: { include: { rank: { select: { name: true } } } } },
        });
        if (!sponsor) break;
        const unlocked = unlockedLevels(sponsor.rankAchievements.map((a) => a.rank.name));
        const rate = LEVEL_RATES[level] ?? 0;
        const eligible = sponsor.role === "MEMBER" && sponsor.status === "ACTIVE" && level <= unlocked && rate > 0 && (await hasActivePackage(tx, sponsor.id));
        if (eligible) {
          const amount = reward.mul(rate).div(100).toDecimalPlaces(2);
          if (amount.greaterThan(0)) {
            await creditIncome(tx, {
              userId: sponsor.id,
              type: "LEVEL",
              amount,
              activationId: h.activationId,
              idemKey: `LEVEL:${h.id}:${monthIndex}:${sponsor.id}`,
              calc: {
                rule: "level-income",
                source: "shareholder-monthly-reward",
                base: reward.toFixed(2),
                rate,
                amount: amount.toFixed(2),
                level,
                unlocked,
                from: h.user.memberId,
                package: h.package.name,
                month: monthIndex,
                compression: "none",
              },
              memo: `Level ${level} income · ${h.user.memberId} ${h.package.name} month ${monthIndex}`,
            });
          }
        }
        childId = sponsor.id;
      }
    }

    const monthsPaid = monthIndex;
    const done = monthsPaid >= h.durationMonths;
    await tx.shareholderHolding.update({
      where: { id: h.id },
      data: {
        monthsPaid,
        totalPaid: new D(h.totalPaid).add(reward),
        nextPayoutAt: nextMonthStart(new Date(), s.tzOffsetMinutes),
        status: done ? "COMPLETED" : "ACTIVE",
        completedAt: done ? new Date() : null,
      },
    });
  });
}

function nextMonthStart(date: Date, offset: number) {
  const local = new Date(date.getTime() + offset * 60_000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 1) - offset * 60_000);
}

/** Claims one due monthly reward. A unique holding/month key prevents duplicate claims. */
export async function claimShareholderReward(holdingId: string, userId: string) {
  if (!(await shareholderClaimWindow())) throw new HttpError(400, CLOSED_MSG);
  await payOne(holdingId, userId);
  return { claimed: true };
}

export const SHAREHOLDER_PACKAGES: { slug: string; name: string; amount: number; monthlyRate: number; monthlyReward: number; durationMonths: number }[] = [
  { slug: "silver", name: "Silver", amount: 100, monthlyRate: 6, monthlyReward: 6, durationMonths: 34 },
  { slug: "gold", name: "Gold", amount: 500, monthlyRate: 6, monthlyReward: 30, durationMonths: 34 },
  { slug: "platinum", name: "Platinum", amount: 1000, monthlyRate: 6, monthlyReward: 60, durationMonths: 34 },
  { slug: "emerald", name: "Emerald", amount: 5000, monthlyRate: 7, monthlyReward: 350, durationMonths: 29 },
  { slug: "diamond", name: "Diamond", amount: 10000, monthlyRate: 8, monthlyReward: 800, durationMonths: 25 },
  { slug: "crown", name: "Crown", amount: 20000, monthlyRate: 10, monthlyReward: 2000, durationMonths: 20 },
];

void ZERO;
