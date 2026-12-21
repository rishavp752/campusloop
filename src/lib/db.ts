import { PrismaClient } from "@prisma/client";
import path from "path";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  sqlitePragmasApplied?: boolean;
};

function initPrisma(): PrismaClient {
  const dbUrl =
    process.env.DATABASE_URL?.trim() ||
    `file:${path.join(process.cwd(), "prisma", "dev.db")}`;

  const isSqlite = dbUrl.startsWith("file:");

  const client = new PrismaClient({
    datasources: { db: { url: dbUrl } },
    log: ["error"],
  });

  if (isSqlite && !globalForPrisma.sqlitePragmasApplied) {
    globalForPrisma.sqlitePragmasApplied = true;
    void client
      .$queryRawUnsafe("PRAGMA journal_mode = WAL;")
      .then(() => client.$queryRawUnsafe("PRAGMA busy_timeout = 5000;"))
      .then(() => client.$queryRawUnsafe("PRAGMA synchronous = NORMAL;"))
      .then(() => client.$queryRawUnsafe("PRAGMA cache_size = -16000;"))
      .then(() => client.$queryRawUnsafe("PRAGMA temp_store = MEMORY;"))
      .then(() => client.$queryRawUnsafe("PRAGMA foreign_keys = ON;"))
      .catch(() => {});
  }

  return client;
}

export const prisma = globalForPrisma.prisma ?? initPrisma();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
