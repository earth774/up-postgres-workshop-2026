---
name: Prisma 7
description: Prisma 7.10.1 reference for this project. Load before touching prisma/schema.prisma, prisma.config.ts, src/db.ts, or running prisma migrate/generate.
---

# Prisma 7 (ล็อก 7.10.1)

## กฎ
- ห้าม `prisma init`, ห้าม `prisma@latest`
- datasource ใน schema.prisma **ห้ามมี `url`** — url อยู่ใน prisma.config.ts
- แก้ schema ทุกครั้ง: `npx prisma migrate dev --name <ชื่อ>` แล้ว `npx prisma generate` (migrate ไม่ generate ให้)
- เงินใช้ `Decimal @db.Decimal(10, 2)` ไม่ใช้ Float

## prisma.config.ts
```ts
import "dotenv/config";
import { defineConfig } from "prisma/config";
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL! },
});
```

## generator + datasource ใน schema.prisma
```prisma
generator client {
  provider = "prisma-client"
  output   = "../generated/prisma"
}
datasource db {
  provider = "postgresql"
}
```

## src/db.ts
```ts
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
export const prisma = new PrismaClient({ adapter });
```