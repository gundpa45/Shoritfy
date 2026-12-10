import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Allow `prisma generate` to run inside Docker builds before runtime env vars exist
    url: process.env.DATABASE_URL || "postgresql://placeholder:placeholder@127.0.0.1:5432/shortify",
  },
});
