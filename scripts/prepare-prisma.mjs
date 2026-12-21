import { execSync } from "node:child_process";

const args = new Set(process.argv.slice(2));
const generateOnly = args.has("--generate-only");

const dbUrl = (process.env.DATABASE_URL || "").trim();
const isPostgres = /^(postgres(ql)?|prisma(\+postgres)?):\/\//i.test(dbUrl);
const schemaPath = isPostgres ? "prisma/schema.postgres.prisma" : "prisma/schema.prisma";

function run(cmd) {
  console.log(`[prepare-prisma] $ ${cmd}`);
  execSync(cmd, { stdio: "inherit", env: process.env });
}

if (isPostgres) {
  console.log("[prepare-prisma] Detected PostgreSQL DATABASE_URL -> generating Postgres Prisma client...");
  run(`npx prisma generate --schema=${schemaPath}`);

  if (!generateOnly && process.env.SKIP_DB_PUSH !== "1") {
    console.log("[prepare-prisma] Ensuring database tables exist (safe, non-destructive push)...");
    try {
      run(`npx prisma db push --schema=${schemaPath} --skip-generate`);
    } catch (err) {
      console.warn(
        "[prepare-prisma] Warning: Automatic db push could not finish during build. Verify DATABASE_URL is reachable and run `npx prisma db push --schema=prisma/schema.postgres.prisma` if tables are missing."
      );
      if (err && err.message) {
        console.warn(`[prepare-prisma] ${err.message}`);
      }
    }
  }
} else {
  console.log("[prepare-prisma] Detected local SQLite mode -> generating SQLite Prisma client...");
  run(`npx prisma generate --schema=${schemaPath}`);

  if (!generateOnly && process.env.SKIP_DB_PUSH !== "1") {
    console.log("[prepare-prisma] Ensuring local SQLite database tables exist...");
    try {
      run(`npx prisma db push --schema=${schemaPath} --skip-generate`);
    } catch (err) {
      console.warn(
        "[prepare-prisma] Warning: Automatic SQLite db push could not finish. Run `npx prisma db push --schema=prisma/schema.prisma` if tables are missing."
      );
      if (err && err.message) {
        console.warn(`[prepare-prisma] ${err.message}`);
      }
    }
  }
}
