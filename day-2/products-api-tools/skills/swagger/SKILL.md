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
