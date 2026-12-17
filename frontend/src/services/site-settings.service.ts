import { prisma } from '@/lib/prisma'

export async function getSettings() {
  return prisma.siteSettings.upsert({
    where: { id: 'main' },
    create: { id: 'main' },
    update: {},
  })
}

export async function upsertSettings(data: Record<string, unknown>) {
  return prisma.siteSettings.upsert({
    where: { id: 'main' },
    create: { id: 'main', ...data },
    update: data,
  })
}
