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
