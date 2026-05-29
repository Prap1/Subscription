import { Request, Response } from 'express';
import prisma from '../prisma';

function getCurrentMonthDateRange() {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  return { startOfMonth, endOfMonth };
}

export const recordUsage = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId, action, usedUnits } = req.body;

    if (!userId || !action || usedUnits === undefined) {
      res.status(400).json({ error: 'userId, action, and usedUnits are required' });
      return;
    }

    const record = await prisma.usageRecord.create({
      data: {
        userId: parseInt(userId, 10),
        action,
        usedUnits: parseInt(usedUnits, 10)
      }
    });

    res.status(201).json(record);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getCurrentUsage = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = parseInt(req.params.id as string, 10);
    const { startOfMonth, endOfMonth } = getCurrentMonthDateRange();

    // Fetch active subscription with plan info
    const subscription = await prisma.subscription.findFirst({
      where: {
        userId,
        isActive: true
      },
      include: {
        plan: true,
        user: true
      }
    });

    if (!subscription) {
      res.status(404).json({ error: 'Active subscription not found for user' });
      return;
    }

    // Calculate total usage for the current month
    const aggregate = await prisma.usageRecord.aggregate({
      _sum: {
        usedUnits: true
      },
      where: {
        userId,
        createdAt: {
          gte: startOfMonth,
          lte: endOfMonth
        }
      }
    });

    const totalUsed = aggregate._sum.usedUnits || 0;
    const remainingUnits = Math.max(0, subscription.plan.monthlyQuota - totalUsed);

    res.json({
      userId,
      userName: subscription.user.name,
      totalUsed,
      remainingUnits,
      activePlan: subscription.plan
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getBillingSummary = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = parseInt(req.params.id as string, 10);
    const { startOfMonth, endOfMonth } = getCurrentMonthDateRange();

    // Fetch active subscription with plan info
    const subscription = await prisma.subscription.findFirst({
      where: {
        userId,
        isActive: true
      },
      include: {
        plan: true,
        user: true
      }
    });

    if (!subscription) {
      res.status(404).json({ error: 'Active subscription not found for user' });
      return;
    }

    // Calculate total usage for the current month
    const aggregate = await prisma.usageRecord.aggregate({
      _sum: {
        usedUnits: true
      },
      where: {
        userId,
        createdAt: {
          gte: startOfMonth,
          lte: endOfMonth
        }
      }
    });

    const totalUsed = aggregate._sum.usedUnits || 0;
    const monthlyQuota = subscription.plan.monthlyQuota;
    
    let extraUnits = 0;
    let extraCharges = 0;

    if (totalUsed > monthlyQuota) {
      extraUnits = totalUsed - monthlyQuota;
      // Convert Decimal to number for calculation
      const extraChargePerUnit = Number(subscription.plan.extraChargePerUnit);
      extraCharges = Number((extraUnits * extraChargePerUnit).toFixed(2));
    }

    res.json({
      userId,
      userName: subscription.user.name,
      totalUsed,
      planQuota: monthlyQuota,
      extraUnits,
      extraCharges,
      activePlan: subscription.plan
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
