# SQL พื้นฐาน: CREATE / INSERT / SELECT / UPDATE / DELETE

> Workshop PostgreSQL — วิศวกรรมคอมพิวเตอร์ มหาวิทยาลัยพะเยา

## เป้าหมาย

หลังจบบทนี้ นักศึกษาต้องทำได้:

- สร้างตาราง (`CREATE TABLE`)
- เพิ่มข้อมูล (`INSERT`)
- ดึงข้อมูล (`SELECT`)
- แก้ข้อมูล (`UPDATE`)
- ลบข้อมูล (`DELETE`)

ห้าคำสั่งนี้เรียกรวมว่า **CRUD** = **C**reate, **R**ead, **U**pdate, **D**elete

| CRUD   | SQL                              |
|--------|----------------------------------|
| Create | `CREATE TABLE` (โครงสร้าง) / `INSERT` (ข้อมูล) |
| Read   | `SELECT`                         |
| Update | `UPDATE`                         |
| Delete | `DELETE`                         |

---

## เตรียมตัว

เปิด `psql` แล้วสร้างฐานข้อมูลสำหรับฝึก:

```sql
CREATE DATABASE workshop;
\c workshop
```

---

## 1. CREATE TABLE — สร้างตาราง

ตารางเหมือน Excel: มี **คอลัมน์** (ชนิดข้อมูลกำหนดไว้) และ **แถว** (ข้อมูลจริง)

```sql
CREATE TABLE students (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(100) NOT NULL,
    email      VARCHAR(100) UNIQUE,
    major      VARCHAR(50)  DEFAULT 'Computer Engineering',
    gpa        NUMERIC(3,2) CHECK (gpa BETWEEN 0 AND 4),
    created_at TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP    NOT NULL DEFAULT NOW()
);
```

อธิบาย:

| ส่วน | ความหมาย |
|------|----------|
| `SERIAL` | เลขรันอัตโนมัติ 1, 2, 3, ... |
| `PRIMARY KEY` | ตัวระบุแถว ไม่ซ้ำ ไม่เป็น NULL |
| `NOT NULL` | ห้ามว่าง |
| `UNIQUE` | ห้ามซ้ำ |
| `DEFAULT` | ค่าเริ่มต้นถ้าไม่ใส่ |
| `CHECK` | เงื่อนไขที่ข้อมูลต้องผ่าน |
| `NUMERIC(3,2)` | ทศนิยม รวม 3 หลัก หลังจุด 2 หลัก (เช่น 3.75) |
| `created_at` | เวลาที่สร้างแถว ตั้งอัตโนมัติตอน `INSERT` แล้วไม่แก้อีก |
| `updated_at` | เวลาที่แก้แถวล่าสุด ตอน `INSERT` = `created_at` ตอน `UPDATE` ต้องตั้งเอง (ดูหัวข้อ 4) |

ตรวจผล:

```sql
\d students      -- ดูโครงสร้างตาราง
\dt              -- ดูตารางทั้งหมด
```

---

## 2. INSERT — เพิ่มข้อมูล

### เพิ่มทีละแถว

```sql
INSERT INTO students (name, email, gpa)
VALUES ('สมชาย ใจดี', 'somchai@up.ac.th', 3.50);
```

คอลัมน์ที่ไม่ได้ใส่ (`id`, `major`, `created_at`, `updated_at`) จะใช้ค่า default

### เพิ่มหลายแถวพร้อมกัน

```sql
INSERT INTO students (name, email, major, gpa) VALUES
    ('สมหญิง รักเรียน', 'somying@up.ac.th', 'Computer Engineering', 3.80),
    ('วิชัย มานะ',      'wichai@up.ac.th',  'Software Engineering', 2.90),
    ('มานี มีสุข',      'manee@up.ac.th',   'Computer Engineering', 3.20),
    ('ปิติ ชูใจ',       'piti@up.ac.th',    'Data Science',         3.95);
```

### ดูผลทันทีด้วย `RETURNING`

```sql
INSERT INTO students (name, email, gpa)
VALUES ('ชาติ กล้าหาญ', 'chart@up.ac.th', 2.50)
RETURNING id, name;
```

### ตัวอย่าง error ที่ต้องรู้จัก

```sql
-- email ซ้ำ → violates unique constraint
INSERT INTO students (name, email) VALUES ('ซ้ำ', 'somchai@up.ac.th');

-- gpa เกิน 4 → violates check constraint
INSERT INTO students (name, email, gpa) VALUES ('เกรดเกิน', 'x@up.ac.th', 5.00);

-- name ว่าง → violates not-null constraint
INSERT INTO students (email) VALUES ('noname@up.ac.th');
```

---

## 3. SELECT — ดึงข้อมูล

### ดึงทุกคอลัมน์ ทุกแถว

```sql
SELECT * FROM students;
```

### เลือกเฉพาะคอลัมน์

```sql
SELECT name, gpa FROM students;
```

### ตั้งชื่อเล่นคอลัมน์ (`AS`)

```sql
SELECT name AS ชื่อ, gpa AS เกรด FROM students;
```

### กรองแถวด้วย `WHERE`

```sql
SELECT * FROM students WHERE gpa >= 3.5;
SELECT * FROM students WHERE major = 'Computer Engineering';
SELECT * FROM students WHERE major = 'Computer Engineering' AND gpa > 3.5;
SELECT * FROM students WHERE major = 'Data Science' OR gpa < 3.0;
```

ตัวดำเนินการที่ใช้บ่อย:

| ตัวดำเนินการ | ตัวอย่าง |
|--------------|----------|
| `=`, `<>`, `<`, `>`, `<=`, `>=` | `gpa <> 4.00` |
| `AND`, `OR`, `NOT` | `gpa > 3 AND major = 'Data Science'` |
| `IN` | `major IN ('Data Science', 'Software Engineering')` |
| `BETWEEN` | `gpa BETWEEN 3.0 AND 3.5` |
| `LIKE` / `ILIKE` | `name LIKE 'สม%'` (`ILIKE` = ไม่สนตัวพิมพ์เล็ก/ใหญ่) |
| `IS NULL` / `IS NOT NULL` | `email IS NULL` |

> ⚠️ เช็ค NULL ต้องใช้ `IS NULL` ห้ามใช้ `= NULL` (ผลไม่เป็นจริงเสมอ)

### เรียงลำดับ `ORDER BY`

```sql
SELECT name, gpa FROM students ORDER BY gpa DESC;        -- มากไปน้อย
SELECT name, gpa FROM students ORDER BY major, gpa DESC; -- เรียงหลายระดับ
```

### จำกัดจำนวน `LIMIT` / `OFFSET`

```sql
SELECT name, gpa FROM students ORDER BY gpa DESC LIMIT 3;           -- Top 3
SELECT name, gpa FROM students ORDER BY gpa DESC LIMIT 3 OFFSET 3;  -- หน้าถัดไป
```

### ตัดค่าซ้ำ `DISTINCT`

```sql
SELECT DISTINCT major FROM students;
```

### สรุปข้อมูล `COUNT` / `AVG` / `MAX` / `MIN` / `SUM`

```sql
SELECT COUNT(*)  FROM students;
SELECT AVG(gpa)  FROM students;
SELECT MAX(gpa), MIN(gpa) FROM students;
```

### แยกกลุ่ม `GROUP BY`

```sql
SELECT major, COUNT(*) AS total, ROUND(AVG(gpa), 2) AS avg_gpa
FROM students
GROUP BY major
ORDER BY avg_gpa DESC;
```

กรองผลหลังจัดกลุ่มใช้ `HAVING` (ไม่ใช่ `WHERE`):

```sql
SELECT major, COUNT(*) AS total
FROM students
GROUP BY major
HAVING COUNT(*) >= 2;
```

---

## 4. UPDATE — แก้ไขข้อมูล

รูปแบบ:

```sql
UPDATE ชื่อตาราง
SET คอลัมน์ = ค่าใหม่
WHERE เงื่อนไข;
```

### แก้แถวเดียว

```sql
UPDATE students
SET gpa = 3.60,
    updated_at = NOW()
WHERE id = 1;
```

> 💡 PostgreSQL **ไม่อัปเดต `updated_at` ให้เอง** (ไม่มี `ON UPDATE` แบบ MySQL) ต้องใส่ `updated_at = NOW()` ทุกครั้งที่ `UPDATE` — หรือใช้ trigger ด้านล่าง

### แก้หลายคอลัมน์

```sql
UPDATE students
SET major = 'Software Engineering',
    gpa   = 3.10,
    updated_at = NOW()
WHERE email = 'manee@up.ac.th';
```

### แก้หลายแถว

```sql
-- เพิ่มเกรด 0.10 ให้ทุกคนใน Data Science (ไม่ให้เกิน 4.00)
UPDATE students
SET gpa = LEAST(gpa + 0.10, 4.00),
    updated_at = NOW()
WHERE major = 'Data Science';
```

### ดูแถวที่ถูกแก้ด้วย `RETURNING`

```sql
UPDATE students SET gpa = 3.00, updated_at = NOW() WHERE id = 3 RETURNING *;
```

### (ขั้นสูง) ให้ `updated_at` อัปเดตเองด้วย trigger

การเขียน `updated_at = NOW()` ทุกครั้งที่ `UPDATE` ลืมได้ง่าย **trigger** ให้ฐานข้อมูลทำให้เองทุกครั้ง ไม่ว่า `UPDATE` จะมาจากโปรแกรมไหน

สร้างครั้งเดียว หลังจากนั้น `UPDATE` ธรรมดาก็ตั้ง `updated_at` ให้อัตโนมัติ มี 2 ส่วน คือ **function** (ทำอะไร) กับ **trigger** (เมื่อไหร่ให้เรียก):

```sql
CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER students_set_updated_at
BEFORE UPDATE ON students
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

#### ส่วนที่ 1: function

| ส่วน | ความหมาย |
|---|---|
| `RETURNS trigger` | function พิเศษ เรียกได้จาก trigger เท่านั้น เรียกตรงๆ ไม่ได้ |
| `$$ ... $$` | ครอบ body ของ function (dollar quoting) ไม่ต้อง escape เครื่องหมาย `'` ข้างใน |
| `LANGUAGE plpgsql` | ภาษา procedural ของ PostgreSQL (มี `BEGIN`, `IF`, loop) |
| `NEW` | ตัวแปรพิเศษ = แถว **หลังแก้** (ค่าใหม่ที่กำลังจะเขียนลงตาราง) |
| `NEW.updated_at = NOW()` | แก้ค่าในแถวใหม่ ก่อนที่จะถูกเขียนจริง |
| `RETURN NEW` | ส่งแถวที่แก้แล้วกลับให้ PostgreSQL ไปเขียนต่อ |

> ตัวแปรพิเศษอื่นใน trigger: `OLD` = แถว **ก่อนแก้** (มีใน `UPDATE`/`DELETE`), `TG_OP` = ชื่อ operation ที่ทำให้ trigger ยิง
>
> ⚠️ ใน `BEFORE` trigger ถ้า `RETURN NULL` = **ยกเลิกการแก้แถวนั้นเฉยๆ** ต้อง `RETURN NEW` เสมอ

#### ส่วนที่ 2: trigger

| ส่วน | ความหมาย |
|---|---|
| `students_set_updated_at` | ชื่อ trigger (ตั้งอะไรก็ได้ ห้ามซ้ำในตารางเดียวกัน) |
| `BEFORE UPDATE` | ทำงาน **ก่อน** เขียนแถว ต้องเป็น `BEFORE` เพื่อแก้ `NEW` ทัน ถ้าเป็น `AFTER` แถวถูกเขียนไปแล้ว แก้ไม่ได้ |
| `ON students` | ผูกกับตาราง `students` |
| `FOR EACH ROW` | เรียก 1 ครั้งต่อ 1 แถวที่ถูกแก้ (อีกแบบคือ `FOR EACH STATEMENT` = 1 ครั้งต่อ 1 คำสั่ง) |
| `EXECUTE FUNCTION set_updated_at()` | เรียก function ด้านบน |

#### ลำดับการทำงาน

```sql
UPDATE students SET gpa = 3.99 WHERE id = 1;
```

1. PostgreSQL หาแถว `id = 1`
2. สร้าง `NEW` = แถวเดิม + `gpa = 3.99`
3. **trigger ยิง** → function ตั้ง `NEW.updated_at = NOW()`
4. เขียน `NEW` ลงตาราง

ผลคือ `gpa` กับ `updated_at` เปลี่ยนพร้อมกัน ทั้งที่ในคำสั่งไม่ได้เขียน `updated_at`

ทดสอบ:

```sql
UPDATE students SET gpa = 3.99 WHERE id = 1 RETURNING name, created_at, updated_at;
-- updated_at ใหม่กว่า created_at โดยไม่ต้องเขียนเอง
```

#### ข้อควรรู้

- ตารางต้องมีคอลัมน์ `updated_at` อยู่แล้ว ไม่งั้น error `record "new" has no field "updated_at"`
- function **ใช้ซ้ำได้หลายตาราง** สร้างแค่ trigger เพิ่ม เช่น
  ```sql
  CREATE TRIGGER courses_set_updated_at
  BEFORE UPDATE ON courses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  ```
- `NOW()` คือเวลา **เริ่ม transaction** ถ้า `UPDATE` หลายครั้งใน transaction เดียว จะได้เวลาเท่ากันหมด อยากได้เวลาจริงใช้ `clock_timestamp()`
- trigger ยิงแม้ค่าไม่เปลี่ยนจริง (เช่น `SET gpa = gpa`) ถ้าไม่อยากให้ยิง เพิ่ม `WHEN (OLD.* IS DISTINCT FROM NEW.*)` ก่อน `EXECUTE`
- ลบ trigger: `DROP TRIGGER students_set_updated_at ON students;`
- ดู trigger ของตาราง: `\d students` ใน `psql`

> 🚨 **ลืม `WHERE` = แก้ทุกแถวในตาราง!**
>
> ```sql
> UPDATE students SET gpa = 0;   -- เกรดทุกคนกลายเป็น 0
> ```
>
> วิธีกันพลาด: เขียน `SELECT ... WHERE ...` ก่อน ดูว่าได้แถวที่ต้องการ แล้วค่อยเปลี่ยนเป็น `UPDATE`

---

## 5. DELETE — ลบข้อมูล

รูปแบบ:

```sql
DELETE FROM ชื่อตาราง
WHERE เงื่อนไข;
```

### ลบแถวเดียว

```sql
DELETE FROM students WHERE id = 5;
```

### ลบหลายแถว

```sql
DELETE FROM students WHERE gpa < 2.00;
```

### ดูแถวที่ถูกลบด้วย `RETURNING`

```sql
DELETE FROM students WHERE email = 'chart@up.ac.th' RETURNING *;
```

### ลบทั้งตาราง (เก็บโครงสร้างไว้)

```sql
TRUNCATE TABLE students;                       -- เร็วกว่า DELETE ไม่มี WHERE
TRUNCATE TABLE students RESTART IDENTITY;      -- รีเซ็ตเลข id ด้วย
```

### ลบตารางทิ้งทั้งตัว

```sql
DROP TABLE students;
```

> 🚨 **ลืม `WHERE` = ลบทุกแถว!** และ `DROP`/`TRUNCATE` ย้อนกลับไม่ได้ (ยกเว้นอยู่ใน transaction)

### ฝึกลบอย่างปลอดภัยด้วย Transaction

```sql
BEGIN;
DELETE FROM students WHERE major = 'Data Science';
SELECT * FROM students;   -- ตรวจผล
ROLLBACK;                 -- ไม่เอา → ยกเลิก  (ถ้าเอา ใช้ COMMIT;)
```

---

## สรุป

| งาน | คำสั่ง | ระวัง |
|-----|--------|-------|
| สร้างตาราง | `CREATE TABLE` | ชนิดข้อมูลและ constraint |
| เพิ่มข้อมูล | `INSERT INTO ... VALUES` | ระบุคอลัมน์ให้ครบที่ `NOT NULL` |
| ดึงข้อมูล | `SELECT ... FROM ... WHERE` | ใช้ `IS NULL` ไม่ใช่ `= NULL` |
| แก้ข้อมูล | `UPDATE ... SET ... WHERE` | **อย่าลืม `WHERE`** และ `updated_at = NOW()` |
| ลบข้อมูล | `DELETE FROM ... WHERE` | **อย่าลืม `WHERE`** |

---

## แบบฝึกหัด

ใช้ตาราง `students` (เริ่มจาก `TRUNCATE ... RESTART IDENTITY` แล้ว insert ข้อมูลใหม่จากหัวข้อ 2)

1. เพิ่มนักศึกษา 2 คนใหม่ด้วย `INSERT` คำสั่งเดียว
2. แสดงชื่อและ GPA ของนักศึกษาสาขา `Computer Engineering` เรียงจาก GPA มากไปน้อย
3. แสดงนักศึกษา 3 คนที่ GPA สูงสุด
4. หา GPA เฉลี่ยของแต่ละสาขา
5. หาชื่อที่ขึ้นต้นด้วย `ส` ทั้งหมด
6. แก้ GPA ของ `wichai@up.ac.th` เป็น `3.25` (อย่าลืมอัปเดต `updated_at`)
7. ย้ายทุกคนที่ GPA < 3.00 ไปสาขา `Undeclared`
8. ลบนักศึกษาที่ไม่มี email (`email IS NULL`)
9. (ท้าทาย) เขียน `BEGIN; DELETE ...; ROLLBACK;` เพื่อทดสอบลบนักศึกษาทั้งสาขา `Data Science` โดยไม่ให้ข้อมูลหายจริง

<details>
<summary>เฉลย (กดดูหลังลองทำเอง)</summary>

```sql
-- 1
INSERT INTO students (name, email, gpa) VALUES
    ('นักศึกษา ก', 'a@up.ac.th', 3.00),
    ('นักศึกษา ข', 'b@up.ac.th', 2.75);

-- 2
SELECT name, gpa FROM students
WHERE major = 'Computer Engineering'
ORDER BY gpa DESC;

-- 3
SELECT name, gpa FROM students ORDER BY gpa DESC LIMIT 3;

-- 4
SELECT major, ROUND(AVG(gpa), 2) FROM students GROUP BY major;

-- 5
SELECT * FROM students WHERE name LIKE 'ส%';

-- 6
UPDATE students SET gpa = 3.25, updated_at = NOW() WHERE email = 'wichai@up.ac.th';

-- 7
UPDATE students SET major = 'Undeclared', updated_at = NOW() WHERE gpa < 3.00;

-- 8
DELETE FROM students WHERE email IS NULL;

-- 9
BEGIN;
DELETE FROM students WHERE major = 'Data Science';
SELECT * FROM students;
ROLLBACK;
```

</details>
