require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const [name, phone, email, password] = process.argv.slice(2);
  if (!name || !phone || !password) {
    console.log('Usage: node prisma/make-real-admin.js "Name" PHONE EMAIL PASSWORD');
    process.exit(1);
  }
  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { phone },
    update: { name, email: email || null, passwordHash, role: 'ADMIN', isActive: true },
    create: { name, phone, email: email || null, passwordHash, role: 'ADMIN' },
  });
  // Remove the demo accounts
  await prisma.user.deleteMany({
    where: { email: { in: ['staff@marutielectrical.in', 'ramesh@example.com'] } },
  });
  console.log('Done. Real admin saved, demo staff and demo customer users deleted.');
}
main().finally(() => prisma.$disconnect());