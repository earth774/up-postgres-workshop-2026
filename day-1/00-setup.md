# Setup: PostgreSQL (Docker) + OpenCode (ฟรี)

> Workshop PostgreSQL — วิศวกรรมคอมพิวเตอร์ มหาวิทยาลัยพะเยา

## สิ่งที่ต้องมี

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (หรือ Docker Engine + Compose)
- Terminal

ตรวจสอบ:

```bash
docker --version
docker compose version
```

## 1. PostgreSQL ด้วย Docker Compose

ไฟล์ [`docker-compose.yml`](./docker-compose.yml) อยู่ในโฟลเดอร์นี้

```bash
cd day-1
docker compose up -d
```

ตรวจสอบว่าพร้อมใช้ (สถานะต้องเป็น `healthy`):

```bash
docker compose ps
```

### ข้อมูลเชื่อมต่อ

| รายการ   | ค่า         |
|----------|-------------|
| Host     | `localhost` |
| Port     | `5433` (host) → `5432` ใน container |
| User     | `postgres`  |
| Password | `postgres`  |
| Database | `postgres` (ฐาน `workshop` สร้างเองใน `01-crud.md`) |

### เปิด psql

ไม่ต้องติดตั้ง `psql` บนเครื่อง ใช้ผ่าน container:

```bash
docker compose exec postgres psql -U postgres
```

ลองทดสอบ:

```sql
SELECT version();
\q
```

### คำสั่งที่ใช้บ่อย

```bash
docker compose stop          # หยุด (ข้อมูลยังอยู่)
docker compose start         # เริ่มใหม่
docker compose down          # ลบ container (ข้อมูลยังอยู่ใน volume)
docker compose down -v       # ลบทุกอย่างรวมข้อมูล — เริ่มใหม่หมด
```

### แก้ปัญหา

- **port 5433 ถูกใช้อยู่** — เปลี่ยนเลขหน้าใน `"5433:5432"` ของ `docker-compose.yml` เป็นเลขอื่น (เช่น `5434`) แล้ว `docker compose up -d` และใช้ port นั้นเชื่อมต่อ (รวมถึง `DATABASE_URL` ของ day-2)
- **`FATAL: role "postgres" does not exist`** — ต่อเข้า Postgres ตัวอื่นในเครื่อง (เช่น Homebrew บน port `5432`) ไม่ใช่ container ตรวจสอบว่าใช้ port `5433`:

  ```bash
  psql -h localhost -p 5433 -U postgres        # ต้องใช้ -p 5433 ไม่ใช่ 5432
  lsof -nP -iTCP:5432 -sTCP:LISTEN             # ดูว่า port 5432 มี Postgres ตัวอื่นรันอยู่ไหม
  ```

  หรือข้ามปัญหา ใช้ `docker compose exec postgres psql -U postgres` (เข้าตรงใน container ไม่ผ่าน port)
- **ลืมรหัส/อยากล้างข้อมูล** — `docker compose down -v` แล้ว `up -d` ใหม่

> ⚠️ รหัสผ่าน `postgres` ใช้สำหรับเรียนบนเครื่องตัวเองเท่านั้น ห้ามใช้กับระบบจริง

## 2. OpenCode (AI coding agent ใน terminal — ใช้ฟรีได้)

[OpenCode](https://opencode.ai) เป็น AI agent ที่รันใน terminal ใช้ช่วยเขียน/อธิบาย SQL ได้ มีโมเดลฟรีให้ใช้โดยไม่ต้องใส่บัตรเครดิต

### ติดตั้ง (เลือกอย่างใดอย่างหนึ่ง)

```bash
# ทุกระบบ (macOS / Linux / WSL)
curl -fsSL https://opencode.ai/install | bash

# macOS (Homebrew)
brew install sst/tap/opencode

# มี Node.js อยู่แล้ว
npm i -g opencode-ai
```

ตรวจสอบ:

```bash
opencode --version
```

### เริ่มใช้งาน

```bash
cd up-postgres-workshop-2026
opencode
```

1. พิมพ์ `/models` เพื่อดูรายการโมเดล
2. เลือกโมเดลที่ติดป้าย **free** (ใช้ได้เลย ไม่ต้องมี API key)
3. ลองถาม: `อธิบาย day-1/01-crud.md ให้หน่อย` หรือ `เขียน SQL สร้างตาราง students`

> 💡 รายชื่อโมเดลฟรีเปลี่ยนได้ตามช่วงเวลา ให้ดูจาก `/models` เป็นหลัก
>
> ⚠️ โมเดลฟรีบางตัวอาจนำข้อมูลที่ส่งไปใช้ปรับปรุงโมเดล — อย่าใส่รหัสผ่านหรือข้อมูลส่วนตัวใน prompt

## เช็คลิสต์ก่อนเริ่ม `01-crud.md`

- [ ] `docker compose ps` แสดง `healthy`
- [ ] `docker compose exec postgres psql -U postgres` เข้าได้
- [ ] `opencode --version` แสดงเวอร์ชัน
