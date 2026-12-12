import "dotenv/config";
import dns from "dns";
import path from "path";
import { spawn } from "child_process";

const args = process.argv.slice(2);
const command = args[0] || "check";

async function resolveDatabaseUrl(rawUrl) {
  if (!rawUrl) {
    throw new Error("DATABASE_URL is missing in .env");
  }

  const parsed = new URL(rawUrl);
  const host = parsed.hostname;

  try {
    await dns.promises.lookup(host);
    return { url: rawUrl, resolvedVia: "system DNS" };
  } catch {
    const resolver = new dns.promises.Resolver();
    resolver.setServers(["8.8.8.8", "1.1.1.1"]);
    const ips = await resolver.resolve4(host);
    if (!ips[0]) {
      throw new Error(`Could not resolve ${host} even via 8.8.8.8 / 1.1.1.1`);
    }

    parsed.hostname = ips[0];
    if (host.includes("neon.tech")) {
      const endpointId = host.split(".")[0].replace(/-pooler$/, "");
      parsed.searchParams.delete("channel_binding");
      parsed.searchParams.set("sslmode", "require");
      parsed.searchParams.set("options", `endpoint=${endpointId}`);
    }
    return { url: parsed.toString(), resolvedVia: `8.8.8.8 (${ips[0]})` };
  }
}

const { url, resolvedVia } = await resolveDatabaseUrl(process.env.DATABASE_URL);
console.log(`🔌 Resolved database via ${resolvedVia}`);

if (command === "check") {
  const { default: prisma, connectDB } = await import("../config/db.js");
  await connectDB();
  const [users, videos, clips, jobs] = await Promise.all([
    prisma.user.count(),
    prisma.video.count(),
    prisma.clip.count(),
    prisma.job.count(),
  ]);
  console.log(`📊 Neon counts -> User: ${users}, Video: ${videos}, Clip: ${clips}, Job: ${jobs}`);
  await prisma.$disconnect();
  process.exit(0);
}

const prismaCli = path.resolve(process.cwd(), "node_modules", "prisma", "build", "index.js");
const prismaArgs = command === "studio" ? ["studio", "--url", url, ...args.slice(1)] : args;
const child = spawn(process.execPath, [prismaCli, ...prismaArgs], {
  stdio: "inherit",
  shell: false,
  env: { ...process.env, DATABASE_URL: url },
});

child.on("exit", (code) => process.exit(code ?? 0));
