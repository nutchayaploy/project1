# 🚀 CodeQuest: ตะลุยด่านรหัสลำลองและผังงาน (ม.1)
### สื่อนวัตกรรมการเรียนการสอนวิชาวิทยาการคำนวณ ในรูปแบบ Gamification พร้อมระบบวิจัยในชั้นเรียน

---

## 🌟 จุดเด่นและฟีเจอร์ของระบบ

1. **ระบบสำหรับนักเรียน (Student Gamification Experience)**:
   - **บทเรียนมัลติมีเดีย**: สรุปรหัสลำลองและสัญลักษณ์ผังงานมาตรฐาน ANSI/ISO ด้วยภาพ SVG Diagram แบบ Interactive
   - **คลังข้อสอบ 20 ข้อ**: ครอบคลุมการจำลองความคิด ตรรกะเงื่อนไข การวนซ้ำ และสัญลักษณ์ผังงาน
   - **ระบบเสริมแรงจูงใจ (Gamification Mechanics)**:
     - ระบบ 3 พลังชีวิต (HP ❤️)
     - ระบบสะสมคะแนนและคอมโบ (Streak Multiplier)
     - ระบบเสียงสังเคราะห์ Web Audio API ในตัว (Sound Effects)
     - กระดานผู้นำ (Leaderboard) แบบ Real-time
     - ระบบออกเกียรติบัตรออนไลน์ (Certificate Generator) พิมพ์เป็น PDF ได้ทันที

2. **ระบบสำหรับครูผู้สอน (Teacher Dashboard & Classroom Research)**:
   - **เข้าสู่ระบบอย่างปลอดภัย**: รหัสผ่าน Admin คือ `adminpk021267`
   - **วิเคราะห์ข้อมูลเพื่อการวิจัยในชั้นเรียน (CAR - Classroom Action Research)**:
     - ค่าสถิติพื้นฐาน: จำนวนผู้เรียน ($N$), คะแนนเฉลี่ย ($\bar{x}$), ส่วนเบี่ยงเบนมาตรฐาน ($S.D.$), อัตราผ่านเกณฑ์ ($\ge 70\%$)
     - การวิเคราะห์รายข้อ (Item Analysis): แสดง 5 ข้อที่นักเรียนตอบผิดบ่อยที่สุด พร้อมวิเคราะห์จุดบกพร่องและข้อเสนอแนะในการสอนซ่อมเสริม
     - กราฟแสดงการกระจายของคะแนน (Score Distribution)
   - **การจัดการข้อมูล**:
     - ส่งออกข้อมูลเป็นไฟล์ Excel / CSV ได้ในคลิกเดียว
     - โหมดพิมพ์รายงานผลการวิจัย (Print Research Report)

---

## 📋 ขั้นตอนที่ 1: การตั้งค่า Google Apps Script เป็น API รับ-ส่งข้อมูล

1. เปิด **Google Sheets** ของคุณ:
   [คลิกเพื่อเปิด Google Sheet](https://docs.google.com/spreadsheets/d/1KloYoJ_MgX7EkuhF8xsospp0JTXZ8dmz4DK5k5d3LVI/edit?usp=sharing)
2. ไปที่แถบเมนูด้านบน เลือก **"ส่วนขยาย" (Extensions)** ➔ **"Apps Script"**
3. ลบโค้ดที่มีอยู่เดิมทั้งหมดออก
4. คัดลอกโค้ดจากไฟล์ `google-apps-script.js` ในโปรเจกต์นี้ไปวาง
5. กดปุ่ม **"บันทึก" (Save / รูปแผ่นดิสก์)** หรือกด `Ctrl + S`
6. กดปุ่ม **"การทำให้ใช้งานได้" (Deploy)** ➔ **"การทำให้ใช้งานได้รายการใหม่" (New deployment)**
7. เลือกประเภทเป็น **"เว็บแอป" (Web app)**
8. กำหนดค่าดังนี้:
   - **คำอธิบาย (Description)**: `CodeQuest API`
   - **ดำเนินการในฐานะ (Execute as)**: `ฉัน (Me / บัญชี Google ของคุณ)`
   - **ผู้ที่มีสิทธิ์เข้าถึง (Who has access)**: **"ทุกคน" (Anyone)** *(สำคัญมาก เพื่อให้นักเรียนส่งคะแนนได้ทันที)*
9. กดปุ่ม **"ทำให้ใช้งานได้" (Deploy)**
10. กดให้สิทธิ์การเข้าถึง (Authorize access) และยืนยันความปลอดภัย
11. **คัดลอก "URL เว็บแอป" (Web App URL)** ที่ลงท้ายด้วย `/exec`
12. นำ URL ที่ได้ไปวางในเมนู **"สำหรับครู" (Admin)** ในหน้าเว็บ แล้วกดปุ่ม **"บันทึก URL"**

---

## 💻 ขั้นตอนที่ 2: วิธี Push โค้ดขึ้น GitHub Repository

โปรเจกต์นี้เตรียมความพร้อมให้เชื่อมต่อกับ:
`https://github.com/nutchayaploy/project1.git`

สามารถรันคำสั่งผ่าน Terminal / PowerShell ดังนี้:

```bash
# 1. ไปที่โฟลเดอร์โปรเจกต์
cd c:\Project1

# 2. เริ่มต้น Git
git init
git add .
git commit -m "feat: complete CodeQuest gamified learning web app"

# 3. ตั้งค่า Branch หลัก
git branch -M main

# 4. เชื่อมต่อกับ Remote Repository ด้วย Personal Access Token
git remote add origin https://<YOUR_GITHUB_TOKEN>@github.com/nutchayaploy/project1.git

# 5. Push ขึ้น GitHub
git push -u origin main --force
```

---

## 🌐 ขั้นตอนที่ 3: วิธี Deploy บน Vercel.com (รับลิงก์ใช้งานจริง)

1. เข้าเว็บไซต์ [https://vercel.com](https://vercel.com) และเข้าสู่ระบบด้วยบัญชี **GitHub**
2. ในหน้า Dashboard ของ Vercel กดปุ่ม **"Add New..."** ➔ **"Project"**
3. ค้นหาและเลือก Repository `project1` จาก GitHub ของคุณ แล้วกด **"Import"**
4. ในส่วน **Framework Preset** เลือกเป็น **"Other"** (เนื่องจากเป็น Static HTML/JS/CSS ระบบจะตรวจจับและ Deploy ได้ทันทีโดยไม่ต้อง Build)
5. กดปุ่ม **"Deploy"**
6. รอประมาณ 10-20 วินาที Vercel จะสร้าง URL ใช้งานจริง เช่น `https://project1-nutchayaploy.vercel.app` สามารถส่งลิงก์ให้นักเรียนเข้าทำกิจกรรมได้ทันที!

---

## 🔒 ข้อมูลความปลอดภัยและบัญชี Admin
- **รหัสผ่านสำหรับเข้า Dashboard ครู**: `adminpk021267`
