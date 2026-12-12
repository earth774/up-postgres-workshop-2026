# SQL ระดับกลาง: JOIN / Subquery / CASE / CTE / Window เบื้องต้น

> Workshop PostgreSQL — วิศวกรรมคอมพิวเตอร์ มหาวิทยาลัยพะเยา

บทนี้เป็น **สะพาน** ระหว่าง [`01-crud.md`](./01-crud.md) (ตารางเดียว) กับ [`03-advanced-sql.md`](./03-advanced-sql.md) (หลายตาราง + window + index)
ไล่ทีละ step ใช้ฐานข้อมูลหนังจาก [`03-movie-workshop-movielens.sql`](./03-movie-workshop-movielens.sql)

## เป้าหมาย

หลังจบบทนี้ นักศึกษาต้องทำได้:

- ดึงข้อมูลข้ามหลายตารางด้วย `JOIN` และ `LEFT JOIN`
- สรุปข้อมูลหลังต่อตาราง (`GROUP BY` + `HAVING`) โดยไม่นับซ้ำผิดแถว
- ใช้ subquery (`IN`, `EXISTS`, ค่าเดี่ยว) และรู้ว่าแบบไหนช้า
- แปลงค่าด้วย `CASE`, `COALESCE`, `NULLIF`
- แตก query ยาวเป็นส่วนอ่านง่ายด้วย CTE (`WITH`)
- จัดอันดับในกลุ่มด้วย `row_number() OVER (...)` เบื้องต้น
- อ่านผล `EXPLAIN` ว่าใช้ `Seq Scan` หรือ `Index Scan`

## แผนที่ 9 step

| Step | หัวข้อ | ปัญหาที่แก้ |
|------|--------|-------------|
| 0 | เตรียมข้อมูลและทำความรู้จักตาราง | |
| 1 | ทบทวนบทที่ 1 บนตารางหนัง | ได้แต่เลข `genre_id` ไม่เห็นชื่อประเภท |
| 2 | `JOIN` สองตาราง | เอาชื่อประเภทมาแสดง |
| 3 | `JOIN` สามตาราง + `GROUP BY` | หาจำนวน/คะแนนเฉลี่ยต่อหนัง |
| 4 | `LEFT JOIN` | หนังที่ยังไม่มีคะแนนหายไป |
| 5 | Subquery | เทียบกับค่าที่คำนวณจาก query อื่น |
| 6 | `CASE` / `COALESCE` / `NULLIF` | จัดกลุ่มเอง จัดการ `NULL` |
| 7 | CTE (`WITH`) | query ซ้อนจนอ่านไม่ออก |
| 8 | Window function เบื้องต้น | อันดับในกลุ่มโดยไม่ยุบแถว |
| 9 | `EXPLAIN` เบื้องต้น | ดูว่า database หาข้อมูลอย่างไร |

> 💡 ทำตามลำดับ แต่ละ step ใช้ของ step ก่อนหน้า ผลลัพธ์ที่แสดงในบทมาจากการรันจริงบนชุดข้อมูลนี้ ถ้าตัวเลขของน้องไม่ตรง แปลว่าโหลดข้อมูลไม่ครบ

---

## Step 0 — เตรียมข้อมูลและทำความรู้จักตาราง

### 0.1 โหลดข้อมูล (ครั้งเดียว)

```bash
cd day-1
docker compose up -d
docker compose exec -T postgres psql -U postgres < 03-movie-workshop-movielens.sql
```

ท้ายสคริปต์จะพิมพ์จำนวนแถว ต้องได้ `20 | 86966 | 1000000`

### 0.2 เปิด `psql` และตั้ง schema

```bash
docker compose exec postgres psql -U postgres
```

```sql
SET search_path TO movie_workshop_movielens;
\dt
```

`SET search_path` บอกให้หาตารางใน schema นี้ จะได้เขียน `movies` แทน `movie_workshop_movielens.movies` ต้องตั้งใหม่ทุกครั้งที่เปิด `psql`

### 0.3 ดูโครงสร้าง

```sql
\d movies
```

ผลที่สำคัญ:

```
 movie_id     | integer | not null
 title        | text    | not null
 release_year | integer | not null
 genre_id     | integer | not null
Indexes:
    "movies_pkey" PRIMARY KEY, btree (movie_id)
Foreign-key constraints:
    "movies_genre_id_fkey" FOREIGN KEY (genre_id) REFERENCES genres(genre_id)
Referenced by:
    TABLE "ratings" CONSTRAINT "ratings_movie_id_fkey" ...
```

### 0.4 ดูข้อมูลจริงตารางละ 3 แถว

```sql
SELECT * FROM genres  LIMIT 3;
SELECT * FROM movies  LIMIT 3;
SELECT * FROM ratings LIMIT 3;
```

### 0.5 ความสัมพันธ์ระหว่างตาราง

```
genres (20)            movies (86,966)             ratings (1,000,000)
 genre_id  PK  <----   genre_id  FK
 name                  movie_id  PK        <----   movie_id  FK
                       title                       rating_id PK
                       release_year                score (1-5)
```

- 1 ประเภท มีได้หลายเรื่อง
- 1 เรื่อง มีได้หลายคะแนน (หรือไม่มีเลยก็ได้)
- **FK** (foreign key) คือคอลัมน์ที่ชี้ไปหา PK ของอีกตาราง เป็นตัวเชื่อมที่ `JOIN` ใช้

> ⚠️ คะแนนใน `ratings` เป็นข้อมูลจำลอง (ชื่อและปีหนังเป็นของจริง)
> `movie_id = 1` (Toy Story) มี 200,011 คะแนน หนังอีก 8,700 เรื่องไม่มีคะแนนเลย ตั้งใจให้เป็นตัวอย่างในบทนี้

**เช็กก่อนไป step 1:** `\dt` เห็น 3 ตาราง และ `SELECT count(*) FROM ratings;` ได้ `1000000`

---

## Step 1 — ทบทวนบทที่ 1 บนตารางหนัง

ใช้ของที่เรียนใน `01-crud.md` (`GROUP BY`, `ORDER BY`, `LIMIT`) นับหนังตามประเภท:

```sql
SELECT genre_id, count(*) AS total
FROM movies
GROUP BY genre_id
ORDER BY total DESC
LIMIT 4;
```

```
 genre_id | total
----------+-------
        9 | 20626
        6 | 18421
        2 |  9651
        8 |  8701
```

**ปัญหา:** ได้แต่เลข `genre_id` ใครจะรู้ว่า 9 คือประเภทอะไร ชื่ออยู่ในอีกตาราง (`genres`) → ต้อง `JOIN` ไป step 2

---

## Step 2 — `JOIN` สองตาราง

`JOIN` = เอาแถวของสองตารางมาต่อกัน โดยจับคู่แถวที่ค่าคอลัมน์ตรงกัน

### 2.1 จับคู่ด้วย `ON`

```sql
SELECT m.title, m.release_year, g.name AS genre
FROM movies AS m
JOIN genres AS g ON g.genre_id = m.genre_id
ORDER BY m.movie_id
LIMIT 4;
```

```
       title       | release_year |   genre
-------------------+--------------+-----------
 Toy Story         |         1995 | Adventure
 Jumanji           |         1995 | Adventure
 Grumpier Old Men  |         1995 | Comedy
 Waiting to Exhale |         1995 | Comedy
```

อธิบาย:

| ส่วน | ความหมาย |
|------|----------|
| `movies AS m` | ตั้งชื่อย่อ `m` ให้ตาราง (alias) พิมพ์สั้นลง |
| `m.title` | คอลัมน์ `title` ของตาราง `m` (ต้องระบุเมื่อสองตารางมีชื่อคอลัมน์ซ้ำ เช่น `genre_id`) |
| `ON g.genre_id = m.genre_id` | เงื่อนไขจับคู่ FK กับ PK |

### 2.2 ทางลัด `USING`

เมื่อสองตารางตั้งชื่อคอลัมน์เชื่อมเหมือนกัน เขียนสั้นได้:

```sql
SELECT g.name AS genre, count(*) AS total
FROM movies AS m
JOIN genres AS g USING (genre_id)
GROUP BY g.name
ORDER BY total DESC
LIMIT 4;
```

```
    genre    | total
-------------+-------
 Drama       | 20626
 Comedy      | 18421
 Action      |  9651
 Documentary |  8701
```

ตัวเลขเท่ากับ step 1 แต่ตอนนี้อ่านออกแล้ว

### 2.3 `JOIN` เฉย ๆ คือ `INNER JOIN`

เก็บเฉพาะแถวที่จับคู่ได้ **ทั้งสองฝั่ง** แถวที่ไม่มีคู่จะหาย (จุดนี้สำคัญใน step 4)

**ลองเอง:** แสดงชื่อหนังและประเภทของหนังปี 2023 ที่เป็น `Western` (ใบ้: เพิ่ม `WHERE`)

---

## Step 3 — `JOIN` สามตาราง + `GROUP BY`

### 3.1 คะแนนเฉลี่ยต่อเรื่อง

```sql
SELECT m.title,
       count(*)               AS rating_count,
       round(avg(r.score), 2) AS avg_score
FROM movies AS m
JOIN ratings AS r USING (movie_id)
WHERE m.release_year = 1995
GROUP BY m.movie_id, m.title
ORDER BY m.movie_id
LIMIT 4;
```

```
       title       | rating_count | avg_score
-------------------+--------------+-----------
 Toy Story         |       200011 |      2.94
 Jumanji           |           11 |      3.18
 Grumpier Old Men  |           11 |      3.09
 Waiting to Exhale |           11 |      2.55
```

> 💡 `GROUP BY m.movie_id, m.title` ใส่ทั้งคู่: ชื่อหนังซ้ำกันได้ (`Heat` มี 4 เรื่อง) ถ้าจัดกลุ่มด้วยชื่ออย่างเดียวจะรวมหนังคนละเรื่องเข้าด้วยกัน

### 3.2 `JOIN` ทำให้แถวเพิ่ม: ระวังนับผิดตาราง

```sql
SELECT count(*) FROM movies;                          -- 86966
SELECT count(*) FROM movies JOIN ratings USING (movie_id);   -- 1000000
```

หลัง `JOIN` ได้ **1 แถวต่อคะแนน** ไม่ใช่ 1 แถวต่อหนัง ดังนั้น `count(*)` หลัง join นับ "คะแนน" ถ้าอยากนับ "หนัง" ต้องใช้ `count(DISTINCT m.movie_id)`

### 3.3 สามตารางพร้อมกัน + `HAVING`

```sql
SELECT g.name AS genre,
       count(*)               AS rating_count,
       round(avg(r.score), 2) AS avg_score
FROM genres  AS g
JOIN movies  AS m USING (genre_id)
JOIN ratings AS r USING (movie_id)
GROUP BY g.name
HAVING count(*) > 100000
ORDER BY rating_count DESC;
```

ไล่อ่านจากบนลงล่าง: เริ่มที่ `genres` → ต่อ `movies` → ต่อ `ratings` → จัดกลุ่มตามชื่อประเภท → กรองกลุ่มที่มากกว่า 100,000 คะแนน

> ⚠️ `WHERE` กรอง **แถว** ก่อนจัดกลุ่ม · `HAVING` กรอง **กลุ่ม** หลังจัดกลุ่ม (ทบทวนจาก `01-crud.md`)

**ลองเอง:** หา 3 เรื่องที่มีจำนวนคะแนนมากที่สุด (ใบ้: `ORDER BY rating_count DESC LIMIT 3`)

---

## Step 4 — `LEFT JOIN`

### 4.1 ปัญหา: หนังที่ไม่มีคะแนนหายไปไหน

```sql
SELECT count(DISTINCT movie_id) FROM ratings;   -- 78266
SELECT count(*)                 FROM movies;    -- 86966
```

ต่างกัน 8,700 เรื่อง เพราะ `INNER JOIN` ใน step 3 ทิ้งหนังที่ไม่มีแถวใน `ratings` ไปหมด

### 4.2 `LEFT JOIN` เก็บฝั่งซ้ายไว้ทุกแถว

```sql
SELECT m.movie_id, m.title, r.rating_id
FROM movies AS m
LEFT JOIN ratings AS r USING (movie_id)
WHERE m.movie_id IN (1, 86966)
ORDER BY m.movie_id DESC, r.rating_id
LIMIT 4;
```

```
 movie_id |       title        | rating_id
----------+--------------------+-----------
    86966 | Race to the Summit |
        1 | Toy Story          |         1
        1 | Toy Story          |         2
        1 | Toy Story          |         3
```

`Race to the Summit` ไม่มีคะแนน แต่ยังอยู่ในผลลัพธ์ โดย `rating_id` ว่าง (`NULL`)

| | `INNER JOIN` | `LEFT JOIN` |
|--|--------------|-------------|
| แถวฝั่งซ้ายที่ไม่มีคู่ | หายไป | อยู่ครบ ฝั่งขวาเป็น `NULL` |
| จำนวนแถวผลลัพธ์ของชุดนี้ | 1,000,000 | 1,008,700 |

### 4.3 หาแถวที่ "ไม่มีคู่" ด้วย `IS NULL`

```sql
SELECT m.title, m.release_year
FROM movies AS m
LEFT JOIN ratings AS r USING (movie_id)
WHERE r.rating_id IS NULL
ORDER BY m.movie_id DESC
LIMIT 3;
```

```
        title       | release_year
--------------------+--------------
 Race to the Summit |         2023
 The Angry Breed    |         1968
 Orca               |         2023
```

สูตรนี้เรียก **anti-join**: `LEFT JOIN` แล้วกรองฝั่งขวา `IS NULL`

### 4.4 กับดัก: `count(*)` กับ `count(คอลัมน์)`

```sql
SELECT m.movie_id,
       count(*)           AS wrong,
       count(r.rating_id) AS right
FROM movies AS m
LEFT JOIN ratings AS r USING (movie_id)
WHERE m.movie_id = 86966
GROUP BY m.movie_id;
```

```
 movie_id | wrong | right
----------+-------+-------
    86966 |     1 |     0
```

- `count(*)` นับ **แถว** — หลัง `LEFT JOIN` หนังที่ไม่มีคะแนนยังมี 1 แถว (ฝั่งขวาเป็น `NULL`) จึงได้ 1
- `count(คอลัมน์)` **ข้าม `NULL`** จึงได้ 0 ถูกต้อง

> 🚨 กฎ: ใช้ `LEFT JOIN` + นับ ให้ `count(` คอลัมน์ฝั่งขวา `)` เสมอ

**ลองเอง:** นับหนังที่ไม่มีคะแนน แยกตามชื่อประเภท เรียงมากไปน้อย 3 อันดับแรก

---

## Step 5 — Subquery

Subquery = `SELECT` ที่อยู่ในวงเล็บ ข้างใน `SELECT` อื่น มี 3 รูปแบบที่ใช้บ่อย

### 5.1 ได้ "ค่าเดียว" ใช้เปรียบเทียบ

```sql
-- หนังที่ฉายปีล่าสุดในฐานข้อมูล
SELECT title
FROM movies
WHERE release_year = (SELECT max(release_year) FROM movies)
ORDER BY movie_id
LIMIT 3;
```

ต้องคืน **1 แถว 1 คอลัมน์** เท่านั้น ถ้าได้หลายแถวจะ error

### 5.2 ได้ "รายการ" ใช้กับ `IN`

```sql
-- หนังในประเภท Western หรือ Film-Noir
SELECT count(*)
FROM movies
WHERE genre_id IN (
    SELECT genre_id FROM genres WHERE name IN ('Western', 'Film-Noir')
);
```

ได้ `723` (Western 686 + Film-Noir 37)

### 5.3 `EXISTS` / `NOT EXISTS` — "มีหรือไม่มีแถวที่เกี่ยวข้อง"

```sql
-- หนังที่มีคะแนนอย่างน้อย 1 รายการ
SELECT count(*)
FROM movies AS m
WHERE EXISTS (
    SELECT 1 FROM ratings AS r WHERE r.movie_id = m.movie_id
);                                                   -- 78266

-- หนังที่ไม่มีคะแนนเลย
SELECT count(*)
FROM movies AS m
WHERE NOT EXISTS (
    SELECT 1 FROM ratings AS r WHERE r.movie_id = m.movie_id
);                                                   -- 8700
```

subquery อ้าง `m.movie_id` จากข้างนอก เรียกว่า **correlated subquery** (อ่านว่า "ทำซ้ำต่อแต่ละหนัง") ใช้ได้ผลเท่ากับ anti-join ใน step 4.3 และ PostgreSQL แปลงให้รันเร็วเอง (ราว 25 ms บนชุดนี้)

### 5.4 ทำไมต้องใช้ `NOT EXISTS` ไม่ใช่ `NOT IN`

```text
-- ⛔ ห้ามรันบนข้อมูลชุดนี้ — ใช้เวลาเกิน 3 นาทีบนเครื่องทดสอบ
SELECT count(*) FROM movies
WHERE movie_id NOT IN (SELECT movie_id FROM ratings);
```

- `NOT IN` กับ subquery ใหญ่ (1 ล้านแถว) PostgreSQL เทียบทีละแถวแบบวนซ้ำ ช้ากว่า `NOT EXISTS` หลายพันเท่า (3 นาทีเทียบกับ 25 ms)
- ถ้าในรายการมี `NULL` แม้แต่ตัวเดียว `NOT IN` จะคืน **ไม่มีแถวเลย** (เพราะ `x <> NULL` ไม่เป็นจริง)

**กฎ:** หาแถวที่ "ไม่มีใน" อีกตารางให้ใช้ `NOT EXISTS` หรือ `LEFT JOIN ... IS NULL` เสมอ

### 5.5 ตารางสรุป

| รูปแบบ | ใช้เมื่อ |
|--------|---------|
| `= (SELECT ...)` | ต้องการค่าเดียวไปเทียบ |
| `IN (SELECT ...)` | ต้องการ "อยู่ในรายการ" (รายการเล็ก) |
| `EXISTS` / `NOT EXISTS` | ต้องการ "มี/ไม่มีแถวที่เกี่ยวข้อง" |

**ลองเอง:** นับหนังปี 2023 ที่ไม่มีคะแนน ด้วย `NOT EXISTS`

---

## Step 6 — `CASE` / `COALESCE` / `NULLIF`

### 6.1 `CASE WHEN` — เงื่อนไขในคำสั่ง SELECT (เหมือน if/else)

```sql
SELECT title, release_year,
       CASE
           WHEN release_year < 1970 THEN 'classic'
           WHEN release_year < 2000 THEN 'modern'
           ELSE 'contemporary'
       END AS era
FROM movies
WHERE movie_id IN (1, 110, 86966)
ORDER BY movie_id;
```

```
       title        | release_year |     era
--------------------+--------------+--------------
 Toy Story          |         1995 | modern
 Taxi Driver        |         1976 | modern
 Race to the Summit |         2023 | contemporary
```

`WHEN` ตรวจจากบนลงล่าง เจออันแรกที่จริงแล้วหยุด (ดังนั้น `< 2000` ไม่ต้องเขียน `>= 1970` ซ้ำ)

### 6.2 `CASE` + `GROUP BY` — จัดกลุ่มตามที่เรากำหนดเอง

```sql
SELECT CASE
           WHEN release_year < 1970 THEN 'classic'
           WHEN release_year < 2000 THEN 'modern'
           ELSE 'contemporary'
       END AS era,
       count(*) AS total
FROM movies
GROUP BY 1
ORDER BY total DESC;
```

```
     era      | total
--------------+-------
 contemporary | 51446
 modern       | 20566
 classic      | 14954
```

`GROUP BY 1` = จัดกลุ่มตามคอลัมน์ที่ 1 ใน `SELECT` (ไม่ต้องเขียน `CASE` ซ้ำ)

### 6.3 `COALESCE` — แทนที่ `NULL`

`coalesce(a, b, c)` คืนค่าแรกที่ **ไม่ใช่ `NULL`**

```sql
SELECT m.movie_id, m.title,
       coalesce(round(avg(r.score), 2)::text, 'ยังไม่มีคะแนน') AS avg_score
FROM movies AS m
LEFT JOIN ratings AS r USING (movie_id)
WHERE m.movie_id IN (1, 86966)
GROUP BY m.movie_id, m.title
ORDER BY m.movie_id;
```

```
 movie_id |        title       |   avg_score
----------+--------------------+---------------
        1 | Toy Story          | 2.94
    86966 | Race to the Summit | ยังไม่มีคะแนน
```

`::text` แปลงตัวเลขเป็นข้อความ เพราะ `COALESCE` ต้องการชนิดข้อมูลเดียวกัน (ข้อความ `'ยังไม่มีคะแนน'` กับตัวเลขปนกันไม่ได้)

### 6.4 `NULLIF` และกับดักหารเลขจำนวนเต็ม

`nullif(a, b)` คืน `NULL` เมื่อ `a = b` ใช้กันหารด้วยศูนย์:

```sql
SELECT 10 / nullif(0, 0) AS safe,      -- NULL แทนที่จะ error "division by zero"
       5 / 2             AS int_div,   -- 2   (จำนวนเต็มหารกัน ตัดทศนิยมทิ้ง)
       5 / 2.0           AS dec_div;   -- 2.5
```

> ⚠️ `integer / integer` ได้จำนวนเต็ม ถ้าต้องการเปอร์เซ็นต์ ให้คูณ `100.0` ก่อนหาร (เช่น `100.0 * a / b`)

**ลองเอง:** นับหนังต่อ era แยกเฉพาะประเภท Drama (ใบ้: `JOIN genres` + `WHERE g.name = 'Drama'`)

---

## Step 7 — CTE (`WITH`)

CTE = ตั้งชื่อให้ผลของ query ย่อย แล้วเอาไปใช้ต่อใน query หลัก อ่านจากบนลงล่างเหมือนไล่ขั้นตอน

### 7.1 โจทย์: ค่าเฉลี่ยของ "คะแนนเฉลี่ยต่อเรื่อง" ในแต่ละประเภท

ถ้าไม่ใช้ CTE ต้องซ้อน subquery ใน `FROM` อ่านยาก ลองแบ่งเป็น 2 ขั้น:

```sql
WITH movie_stats AS (                       -- ขั้น 1: สรุปต่อหนัง
    SELECT m.movie_id, m.genre_id,
           avg(r.score) AS avg_score
    FROM movies AS m
    JOIN ratings AS r USING (movie_id)
    GROUP BY m.movie_id, m.genre_id
),
genre_stats AS (                            -- ขั้น 2: สรุปต่อประเภท (ใช้ขั้น 1)
    SELECT genre_id, avg(avg_score) AS genre_avg
    FROM movie_stats
    GROUP BY genre_id
)
SELECT g.name, round(gs.genre_avg, 3) AS genre_avg
FROM genre_stats AS gs
JOIN genres AS g USING (genre_id)
ORDER BY gs.genre_avg DESC
LIMIT 3;
```

```
   name   | genre_avg
----------+-----------
 Thriller |     2.942
 Western  |     2.941
 Fantasy  |     2.941
```

กฎของ CTE:

- ขึ้นต้นด้วย `WITH ชื่อ AS ( ... )` คั่นหลายตัวด้วย `,` (ไม่มี `,` หลังตัวสุดท้าย)
- CTE ตัวหลังเรียกใช้ CTE ตัวก่อนหน้าได้
- ใช้ได้ภายใน **คำสั่งเดียว** เท่านั้น จบคำสั่ง (`;`) CTE ก็หายไป

> 💡 เขียน CTE ทีละก้อน: รัน `SELECT` ของก้อนแรกให้ถูกก่อน แล้วค่อยต่อก้อนถัดไป อย่าเขียนทั้งหมดรวดเดียวแล้วค่อยดีบัก

**ลองเอง:** ใช้ CTE นับ "จำนวนหนังที่มีคะแนนเฉลี่ยสูงกว่าคะแนนเฉลี่ยรวมทุกคะแนน (`avg(score)` จากตาราง `ratings`)"

---

## Step 8 — Window function เบื้องต้น

### 8.1 ปัญหา: `GROUP BY` ยุบแถว

`GROUP BY` ได้ 1 แถวต่อกลุ่ม แต่บางครั้งอยากได้ **ทุกแถวเดิม** พร้อมค่าสรุปติดมาด้วย → ใช้ `OVER (...)`

**`GROUP BY` — แถวถูกยุบ เหลือ 1 แถวต่อประเภท (เห็นชื่อเรื่องไม่ได้)**

```sql
SELECT g.name AS genre,
       count(*) AS movies_in_genre
FROM movies AS m
JOIN genres AS g USING (genre_id)
WHERE m.genre_id IN (3, 6)
GROUP BY g.name
ORDER BY g.name;
```

```
   genre   | movies_in_genre
-----------+-----------------
 Adventure |            3291
 Comedy    |           18404
```

**`OVER (PARTITION BY ...)` — ทุกแถวยังอยู่ พร้อมค่าสรุปของกลุ่มติดมา**

```sql
SELECT m.title,
       g.name AS genre,
       count(*) OVER (PARTITION BY m.genre_id) AS movies_in_genre
FROM movies AS m
JOIN genres AS g USING (genre_id)
ORDER BY m.movie_id
LIMIT 4;   -- LIMIT ทำงานหลังคำนวณ window จึงตัดมาแค่ 4 แถวให้ดูง่าย
```

```
        title         |   genre   | movies_in_genre
----------------------+-----------+-----------------
 Toy Story            | Adventure |            3291
 Jumanji              | Adventure |            3291
 Grumpier Old Men     | Comedy    |           18404
 Waiting to Exhale    | Comedy    |           18404
```

> ⚠️ `WHERE` กรองแถว **ก่อน** คำนวณ window ถ้าใส่ `WHERE movie_id <= 4` ตัวนับจะนับแค่ 4 แถวนั้น (ได้ 2 ไม่ใช่ 3291) ถ้าอยากกรองหลังคำนวณ ดูหัวข้อ 8.5

### 8.2 `OVER ()` — ค่าสรุปของทั้งตารางต่อท้ายทุกแถว

```sql
SELECT m.title, g.name AS genre,
       count(*) OVER () AS total_rows
FROM movies AS m
JOIN genres AS g USING (genre_id)
ORDER BY m.movie_id
LIMIT 3;
```

```
      title       |   genre   | total_rows
------------------+-----------+------------
 Toy Story        | Adventure |      86966
 Jumanji          | Adventure |      86966
 Grumpier Old Men | Comedy    |      86966
```

แถวไม่ถูกยุบ (ยังเห็นทีละเรื่อง) แต่ทุกแถวได้ค่า `86966`

### 8.3 `row_number()` — ใส่เลขลำดับ

```sql
SELECT title, release_year,
       row_number() OVER (ORDER BY release_year, movie_id) AS n
FROM movies
LIMIT 3;
```

```
           title            | release_year | n
----------------------------+--------------+---
 Passage de Venus           |         1874 | 1
 Sallie Gardner at a Gallop |         1878 | 2
 The Magic Rosette          |         1878 | 3
```

`OVER (ORDER BY ...)` กำหนดว่าเรียงอย่างไรเพื่อนับเลข ใส่ `movie_id` เป็นตัวตัดสินรอง เพื่อให้ปีเดียวกันได้ลำดับคงที่ทุกครั้ง

### 8.4 `PARTITION BY` — เริ่มนับใหม่ในแต่ละกลุ่ม

```sql
SELECT genre_id, title, release_year,
       row_number() OVER (
           PARTITION BY genre_id
           ORDER BY release_year, movie_id
       ) AS n_in_genre
FROM movies
WHERE genre_id IN (2, 3)
ORDER BY genre_id, n_in_genre
LIMIT 4;
```

```
 genre_id |           title            | release_year | n_in_genre
----------+----------------------------+--------------+------------
        2 | Men Boxing                 |         1891 |          1
        2 | The Surrender of Tournavos |         1897 |          2
        2 | Lutteurs japonais          |         1898 |          3
        2 | The One-Man Band           |         1900 |          4
```

| ส่วนใน `OVER (...)` | ทำอะไร |
|---------------------|--------|
| `PARTITION BY x` | แบ่งเป็นกลุ่มตาม `x` (เหมือน `GROUP BY` แต่ไม่ยุบแถว) |
| `ORDER BY y` | เรียงภายในกลุ่มก่อนคำนวณ |

### 8.5 กรองด้วยเลขอันดับ ต้องห่อด้วย subquery หรือ CTE

```sql
WITH numbered AS (
    SELECT genre_id, title, release_year,
           row_number() OVER (PARTITION BY genre_id ORDER BY release_year, movie_id) AS n
    FROM movies
)
SELECT genre_id, title, release_year
FROM numbered
WHERE n <= 2
ORDER BY genre_id, n
LIMIT 6;
```

> ⚠️ เขียน `WHERE row_number() OVER (...) <= 2` ตรง ๆ ไม่ได้ เพราะ `WHERE` ทำงานก่อน window function ต้องคำนวณเลขใน CTE ก่อนแล้วกรองในคำสั่งด้านนอก

ต่อยอด (`rank`, `dense_rank`, `LAG`, frame) อยู่ใน [`03-advanced-sql.md`](./03-advanced-sql.md)

**ลองเอง:** หนังที่ฉายเก่าสุด 3 เรื่องของแต่ละประเภท (ใช้ CTE + `row_number()`)

---

## Step 9 — `EXPLAIN` เบื้องต้น

`EXPLAIN` บอกว่า PostgreSQL **วางแผน** หาข้อมูลอย่างไร · `EXPLAIN ANALYZE` รันจริงแล้วบอกเวลาด้วย

### 9.1 ค้นด้วย Primary Key

```sql
EXPLAIN SELECT * FROM movies WHERE movie_id = 100;
```

```
 Index Scan using movies_pkey on movies  (cost=0.29..8.31 rows=1 width=31)
   Index Cond: (movie_id = 100)
```

`Index Scan` = เปิดดัชนี (index) ไปหาแถวตรง ๆ เหมือนเปิดสารบัญหนังสือ PRIMARY KEY มี index ให้อัตโนมัติ

### 9.2 ค้นด้วยคอลัมน์ที่ไม่มี index

```sql
EXPLAIN ANALYZE SELECT * FROM movies WHERE title = 'Heat';
```

```
 Seq Scan on movies  (cost=0.00..1760.08 rows=1 width=31) (actual time=0.002..2.224 rows=4 loops=1)
   Filter: (title = 'Heat'::text)
   Rows Removed by Filter: 86962
 Execution Time: 2.225 ms
```

`Seq Scan` = อ่านทั้งตารางทีละแถวแล้วกรอง (`Rows Removed by Filter: 86962` = อ่านแล้วทิ้ง 86,962 แถว)

| คำที่ต้องรู้ | ความหมาย |
|-------------|----------|
| `Seq Scan` | อ่านทั้งตาราง |
| `Index Scan` | ใช้ index กระโดดไปหาแถว |
| `cost=a..b` | ค่าใช้จ่ายที่ planner ประมาณ (หน่วยสมมติ ใช้เทียบกัน) |
| `rows=` | จำนวนแถวที่ประมาณ (ใน `ANALYZE` มี `actual rows=` ที่นับจริง) |
| `Execution Time` | เวลารันจริง (เฉพาะ `ANALYZE`) |

> ⚠️ `EXPLAIN ANALYZE` **รันคำสั่งจริง** ถ้าใช้กับ `UPDATE`/`DELETE` ข้อมูลจะเปลี่ยนจริง ให้ห่อด้วย `BEGIN; ... ROLLBACK;` เสมอ

การสร้าง index เอง, expression index และ partial index อยู่ใน `03-advanced-sql.md` หัวข้อ 10

---

## สรุป

| Step | สิ่งที่ได้ | ระวัง |
|------|-----------|-------|
| 2 | `JOIN ... ON/USING` | `INNER JOIN` ทิ้งแถวที่ไม่มีคู่ |
| 3 | `GROUP BY` หลัง join | `count(*)` นับแถวหลัง join ไม่ใช่นับหนัง |
| 4 | `LEFT JOIN`, anti-join | ใช้ `count(คอลัมน์ฝั่งขวา)` ไม่ใช่ `count(*)` |
| 5 | `IN`, `EXISTS` | หา "ไม่มีใน" ใช้ `NOT EXISTS` ห้าม `NOT IN` กับตารางใหญ่ |
| 6 | `CASE`, `COALESCE`, `NULLIF` | `int / int` ตัดทศนิยม |
| 7 | `WITH` (CTE) | ใช้ได้ภายในคำสั่งเดียว |
| 8 | `OVER (PARTITION BY ... ORDER BY ...)` | กรองอันดับต้องห่อด้วย CTE |
| 9 | `EXPLAIN` | `ANALYZE` รันจริง |

---

## แบบฝึกหัด

ทำใน `psql` (ตั้ง `SET search_path TO movie_workshop_movielens;` ก่อน) เฉลยอยู่ด้านล่าง

1. แสดงชื่อ ปีฉาย และประเภท ของหนังประเภท `Film-Noir` ที่ฉายตั้งแต่ปี 2000 เรียงตามปี *(Step 2)*
2. หา 5 ประเภทที่มีจำนวนคะแนนรวมมากที่สุด แสดงชื่อประเภท จำนวนคะแนน *(Step 3)*
3. นับหนังที่ **ไม่มีคะแนน** แยกตามประเภท แสดง 3 อันดับแรก *(Step 4)*
4. หนังที่ **ไม่เคยได้คะแนน 5** เลย แต่มีคะแนนอย่างน้อย 1 รายการ มีกี่เรื่อง *(Step 5)*
5. นับหนังประเภท `Drama` แยกตาม era (`classic` / `modern` / `contemporary`) *(Step 6)*
6. ใช้ CTE นับจำนวนหนังที่มีคะแนนเฉลี่ย **สูงกว่า** คะแนนเฉลี่ยรวมของ `ratings` ทั้งตาราง *(Step 7)*
7. หนังที่ฉายเก่าสุด 3 เรื่องของแต่ละประเภท แสดงประเภท ชื่อ ปี และอันดับ *(Step 8)*
8. เปรียบเทียบ `EXPLAIN` ของ `WHERE movie_id = 100`, `WHERE release_year = 1995` และ `WHERE title = 'Heat'` อันไหนใช้ `Index Scan` เพราะอะไร *(Step 9)*

<details>
<summary>เฉลย (กดดูหลังลองทำเอง)</summary>

```sql
-- 1
SELECT m.title, m.release_year, g.name AS genre
FROM movies AS m
JOIN genres AS g USING (genre_id)
WHERE g.name = 'Film-Noir' AND m.release_year >= 2000
ORDER BY m.release_year, m.movie_id;

-- 2
SELECT g.name AS genre, count(*) AS rating_count
FROM genres AS g
JOIN movies AS m USING (genre_id)
JOIN ratings AS r USING (movie_id)
GROUP BY g.name
ORDER BY rating_count DESC
LIMIT 5;

-- 3
SELECT g.name AS genre, count(*) AS unrated_movies
FROM movies AS m
JOIN genres AS g USING (genre_id)
LEFT JOIN ratings AS r USING (movie_id)
WHERE r.rating_id IS NULL
GROUP BY g.name
ORDER BY unrated_movies DESC
LIMIT 3;

-- 4
SELECT count(*) AS movies_without_five
FROM movies AS m
WHERE EXISTS (SELECT 1 FROM ratings AS r WHERE r.movie_id = m.movie_id)
  AND NOT EXISTS (SELECT 1 FROM ratings AS r WHERE r.movie_id = m.movie_id AND r.score = 5);

-- 5
SELECT CASE
           WHEN m.release_year < 1970 THEN 'classic'
           WHEN m.release_year < 2000 THEN 'modern'
           ELSE 'contemporary'
       END AS era,
       count(*) AS total
FROM movies AS m
JOIN genres AS g USING (genre_id)
WHERE g.name = 'Drama'
GROUP BY 1
ORDER BY total DESC;

-- 6
WITH movie_avg AS (
    SELECT movie_id, avg(score) AS avg_score
    FROM ratings
    GROUP BY movie_id
)
SELECT count(*) AS above_overall_avg
FROM movie_avg
WHERE avg_score > (SELECT avg(score) FROM ratings);

-- 7
WITH numbered AS (
    SELECT genre_id, title, release_year,
           row_number() OVER (PARTITION BY genre_id ORDER BY release_year, movie_id) AS n
    FROM movies
)
SELECT g.name AS genre, nb.title, nb.release_year, nb.n
FROM numbered AS nb
JOIN genres AS g USING (genre_id)
WHERE nb.n <= 3
ORDER BY g.name, nb.n;

-- 8
EXPLAIN SELECT * FROM movies WHERE movie_id = 100;       -- Index Scan (PK มี index)
EXPLAIN SELECT * FROM movies WHERE release_year = 1995;  -- Seq Scan (ไม่มี index และแถวที่ตรงมีมาก)
EXPLAIN SELECT * FROM movies WHERE title = 'Heat';       -- Seq Scan (ไม่มี index)
-- เฉพาะ movie_id เป็น PK จึงมี index ให้อัตโนมัติ
-- ถ้าอยากให้ title เร็ว ต้องสร้าง index เอง (ดู 03-advanced-sql.md หัวข้อ 10)
```

</details>

---

ต่อไป: [`03-advanced-sql.md`](./03-advanced-sql.md)
