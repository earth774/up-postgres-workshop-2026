# SQL ขั้นสูง: Window / ROLLUP / LATERAL / Recursive / Index

> Workshop PostgreSQL — วิศวกรรมคอมพิวเตอร์ มหาวิทยาลัยพะเยา

ใช้ฐานข้อมูลหนังจาก [`03-movie-workshop-movielens.sql`](./03-movie-workshop-movielens.sql)
(`genres` 20 แถว · `movies` 86,966 แถว · `ratings` 1,000,000 แถว)

> ต้องผ่าน [`03-intermediate-sql.md`](./03-intermediate-sql.md) ก่อน (`JOIN`, `LEFT JOIN`, subquery, CTE, `row_number()` เบื้องต้น, `EXPLAIN`)

## เป้าหมาย

หลังจบบทนี้ นักศึกษาต้องทำได้:

- จัดอันดับในกลุ่มด้วย window function และรู้ว่า `row_number` / `rank` / `dense_rank` ต่างกันตอนคะแนนเท่ากัน
- สรุปแบบ pivot ด้วย `FILTER` และทำรายงานหลายระดับด้วย `ROLLUP` / `CUBE`
- ดึง top-N ต่อกลุ่มด้วย `LATERAL` และ `DISTINCT ON`
- ใช้ recursive CTE สร้างลำดับและหาช่วงที่ขาด (gaps and islands)
- ใช้ `percentile_cont` / `mode` และรู้ว่าทำไมค่ากลาง (median) ทนค่าผิดปกติได้ดีกว่าค่าเฉลี่ย
- สร้าง materialized view และ expression index แล้วดูผลด้วย `EXPLAIN`

---

## เตรียมตัว

โหลดข้อมูล (ครั้งเดียว) แล้วตั้ง `search_path` ทุกครั้งที่เปิด `psql` ใหม่ จะได้ไม่ต้องพิมพ์ชื่อ schema ซ้ำ

```bash
cd day-1
docker compose exec -T postgres psql -U postgres < 03-movie-workshop-movielens.sql
docker compose exec postgres psql -U postgres
```

```sql
SET search_path TO movie_workshop_movielens;
\dt
```

> ⚠️ **ข้อมูลคะแนนเป็นข้อมูลจำลอง** ชื่อหนังและปีฉายเป็นของจริง แต่ตาราง `ratings` สร้างด้วยสูตร
> สิ่งที่ควรรู้ก่อนอ่านผลลัพธ์:
> - หนังเกือบทุกเรื่องมี 10–11 คะแนน คะแนนเฉลี่ยจึง **ซ้ำกันเยอะมาก** (เหมาะกับสอนเรื่อง tie)
> - `movie_id = 1` (Toy Story) มี **200,011 คะแนน** เป็นค่าผิดปกติที่ตั้งใจใส่ไว้
> - หนัง 8,700 เรื่องไม่มีคะแนนเลย
> - ไม่มีคอลัมน์ผู้ให้คะแนนหรือเวลา วิเคราะห์ตามเวลาหรือตามผู้ใช้ไม่ได้ ใช้ `release_year` แทน

---

## 1. Ranking: `row_number` vs `rank` vs `dense_rank`

ทั้งสามจัดอันดับในกลุ่ม ต่างกันที่การจัดการ **คะแนนเท่ากัน**

| ฟังก์ชัน | คะแนนเท่ากัน | ตัวอย่างอันดับ |
|----------|--------------|----------------|
| `row_number()` | ได้เลขต่างกัน (ลำดับสุ่มถ้าไม่มี tie-break) | 1, 2, 3, 4 |
| `rank()` | เลขเท่ากัน แล้วข้ามเลขถัดไป | 1, 1, 3, 4 |
| `dense_rank()` | เลขเท่ากัน ไม่ข้ามเลข | 1, 1, 2, 3 |

```sql
WITH scores AS (
    SELECT m.movie_id, m.title,
           count(*) AS rating_count,
           round(avg(r.score), 2) AS average_score
    FROM movies AS m
    JOIN ratings AS r USING (movie_id)
    WHERE m.genre_id = 2                       -- Action
    GROUP BY m.movie_id, m.title
    HAVING count(*) >= 10
)
SELECT title, average_score, rating_count,
       row_number() OVER w AS rn,
       rank()       OVER w AS rk,
       dense_rank() OVER w AS dr
FROM scores
WINDOW w AS (ORDER BY average_score DESC)      -- ตั้งชื่อ window ใช้ซ้ำ
ORDER BY average_score DESC, rating_count DESC, movie_id
LIMIT 8;
```

สังเกต: หนังหลายเรื่องคะแนน 3.50 เท่ากัน `rk` และ `dr` เป็น 1 ทุกแถว แต่ `rn` เป็นเลขต่างกันโดยที่ **ไม่มีเหตุผลรองรับ**

> 💡 ถ้าใช้ `row_number()` ต้องใส่ tie-break ที่แน่นอนเสมอ (เช่น `..., movie_id`) ไม่งั้นผลเปลี่ยนได้ทุกครั้งที่รัน
> ข้อ 1 ใน `03-*.sql` ทำแบบนี้อยู่แล้ว

---

## 2. Window frame และ `first_value` / `last_value`

ค่าเริ่มต้นของ frame เมื่อมี `ORDER BY` คือ `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`
ซึ่งทำให้ `last_value` **ไม่ได้ให้ค่าสุดท้ายของกลุ่ม** แต่ให้ค่าของแถวปัจจุบัน

### ค่าเฉลี่ยเคลื่อนที่ 3 ปี และสัดส่วนต่อยอดรวม

```sql
WITH yearly AS (
    SELECT release_year, count(*) AS movie_count
    FROM movies
    WHERE release_year >= 2000
    GROUP BY release_year
)
SELECT release_year, movie_count,
       round(avg(movie_count) OVER (
           ORDER BY release_year ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
       ), 1) AS moving_avg_3y,
       round(100.0 * movie_count / sum(movie_count) OVER (), 2) AS pct_of_total
FROM yearly
ORDER BY release_year;
```

### ดักด้วย frame: `last_value` ผิด vs ถูก

```sql
WITH per_genre AS (
    SELECT g.name AS genre, m.release_year, count(*) AS movie_count
    FROM movies AS m
    JOIN genres AS g USING (genre_id)
    WHERE g.name IN ('Western', 'Film-Noir', 'Musical')
    GROUP BY g.name, m.release_year
)
SELECT genre, release_year, movie_count,
       last_value(release_year) OVER (
           PARTITION BY genre ORDER BY release_year
       ) AS wrong_last,                          -- ได้ปีของแถวตัวเอง
       last_value(release_year) OVER (
           PARTITION BY genre ORDER BY release_year
           ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
       ) AS right_last
FROM per_genre
ORDER BY genre, release_year
LIMIT 8;
```

---

## 3. `FILTER` — pivot แบบอ่านง่าย

แทน `CASE WHEN` ซ้อนใน aggregate

```sql
SELECT g.name AS genre,
       count(*) AS total,
       count(*) FILTER (WHERE m.release_year < 1980)                 AS before_1980,
       count(*) FILTER (WHERE m.release_year BETWEEN 1980 AND 1999)  AS y1980_1999,
       count(*) FILTER (WHERE m.release_year >= 2000)                AS since_2000
FROM movies AS m
JOIN genres AS g USING (genre_id)
GROUP BY g.name
ORDER BY total DESC;
```

ตรวจ: สามคอลัมน์ช่วงปีรวมกันต้องเท่ากับ `total` ทุกแถว

---

## 4. `ROLLUP` และ `CUBE`

ข้อ 3 ใน `03-*.sql` สอน `GROUPING SETS` แล้ว สองตัวนี้เป็นทางลัด

| คำสั่ง | เทียบเท่า |
|--------|-----------|
| `ROLLUP (a, b)` | `GROUPING SETS ((a,b), (a), ())` — ยอดย่อยแบบลำดับชั้น |
| `CUBE (a, b)` | `GROUPING SETS ((a,b), (a), (b), ())` — ทุกการรวมกัน |

```sql
SELECT g.name AS genre,
       (m.release_year / 10 * 10) AS decade,
       count(*) AS movie_count
FROM movies AS m
JOIN genres AS g USING (genre_id)
WHERE g.name IN ('Western', 'Film-Noir')
GROUP BY ROLLUP (g.name, (m.release_year / 10 * 10))
ORDER BY g.name NULLS LAST, decade NULLS LAST;
```

### ปัญหา: `NULL` ตรงไหนคือ "ยอดรวม" ตรงไหนคือ "ไม่มีข้อมูล"

ใช้ `grouping(col)` — คืน `1` เมื่อแถวนั้นเป็นยอดรวมของคอลัมน์นั้น

```sql
SELECT CASE WHEN grouping(g.name) = 1 THEN 'ทุกประเภท' ELSE g.name END AS genre,
       CASE WHEN grouping(m.release_year / 10 * 10) = 1 THEN 'ทุกทศวรรษ'
            ELSE (m.release_year / 10 * 10)::text END AS decade,
       count(*) AS movie_count
FROM movies AS m
JOIN genres AS g USING (genre_id)
WHERE g.name IN ('Western', 'Film-Noir')
GROUP BY CUBE (g.name, m.release_year / 10 * 10)
ORDER BY grouping(g.name), genre, grouping(m.release_year / 10 * 10), decade;
```

---

## 5. `LATERAL` และ `DISTINCT ON` — top-N ต่อกลุ่ม

### `DISTINCT ON` — เอาแถวแรกของแต่ละกลุ่ม (เฉพาะ PostgreSQL)

หนังที่ฉายล่าสุดของแต่ละประเภท

```sql
SELECT DISTINCT ON (g.name)
       g.name AS genre, m.title, m.release_year
FROM movies AS m
JOIN genres AS g USING (genre_id)
ORDER BY g.name, m.release_year DESC, m.movie_id;   -- ต้องขึ้นต้นด้วยคอลัมน์ใน DISTINCT ON
```

### `LATERAL` — subquery ที่อ้างถึงแถวด้านซ้ายได้ (เหมือน for-each)

หนัง 2 เรื่องที่มีคะแนนมากที่สุดของแต่ละประเภท

```sql
SELECT g.name AS genre, t.title, t.rating_count
FROM genres AS g
CROSS JOIN LATERAL (
    SELECT m.title, count(*) AS rating_count
    FROM movies AS m
    JOIN ratings AS r USING (movie_id)
    WHERE m.genre_id = g.genre_id               -- อ้าง g จากด้านนอก
    GROUP BY m.movie_id, m.title
    ORDER BY rating_count DESC, m.movie_id
    LIMIT 2
) AS t
ORDER BY g.name, t.rating_count DESC;
```

| เทคนิค | เมื่อไหร่ใช้ |
|--------|-------------|
| `row_number() ... WHERE rn <= N` | ต้องการ rank ไปใช้ต่อ หรือเขียนให้พกพาข้าม DB |
| `DISTINCT ON` | ต้องการแค่ **1 แถว** ต่อกลุ่ม สั้นที่สุด |
| `LATERAL ... LIMIT N` | ต้องการ N แถวต่อกลุ่ม และมี index ช่วยให้เร็ว |

---

## 6. Recursive CTE

โครงสร้าง: **จุดเริ่ม** `UNION ALL` **ส่วนที่เรียกตัวเอง** (ต้องมีเงื่อนไขหยุด ไม่งั้นวนไม่จบ)

### สร้างลำดับปี แล้วหาปีที่ไม่มีหนังเลย

```sql
WITH RECURSIVE years AS (
    SELECT min(release_year) AS y FROM movies           -- จุดเริ่ม
    UNION ALL
    SELECT y + 1 FROM years                             -- เรียกตัวเอง
    WHERE y < (SELECT max(release_year) FROM movies)    -- เงื่อนไขหยุด
)
SELECT y AS year_without_movies
FROM years
WHERE NOT EXISTS (SELECT 1 FROM movies AS m WHERE m.release_year = years.y)
ORDER BY y;
```

> 💡 ถ้าแค่ต้องการลำดับตัวเลข `generate_series(a, b)` ง่ายกว่า recursive CTE
> recursive CTE มีค่าจริงตอนข้อมูลเป็นต้นไม้/กราฟ (หมวดหมู่ซ้อน, ผังองค์กร) ซึ่งฐานข้อมูลนี้ไม่มี

### Gaps and islands — หาช่วงปีที่ฉายต่อเนื่อง (ไม่ต้องใช้ recursive)

ลบ `dense_rank` ออกจากค่าปี ปีที่ติดกันจะได้ค่า `grp` เท่ากัน

```sql
WITH distinct_years AS (
    SELECT DISTINCT release_year FROM movies
),
labeled AS (
    SELECT release_year,
           release_year - dense_rank() OVER (ORDER BY release_year) AS grp
    FROM distinct_years
)
SELECT min(release_year) AS from_year,
       max(release_year) AS to_year,
       count(*)          AS years_in_run
FROM labeled
GROUP BY grp
ORDER BY from_year;
```

---

## 7. Ordered-set aggregate: `percentile_cont`, `mode`

ค่าเฉลี่ยโดนค่าผิดปกติลากง่าย ลองดูจำนวนคะแนนต่อหนัง ซึ่ง Toy Story มี 200,011

```sql
WITH per_movie AS (
    SELECT movie_id, count(*) AS rating_count
    FROM ratings
    GROUP BY movie_id
)
SELECT round(avg(rating_count), 2)                                  AS mean,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY rating_count)    AS median,
       percentile_cont(0.9) WITHIN GROUP (ORDER BY rating_count)    AS p90,
       mode()               WITHIN GROUP (ORDER BY rating_count)    AS most_common,
       max(rating_count)                                            AS max
FROM per_movie;
```

สังเกต: `max` พุ่งเป็นแสน แต่ `median` ยังเป็น 10 `mean` ถูกดึงขึ้นเล็กน้อยเพราะหนังเรื่องเดียว

---

## 8. String: `regexp` และ `string_agg`

ชื่อหนังใน MovieLens เก็บคำนำหน้า `The` ไว้ท้ายชื่อ และมีชื่ออื่นในวงเล็บ

```sql
-- ดึงชื่ออื่นที่ตามหลัง a.k.a.
SELECT title, substring(title FROM '\(a\.k\.a\. ([^)]+)\)') AS aka
FROM movies
WHERE title ~ '\(a\.k\.a\. '
ORDER BY movie_id
LIMIT 3;

-- ย้าย "The" กลับไปหน้าชื่อ: 'Usual Suspects, The' -> 'The Usual Suspects'
SELECT title,
       regexp_replace(title, '^(.*), (The|A|An)( \(.*)?$', '\2 \1\3') AS display_title
FROM movies
WHERE title ~ ', (The|A|An)( \(|$)'
ORDER BY movie_id
LIMIT 4;

-- รวมชื่อหนังเป็นข้อความเดียวต่อประเภท (เฉพาะปี 2020)
SELECT g.name AS genre,
       string_agg(m.title, ' | ' ORDER BY m.movie_id) AS titles_2020
FROM movies AS m
JOIN genres AS g USING (genre_id)
WHERE g.name = 'Western' AND m.release_year = 2020
GROUP BY g.name;
```

---

## 9. Materialized view

เก็บผลของ query หนัก ๆ ไว้เป็นตาราง อ่านเร็ว แต่ต้อง `REFRESH` เอง

```sql
CREATE MATERIALIZED VIEW movie_stats AS
SELECT m.movie_id, m.title, m.genre_id,
       count(r.rating_id)     AS rating_count,
       round(avg(r.score), 2) AS average_score
FROM movies AS m
LEFT JOIN ratings AS r USING (movie_id)     -- LEFT JOIN เก็บหนังที่ไม่มีคะแนนไว้ด้วย
GROUP BY m.movie_id, m.title, m.genre_id;

-- ต้องมี UNIQUE index ถึงจะ REFRESH ... CONCURRENTLY ได้ (ไม่ล็อกการอ่าน)
CREATE UNIQUE INDEX movie_stats_pk ON movie_stats (movie_id);

SELECT count(*) AS total, count(*) FILTER (WHERE rating_count = 0) AS unrated
FROM movie_stats;

REFRESH MATERIALIZED VIEW CONCURRENTLY movie_stats;
```

| | `VIEW` | `MATERIALIZED VIEW` |
|--|--------|---------------------|
| เก็บข้อมูล | ไม่เก็บ รัน query ใหม่ทุกครั้ง | เก็บผลไว้ |
| ข้อมูลสด | สดเสมอ | เก่าจนกว่าจะ `REFRESH` |
| สร้าง index ได้ | ไม่ได้ | ได้ |

ล้างหลังทดลอง: `DROP MATERIALIZED VIEW movie_stats;`

---

## 10. Expression index + `EXPLAIN`

ข้อ 5 ใน `03-*.sql` สอน index ธรรมดาแล้ว ปัญหาคลาสสิกคือ **ใส่ฟังก์ชันที่คอลัมน์ใน `WHERE` แล้ว index ปกติใช้ไม่ได้**

```sql
BEGIN;

-- ก่อนสร้าง index: Seq Scan อ่านทั้งตาราง 86,966 แถว
EXPLAIN (ANALYZE, COSTS OFF)
SELECT * FROM movies WHERE lower(title) = 'heat';

-- index บน title ธรรมดาช่วยไม่ได้ เพราะ query ค้นด้วย lower(title)
-- ต้องทำ index บน "นิพจน์" เดียวกับที่ใช้ค้น
CREATE INDEX movies_lower_title_idx ON movies (lower(title));

-- หลังสร้าง index: Bitmap Index Scan
EXPLAIN (ANALYZE, COSTS OFF)
SELECT * FROM movies WHERE lower(title) = 'heat';

ROLLBACK;   -- เก็บ index ไว้เฉพาะช่วงทดลอง
```

### Partial index — index เฉพาะแถวที่ใช้จริง

```sql
BEGIN;

CREATE INDEX movies_recent_idx ON movies (release_year) WHERE release_year >= 2020;

-- ใช้ index ได้ เพราะเงื่อนไขอยู่ในขอบเขตของ partial index
EXPLAIN (ANALYZE, COSTS OFF)
SELECT title FROM movies WHERE release_year = 2022;

-- ใช้ไม่ได้ เพราะปี 1995 อยู่นอก index
EXPLAIN (ANALYZE, COSTS OFF)
SELECT title FROM movies WHERE release_year = 1995;

ROLLBACK;
```

---

## แบบฝึกหัด

ทำใน `psql` (อย่าลืม `SET search_path TO movie_workshop_movielens;`) เฉลยอยู่ด้านล่าง

1. แสดงสัดส่วน (%) ของหนังแต่ละประเภทเทียบหนังทั้งหมด เรียงมากไปน้อย (ใช้ `sum() OVER ()`)
2. หา "ช่วงปีต่อเนื่อง" ที่ทุกปีมีหนังฉายอย่างน้อย 100 เรื่อง แสดงปีเริ่ม ปีจบ และจำนวนปี
3. หาหนังที่มี **จำนวนคะแนนมากกว่าค่าเฉลี่ยของประเภทตัวเอง** (ใช้ `avg(count(*)) OVER (PARTITION BY ...)`) แสดงเรื่องละ 1 แถว เรียงตามจำนวนคะแนน 10 อันดับแรก
4. แสดงจำนวนหนัง จำนวนที่ไม่มีคะแนน และ % ที่ไม่มีคะแนน ของแต่ละประเภท พร้อมแถวรวมทั้งหมดด้วย `ROLLUP`
5. หาหนังเก่าสุดและใหม่สุดของแต่ละประเภทในแถวเดียว (ใช้ `first_value` / `last_value` ให้ถูก frame หรือใช้ `min`/`max` เทียบแล้วอธิบายว่าต่างกันอย่างไร)
6. (ท้าทาย) ทำ index บน `ratings (movie_id)` แล้วเทียบ `EXPLAIN` ของ query ที่หา `avg(score)` ของ `movie_id = 2` กับ `movie_id = 1` ทำไม planner ถึงเลือก scan ต่างกัน

<details>
<summary>เฉลย (กดดูหลังลองทำเอง)</summary>

```sql
-- 1
SELECT g.name AS genre, count(*) AS movie_count,
       round(100.0 * count(*) / sum(count(*)) OVER (), 2) AS pct
FROM movies AS m
JOIN genres AS g USING (genre_id)
GROUP BY g.name
ORDER BY movie_count DESC;

-- 2
WITH busy_years AS (
    SELECT release_year
    FROM movies
    GROUP BY release_year
    HAVING count(*) >= 100
),
labeled AS (
    SELECT release_year,
           release_year - row_number() OVER (ORDER BY release_year) AS grp
    FROM busy_years
)
SELECT min(release_year) AS from_year, max(release_year) AS to_year, count(*) AS years
FROM labeled
GROUP BY grp
ORDER BY from_year;

-- 3
WITH movie_counts AS (
    SELECT m.movie_id, m.title, m.genre_id, count(*) AS rating_count
    FROM movies AS m
    JOIN ratings AS r USING (movie_id)
    GROUP BY m.movie_id, m.title, m.genre_id
),
with_genre_avg AS (
    SELECT *, avg(rating_count) OVER (PARTITION BY genre_id) AS genre_avg
    FROM movie_counts
)
SELECT title, rating_count, round(genre_avg, 2) AS genre_avg
FROM with_genre_avg
WHERE rating_count > genre_avg
ORDER BY rating_count DESC, movie_id
LIMIT 10;
-- ผลที่ได้: Toy Story นำโด่ง ส่วนที่เหลือคือหนัง 11 คะแนนที่ผ่านเกณฑ์ค่าเฉลี่ย ~10.3
-- สังเกต genre_avg ของ Toy Story = 76.78 เพราะ Toy Story ดึงค่าเฉลี่ย Adventure ขึ้นเอง (ค่าผิดปกติ)

-- 4  (LEFT JOIN แทน NOT EXISTS ใน FILTER: ไม่ต้องไล่ ratings 1 ล้านแถวซ้ำทีละเรื่อง)
WITH rated AS (
    SELECT DISTINCT movie_id FROM ratings
)
SELECT coalesce(g.name, 'ทุกประเภท') AS genre,
       count(*) AS movie_count,
       count(*) FILTER (WHERE rated.movie_id IS NULL) AS unrated,
       round(100.0 * count(*) FILTER (WHERE rated.movie_id IS NULL) / count(*), 2) AS pct_unrated
FROM movies AS m
JOIN genres AS g USING (genre_id)
LEFT JOIN rated USING (movie_id)
GROUP BY ROLLUP (g.name)
ORDER BY g.name NULLS LAST;

-- 5 (ทั้งสองแบบได้ผลเท่ากัน ต่างกันที่ first/last_value คืนค่าจากแถวที่เลือก
--    ส่วน min/max คืนแค่ค่าสูงสุด/ต่ำสุด ถ้าต้องการ "ชื่อหนัง" ของปีนั้นต้องใช้ first/last_value)
SELECT DISTINCT g.name AS genre,
       first_value(m.title) OVER w AS oldest_title,
       first_value(m.release_year) OVER w AS oldest_year,
       last_value(m.title) OVER w AS newest_title,
       last_value(m.release_year) OVER w AS newest_year
FROM movies AS m
JOIN genres AS g USING (genre_id)
WINDOW w AS (
    PARTITION BY g.name
    ORDER BY m.release_year, m.movie_id
    ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
)
ORDER BY genre;

-- 6
BEGIN;
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT avg(score) FROM ratings WHERE movie_id = 2;
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT avg(score) FROM ratings WHERE movie_id = 1;
CREATE INDEX ratings_movie_id_lab_idx ON ratings (movie_id);
ANALYZE ratings;
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT avg(score) FROM ratings WHERE movie_id = 2;   -- Index Scan: อ่านแค่ 11 แถว
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT avg(score) FROM ratings WHERE movie_id = 1;   -- Bitmap Heap Scan: 200,011 แถว (~20% ของตาราง)
ROLLBACK;
-- เหตุผล: planner เลือกวิธีตามจำนวนแถวที่คาดว่าจะได้ แถวน้อย = Index Scan กระโดดอ่านทีละแถว
--         แถวมาก = Bitmap Scan รวบ block ก่อนอ่าน ถ้ามากกว่านี้อีกจะกลับไป Seq Scan
```

</details>
