import "dotenv/config"
import dns from "dns"
import { Pool } from "pg"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "../../generated/prisma/index.js"

async function createPool(): Promise<Pool> {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set in environment variables.")
  }

  const parsed = new URL(connectionString)
  const hostname = parsed.hostname

  // Try system DNS first; if an ISP/hotspot DNS fails to resolve Neon, fall back to public DNS
  // while keeping strict TLS certificate verification against the original hostname.
  try {
    await dns.promises.lookup(hostname)
    return new Pool({ connectionString })
  } catch {
    const resolver = new dns.promises.Resolver()
    resolver.setServers(["8.8.8.8", "1.1.1.1"])
    const addresses = await resolver.resolve4(hostname)
    const resolvedIp = addresses[0]
    if (!resolvedIp) {
      return new Pool({ connectionString })
    }

    return new Pool({
      host: resolvedIp,
      port: Number(parsed.port || 5432),
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, ""),
      ssl: {
        rejectUnauthorized: true,
        servername: hostname,
      },
    })
  }
}

const pool = await createPool()
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

export const connectDB = async (): Promise<void> => {
  try {
    await prisma.$queryRaw`SELECT 1`
    console.log("✅ Database connection established successfully.")
  } catch (error) {
    console.error("❌ Failed to connect to the database:", error)
    process.exit(1)
  }
}

export default prisma
