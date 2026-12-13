# Day 2 · Project 1 — Products API (Express + Prisma + Swagger)

> สร้าง REST API จัดการสินค้า (CRUD) บน PostgreSQL ทีละขั้น โดยให้ **OpenCode (โมเดลฟรี)** ช่วยเขียน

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

## วิธีสั่ง OpenCode ให้ได้ผล (โมเดลฟรี)

โมเดลฟรีเล็กกว่าและ "ความรู้เก่า" กว่า โดยเฉพาะ **Prisma 7 ที่ต่างจากเวอร์ชันเก่ามาก** (ต้องมี `prisma.config.ts`, driver adapter, ไม่ใส่ `url` ใน schema) ถ้าปล่อยให้เดา มันจะเขียน Prisma 5/6 ออกมาแล้ว error

กฎ 7 ข้อ:

1. **ทีละขั้น ทีละ prompt** — อย่าสั่ง "ทำทั้งโปรเจกต์" ให้จบในครั้งเดียว
2. **เริ่มขั้นใหม่ด้วย `/new`** — context สั้น โมเดลฟรีไม่หลง
3. **ระบุไฟล์เป๊ะ ๆ** — ใช้ `@src/db.ts` อ้างไฟล์ ไม่ใช่ "ไฟล์ที่ทำเมื่อกี้"
4. **ล็อกเวอร์ชัน Prisma** — บอก `prisma@7.10.1` ตรง ๆ (ตัวอื่นใช้ล่าสุดได้) และสั่ง "ห้ามใช้ `prisma init`" (มันสร้างไฟล์เกินจำเป็น)
5. **แปะโค้ดอ้างอิงใน prompt** สำหรับส่วนที่โมเดลมักผิด (config, adapter) — โมเดลลอกถูกกว่าเดาถูก
6. **ใส่ "เสร็จเมื่อ…"** เป็นคำสั่งที่รันตรวจได้ (`npx tsc`, `curl ...`)
7. **ห้ามทำเกิน** — ปิดท้ายทุก prompt ว่า "ห้ามแก้ไฟล์อื่น ห้ามเพิ่ม library"

ใช้ **Plan mode** (กด `Tab` สลับ Plan/Build) ให้มันเสนอแผนก่อนในขั้นที่ซับซ้อน (ขั้น 4–5) แล้วค่อยสลับ Build

โครง prompt ที่ใช้ซ้ำได้:

```text
บริบท:  <สิ่งที่มีอยู่แล้ว / ไฟล์ที่เกี่ยวข้อง>
งาน:    <ทำอะไร ไฟล์ไหน>
กติกา:  <เวอร์ชัน, สไตล์, สิ่งที่ห้าม>
เสร็จเมื่อ: <คำสั่งตรวจ + ผลที่ควรเห็น>
```

> ถ้าโมเดลทำผิดซ้ำ 2 รอบ อย่าเถียงต่อ — `/new` แล้วแปะ **error จริง + ไฟล์ที่ผิด** ให้ใหม่ หรือเปลี่ยนโมเดลด้วย `/models`

---

## ขั้น 0 — เตรียม Postgres + โฟลเดอร์

ใช้ compose จาก day-1 (ต้องรันอยู่) แล้วสร้างฐานข้อมูล `shop`:

```bash
cd day-1 && docker compose up -d && cd ..
docker compose -f day-1/docker-compose.yml exec postgres psql -U postgres -c "CREATE DATABASE shop;"

mkdir -p day-2/products-api && cd day-2/products-api
npm init -y
git init   # ถ้ายังไม่ใช่ git repo ให้ OpenCode ใช้ย้อนกลับได้
opencode
```

ใน OpenCode พิมพ์ `/init` ให้สร้าง `AGENTS.md` แล้ว **เปิดไฟล์แก้เอง** ให้มีกฎถาวรนี้ (โมเดลอ่านทุกครั้ง ไม่ต้องพิมพ์ซ้ำ):

```md
# กติกาโปรเจกต์
- Node 22+, TypeScript 7, ESM (`"type": "module"`), import ลงท้าย `.js`
- Express 5, Prisma 7.10.1 (+ @prisma/adapter-pg 7.10.1), Zod 4, swagger-ui-express
- ห้ามใช้ `prisma@latest` (ชี้ไป v8 rc ที่ไม่ตรงกับ client) ต้องล็อก 7.10.1 ทั้ง prisma, @prisma/client, @prisma/adapter-pg
- Prisma 7: ใช้ `prisma.config.ts`; generator `prisma-client` output `generated/prisma`;
  datasource ใน schema ไม่มี `url`; สร้าง client ผ่าน `PrismaPg` adapter
- ห้ามรัน `prisma init` ห้ามเพิ่ม library นอกรายการ ห้ามแก้ไฟล์ที่ไม่ได้ถูกสั่ง
- โค้ดสั้น ไม่ต้อง abstraction เกินจำเป็น
```

---

## ขั้น 0.5 — ตั้งค่า AGENTS.md · Skill · Agent

โมเดลฟรี "ลืมง่าย" — ยิ่งเก็บกติกาไว้ในไฟล์ที่ OpenCode โหลดให้เอง ยิ่งไม่ต้องพิมพ์ซ้ำทุก prompt มี 3 ชั้น แยกตาม **โหลดเมื่อไหร่**:

| ชั้น | ไฟล์ | โหลดเมื่อ | ใช้กับ |
|------|------|-----------|--------|
| `AGENTS.md` | `AGENTS.md` (root โปรเจกต์) | **ทุกครั้ง** ที่เริ่มเซสชัน | กฎสั้น ๆ ที่ต้องรู้เสมอ (เวอร์ชัน, ข้อห้าม) |
| Skill | `.opencode/skills/<ชื่อ>/SKILL.md` | **เมื่อเกี่ยว** — โมเดลเห็นแค่ `description` แล้วโหลดเนื้อหาเอง | ความรู้/โค้ดอ้างอิงยาว ๆ เฉพาะงาน |
| Agent | `.opencode/agents/<ชื่อ>.md` | **เมื่อเรียก** — รันใน session ย่อย context สะอาด | งานแยกที่ต้องจำกัดสิทธิ์ เช่น รีวิวอย่างเดียว |

หลักเลือก: กฎ 1–2 บรรทัดที่ใช้ทุกงาน → `AGENTS.md` · โค้ด/ขั้นตอนยาวที่ใช้บางงาน → Skill · งานที่อยากให้ "ทำคนเดียว ห้ามแก้ไฟล์" → Agent

> ทำขั้นนี้ครั้งเดียวต่อโปรเจกต์ แล้วค่อยเริ่มขั้น 1 — ใช้ OpenCode v2 (ตรวจแล้วกับ v2.5.1) ชื่อโฟลเดอร์เป็น **พหูพจน์**: `skills/`, `agents/`

### 1) `AGENTS.md` — กฎถาวร

มีอยู่แล้วจากขั้น 0 (`/init` แล้วแก้เอง) เสริมเรื่องที่ควรรู้:

- เก็บให้ **สั้น** — ทุกบรรทัดถูกส่งให้โมเดลทุก prompt ของทุกเซสชัน (กินโควตาโมเดลฟรี) ของยาวย้ายไป Skill
- ถ้ามีทั้ง `AGENTS.md` และ `CLAUDE.md` ในโฟลเดอร์เดียวกัน OpenCode ใช้ **`AGENTS.md`** (ไม่มี `AGENTS.md` ถึงจะอ่าน `CLAUDE.md`)
- กฎส่วนตัวใช้ทุกโปรเจกต์ → `~/.config/opencode/AGENTS.md` (ไม่ต้อง commit)
- แยกไฟล์กฎเพิ่มได้ใน `opencode.json`:

```json
{ "instructions": ["docs/guidelines/*.md"] }
```

### 2) Skill — ความรู้ Prisma 7 ที่โหลดเมื่อต้องใช้

ปัญหาหลักของโปรเจกต์นี้คือโมเดลเขียน Prisma เก่า — ย้ายโค้ดอ้างอิงจากขั้น 2–3 มาเป็น Skill แล้วไม่ต้องแปะใน prompt ทุกรอบ

สร้าง `.opencode/skills/prisma7/SKILL.md`:

````md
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
````

ข้อควรรู้:

- **รหัส (ID) ของ skill มาจากชื่อโฟลเดอร์** → `prisma7` (ไม่ใช่ `name`) ตั้งเป็นตัวพิมพ์เล็ก/ขีดกลาง
- `description` สำคัญที่สุด — โมเดลเห็นแค่บรรทัดนี้ ตัดสินใจว่าจะโหลดหรือไม่ เขียนให้บอก **เมื่อไหร่ต้องใช้** (ไม่มี `description` = โมเดลไม่รู้ว่ามี skill นี้)
- สั่งโหลดเองได้โดยพิมพ์ `@prisma7` ใน prompt — ชัวร์กว่ารอโมเดลเลือกเอง (โมเดลฟรีมักลืม)
- ตอนนี้ prompt ขั้น 2–3 ย่อได้เหลือ: `ทำตาม @prisma7 สร้าง prisma.config.ts, schema.prisma (model Product ตามด้านล่าง), src/db.ts แล้วรัน migrate + generate`

### 3) Agent — `reviewer` อ่านอย่างเดียว

Agent คือ "โมเดลอีกตัวพร้อมคำสั่งและสิทธิ์ของตัวเอง" ตัวนี้ตรวจโค้ดเทียบ `AGENTS.md` โดย **แก้ไฟล์ไม่ได้** — ใช้ก่อน commit ทุกขั้น

สร้าง `.opencode/agents/reviewer.md`:

```md
---
description: Read-only reviewer. Checks code against AGENTS.md rules and runs npx tsc. Use before committing a step.
mode: subagent
permissions:
  - action: edit
    resource: "*"
    effect: deny
---

คุณคือผู้ตรวจโค้ด ห้ามแก้ไฟล์ใด ๆ
1. อ่าน AGENTS.md แล้วตรวจไฟล์ที่เปลี่ยน (`git diff`) ว่าฝ่าฝืนกฎข้อไหน
   (import ไม่ลงท้าย .js, ใส่ url ใน schema, ใช้ library นอกรายการ, แก้ไฟล์ที่ไม่ได้สั่ง)
2. รัน `npx tsc`
3. รายงานเป็นรายการ: `ไฟล์:บรรทัด — ปัญหา — วิธีแก้` ถ้าไม่พบให้ตอบ "ผ่าน"
```

เรียกใช้ — พิมพ์ในแชทปกติ:

```text
ใช้ reviewer subagent ตรวจงานที่เพิ่งทำ
```

ข้อควรรู้:

- `mode: subagent` = รันใน session ย่อย context ใหม่ แล้วส่งผลสรุปกลับมา (context หลักไม่บวม)
- `permissions` เป็น **ลิสต์ของ `action` / `resource` / `effect`** (`allow` | `ask` | `deny`) กฎท้ายสุดที่ตรงชนะ — อย่าใช้ `tools:` / `permission:` แบบเวอร์ชันเก่า
- `description` ก็เหมือน skill: โมเดลหลักใช้ตัดสินใจว่าเมื่อไหร่ควรเรียก
- ไม่ระบุ `model` = ใช้โมเดลเดียวกับแชทหลัก อยากใช้ตัวอื่นใส่ `model: provider/model`
- ตรวจว่าโหลดสำเร็จ: `opencode debug agents` ต้องเห็น `"id": "reviewer"`

### เพิ่มเครื่องมือสำหรับขั้น 2–6

เลือกติดตั้งเพียงวิธีเดียว หลังจากสร้าง `reviewer` แล้ว

**วิธีที่ 1 — คัดลอกไฟล์ที่เตรียมไว้** จาก [products-api-tools](./products-api-tools/) รันใน `day-2/products-api` โดย `-n` จะเก็บไฟล์เดิมไว้หากชื่อซ้ำ

```bash
cp -Rn ../products-api-tools/skills ../products-api-tools/agents .opencode/
```

**วิธีที่ 2 — สร้างเองจากบทเรียน** หากมีเฉพาะไฟล์บทเรียนนี้ ให้สร้างโฟลเดอร์ก่อน แล้วคัดลอกแต่ละบล็อกลงไฟล์ตามชื่อ รวมเครื่องหมาย `---` ทั้งสองบรรทัด

```bash
mkdir -p .opencode/skills/rest-api .opencode/skills/api-testing .opencode/skills/swagger .opencode/agents
```

#### ขั้น 2 และ 6 · ตรวจ schema และวิเคราะห์ query

สร้าง `.opencode/agents/db-expert.md`

```md
---
description: Review PostgreSQL schema, migrations and Prisma queries without execution.
mode: subagent
permissions:
  - action: edit
    resource: "*"
    effect: deny
  - action: bash
    resource: "*"
    effect: deny
---

อ่าน prisma/schema.prisma และ migration SQL ถ้ามี src/products.ts ให้อ่าน query ด้วย
อธิบายเป็นภาษาไทยว่าชนิดข้อมูล ค่าเริ่มต้น และ constraint ใด PostgreSQL บังคับจริง แยกจากกฎใน Zod
ตรวจ index ที่มีอยู่ก่อนเสนอเพิ่ม อ้าง query ที่จะได้ประโยชน์และต้นทุนตอนเขียนข้อมูล
ยกตัวอย่าง EXPLAIN ANALYZE สำหรับ SELECT ให้ผู้เรียนลองเอง ห้ามอ้างผลที่ไม่ได้วัด ห้ามแก้ไฟล์หรือเชื่อมฐานข้อมูล
```

#### ขั้น 4 · เขียน CRUD และตรวจข้อมูล

สร้าง `.opencode/skills/rest-api/SKILL.md`

```md
---
name: rest-api
description: Build or review Express 5 Products CRUD with Zod 4 and Prisma 7.
---

อ่าน src/db.ts และ prisma/schema.prisma ก่อนเขียน Router
- POST ใช้ safeParse ตรวจ name ไม่ว่าง, price เป็นตัวเลข >= 0, stock เป็นจำนวนเต็ม >= 0 ถ้ามี, description เป็น string ถ้ามี ให้ DB ตั้งค่า stock เอง
- PATCH ใช้ .partial() และส่งเฉพาะ parsed.data ห้ามเติมค่า default ทับข้อมูลเดิม
- body ผิดตอบ 400 พร้อม error.flatten() ส่วน id ที่ไม่ใช่เลขล้วนตอบ 404
- GET รายการเรียง id จากน้อยไปมาก, GET รายตัวที่ไม่พบตอบ 404
- POST สำเร็จตอบ 201, GET และ PATCH ตอบ 200, DELETE ตอบ 204 ไม่มี body
- update/delete ให้ตอบ 404 เฉพาะ Prisma P2025 โยน error อื่นต่อให้ Express
- ตรวจด้วย npx tsc และลอง PATCH เฉพาะ stock แล้วตรวจว่า price คงเดิม
```

#### ขั้น 4.5 · กำหนดกรณีทดสอบ

สร้าง `.opencode/skills/api-testing/SKILL.md`

```md
---
name: api-testing
description: Run local Products API smoke tests with curl and verify status and JSON.
---

ใช้ curl -sS -w '\n%{http_code}\n' กับ http://localhost:3000/products เท่านั้น
ส่ง Content-Type: application/json เมื่อมี body ใช้ชื่อสินค้าที่ไม่ซ้ำในแต่ละรอบ
1. POST {"name":"qa-<รหัสรอบ>","price":99.5,"stock":10} คาด 201 ตรวจ price เป็น "99.5" เก็บ id จาก response ที่ชื่อตรงเท่านั้น
2. GET รายการและ GET /<id> คาด 200 ทั้งคู่และพบสินค้าที่สร้าง
3. PATCH /<id> ด้วย {"stock":7} คาด 200 แล้ว GET ซ้ำตรวจ stock เป็น 7 และราคาเดิม
4. POST แยกสามครั้งด้วย {"price":1}, {"name":"qa-<รหัสรอบ>-a","price":-1}, {"name":"qa-<รหัสรอบ>-b","price":1,"stock":1.5} คาด 400 ทุกครั้ง
5. ลบทุกแถวที่ยืนยันได้ว่าสร้างในรอบนี้ แม้บางเคสล้มเหลวหรือ POST ผิดรูปแบบกลับสร้างข้อมูลได้ DELETE /<id> คาด 204 ไม่มี body แล้ว GET /<id> คาด 404
ห้ามเดา id ถ้าไม่มี id ที่ยืนยันได้ให้ข้ามเคสที่ต้องใช้ แจ้งชื่อหรือ id ที่อาจตกค้าง
```

#### ขั้น 4.5 · รันทดสอบและรายงานผล

สร้าง `.opencode/agents/tester.md`

```md
---
description: Test the local Products API and report observed results.
mode: subagent
permissions:
  - action: edit
    resource: "*"
    effect: deny
  - action: bash
    resource: "*"
    effect: ask
---

โหลด skill api-testing แล้วทดสอบตามลำดับ ใช้ shell เฉพาะ curl ไปยัง API ในเครื่อง ห้ามแก้ไฟล์หรือใช้ SQL
รายงานตาราง method/path, expected, actual, PASS/FAIL/SKIP พร้อมเหตุผลและผลการล้างข้อมูล
ถ้าเรียก API ไม่ได้ให้แจ้งข้อผิดพลาด ห้ามสรุปว่าผ่านโดยไม่ได้รัน
```

#### ขั้น 5 · เขียนเอกสาร API

สร้าง `.opencode/skills/swagger/SKILL.md`

```md
---
name: swagger
description: Document Products routes in a handwritten OpenAPI 3.0.3 object.
---

อ่าน src/products.ts เทียบกับ src/index.ts แล้วเขียน src/openapi.ts
- ระบุ path เต็มทั้ง 5 operations และ id เป็น required integer path parameter
- POST ใช้ ProductInput บังคับ name และ price ส่วน PATCH ใช้ ProductPatch ทุกฟิลด์ optional ใช้ properties ชุดเดียวกันตาม Zod
- ตัวอย่าง POST {"name":"Keyboard","price":99.5} และ PATCH {"stock":7}
- Product ตอบ price เป็น string เช่น "99.5", description nullable และวันที่เป็น date-time
- GET รายการเป็น array ตรวจรหัสสำเร็จและ 400/404 ตามแต่ละ route ห้ามใส่ content ให้ 204
```

#### ตรวจหลังติดตั้งด้วยวิธีที่เลือก

เปิด OpenCode ใหม่ แล้วรันคำสั่งนี้ใน terminal จากโฟลเดอร์โปรเจกต์

```bash
opencode debug agents
```

ตรวจว่ามี `reviewer`, `db-expert` และ `tester` จากนั้นลองพิมพ์ในแชท

```text
โหลด skill api-testing แล้วสรุปว่าต้องใช้ id จากไหน และต้องทำอย่างไรถ้า POST ไม่คืน id
ยังไม่ต้องรันคำสั่งหรือแก้ไฟล์
```

คำตอบควรระบุว่าใช้ id จาก POST ของรอบนี้ที่ตรวจชื่อแล้วเท่านั้น ถ้ายืนยันไม่ได้ให้ข้ามเคสที่ต้องใช้ id และรายงานข้อมูลที่อาจตกค้าง

### commit ไฟล์เหล่านี้ไหม

```bash
git add AGENTS.md .opencode && git commit -m "chore: add project rules, OpenCode skills and agents"
```

commit ได้ — กฎและ skill เป็นของโปรเจกต์ ทุกคนในทีมได้ชุดเดียวกัน (ต่างจาก `.env`)

---

## ขั้น 1 — ติดตั้ง package + TypeScript

**Prompt**

```text
งาน: ติดตั้ง package ในโฟลเดอร์นี้ ตามนี้เท่านั้น
  npm pkg set type=module
  npm i express swagger-ui-express zod dotenv @prisma/client@7.10.1 @prisma/adapter-pg@7.10.1
  npm i -D prisma@7.10.1 tsx typescript @types/express @types/node @types/swagger-ui-express
สร้าง tsconfig.json (target ES2022, module NodeNext, moduleResolution NodeNext, strict, esModuleInterop,
skipLibCheck, noEmit, include ["src","prisma.config.ts"])
เพิ่ม scripts ใน package.json: dev = "tsx watch src/index.ts", build = "tsc"
กติกา: ห้ามรัน prisma init ห้ามสร้างไฟล์อื่น
เสร็จเมื่อ: npm ls prisma @prisma/client @prisma/adapter-pg แสดง 7.10.1 ทั้ง 3 ตัว
```

เฉลย `tsconfig.json`:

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

เพิ่ม `.gitignore`:

```gitignore
node_modules
generated
.env
```

---

## ขั้น 2 — Prisma: schema + config + migrate

**Prompt** (ขั้นนี้ผิดบ่อยที่สุด — แปะโค้ดให้ลอก)

```text
งาน: สร้าง 3 ไฟล์นี้ แล้วรัน migrate
กติกา: Prisma 7 — เนื้อหาไฟล์ต้องเหมือนด้านล่างทุกตัวอักษร ห้ามใส่ url ใน schema.prisma

--- .env ---
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/shop"

--- prisma.config.ts ---
import "dotenv/config";
import { defineConfig } from "prisma/config";
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL! },
});

--- prisma/schema.prisma ---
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

แล้วรันตามลำดับ:
  npx prisma migrate dev --name init
  npx prisma generate
เสร็จเมื่อ: เห็นโฟลเดอร์ prisma/migrations/*_init และ generated/prisma
```

> Prisma 7 `migrate dev` **ไม่ generate client ให้อัตโนมัติ** (ต่างจากเวอร์ชันเก่า) ต้องรัน `npx prisma generate` เองทุกครั้งที่แก้ schema — ลืมแล้วขั้น 3 จะ error `Cannot find module '../generated/prisma/client.js'`

ตรวจเอง:

```bash
docker compose -f ../../day-1/docker-compose.yml exec postgres psql -U postgres -d shop -c '\d "Product"'
```

> เทียบกับ day-1: `price` ใช้ `Decimal(10,2)` = `NUMERIC(10,2)` (เงินห้ามใช้ float), `updatedAt` Prisma เติมให้เอง

**ลองเรียก [db-expert](./products-api-tools/agents/db-expert.md)** แล้วเทียบคำตอบกับผล `\d` ด้านบน

```text
@db-expert อ่าน @prisma/schema.prisma และ migration SQL
ถ้า INSERT โดยตรง PostgreSQL กัน price ติดลบหรือไม่ ชี้หลักฐานและอธิบายว่า default ต่างจาก constraint อย่างไร
```

---

## ขั้น 3 — Express เปล่า + เชื่อม DB

**Prompt**

```text
บริบท: มี generated/prisma แล้ว (ขั้นก่อน)
งาน: สร้าง 2 ไฟล์
1) src/db.ts — export const prisma โดยใช้ PrismaPg adapter:
     import "dotenv/config";
     import { PrismaPg } from "@prisma/adapter-pg";
     import { PrismaClient } from "../generated/prisma/client.js";
     const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
     export const prisma = new PrismaClient({ adapter });
2) src/index.ts — Express app, app.use(express.json()), listen port 3000,
   log "http://localhost:3000/docs"
เสร็จเมื่อ: npx tsc ไม่มี error และ npm run dev ขึ้นข้อความ log
```

เฉลย `src/index.ts` (ขั้นนี้):

```ts
import express from "express";

const app = express();
app.use(express.json());

app.listen(3000, () => console.log("http://localhost:3000/docs"));
```

---

## ขั้น 4 — CRUD สินค้า (`src/products.ts`)

แนะนำ: เริ่มด้วย **Plan mode** ให้บอกแผน endpoint + validation ก่อน แล้วสลับ Build

**Prompt**

```text
โหลด skill rest-api ก่อนเขียน route
บริบท: @src/db.ts export prisma, @src/index.ts เป็น Express app
งาน: สร้าง src/products.ts export const products = Router() มี 5 route:
  GET    /        → prisma.product.findMany (orderBy id asc)
  GET    /:id     → findUnique, ไม่เจอ 404 {error:"not found"}
  POST   /        → validate ด้วย Zod: name string min1, description string optional,
                    price number >=0, stock int >=0 optional (ห้ามใช้ .default(0) ใน Zod เพราะ DB มี default อยู่แล้ว); ไม่ผ่าน 400 + error.flatten(); ผ่าน 201
  PATCH  /:id     → schema เดียวกันแต่ .partial(); ไม่เจอ 404
  DELETE /:id     → สำเร็จ 204, ไม่เจอ 404
กติกา: id ที่ไม่ใช่ตัวเลขล้วน → 404; update/delete ตอบ 404 เฉพาะ P2025 ส่วน error อื่นให้ throw ต่อ
แล้วใน src/index.ts เพิ่ม app.use("/products", products)
ห้ามแก้ไฟล์อื่น ห้ามเพิ่ม library
เสร็จเมื่อ: npx tsc ผ่าน
```

เฉลย `src/products.ts`:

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
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "P2025")) throw error;
    res.status(404).json({ error: "not found" });
  }
});

products.delete("/:id", async (req, res) => {
  const id = idOf(req.params.id);
  if (Number.isNaN(id)) return res.status(404).json({ error: "not found" });
  try {
    await prisma.product.delete({ where: { id } });
    res.status(204).end();
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "P2025")) throw error;
    res.status(404).json({ error: "not found" });
  }
});
```

**ทดสอบด้วย curl** (รัน `npm run dev` ไว้อีก terminal):

```bash
H='content-type: application/json'; U=localhost:3000/products
curl -s -X POST $U -H "$H" -d '{"name":"Keyboard","price":99.5,"stock":10}'
echo "ใส่ id จาก POST ที่เพิ่งสำเร็จ (201)"
read -r ID
if [[ "$ID" =~ ^[0-9]+$ ]]; then
curl -s $U
curl -s -X PATCH $U/$ID -H "$H" -d '{"stock":7}'
curl -s -X POST $U -H "$H" -d '{"name":""}'          # ต้องได้ 400
curl -s -w " %{http_code}\n" -X DELETE $U/$ID          # ต้องได้ 204
curl -s -w " %{http_code}\n" $U/$ID                    # ต้องได้ 404
fi
```

> ⚠️ `price` ตอบกลับเป็น **string** (`"99.5"`) — Prisma `Decimal` แปลงเป็น JSON แบบนั้นเพื่อกันเลขเพี้ยน นี่ไม่ใช่บั๊ก

---

## ขั้น 4.5 — ให้ [tester](./products-api-tools/agents/tester.md) ทดสอบ CRUD

เปิด `npm run dev` ค้างไว้ ตรวจว่า API ชี้ไปฐานข้อมูลฝึกที่แยกจากข้อมูลจริง เพราะ [api-testing](./products-api-tools/skills/api-testing/SKILL.md) จะสร้าง แก้ และลบข้อมูล ตรวจคำสั่ง curl ก่อนอนุญาตทุกครั้ง

```text
@tester โหลด skill api-testing ทดสอบ http://localhost:3000/products
รายงาน PASS/FAIL/SKIP พร้อม status จริง และยืนยันว่าล้างข้อมูลทดสอบแล้ว
```

ถ้า FAIL ให้กลับไป Build พร้อมผลที่ผิด แก้เฉพาะสาเหตุแล้วเรียก tester ซ้ำ ถ้า SKIP ให้ตรวจว่าเซิร์ฟเวอร์รันอยู่และ POST คืน id ก่อนทดสอบใหม่

---

## ขั้น 5 — Swagger (`/docs`)

ใช้ OpenAPI เขียนมือเป็น object — เรียบง่าย ไม่ต้องพึ่ง comment/annotation ที่โมเดลฟรีชอบเขียนผิด

**Prompt**

```text
โหลด skill swagger ก่อนเขียนเอกสาร
บริบท: @src/products.ts มี 5 route (GET /, GET /:id, POST /, PATCH /:id, DELETE /:id) ที่ mount ที่ /products
งาน: สร้าง src/openapi.ts export const openapi เป็น OpenAPI 3.0.3 object อธิบาย 5 endpoint นี้
  - components.schemas: Product (id, name, description nullable, price string, stock, createdAt, updatedAt)
    ProductInput สำหรับ POST (required name, price) และ ProductPatch สำหรับ PATCH (ทุกฟิลด์ optional)
  - ทุก endpoint ที่มี :id ใส่ path parameter id (integer)
  - response ตามที่ route ส่งจริง: 200/201/204/400/404
แล้วใน src/index.ts เพิ่ม:
  import swaggerUi from "swagger-ui-express";
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapi));
กติกา: ไม่ใช้ swagger-jsdoc ไม่เพิ่ม library ห้ามแก้ src/products.ts
เสร็จเมื่อ: npx tsc ผ่าน และ curl -s -o /dev/null -w "%{http_code}" localhost:3000/docs/ ได้ 200
```

เปิด <http://localhost:3000/docs> กด **Try it out** ได้เลย

เฉลย `src/openapi.ts`:

```ts
const inputFields = {
  name: { type: "string", minLength: 1, example: "Keyboard" },
  description: { type: "string" },
  price: { type: "number", minimum: 0, example: 99.5 },
  stock: { type: "integer", minimum: 0, example: 10 },
};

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
        properties: inputFields,
      },
      ProductPatch: { type: "object", properties: inputFields },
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
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ProductPatch" } } } },
        responses: { 200: ok("updated"), 400: { description: "validation error" }, 404: notFound },
      },
      delete: { summary: "Delete product", parameters: [idParam], responses: { 204: { description: "deleted" }, 404: notFound } },
    },
  },
};
```

เฉลย `src/index.ts` สุดท้าย:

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

---

## ขั้น 6 — ตรวจงานก่อนส่ง

เรียกทีละตัว แล้วเทียบคำตอบกับโค้ดจริง

```text
@reviewer อ่าน @src/products.ts และ @src/openapi.ts เทียบทั้ง 5 route
ตรวจว่า PATCH รับ {"stock":7} ได้ แต่ POST ต้องมี name และ price แล้วรัน npx tsc
```

```text
@db-expert ตรวจ @src/products.ts กับ @prisma/schema.prisma
ถ้ามีสินค้าล้านแถว GET /products ที่เรียงตาม id มีต้นทุนอะไรบ้าง
เปรียบเทียบกับการดึง 10 แถวแรกและเขียน SELECT พร้อม EXPLAIN ANALYZE ให้ลองเอง
```

---

## โครงสร้างสุดท้าย

```text
day-2/products-api/
├─ AGENTS.md
├─ .opencode/
│  ├─ skills/prisma7/SKILL.md
│  ├─ skills/rest-api/SKILL.md
│  ├─ skills/api-testing/SKILL.md
│  ├─ skills/swagger/SKILL.md
│  ├─ agents/reviewer.md
│  ├─ agents/tester.md
│  └─ agents/db-expert.md
├─ prisma/schema.prisma, migrations/
├─ prisma.config.ts
├─ .env            (ห้าม commit)
├─ generated/      (ห้าม commit — `npx prisma generate` สร้างใหม่ได้)
└─ src/ index.ts  db.ts  products.ts  openapi.ts
```

## Prompt ซ่อมเมื่อพัง

```text
รัน <คำสั่ง> แล้วได้ error นี้:
<แปะ error เต็ม>
ไฟล์ที่เกี่ยวข้อง: @src/xxx.ts
หาสาเหตุหลักก่อน บอกสาเหตุ 1-2 บรรทัด แล้วแก้ให้น้อยที่สุด ห้ามเขียนไฟล์อื่นใหม่
```

error ที่เจอบ่อย:

| อาการ | สาเหตุ | แก้ |
|-------|--------|-----|
| `Cannot find module '../generated/prisma/client.js'` | ยังไม่ generate | `npx prisma generate` |
| `The datasource property 'url' is no longer supported` | โมเดลใส่ `url` ใน schema (สไตล์ Prisma เก่า) | ลบออก ใช้ `prisma.config.ts` |
| `PrismaClient was instantiated without any options. A driver adapter is required` | ลืมส่ง `adapter` | ดู `src/db.ts` |
| `npm ls` เตือน invalid / peer version ไม่ตรง | โมเดลรัน `npm i prisma@latest` ได้ v8 rc | ติดตั้ง `prisma@7.10.1 @prisma/client@7.10.1 @prisma/adapter-pg@7.10.1` ใหม่ |
| `P1001: Can't reach database server` | Docker ไม่ได้รัน / DB `shop` ยังไม่สร้าง | ขั้น 0 |
| `ERR_MODULE_NOT_FOUND` ตอน import | import ไม่ลงท้าย `.js` | เติม `.js` |

## ท้าทายต่อ (ทำเองด้วย prompt)

- เพิ่มฟิลด์ `category` + filter `GET /products?category=...`
- pagination `?page=1&limit=10`
- เขียน `seed` ใส่สินค้าตัวอย่าง 20 รายการ
