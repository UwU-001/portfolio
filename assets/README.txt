วิธีใส่รูปและเพลง

1) ไฟล์ที่วางตามชื่อนี้แล้วเว็บใช้ให้เองทันที
   (ถ้ายังไม่มีไฟล์ เว็บจะแสดงภาพที่วาดไว้แทน ไม่พัง)

   assets/images/me.png       รูปตัวคุณยืน (PNG ลบพื้นหลัง แนวตั้ง)
   assets/images/coin.png     รูปเหรียญหน้าแรก (PNG พื้นหลังใส)
   assets/images/guide.png    รูปไกด์มุมขวาล่าง (PNG พื้นหลังใส)
   assets/audio/bgm.mp3       เพลงประกอบ (ไม่ควรเกิน 3 MB)

2) ไฟล์ที่ตั้งชื่อเองได้ แล้วใส่ที่อยู่ใน js/data.js ช่อง image

   assets/images/galemoor/       รูปความชอบ
   assets/images/certificates/   รูปเกียรติบัตร
   assets/images/works/          รูปผลงาน

   ตัวอย่าง: image: "assets/images/certificates/robot.jpg"

ข้อแนะนำ
- ตั้งชื่อไฟล์เป็นภาษาอังกฤษตัวเล็ก ไม่เว้นวรรค (GitHub แยกตัวพิมพ์เล็กใหญ่)
- ย่อรูปให้กว้างไม่เกิน 1600px ก่อนใส่: https://squoosh.app
- ถ้าใช้รูปหรือเพลงของคนอื่น ให้เพิ่มเครดิตที่ช่อง credit ใน js/data.js
