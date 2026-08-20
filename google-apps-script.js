/**
 * ==============================================================================
 * Google Apps Script (GAS) สำหรับระบบ CodeQuest: รหัสลำลองและผังงาน (ม.1)
 * จัดทำโดย นางสาวณัฐชยา ชลวิถี โรงเรียนปทุมคงคา
 * ==============================================================================
 * 
 * วิธีติดตั้ง:
 * 1. เปิด Google Sheet ที่คุณครูต้องการใช้บันทึกคะแนน
 * 2. ไปที่เมนู "ส่วนขยาย" (Extensions) -> "Apps Script"
 * 3. ลบโค้ดเดิมทั้งหมดออก แล้ววางโค้ดชุดนี้ลงไป
 * 4. กดปุ่ม "บันทึก" (รูปแผ่นดิสก์)
 * 5. กดปุ่ม "การทำให้ใช้งานได้" (Deploy) -> "การทำให้ใช้งานได้รายการใหม่" (New deployment)
 * 6. เลือกประเภทเป็น "เว็บแอป" (Web app)
 * 7. ตั้งค่า:
 *    - คำอธิบาย: CodeQuest API v1
 *    - ดำเนินการในฐานะ: "ฉัน" (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง: "ทุกคน" (Anyone) **(สำคัญมาก เพื่อให้นักเรียนส่งคะแนนได้โดยไม่ต้องล็อกอิน Google)**
 * 8. กด "ทำให้ใช้งานได้" (Deploy) และคัดลอก "URL เว็บแอป" (Web App URL) มาใส่ในแอปพลิเคชัน
 */

function setupSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName("StudentScores");
  if (!sheet) {
    sheet = ss.insertSheet("StudentScores");
  }
  
  // ตรวจสอบหัวตาราง
  if (sheet.getLastRow() === 0) {
    const headers = [
      "วัน-เวลา", 
      "ตัวละคร",
      "ชื่อ-นามสกุล", 
      "ห้อง/ชั้น", 
      "เลขที่", 
      "คะแนนที่ได้", 
      "คะแนนเต็ม", 
      "ร้อยละ (%)", 
      "เวลาที่ใช้ (วินาที)", 
      "สถานะผ่านเกณฑ์", 
      "ข้อที่ตอบผิด", 
      "รายละเอียดคำตอบ (JSON)"
    ];
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setBackground("#4f46e5").setFontColor("#ffffff").setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  
  try {
    const sheet = setupSheet();
    let data;
    
    if (e.postData && e.postData.contents) {
      data = JSON.parse(e.postData.contents);
    } else if (e.parameter) {
      data = e.parameter;
    } else {
      throw new Error("No data received");
    }
    
    const timestamp = new Date();
    const formattedDate = Utilities.formatDate(timestamp, "Asia/Bangkok", "dd/MM/yyyy HH:mm:ss");
    
    const avatar = data.avatar || "🐱";
    const name = data.name || "ไม่ระบุชื่อ";
    const room = data.room || "-";
    const no = data.no || "-";
    const score = Number(data.score || 0);
    const maxScore = Number(data.maxScore || 20);
    const percent = ((score / maxScore) * 100).toFixed(2);
    const timeSpent = Number(data.timeSpent || 0);
    const isPassed = (score / maxScore) >= 0.7 ? "ผ่าน" : "ไม่ผ่าน";
    const wrongQuestions = Array.isArray(data.wrongQuestions) ? data.wrongQuestions.join(", ") : (data.wrongQuestions || "-");
    const answerDetails = typeof data.answers === "object" ? JSON.stringify(data.answers) : (data.answers || "{}");
    
    sheet.appendRow([
      formattedDate,
      avatar,
      name,
      room,
      no,
      score,
      maxScore,
      percent + "%",
      timeSpent,
      isPassed,
      wrongQuestions,
      answerDetails
    ]);
    
    return ContentService.createTextOutput(JSON.stringify({
      status: "success",
      message: "บันทึกข้อมูลเรียบร้อยแล้ว",
      data: { name, score, maxScore, percent, isPassed }
    })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  try {
    const sheet = setupSheet();
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : "getLeaderboard";
    const dataRange = sheet.getDataRange();
    const values = dataRange.getValues();
    
    if (values.length <= 1) {
      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        data: []
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    const rows = [];
    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      rows.push({
        id: i,
        timestamp: row[0],
        avatar: row[1] || "🐱",
        name: row[2],
        room: row[3],
        no: row[4],
        score: Number(row[5]),
        maxScore: Number(row[6]),
        percent: row[7],
        timeSpent: Number(row[8]),
        isPassed: row[9],
        wrongQuestions: row[10],
        answers: row[11]
      });
    }
    
    if (action === "getLeaderboard") {
      rows.sort((a, b) => {
        if (b.score !== a.score) {
          return b.score - a.score;
        }
        return a.timeSpent - b.timeSpent;
      });
      
      const topLeaderboard = rows.slice(0, 20);
      
      return ContentService.createTextOutput(JSON.stringify({
        status: "success",
        data: topLeaderboard
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    // สำหรับ Teacher Dashboard
    return ContentService.createTextOutput(JSON.stringify({
      status: "success",
      totalStudents: rows.length,
      data: rows
    })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}
