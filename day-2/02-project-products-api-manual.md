# Day 2 · Project 1 (Manual) — Products API (Express + Prisma + Swagger)

> สร้าง REST API จัดการสินค้า (CRUD) บน PostgreSQL **ด้วยมือทั้งหมด ไม่ใช้ AI** — พิมพ์คำสั่งและสร้างไฟล์เองทีละขั้น
>
> เวอร์ชันที่ใช้ AI ช่วย (OpenCode) อยู่ที่ [`03-project-products-api.md`](03-project-products-api.md) — โค้ดผลลัพธ์เหมือนกัน

ทดสอบครบทุกขั้นแล้ว (เวอร์ชันล่าสุด ณ 2026-12-06):

| Package | เวอร์ชัน |
|---------|---------|
| Node (runtime) | 22+ |
| PostgreSQL | 17 |
| express | 5.3.0 |
| prisma / @prisma/client / @prisma/adapter-pg | **7.10.1** |
| zod | 4.6.7 |
| swagger-ui-express | 5.0.1 |
| typescript | 7.0.2 |
| tsx / dotenv | 4.23.15 / 18.0.10 |

> ⚠️ **อย่าใช้ `prisma@latest`** — tag `latest` ของ CLI ตอนนี้ชี้ไป `8.0.0-rc.x` (pre-release) แต่ `@prisma/client` และ `@prisma/adapter-pg` ยังไม่มี v8 บน npm ติดตั้งแล้วเวอร์ชันจะไม่ตรงกัน ใช้ **7.10.1 ทั้ง 3 ตัว** (เป็น stable ล่าสุดที่ครบชุด) ส่วน package อื่นไม่ต้องล็อกเวอร์ชัน npm จะเอาตัวล่าสุดให้

## สิ่งที่จะได้

| Method | Path | ทำอะไร |
|--------|------|--------|
| GET    | `/products`     | รายการสินค้า |
| GET    | `/products/:id` | สินค้าชิ้นเดียว |
| POST   | `/products`     | เพิ่มสินค้า |
| PATCH  | `/products/:id` | แก้ไขบางฟิลด์ |
| DELETE | `/products/:id` | ลบ |
| GET    | `/docs`         | Swagger UI |

## สิ่งที่ต้องมีก่อนเริ่ม

- Node 22+ (`node -v`)
- Docker Desktop เปิดอยู่ (ใช้รัน PostgreSQL จาก day-1)
- Editor อะไรก็ได้ (VS Code แนะนำ) และ terminal 2 หน้าต่าง (หนึ่งไว้รัน server อีกอันไว้ curl)

## วิธีทำงานตลอดเอกสารนี้

- กล่อง ` ```bash ` = พิมพ์ใน terminal
- กล่องที่มีชื่อไฟล์นำหน้า (เช่น `src/db.ts`) = สร้างไฟล์ชื่อนั้นแล้ว **คัดลอกเนื้อหาทั้งหมดลงไป** (พิมพ์เองหรือ copy ก็ได้)
- ทุกขั้นมีหัวข้อ **ตรวจ** — ผลต้องตรงก่อนไปขั้นต่อไป ถ้าไม่ตรงดูตาราง error ท้ายเอกสาร

---

## ขั้น 0 — เตรียม Postgres + โฟลเดอร์

ใช้ compose จาก day-1 (ต้องรันอยู่) แล้วสร้างฐานข้อมูล `shop`:

```bash
cd day-1 && docker compose up -d && cd ..
docker compose -f day-1/docker-compose.yml exec postgres psql -U postgres -c "CREATE DATABASE shop;"
```

สร้างโฟลเดอร์โปรเจกต์:

```bash
mkdir -p day-2/products-api && cd day-2/products-api
npm init -y
```

**ตรวจ**

```bash
docker compose -f ../../day-1/docker-compose.yml exec postgres psql -U postgres -l | grep shop
```

ต้องเห็นบรรทัดฐานข้อมูล `shop`

> `CREATE DATABASE` ซ้ำจะ error `already exists` — ไม่เป็นไร แปลว่ามีแล้ว ข้ามได้

---

## ขั้น 1 — ติดตั้ง package + TypeScript

```bash
npm pkg set type=module
npm pkg set scripts.dev="tsx watch src/index.ts"
npm pkg set scripts.build="tsc"

npm i express swagger-ui-express zod dotenv @prisma/client@7.10.1 @prisma/adapter-pg@7.10.1
npm i -D prisma@7.10.1 tsx typescript @types/express @types/node @types/swagger-ui-express
```

> ❗ ห้ามรัน `npx prisma init` — มันสร้างไฟล์สไตล์เก่าที่ไม่ตรงกับ Prisma 7 เราจะสร้างไฟล์เองในขั้น 2

สร้าง `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src", "prisma.config.ts"]
}
```

สร้าง `.gitignore`:

```gitignore
node_modules
generated
.env
```

**ตรวจ**

```bash
npm ls prisma @prisma/client @prisma/adapter-pg
```

ต้องเห็น `7.10.1` ทั้ง 3 ตัว และไม่มีคำว่า `invalid`

**ทำไมแต่ละอย่าง**

| ตัวเลือก | เหตุผล |
|----------|--------|
| `"type": "module"` | ใช้ `import ... from` (ESM) แทน `require` |
| `module: NodeNext` | บังคับให้ import ลงท้าย `.js` ตามมาตรฐาน ESM ของ Node (ใน `.ts` ก็เขียน `.js`) |
| `noEmit` | `tsc` ใช้ตรวจ type อย่างเดียว ตัวรันจริงคือ `tsx` ที่ไม่ต้อง compile ก่อน |

---

## ขั้น 2 — Prisma: schema + config + migrate

Prisma 7 ต่างจากเวอร์ชันเก่า: ต้องมี `prisma.config.ts`, ต้องใช้ driver adapter และ `schema.prisma` **ห้ามมี `url`** — ถ้าเคยอ่าน tutorial เก่าอย่าเอามาปน

สร้าง `.env`:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/shop"
```

สร้าง `prisma.config.ts`:

```ts
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL! },
});
```

สร้างโฟลเดอร์ `prisma/` แล้วสร้าง `prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client"
  output   = "../generated/prisma"
}

datasource db {
  provider = "postgresql"
}

model Product {
  id          Int      @id @default(autoincrement())
  name        String
  description String?
  price       Decimal  @db.Decimal(10, 2)
  stock       Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}
```

รัน migrate แล้ว generate **ตามลำดับ**:

```bash
npx prisma migrate dev --name init
npx prisma generate
```

> Prisma 7 `migrate dev` **ไม่ generate client ให้อัตโนมัติ** (ต่างจากเวอร์ชันเก่า) ต้องรัน `npx prisma generate` เองทุกครั้งที่แก้ schema — ลืมแล้วขั้น 3 จะ error `Cannot find module '../generated/prisma/client.js'`

**ตรวจ**

- มีโฟลเดอร์ `prisma/migrations/<เวลา>_init/` และ `generated/prisma/`
- ดูตารางใน DB:

```bash
docker compose -f ../../day-1/docker-compose.yml exec postgres psql -U postgres -d shop -c '\d "Product"'
```

ต้องเห็นคอลัมน์ `id, name, description, price, stock, createdAt, updatedAt`

> เทียบกับ day-1: `price` ใช้ `Decimal(10,2)` = `NUMERIC(10,2)` (เงินห้ามใช้ float), `updatedAt` Prisma เติมให้เอง, ชื่อตารางเป็น `"Product"` (ตัว P ใหญ่ ต้องใส่เครื่องหมายคำพูดเวลาเขียน SQL ตรง ๆ)

---

## ขั้น 3 — Express เปล่า + เชื่อม DB

สร้างโฟลเดอร์ `src/` แล้วสร้าง 2 ไฟล์

`src/db.ts` — สร้าง Prisma client ผ่าน adapter (ไฟล์เดียว ใช้ร่วมทั้งแอป):

```ts
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
export const prisma = new PrismaClient({ adapter });
```

`src/index.ts` — Express app เปล่า:

```ts
import express from "express";

const app = express();
app.use(express.json());

app.listen(3000, () => console.log("http://localhost:3000/docs"));
```

**ตรวจ**

```bash
npx tsc
npm run dev
```

- `npx tsc` ต้องไม่มี error (เงียบ = ผ่าน)
- `npm run dev` ต้องขึ้น `http://localhost:3000/docs` (ตอนนี้เปิดลิงก์ยังไม่ได้ ปกติ — เพิ่มในขั้น 5)

ปล่อย `npm run dev` ไว้ใน terminal แรก `tsx watch` จะรีสตาร์ทให้เองทุกครั้งที่บันทึกไฟล์

---

## ขั้น 4 — CRUD สินค้า

สร้าง `src/products.ts`:

```ts
import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

export const products = Router();

const body = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  price: z.number().nonnegative(),
  stock: z.number().int().nonnegative().optional(), // ไม่ใส่ → DB ใช้ default 0
});
const patch = body.partial();

const idOf = (v: string) => (/^\d+$/.test(v) ? Number(v) : NaN);

products.get("/", async (_req, res) => {
  res.json(await prisma.product.findMany({ orderBy: { id: "asc" } }));
});

products.get("/:id", async (req, res) => {
  const id = idOf(req.params.id);
  const item = Number.isNaN(id) ? null : await prisma.product.findUnique({ where: { id } });
  if (!item) return res.status(404).json({ error: "not found" });
  res.json(item);
});

products.post("/", async (req, res) => {
  const parsed = body.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  res.status(201).json(await prisma.product.create({ data: parsed.data }));
});

products.patch("/:id", async (req, res) => {
  const id = idOf(req.params.id);
  const parsed = patch.safeParse(req.body);
  if (Number.isNaN(id)) return res.status(404).json({ error: "not found" });
  if (!parsed.success) return res.status(400).json(parsed.error.flatten());
  try {
    res.json(await prisma.product.update({ where: { id }, data: parsed.data }));
  } catch {
    res.status(404).json({ error: "not found" });
  }
});

products.delete("/:id", async (req, res) => {
  const id = idOf(req.params.id);
  if (Number.isNaN(id)) return res.status(404).json({ error: "not found" });
  try {
    await prisma.product.delete({ where: { id } });
    res.status(204).end();
  } catch {
    res.status(404).json({ error: "not found" });
  }
});
```

**จุดที่ควรเข้าใจ**

| โค้ด | เหตุผล |
|------|--------|
| `stock` เป็น `.optional()` ไม่ใช่ `.default(0)` | DB มี `@default(0)` อยู่แล้ว ไม่ต้องซ้ำสองที่ |
| `patch = body.partial()` | PATCH ส่งมาเฉพาะฟิลด์ที่แก้ — ทุกฟิลด์เลยเป็น optional |
| `idOf` ใช้ regex `^\d+$` | `/products/abc` หรือ `/products/1.5` ต้องได้ 404 ไม่ใช่ error 500 |
| `try/catch` ครอบ update/delete | Prisma โยน error ถ้าไม่เจอ record — จับแล้วตอบ 404 |

แก้ `src/index.ts` เพิ่ม 2 บรรทัด (import + `app.use`):

```ts
import express from "express";
import { products } from "./products.js";

const app = express();
app.use(express.json());
app.use("/products", products);

app.listen(3000, () => console.log("http://localhost:3000/docs"));
```

**ตรวจ** — เปิด terminal ที่สอง (server ยังรันอยู่ที่แรก):

```bash
H='content-type: application/json'; U=localhost:3000/products
curl -s -X POST $U -H "$H" -d '{"name":"Keyboard","price":99.5,"stock":10}'
curl -s $U
curl -s -X PATCH $U/1 -H "$H" -d '{"stock":7}'
curl -s -X POST $U -H "$H" -d '{"name":""}'          # ต้องได้ 400
curl -s -w " %{http_code}\n" -X DELETE $U/1          # ต้องได้ 204
curl -s -w " %{http_code}\n" $U/1                    # ต้องได้ 404
```

ผลที่ควรเห็น:

| คำสั่ง | ผล |
|--------|----|
| POST แรก | JSON สินค้า `id: 1`, `stock: 10` |
| GET `/products` | array มี 1 ชิ้น |
| PATCH | `stock: 7` |
| POST `name: ""` | 400 + `fieldErrors` |
| DELETE | `204` |
| GET `/1` หลังลบ | `{"error":"not found"} 404` |

> ⚠️ `price` ตอบกลับเป็น **string** (`"99.5"`) — Prisma `Decimal` แปลงเป็น JSON แบบนั้นเพื่อกันเลขเพี้ยน นี่ไม่ใช่บั๊ก

ตรวจฝั่ง DB ได้ด้วย SQL ที่เรียนมา:

```bash
docker compose -f ../../day-1/docker-compose.yml exec postgres psql -U postgres -d shop -c 'SELECT * FROM "Product";'
```

---

## ขั้น 5 — Swagger (`/docs`)

เขียน OpenAPI เป็น object ธรรมดา — ไม่ต้องใช้ comment/annotation (`swagger-jsdoc`) ให้ซับซ้อน

สร้าง `src/openapi.ts`:

```ts
const idParam = { name: "id", in: "path", required: true, schema: { type: "integer" } };
const ok = (d: string) => ({ description: d, content: { "application/json": { schema: { $ref: "#/components/schemas/Product" } } } });
const notFound = { description: "not found" };

export const openapi = {
  openapi: "3.0.3",
  info: { title: "Products API", version: "1.0.0" },
  components: {
    schemas: {
      Product: {
        type: "object",
        properties: {
          id: { type: "integer" },
          name: { type: "string" },
          description: { type: "string", nullable: true },
          price: { type: "string", example: "99.5" },
          stock: { type: "integer" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      ProductInput: {
        type: "object",
        required: ["name", "price"],
        properties: {
          name: { type: "string", example: "Keyboard" },
          description: { type: "string" },
          price: { type: "number", example: 99.5 },
          stock: { type: "integer", example: 10 },
        },
      },
    },
  },
  paths: {
    "/products": {
      get: { summary: "List products", responses: { 200: { description: "ok", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Product" } } } } } } },
      post: {
        summary: "Create product",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ProductInput" } } } },
        responses: { 201: ok("created"), 400: { description: "validation error" } },
      },
    },
    "/products/{id}": {
      get: { summary: "Get product", parameters: [idParam], responses: { 200: ok("ok"), 404: notFound } },
      patch: {
        summary: "Update product (partial)",
        parameters: [idParam],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ProductInput" } } } },
        responses: { 200: ok("updated"), 400: { description: "validation error" }, 404: notFound },
      },
      delete: { summary: "Delete product", parameters: [idParam], responses: { 204: { description: "deleted" }, 404: notFound } },
    },
  },
};
```

แก้ `src/index.ts` เป็นเวอร์ชันสุดท้าย:

```ts
import express from "express";
import swaggerUi from "swagger-ui-express";
import { openapi } from "./openapi.js";
import { products } from "./products.js";

const app = express();
app.use(express.json());
app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapi));
app.use("/products", products);

app.listen(3000, () => console.log("http://localhost:3000/docs"));
```

**ตรวจ**

```bash
npx tsc
curl -s -o /dev/null -w "%{http_code}\n" localhost:3000/docs/
```

`tsc` เงียบ และ curl ได้ `200`

แล้วเปิด <http://localhost:3000/docs> กด **Try it out** ทดลองยิงแต่ละ endpoint ได้เลย

---

## โครงสร้างสุดท้าย

```text
day-2/products-api/
├─ prisma/schema.prisma, migrations/
├─ prisma.config.ts
├─ tsconfig.json
├─ .env            (ห้าม commit)
├─ generated/      (ห้าม commit — `npx prisma generate` สร้างใหม่ได้)
└─ src/ index.ts  db.ts  products.ts  openapi.ts
```

## ลำดับคำสั่งทั้งหมดแบบย่อ (cheat sheet)

```bash
# ขั้น 0
cd day-1 && docker compose up -d && cd ..
docker compose -f day-1/docker-compose.yml exec postgres psql -U postgres -c "CREATE DATABASE shop;"
mkdir -p day-2/products-api && cd day-2/products-api && npm init -y

# ขั้น 1
npm pkg set type=module scripts.dev="tsx watch src/index.ts" scripts.build="tsc"
npm i express swagger-ui-express zod dotenv @prisma/client@7.10.1 @prisma/adapter-pg@7.10.1
npm i -D prisma@7.10.1 tsx typescript @types/express @types/node @types/swagger-ui-express

# ขั้น 2 (หลังสร้าง .env, prisma.config.ts, prisma/schema.prisma)
npx prisma migrate dev --name init
npx prisma generate

# ขั้น 3-5 (หลังสร้างไฟล์ใน src/)
npx tsc
npm run dev
```

## error ที่เจอบ่อย

| อาการ | สาเหตุ | แก้ |
|-------|--------|-----|
| `Cannot find module '../generated/prisma/client.js'` | ยังไม่ generate | `npx prisma generate` |
| `The datasource property 'url' is no longer supported` | ใส่ `url` ใน `schema.prisma` (สไตล์ Prisma เก่า) | ลบออก ใช้ `prisma.config.ts` |
| `PrismaClient was instantiated without any options. A driver adapter is required` | ไม่ได้ส่ง `adapter` | ตรวจ `src/db.ts` ให้ตรงกับด้านบน |
| `npm ls` เตือน invalid / peer version ไม่ตรง | เผลอ `npm i prisma@latest` ได้ v8 rc | `npm i prisma@7.10.1 @prisma/client@7.10.1 @prisma/adapter-pg@7.10.1` ใหม่ |
| `P1001: Can't reach database server` | Docker ไม่ได้รัน / DB `shop` ยังไม่สร้าง | ขั้น 0 |
| `ERR_MODULE_NOT_FOUND` ตอน import | import ไม่ลงท้าย `.js` | เติม `.js` เช่น `"./db.js"` |
| `EADDRINUSE: address already in use :::3000` | มี server เก่ารันค้างอยู่ | ปิด terminal เก่า หรือ `lsof -i :3000` แล้ว `kill <PID>` |
| `curl` ได้ `Cannot GET /docs/` | ยังไม่ได้เพิ่ม `app.use("/docs", ...)` ใน `index.ts` | ทำขั้น 5 |

## ท้าทายต่อ

- เพิ่มฟิลด์ `category` ใน `schema.prisma` + filter `GET /products?category=...` (แก้ schema แล้วอย่าลืม `migrate dev` และ `generate`)
- pagination `?page=1&limit=10` (`take` / `skip` ใน `findMany`)
- เขียน `prisma/seed.ts` ใส่สินค้าตัวอย่าง 20 รายการ
