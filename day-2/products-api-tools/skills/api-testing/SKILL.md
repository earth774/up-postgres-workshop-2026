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
