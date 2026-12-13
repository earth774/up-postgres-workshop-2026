# AGENTS.md

Workshop PostgreSQL (มหาวิทยาลัยพะเยา) — เอกสารการสอนภาษาไทยเป็นหลัก มีโค้ดจริงเพียงโปรเจกต์เดียวที่ `day-2/product-api`

## กติกาโปรเจกต์ (Products API)
- Node 22+, TypeScript 7, ESM (`"type": "module"`), import ลงท้าย `.js`
- Express 5, Prisma 7.10.1 (+ @prisma/adapter-pg 7.10.1), Zod 4, swagger-ui-express
- ห้ามใช้ `prisma@latest` (ชี้ไป v8 rc ที่ไม่ตรงกับ client) ต้องล็อก 7.10.1 ทั้ง prisma, @prisma/client, @prisma/adapter-pg
- Prisma 7: ใช้ `prisma.config.ts`; generator `prisma-client` output `generated/prisma`;
  datasource ใน schema ไม่มี `url`; สร้าง client ผ่าน `PrismaPg` adapter
- ห้ามรัน `prisma init` ห้ามเพิ่ม library นอกรายการ ห้ามแก้ไฟล์ที่ไม่ได้ถูกสั่ง
- โค้ดสั้น ไม่ต้อง abstraction เกินจำเป็น
