import crypto from 'node:crypto';
import type { CreateItemTagInput, ItemTagItem, UpdateItemTagInput } from '@isoli/shared';
import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';

const ITEM_TAG_INCLUDE = {
  user: {
    select: {
      id: true,
      displayName: true,
    },
  },
} as const;

type ItemTagWithUser = Prisma.ItemTagGetPayload<{
  include: typeof ITEM_TAG_INCLUDE;
}>;

function toItemTagItem(row: ItemTagWithUser): ItemTagItem {
  return {
    id: row.id,
    token: row.token,
    itemName: row.itemName,
    categoryName: row.categoryName,
    note: row.note,
    contactInfo: row.contactInfo,
    createdAt: row.createdAt.toISOString(),
    owner: row.user,
  };
}

export async function listMyItemTags(userId: string): Promise<ItemTagItem[]> {
  const rows = await prisma.itemTag.findMany({
    where: { userId },
    include: ITEM_TAG_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(toItemTagItem);
}

export async function createItemTag(
  userId: string,
  input: CreateItemTagInput
): Promise<ItemTagItem> {
  const token = crypto.randomBytes(8).toString('hex');
  const label = input.itemName?.trim() || '';

  const created = await prisma.itemTag.create({
    data: {
      userId,
      token,
      itemName: label,
      categoryName: input.categoryName?.trim() || null,
      note: input.note?.trim() || null,
      contactInfo: input.contactInfo.trim(),
    },
    include: ITEM_TAG_INCLUDE,
  });
  return toItemTagItem(created);
}

export async function updateItemTag(
  id: string,
  userId: string,
  input: UpdateItemTagInput
): Promise<ItemTagItem> {
  const existing = await prisma.itemTag.findUnique({
    where: { id },
    select: { id: true, userId: true },
  });
  if (!existing) {
    throw new AppError(404, 'TAG_NOT_FOUND', 'Item QR tag not found');
  }
  if (existing.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only edit your own QR tags');
  }

  const updated = await prisma.itemTag.update({
    where: { id },
    data: {
      ...(input.contactInfo !== undefined ? { contactInfo: input.contactInfo.trim() } : {}),
      ...(input.itemName !== undefined ? { itemName: input.itemName.trim() } : {}),
      ...(input.categoryName !== undefined
        ? { categoryName: input.categoryName.trim() || null }
        : {}),
      ...(input.note !== undefined ? { note: input.note.trim() || null } : {}),
    },
    include: ITEM_TAG_INCLUDE,
  });
  return toItemTagItem(updated);
}

export async function deleteItemTag(id: string, userId: string): Promise<void> {
  const existing = await prisma.itemTag.findUnique({
    where: { id },
    select: { id: true, userId: true },
  });
  if (!existing) {
    throw new AppError(404, 'TAG_NOT_FOUND', 'Item QR tag not found');
  }
  if (existing.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only delete your own QR tags');
  }
  await prisma.itemTag.delete({ where: { id } });
}

export async function getItemTagByToken(token: string): Promise<ItemTagItem> {
  const cleanToken = token.trim();
  const row = await prisma.itemTag.findUnique({
    where: { token: cleanToken },
    include: ITEM_TAG_INCLUDE,
  });
  if (!row) {
    throw new AppError(404, 'TAG_NOT_FOUND', 'QR tag not found or removed');
  }
  return toItemTagItem(row);
}
