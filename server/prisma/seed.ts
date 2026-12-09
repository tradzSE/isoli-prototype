import path from 'node:path';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const prisma = new PrismaClient();

const DEFAULT_CATEGORIES = [
  { name: 'Electronics & Gadgets', slug: 'electronics-gadgets', description: 'Phones, laptops, chargers, earphones, and accessories' },
  { name: 'IDs & Cards', slug: 'ids-cards', description: 'University IDs, government IDs, ATM and transit cards' },
  { name: 'Wallets & Bags', slug: 'wallets-bags', description: 'Wallets, purses, backpacks, and pouches' },
  { name: 'Keys', slug: 'keys', description: 'Room keys, locker keys, vehicle keys, and keychains' },
  { name: 'Books & Documents', slug: 'books-documents', description: 'Textbooks, notebooks, folders, and printed documents' },
  { name: 'Clothing & Accessories', slug: 'clothing-accessories', description: 'Jackets, eyeglasses, watches, umbrellas, and jewelry' },
  { name: 'Other', slug: 'other', description: 'Miscellaneous physical belongings' },
];

const DEFAULT_HANDOVER_LOCATIONS = [
  {
    name: 'CLSU Main Library Lobby',
    description: 'Public lobby near the main entrance and security desk',
    latitude: 15.7364,
    longitude: 120.9309,
  },
  {
    name: 'Office of Student Affairs (OSA)',
    description: 'Student Affairs building front desk during office hours',
    imageUrl: '/uploads/handovers/osa-front.png',
    latitude: 15.7349,
    longitude: 120.9325,
  },
  {
    name: 'University Security Office / Main Gate',
    description: '24/7 campus security outpost at the main gate',
    latitude: 15.7318,
    longitude: 120.9341,
  },
  {
    name: 'Student Union / Food Court Area',
    description: 'Open public seating area during daytime hours',
    latitude: 15.7355,
    longitude: 120.9317,
  },
];

async function main() {
  for (const category of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, description: category.description },
      create: category,
    });
  }

  for (const location of DEFAULT_HANDOVER_LOCATIONS) {
    await prisma.handoverLocation.upsert({
      where: { name: location.name },
      update: {
        description: location.description,
        imageUrl: 'imageUrl' in location ? location.imageUrl : null,
        latitude: location.latitude,
        longitude: location.longitude,
      },
      create: location,
    });
  }

  console.log('Seeded default categories and suggested campus handover locations.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
