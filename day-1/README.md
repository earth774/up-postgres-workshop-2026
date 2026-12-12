# Day 1 — SQL พื้นฐานถึงขั้นสูง + ออกแบบฐานข้อมูล

> Workshop PostgreSQL — วิศวกรรมคอมพิวเตอร์ มหาวิทยาลัยพะเยา

## ลำดับเรียน

| # | ไฟล์ | เนื้อหา |
|---|------|---------|
| 0 | [`00-setup.md`](./00-setup.md) | ติดตั้ง PostgreSQL ด้วย Docker Compose + OpenCode (AI agent ใน terminal) |
| 1 | [`01-crud.md`](./01-crud.md) | `CREATE TABLE` / `INSERT` / `SELECT` / `UPDATE` / `DELETE` บนตารางเดียว |
| 2 | [`02-design-exercise.md`](./02-design-exercise.md) | โจทย์ออกแบบ DB ระบบจองห้องประชุม (เขียน DBML บน dbdiagram.io) |
| 3 | [`03-intermediate-sql.md`](./03-intermediate-sql.md) | `JOIN` / `LEFT JOIN` / subquery / `CASE` / CTE / window เบื้องต้น / `EXPLAIN` |
| 4 | [`03-advanced-sql.md`](./03-advanced-sql.md) | window ขั้นสูง / `FILTER` / `ROLLUP` / `LATERAL` / recursive CTE / materialized view / index |

ทำตามลำดับ แต่ละบทใช้ของบทก่อนหน้า

## ไฟล์ประกอบ

| ไฟล์ | ใช้ทำอะไร |
|------|-----------|
| [`docker-compose.yml`](./docker-compose.yml) | PostgreSQL 17, port `5433` (host), user/password `postgres` / `postgres` (ไม่สร้าง DB ให้ — บท 1 สอนสร้าง `workshop` เอง) |
| [`02-booking.dbml`](./02-booking.dbml) | ตัวอย่าง DBML ของระบบจองห้องประชุม (คู่กับ `02-design-exercise.md`) |
| [`03-movie-workshop-movielens.sql`](./03-movie-workshop-movielens.sql) | ข้อมูลหนังสำหรับบท 3–4: `genres` 20 แถว · `movies` 86,966 แถว · `ratings` 1,000,000 แถว (ชื่อหนัง/ปีจาก MovieLens 32M, คะแนนสร้างขึ้นเพื่อสอน) |

## เริ่มเร็ว

```bash
cd day-1
docker compose up -d
docker compose ps        # รอให้เป็น healthy
docker compose exec postgres psql -U postgres
```

โหลดข้อมูลหนัง (ทำเมื่อถึงบท 3 — ผลท้ายสคริปต์ต้องได้ `20 | 86966 | 1000000`, ขั้นตอนเต็มใน `03-intermediate-sql.md` Step 0):

```bash
docker compose exec -T postgres psql -U postgres < 03-movie-workshop-movielens.sql
```

## หลังจบ Day 1 ต้องทำได้

- รัน PostgreSQL ใน Docker และเชื่อมต่อด้วย `psql`
- เขียน CRUD บนตารางเดียว
- ดึงข้อมูลข้ามหลายตาราง สรุปผลด้วย `GROUP BY` และไม่นับซ้ำผิดแถว
- เขียน query ซับซ้อนให้อ่านง่ายด้วย CTE และ window function
- อ่าน `EXPLAIN` และรู้ว่าเมื่อไหร่ควรสร้าง index
- ออกแบบตารางพร้อมความสัมพันธ์จากโจทย์จริง
