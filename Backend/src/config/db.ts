import "dotenv/config"
import dns from "dns"
import { Pool } from "pg"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "../../generated/prisma/index.js"

function buildResolvedPool(parsed: URL, resolvedIp: string, originalHost: string): Pool {
  const isSsl =
    parsed.searchParams.get("sslmode") === "require" ||
    parsed.searchParams.get("sslmode") === "verify-full" ||
    originalHost.includes("neon.tech")

  return new Pool({
    host: resolvedIp,
    port: Number(parsed.port || 5432),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, ""),
    connectionTimeoutMillis: 15000,
    ...(isSsl
      ? {
          ssl: {
            rejectUnauthorized: true,
            servername: originalHost,
          },
        }
      : {}),
  })
}

async function createPool(): Promise<Pool> {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set in environment variables.")
  }

  const parsed = new URL(connectionString)
  const hostname = parsed.hostname

  // Try IPv4 system DNS first; if ISP/hotspot DNS fails to resolve Neon,
  // fall back to public DNS (8.8.8.8 / 1.1.1.1) while keeping strict TLS SNI verification.
  try {
    await dns.promises.lookup(hostname, { family: 4 })
    return new Pool({ connectionString, connectionTimeoutMillis: 15000 })
  } catch {
    const resolver = new dns.promises.Resolver()
    resolver.setServers(["8.8.8.8", "1.1.1.1"])
    const addresses = await resolver.resolve4(hostname)
    const resolvedIp = addresses[0]
    if (!resolvedIp) {
      return new Pool({ connectionString, connectionTimeoutMillis: 15000 })
    }
    return buildResolvedPool(parsed, resolvedIp, hostname)
  }
}

const pool = await createPool()
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

export const connectDB = async (): Promise<void> => {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await prisma.$queryRaw`SELECT 1`
      console.log("✅ Database connection established successfully.")
      return
    } catch (error) {
      if (attempt < 3) {
        console.warn(`⏳ Neon database waking up (attempt ${attempt}/3), retrying...`)
        await new Promise((r) => setTimeout(r, 2000 * attempt))
        continue
      }
      console.error("❌ Failed to connect to the database:", error)
      process.exit(1)
    }
  }
}

export default prisma
