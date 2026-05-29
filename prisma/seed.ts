import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  // Create a plan
  const plan = await prisma.plan.create({
    data: {
      name: 'Pro Plan',
      monthlyQuota: 100,
      extraChargePerUnit: 0.50
    }
  });

  // Create a user
  const user = await prisma.user.create({
    data: {
      name: 'Test User'
    }
  });

  // Create an active subscription
  await prisma.subscription.create({
    data: {
      userId: user.id,
      planId: plan.id,
      startDate: new Date('2026-05-01'),
      isActive: true
    }
  });

  console.log('Seed completed successfully. User ID:', user.id);
}

main()
  .catch((e) => {
    throw e;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
