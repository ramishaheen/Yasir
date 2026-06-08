// Facility-level helpers that touch the DB: resolve the current facility,
// enforce the 30-day inactivity expiry, and apply limit-increase events.

import { prisma } from './db';
import {
  INACTIVITY_DAYS,
  computeApprovedLimit,
  computeCrifScore,
  type ProfileInput,
} from './eligibility';

const round2 = (v: number) => Math.round(v * 100) / 100;

export type FacilityWithTx = Awaited<ReturnType<typeof getCurrentFacility>>;

export async function getDemoUser() {
  const user = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!user) throw Object.assign(new Error('No user seeded. Run `npm run seed`.'), { status: 500 });
  return user;
}

export async function getCurrentFacility(userId: string) {
  return prisma.creditFacility.findFirst({
    where: { userId },
    orderBy: { activatedAt: 'desc' },
    include: { transactions: true },
  });
}

/**
 * If an ACTIVE facility has never been used and its inactivity window has
 * elapsed, expire it and raise a notification. Returns the (possibly updated)
 * facility.
 */
export async function evaluateExpiry<T extends { id: string; userId: string; status: string; expiresAt: Date; transactions?: { status: string }[] }>(
  facility: T | null,
): Promise<T | null> {
  if (!facility || facility.status !== 'ACTIVE') return facility;

  const hasConfirmed = (facility.transactions ?? []).some((t) => t.status === 'CONFIRMED');
  const expired = new Date() > new Date(facility.expiresAt);

  if (!hasConfirmed && expired) {
    const updated = await prisma.creditFacility.update({
      where: { id: facility.id },
      data: { status: 'EXPIRED' },
    });
    await prisma.notification.create({
      data: {
        userId: facility.userId,
        type: 'FACILITY_EXPIRED',
        title: 'Your Yaser approval has expired',
        body: `Your approved limit was not used within ${INACTIVITY_DAYS} days. Please re-accept the Terms & Conditions and complete a new eligibility check to reactivate Yaser.`,
      },
    });
    return { ...facility, ...updated } as T;
  }
  return facility;
}

export type LimitEventType = 'PAYMENT_COMMITMENT_REDUCED' | 'SALARY_INCREASE' | 'EARLY_SETTLEMENT';

const PREF_BY_TYPE: Record<LimitEventType, 'notifyPaymentCommitment' | 'notifySalaryIncrease' | 'notifyEarlySettlement'> = {
  PAYMENT_COMMITMENT_REDUCED: 'notifyPaymentCommitment',
  SALARY_INCREASE: 'notifySalaryIncrease',
  EARLY_SETTLEMENT: 'notifyEarlySettlement',
};

/**
 * Apply a real limit-increase event: mutate the underlying profile, recompute
 * the approved limit, persist the new limit/availability, log a
 * LimitChangeEvent, and (if the customer opted in) raise a notification.
 */
export async function applyLimitEvent(
  facility: { id: string; userId: string; approvedLimit: number; availableLimit: number } & Record<string, any>,
  type: LimitEventType,
) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: facility.userId } });

  let reason = '';
  const profile: ProfileInput = {
    monthlySalary: user.monthlySalary,
    salaryConsecutiveMonths: user.salaryConsecutiveMonths,
    kycUpToDate: user.kycUpToDate,
    existingMonthlyCommitments: user.existingMonthlyCommitments,
  };

  let settledRestore = 0;

  if (type === 'SALARY_INCREASE') {
    profile.monthlySalary = round2(user.monthlySalary * 1.15);
    profile.salaryConsecutiveMonths = user.salaryConsecutiveMonths + 1;
    reason = `Salary increase detected (new salary JOD ${profile.monthlySalary.toFixed(2)})`;
  } else if (type === 'PAYMENT_COMMITMENT_REDUCED') {
    profile.existingMonthlyCommitments = round2(user.existingMonthlyCommitments * 0.7);
    reason = 'One of your existing payment commitments was reduced';
  } else {
    // EARLY_SETTLEMENT: settling a plan early lowers ongoing commitments and
    // frees up the amount that was outstanding.
    profile.existingMonthlyCommitments = round2(user.existingMonthlyCommitments * 0.8);
    const used = round2(facility.approvedLimit - facility.availableLimit);
    settledRestore = round2(used * 0.5);
    reason = 'Early settlement completed — outstanding balance reduced';
  }

  const crifScore = computeCrifScore(profile);
  const recomputed = computeApprovedLimit(profile, crifScore);
  const oldLimit = facility.approvedLimit;
  const newLimit = Math.max(oldLimit, recomputed);
  const delta = round2(newLimit - oldLimit);

  if (delta <= 0 && settledRestore <= 0) {
    return { changed: false as const, facility };
  }

  const newAvailable = round2(
    Math.min(newLimit, facility.availableLimit + delta + settledRestore),
  );

  // Persist profile changes + new score.
  await prisma.user.update({
    where: { id: user.id },
    data: {
      monthlySalary: profile.monthlySalary,
      salaryConsecutiveMonths: profile.salaryConsecutiveMonths,
      existingMonthlyCommitments: profile.existingMonthlyCommitments,
      crifScore,
    },
  });

  const updatedFacility = await prisma.creditFacility.update({
    where: { id: facility.id },
    data: { approvedLimit: newLimit, availableLimit: newAvailable, lastActivityAt: new Date() },
  });

  const event = await prisma.limitChangeEvent.create({
    data: { facilityId: facility.id, type, oldLimit, newLimit, reason },
  });

  const prefKey = PREF_BY_TYPE[type];
  let notification = null;
  if (facility[prefKey]) {
    notification = await prisma.notification.create({
      data: {
        userId: facility.userId,
        type: 'LIMIT_INCREASE',
        title: `Your Yaser limit increased to JOD ${newLimit.toFixed(0)}`,
        body: `${reason}. Your approved limit went from JOD ${oldLimit.toFixed(0)} to JOD ${newLimit.toFixed(0)}.`,
      },
    });
  }

  return { changed: true as const, facility: updatedFacility, event, notification };
}
