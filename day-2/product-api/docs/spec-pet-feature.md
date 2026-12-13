# Spec: Pet Feature

ฟีเจอร์ CRUD ของสัตว์เลี้ยง (`Pet`) เพิ่มจาก Products API เดิม โดยใช้ stack และ pattern เดียวกัน:
Express 5, Zod 4, Prisma 7.10.1 (+ `PrismaPg` adapter), swagger-ui-express

## ภาพรวม

| ส่วน | ไฟล์ | รายละเอียด |
| --- | --- | --- |
| Data model | `prisma/schema.prisma` | เพิ่ม model `Pet` |
| Router | `src/pets.ts` (ใหม่) | CRUD 5 endpoints |
| Mount | `src/index.ts` | `app.use("/pets", pets)` |
| OpenAPI | `src/openapi.ts` | เพิ่ม paths และ schemas ของ Pet |

---

## 1. Data model (`prisma/schema.prisma`)

เพิ่มต่อจาก model `Product` เดิม (ไม่แก้ generator/datasource)

```prisma
model Pet {
  id        Int      @id @default(autoincrement())
  name      String
  age       Int
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

- `id` — autoincrement, primary key
- `name` — ชื่อสัตว์เลี้ยง (จำเป็น, trim แล้วห้ามว่าง, ไม่จำกัดความยาว, ซ้ำกันได้)
- `age` — อายุเป็นจำนวนเต็ม (ปี), ต้อง >= 0
- `createdAt` / `updatedAt` — ให้ DB/Prisma ตั้งค่าเอง ห้ามรับจาก body

ขั้นตอนหลังแก้ schema:

```bash
npx prisma migrate dev --name add_pet
npx prisma generate
```

> หมายเหตุ: `migrate` ไม่ generate client ให้ ต้องรัน `generate` เองทุกครั้ง

---

## 2. Router (`src/pets.ts`)

โครงสร้างเหมือน `src/products.ts` ทุกประการ ต่างแค่ชื่อ model และฟิลด์

```ts
import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

const petSchema = z.object({
  name: z.string().trim().min(1),
  age: z.number().int().min(0),
});

const isP2025 = (error: unknown) =>
  (error as { code?: string } | null)?.code === "P2025";

const parseId = (id: string) => {
  if (!/^\d+$/.test(id)) return null;
  const n = Number(id);
  return Number.isSafeInteger(n) ? n : null;
};

export const pets = Router();
```

### Endpoints

| Method | Path | Body | สำเร็จ | Error |
| --- | --- | --- | --- | --- |
| GET | `/pets` | — | `200` array เรียง `id` asc | — |
| GET | `/pets/:id` | — | `200` Pet | `404` |
| POST | `/pets` | `{ name, age }` | `201` Pet | `400` |
| PATCH | `/pets/:id` | `{ name?, age? }` | `200` Pet | `400`, `404` |
| DELETE | `/pets/:id` | — | `204` ไม่มี body | `404` |

### กติกาพฤติกรรม

- `POST` ตรวจด้วย `petSchema.safeParse(req.body)` — `name` ถูก trim แล้วต้องไม่ว่าง, `age` ต้องเป็นจำนวนเต็ม >= 0
- `name` ที่เป็นช่องว่างล้วน (`"   "`) → `400`; ค่าที่บันทึกคือค่าที่ trim แล้ว (`" Mochi "` → `"Mochi"`)
- `age` รับเฉพาะ JSON number ที่เป็นจำนวนเต็ม (ส่ง `"3"` เป็น string หรือ `1.5` → `400`)
- ฟิลด์เกินใน body (เช่น `color`) ถูกตัดทิ้งเงียบ ๆ ตาม default ของ Zod object
- `PATCH` ใช้ `petSchema.partial()` และส่งเฉพาะ `parsed.data` (ห้ามเติมค่า default ทับข้อมูลเดิม)
- `PATCH` ด้วย body ว่าง `{}` → `200` คืนข้อมูลเดิม (ไม่เปลี่ยนอะไร)
- body ผิด validation → `400` พร้อม `parsed.error.flatten()`
- `:id` ที่ไม่ใช่เลขล้วน หรือเลขล้วนแต่ใหญ่เกิน `Number.MAX_SAFE_INTEGER` → `404` (ไม่ต้อง query DB)
- `GET /:id` ที่ไม่พบ → `404`
- `PATCH` / `DELETE` จับเฉพาะ Prisma `P2025` → `404`; error อื่นโยนต่อให้ Express
- `DELETE` สำเร็จ → `204` และ `res.end()` ไม่มี body
- response ของ `404` คือ `{ "error": "not found" }`

### mount ใน `src/index.ts`

```ts
import { pets } from "./pets.js";

app.use("/pets", pets);
```

---

## 3. OpenAPI spec (`src/openapi.ts`)

เพิ่มใน object เดิม (ไม่ต้องเพิ่ม library) โดยใช้ `ValidationError` และ `NotFoundError` ที่มีอยู่แล้ว

### Paths

```js
"/pets": {
  get: {
    summary: "ดึงรายการสัตว์เลี้ยงทั้งหมด",
    operationId: "listPets",
    responses: {
      "200": {
        description: "รายการสัตว์เลี้ยงเรียงตาม id",
        content: {
          "application/json": {
            schema: { type: "array", items: { $ref: "#/components/schemas/Pet" } },
          },
        },
      },
    },
  },
  post: {
    summary: "สร้างสัตว์เลี้ยงใหม่",
    operationId: "createPet",
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/PetInput" },
          example: { name: "Mochi", age: 3 },
        },
      },
    },
    responses: {
      "201": {
        description: "สร้างสำเร็จ",
        content: {
          "application/json": { schema: { $ref: "#/components/schemas/Pet" } },
        },
      },
      "400": {
        description: "ข้อมูลไม่ผ่าน validation",
        content: {
          "application/json": { schema: { $ref: "#/components/schemas/ValidationError" } },
        },
      },
    },
  },
},
"/pets/{id}": {
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      description: "รหัสสัตว์เลี้ยง",
      schema: { type: "integer" },
    },
  ],
  get: {
    summary: "ดึงสัตว์เลี้ยงตาม id",
    operationId: "getPet",
    responses: {
      "200": {
        description: "พบสัตว์เลี้ยง",
        content: {
          "application/json": { schema: { $ref: "#/components/schemas/Pet" } },
        },
      },
      "404": {
        description: "ไม่พบสัตว์เลี้ยง",
        content: {
          "application/json": { schema: { $ref: "#/components/schemas/NotFoundError" } },
        },
      },
    },
  },
  patch: {
    summary: "แก้ไขสัตว์เลี้ยงบางฟิลด์",
    operationId: "updatePet",
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/PetPatch" },
          example: { age: 4 },
        },
      },
    },
    responses: {
      "200": {
        description: "แก้ไขสำเร็จ",
        content: {
          "application/json": { schema: { $ref: "#/components/schemas/Pet" } },
        },
      },
      "400": {
        description: "ข้อมูลไม่ผ่าน validation",
        content: {
          "application/json": { schema: { $ref: "#/components/schemas/ValidationError" } },
        },
      },
      "404": {
        description: "ไม่พบสัตว์เลี้ยง",
        content: {
          "application/json": { schema: { $ref: "#/components/schemas/NotFoundError" } },
        },
      },
    },
  },
  delete: {
    summary: "ลบสัตว์เลี้ยง",
    operationId: "deletePet",
    responses: {
      "204": { description: "ลบสำเร็จ (ไม่มี body)" },
      "404": {
        description: "ไม่พบสัตว์เลี้ยง",
        content: {
          "application/json": { schema: { $ref: "#/components/schemas/NotFoundError" } },
        },
      },
    },
  },
},
```

### Schemas

```js
Pet: {
  type: "object",
  required: ["id", "name", "age", "createdAt", "updatedAt"],
  properties: {
    id: { type: "integer", example: 1 },
    name: { type: "string", example: "Mochi", description: "ถูก trim แล้วตอนบันทึก" },
    age: { type: "integer", minimum: 0, example: 3 },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
  },
},
PetInput: {
  type: "object",
  required: ["name", "age"],
  properties: {
    name: { type: "string", minLength: 1, example: "Mochi", description: "trim ก่อนตรวจและบันทึก" },
    age: { type: "integer", minimum: 0, example: 3 },
  },
},
PetPatch: {
  type: "object",
  properties: {
    name: { type: "string", minLength: 1, description: "trim ก่อนตรวจและบันทึก" },
    age: { type: "integer", minimum: 0 },
  },
},
```

- ทุก operation ของ `/pets/{id}` ใช้ path parameter `id` เป็น required integer
- `204` ห้ามมี `content`
- ตรวจผลได้ที่ `http://localhost:3000/docs`

---

## 4. ขั้นตอนทดสอบ

### เตรียมความพร้อม

- `.env` มี `DATABASE_URL` ที่ต่อฐานข้อมูลได้
- รัน migration และ generate client แล้ว:

```bash
cd day-2/product-api
npx prisma migrate dev --name add_pet
npx prisma generate
```

- เปิดเซิร์ฟเวอร์ (ใช้ terminal แยก):

```bash
npm run dev
```

### 4.1 ตรวจ type และ build

```bash
npx tsc --noEmit
```

ต้องผ่านโดยไม่มี error

### 4.2 Smoke test ด้วย curl

ใช้ `curl -sS -w '\n%{http_code}\n'` ทุกครั้งเพื่อดู HTTP status ตามหลัง body
ตั้งค่าฐาน URL และชื่อที่ไม่ซ้ำในแต่ละรอบ:

```bash
BASE=http://localhost:3000/pets
NAME="qa-pet-$(date +%s)"
```

> ห้ามเดา `id` ให้ใช้ `id` จาก response ที่ `name` ตรงกับ `$NAME` เท่านั้น
> ถ้าไม่มี `id` ที่ยืนยันได้ ให้ข้ามเคสที่ต้องใช้ `id` แล้วแจ้งรายการที่อาจตกค้าง

**1) POST สร้างใหม่ — คาด `201`**

```bash
curl -sS -w '\n%{http_code}\n' -X POST "$BASE" \
  -H 'Content-Type: application/json' \
  -d "{\"name\":\"$NAME\",\"age\":3}"
```

ตรวจ: ได้ `id` เป็น integer, `age` = 3, มี `createdAt`/`updatedAt` รูปแบบ date-time

**2) GET รายการ และ GET รายตัว — คาด `200` ทั้งคู่**

```bash
curl -sS -w '\n%{http_code}\n' "$BASE"
curl -sS -w '\n%{http_code}\n' "$BASE/<ID>"
```

ตรวจ: พบรายการที่ชื่อ `$NAME` และรายการเรียงตาม `id` จากน้อยไปมาก

**3) PATCH บางฟิลด์ — คาด `200`**

```bash
curl -sS -w '\n%{http_code}\n' -X PATCH "$BASE/<ID>" \
  -H 'Content-Type: application/json' -d '{"age":4}'
curl -sS -w '\n%{http_code}\n' -X PATCH "$BASE/<ID>" \
  -H 'Content-Type: application/json' -d '{}'
```

แล้ว GET ซ้ำ ตรวจว่า `age` = 4, `name` คงเดิม และ `updatedAt` เปลี่ยนไป
เคส body `{}` ต้องได้ `200` และข้อมูลไม่เปลี่ยน

**4) POST ข้อมูลผิด validation — คาด `400` ทุกครั้ง**

```bash
curl -sS -w '\n%{http_code}\n' -X POST "$BASE" -H 'Content-Type: application/json' -d '{"age":3}'
curl -sS -w '\n%{http_code}\n' -X POST "$BASE" -H 'Content-Type: application/json' -d '{"name":"","age":3}'
curl -sS -w '\n%{http_code}\n' -X POST "$BASE" -H 'Content-Type: application/json' -d '{"name":"qa-bad","age":-1}'
curl -sS -w '\n%{http_code}\n' -X POST "$BASE" -H 'Content-Type: application/json' -d '{"name":"qa-bad","age":1.5}'
curl -sS -w '\n%{http_code}\n' -X POST "$BASE" -H 'Content-Type: application/json' -d '{"name":"qa-bad","age":"3"}'
curl -sS -w '\n%{http_code}\n' -X POST "$BASE" -H 'Content-Type: application/json' -d '{"name":"   ","age":3}'
```

ตรวจ: body มีรูป `{ "error": { "formErrors": [], "fieldErrors": {...} } }` จาก `error.flatten()`

> เคส `age` = 0 ต้องผ่าน (`201`) เพราะกติกาคือ `>= 0`
> เคส `name` = `"  $NAME  "` (มีช่องว่างหัวท้าย) ต้องผ่าน และ response ต้องมี `name` = `$NAME` (trim แล้ว)

**4b) ฟิลด์เกินถูกตัดทิ้ง — คาด `201`**

```bash
curl -sS -w '\n%{http_code}\n' -X POST "$BASE" \
  -H 'Content-Type: application/json' \
  -d "{\"name\":\"$NAME\",\"age\":3,\"color\":\"orange\"}"
```

ตรวจ: response ไม่มีฟิลด์ `color` และบันทึกสำเร็จ

**5) id ไม่ถูกต้อง / ไม่มีอยู่ — คาด `404`**

```bash
curl -sS -w '\n%{http_code}\n' "$BASE/999999"
curl -sS -w '\n%{http_code}\n' "$BASE/abc"
curl -sS -w '\n%{http_code}\n' "$BASE/99999999999999999999"
curl -sS -w '\n%{http_code}\n' -X PATCH "$BASE/999999" -H 'Content-Type: application/json' -d '{"age":1}'
curl -sS -w '\n%{http_code}\n' -X DELETE "$BASE/999999"
```

**6) DELETE — คาด `204` ไม่มี body แล้ว GET ซ้ำคาด `404`**

```bash
curl -sS -w '\n%{http_code}\n' -X DELETE "$BASE/<ID>"
curl -sS -w '\n%{http_code}\n' "$BASE/<ID>"
```

**7) เก็บกวาด**

ลบทุกแถวที่ยืนยันได้ว่าสร้างในรอบนี้ แม้บางเคสจะล้มเหลว (เช่น POST ผิดรูปแบบแต่กลับสร้างข้อมูลได้)
ถ้ามีข้อมูลตกค้างที่ลบไม่ได้ ให้แจ้งชื่อหรือ `id` ไว้ท้ายผลทดสอบ

### 4.3 ตรวจ OpenAPI / Swagger UI

เปิด `http://localhost:3000/docs` แล้วตรวจ:

- [ ] แสดง 5 operations ของ `/pets` และ `/pets/{id}` ครบ
- [ ] schemas `Pet`, `PetInput`, `PetPatch` ปรากฏใน Components
- [ ] `id` ของ `/pets/{id}` เป็น required path parameter ชนิด integer
- [ ] ลอง "Try it out" กับ POST → GET → PATCH → DELETE ได้ผลตรงกับข้อ 4.2
- [ ] operation `DELETE` แสดง `204` โดยไม่มี content

---

## Acceptance Criteria

- [ ] `npx prisma migrate dev --name add_pet` ผ่าน และตาราง `Pet` ถูกสร้าง
- [ ] `npx prisma generate` ผ่าน
- [ ] `npx tsc` ผ่าน ไม่มี type error
- [ ] `GET /pets` ตอบ array เรียงตาม `id`
- [ ] `POST /pets` ด้วย `{ "name": "Mochi", "age": 3 }` ตอบ `201`
- [ ] `POST /pets` ด้วย `{ "name": "", "age": -1 }` ตอบ `400`
- [ ] `POST /pets` ด้วย `{ "name": "   ", "age": 3 }` ตอบ `400`
- [ ] `POST /pets` ด้วย `{ "name": "  Mochi  ", "age": 3 }` ตอบ `201` และ `name` = `"Mochi"`
- [ ] `PATCH /pets/1` ด้วย `{ "age": 4 }` ตอบ `200` และ `name` คงเดิม
- [ ] `PATCH /pets/1` ด้วย `{}` ตอบ `200` และข้อมูลไม่เปลี่ยน
- [ ] `GET /pets/99999999999999999999` ตอบ `404`
- [ ] `GET /pets/999999` และ `PATCH`/`DELETE` id ที่ไม่มีอยู่ ตอบ `404`
- [ ] `DELETE /pets/1` ตอบ `204` ไม่มี body
- [ ] `/docs` แสดง 5 operations ของ Pet ครบ
