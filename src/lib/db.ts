import { PrismaClient } from "@prisma/client";
import path from "path";

const noOpMethods: Record<string, (...args: any[]) => Promise<any>> = {
  findMany: async () => [],
  findFirst: async () => null,
  findUnique: async () => null,
  findFirstOrThrow: async () => null,
  findUniqueOrThrow: async () => null,
  create: async (d?: any) => d?.data ?? {},
  createMany: async () => ({ count: 0 }),
  update: async (d?: any) => d?.data ?? {},
  updateMany: async () => ({ count: 0 }),
  upsert: async (d?: any) => d?.create ?? {},
  delete: async () => ({}),
  deleteMany: async () => ({ count: 0 }),
  count: async () => 0,
  aggregate: async () => ({}),
  groupBy: async () => [],
};

let warnedMock = false;
function warnOnce(msg: string) {
  if (!warnedMock) {
    warnedMock = true;
    console.warn(msg);
  }
}

function isDbUnavailableError(err: any): boolean {
  const code = err?.code;
  const name = err?.name || "";
  const message = String(err?.message || "");
  return (
    name === "PrismaClientInitializationError" ||
    code === "P2021" ||
    code === "P1001" ||
    code === "P1003" ||
    message.includes("does not exist in the current database") ||
    message.includes("Environment variable not found: DATABASE_URL")
  );
}

const createMockPrisma = (): PrismaClient => {
  warnOnce("[AI Studio] Database not connected — using mock");
  const proxy: any = new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === "$transaction") {
          return async (arg: any) => {
            if (typeof arg === "function") return arg(proxy);
            if (Array.isArray(arg)) return Promise.all(arg);
            return [];
          };
        }
        if (prop === "$connect" || prop === "$disconnect") {
          return async () => {};
        }
        if (prop === "then") return undefined;
        return noOpMethods;
      },
    }
  );
  return proxy as PrismaClient;
};

const wrapWithFallback = (client: PrismaClient): PrismaClient => {
  const modelProxyCache = new Map<string | symbol, any>();
  const proxy: any = new Proxy(client, {
    get(target, prop) {
      if (prop === "$transaction") {
        return async (arg: any) => {
          try {
            return await (target as any).$transaction(arg);
          } catch (err) {
            if (!isDbUnavailableError(err)) throw err;
            console.error("[CampusLoop DB] Database unavailable during transaction:", err);
            warnOnce("[CampusLoop DB] Database unavailable — using mock fallback");
            if (typeof arg === "function") return arg(createMockPrisma());
            if (Array.isArray(arg)) return Promise.all(arg);
            return [];
          }
        };
      }
      if (modelProxyCache.has(prop)) {
        return modelProxyCache.get(prop);
      }
      const value = (target as any)[prop];
      if (
        typeof prop === "string" &&
        !prop.startsWith("$") &&
        value &&
        typeof value === "object"
      ) {
        const modelProxy = new Proxy(value, {
          get(modelTarget, methodProp) {
            const fn = (modelTarget as any)[methodProp];
            if (typeof fn === "function") {
              return async (...args: any[]) => {
                try {
                  return await fn.apply(modelTarget, args);
                } catch (err) {
                  if (!isDbUnavailableError(err)) throw err;
                  console.error(`[CampusLoop DB] ${String(prop)}.${String(methodProp)} failed:`, err);
                  warnOnce("[CampusLoop DB] Database unavailable — using mock fallback");
                  const fallback = noOpMethods[String(methodProp)];
                  return fallback ? fallback(...args) : null;
                }
              };
            }
            return fn;
          },
        });
        modelProxyCache.set(prop, modelProxy);
        return modelProxy;
      }
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  return proxy as PrismaClient;
};

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  sqlitePragmasApplied?: boolean;
};

function initPrisma(): PrismaClient {
  const dbUrl =
    process.env.DATABASE_URL ||
    `file:${path.join(process.cwd(), "prisma", "dev.db")}`;

  try {
    const client = new PrismaClient({
      datasources: { db: { url: dbUrl } },
      log: ["error"],
    });

    if (!globalForPrisma.sqlitePragmasApplied) {
      globalForPrisma.sqlitePragmasApplied = true;
      client
        .$queryRawUnsafe("PRAGMA journal_mode = WAL;")
        .then(() => client.$queryRawUnsafe("PRAGMA synchronous = NORMAL;"))
        .then(() => client.$queryRawUnsafe("PRAGMA cache_size = -16000;"))
        .then(() => client.$queryRawUnsafe("PRAGMA temp_store = MEMORY;"))
        .catch(() => {});
    }

    return wrapWithFallback(client);
  } catch (err) {
    console.error("[CampusLoop DB] Failed to initialize Prisma:", err);
    return createMockPrisma();
  }
}

export const prisma = globalForPrisma.prisma ?? initPrisma();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
