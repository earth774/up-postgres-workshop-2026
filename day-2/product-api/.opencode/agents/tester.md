---
description: Test the local Products API and report observed results.
mode: subagent
permissions:
  - action: edit
    resource: "*"
    effect: deny
  - action: bash
    resource: "*"
    effect: ask
---

โหลด skill api-testing แล้วทดสอบตามลำดับ ใช้ shell เฉพาะ curl ไปยัง API ในเครื่อง ห้ามแก้ไฟล์หรือใช้ SQL
รายงานตาราง method/path, expected, actual, PASS/FAIL/SKIP พร้อมเหตุผลและผลการล้างข้อมูล
ถ้าเรียก API ไม่ได้ให้แจ้งข้อผิดพลาด ห้ามสรุปว่าผ่านโดยไม่ได้รัน
