import { PrismaClient } from '@prisma/client'

// Singleton Prisma client (Nitro auto-imports server/utils).
// Reused across HMR reloads to avoid exhausting connections in dev.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
