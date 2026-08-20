/**
 * CodeQuest: ตะลุยด่านรหัสลำลองและผังงาน (ม.1)
 * Gamified Learning Platform with Cute Avatars, Power-ups & Teacher Research Dashboard
 * จัดทำโดย นางสาวณัฐชยา ชลวิถี โรงเรียนปทุมคงคา
 */

// ==========================================
// 1. CONFIGURATION & STATE
// ==========================================
const DEFAULT_GAS_URL = ""; // ผู้สอนสามารถวาง URL Web App ที่สร้างขึ้นได้
let currentGasUrl = localStorage.getItem("codequest_gas_url") || "";

const ADMIN_PASS = "adminpk021267";

let selectedAvatar = "🐱";

let gameState = {
  student: {
    name: "",
    room: "",
    no: "",
    avatar: "🐱"
  },
  currentQuestionIndex: 0,
  score: 0,
  streak: 0,
  maxStreak: 0,
  hp: 3,
  maxHp: 3,
  startTime: null,
  endTime: null,
  timeSpentSeconds: 0,
  timerInterval: null,
  answers: [], // { qId, selectedIndex, isCorrect, timeSpent }
  wrongQuestions: [],
  // Power-Ups Inventory
  powerUps: {
    fiftyFifty: 2,   // ตัด 2 ตัวเลือก
    shield: 1,        // โล่กันเสียเลือด
    doubleScore: 2,   // คะแนน x2
    hint: 2,          // ส่องคำใบ้
    healHp: 1         // ฮีลเลือด +1
  },
  // Active buffs for current question
  activeShield: false,
  activeDoubleScore: false
};

// ==========================================
// 2. AUDIO SYNTHESIZER (Web Audio API)
// ==========================================
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  playTone(freq, type, duration, gainValue = 0.1) {
    if (this.muted) return;
    try {
      this.init();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      
      gain.gain.setValueAtTime(gainValue, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {
      console.warn("Audio error:", e);
    }
  }

  click() {
    this.playTone(600, "sine", 0.08, 0.05);
  }

  correct() {
    this.init();
    if (this.muted) return;
    [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, "triangle", 0.18, 0.12), i * 70);
    });
  }

  wrong() {
    this.init();
    if (this.muted) return;
    this.playTone(180, "sawtooth", 0.25, 0.15);
    setTimeout(() => this.playTone(130, "sawtooth", 0.35, 0.18), 120);
  }

  combo() {
    this.init();
    if (this.muted) return;
    [440, 554.37, 659.25, 880, 1108.73].forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, "sine", 0.15, 0.1), i * 50);
    });
  }

  powerUp() {
    this.init();
    if (this.muted) return;
    [350, 440, 523.25, 659.25, 880].forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, "sine", 0.15, 0.1), i * 60);
    });
  }

  shield() {
    this.init();
    if (this.muted) return;
    this.playTone(300, "sine", 0.4, 0.15);
    setTimeout(() => this.playTone(600, "sine", 0.3, 0.12), 100);
  }

  heal() {
    this.init();
    if (this.muted) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, "triangle", 0.2, 0.1), i * 80);
    });
  }

  victory() {
    this.init();
    if (this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50];
    notes.forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, "square", 0.25, 0.08), i * 140);
    });
  }

  gameOver() {
    this.init();
    if (this.muted) return;
    const notes = [400, 350, 300, 220];
    notes.forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, "sawtooth", 0.3, 0.12), i * 180);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}

const sound = new SoundEngine();

// ==========================================
// 3. QUESTION BANK (20 Items with Smart Hints)
// ==========================================
const QUESTION_BANK = [
  {
    id: 1,
    category: "รหัสลำลอง (Pseudocode)",
    question: "ข้อใดให้ความหมายของ 'รหัสลำลอง (Pseudocode)' ได้ถูกต้องและชัดเจนที่สุด? 📝",
    options: [
      "การเขียนโปรแกรมด้วยภาษาคอมพิวเตอร์ระดับสูง เช่น Python หรือ C++",
      "การจำลองขั้นตอนการทำงานของโปรแกรมโดยใช้ภาษาธรรมชาติที่มนุษย์เข้าใจง่ายและกระชับ",
      "การใช้รูปภาพและรูปทรงเรขาคณิตแสดงลำดับขั้นตอนการทำงาน",
      "การเขียนคู่มือการใช้งานเครื่องคอมพิวเตอร์อย่างเป็นทางการ"
    ],
    correctIndex: 1,
    hint: "คำว่า 'Pseudo' แปลว่า 'จำลอง/เทียม' เป็นการใช้ข้อความภาษาคนทั่วไปเขียนขั้นตอนเพื่อให้อ่านง่ายก่อนแปลงเป็นโค้ดจริง",
    explanation: "รหัสลำลอง (Pseudocode) คือ การเขียนบรรยายขั้นตอนการทำงานของอัลกอริทึมด้วยภาษาธรรมชาติที่กระชับ ไม่ขึ้นกับภาษาคอมพิวเตอร์ภาษาใดภาษาหนึ่ง"
  },
  {
    id: 2,
    category: "รหัสลำลอง (Pseudocode)",
    question: "ข้อใด 'ไม่ใช่' ประโยชน์หลักของการเขียนรหัสลำลองก่อนลงมือเขียนโปรแกรมจริง? 🤔",
    options: [
      "ช่วยให้จัดลำดับความคิดในการแก้ปัญหาได้อย่างเป็นระบบ",
      "ช่วยให้ผู้อื่นเข้าใจขั้นตอนและตรวจสอบตรรกะของโปรแกรมได้ง่าย",
      "ทำให้คอมพิวเตอร์ประมวลผลโค้ดได้รวดเร็วขึ้นโดยตรง",
      "ช่วยลดข้อผิดพลาดในการเขียนโปรแกรมเมื่อนำไปแปลงเป็นโค้ดจริง"
    ],
    correctIndex: 2,
    hint: "คอมพิวเตอร์เข้าใจแต่ภาษาเครื่อง (เลข 0 และ 1) เท่านั้น รหัสลำลองเขียนเพื่อให้มนุษย์อ่าน ไม่ใช่ให้คอมฯ ประมวลผลตรงๆ จ้า",
    explanation: "คอมพิวเตอร์ไม่สามารถประมวลผลรหัสลำลองได้โดยตรง รหัสลำลองเขียนเพื่อให้ 'มนุษย์' อ่านและทำความเข้าใจก่อนแปลงเป็นภาษาโปรแกรม"
  },
  {
    id: 3,
    category: "สัญลักษณ์ผังงาน",
    question: "สัญลักษณ์ผังงานรูป 'วงรีหรือสี่เหลี่ยมมุมมน' (Terminal) มีหน้าที่อะไรในผังงาน? 🎯",
    options: [
      "จุดเริ่มต้น (Start) หรือ จุดสิ้นสุด (End) ของการทำงาน",
      "การประมวลผลหรือคำนวณข้อมูล (Process)",
      "การตรวจสอบเงื่อนไขเพื่อตัดสินใจ (Decision)",
      "การรับหรือแสดงผลข้อมูล (Input/Output)"
    ],
    correctIndex: 0,
    hint: "มักอยู่บนสุดและล่างสุดของทุกผังงาน เปรียบเหมือนประตูทางเข้า-ออก",
    explanation: "สัญลักษณ์ Terminal (วงรี/สี่เหลี่ยมมุมมน) ใช้แสดงจุดเริ่มต้น (Start) และจุดสิ้นสุด (Stop/End) ของผังงาน"
  },
  {
    id: 4,
    category: "สัญลักษณ์ผังงาน",
    question: "หากต้องการแสดงขั้นตอน 'คำนวณพื้นที่สามเหลี่ยม = 0.5 * ฐาน * สูง' ควรใช้สัญลักษณ์ผังงานใด? 📐",
    options: [
      "สี่เหลี่ยมด้านขนาน (Parallelogram)",
      "สี่เหลี่ยมผืนผ้า (Rectangle/Process)",
      "สี่เหลี่ยมข้าวหลามตัด (Diamond/Decision)",
      "วงกลม (Circle/Connector)"
    ],
    correctIndex: 1,
    hint: "การคำนวณ บวกลบคูณหาร หรือกำหนดค่า คือการทำงาน (Process) ใช้อันที่เป็นกล่องสี่เหลี่ยมธรรมดา",
    explanation: "การคำนวณ กำหนดค่า หรือประมวลผลข้อมูล (Process) ต้องใช้สัญลักษณ์รูปสี่เหลี่ยมผืนผ้า"
  },
  {
    id: 5,
    category: "สัญลักษณ์ผังงาน",
    question: "สัญลักษณ์ 'สี่เหลี่ยมด้านขนาน' (Parallelogram) ในผังงานใช้สำหรับขั้นตอนใด? 📦",
    options: [
      "การเริ่มโปรแกรม",
      "การตัดสินใจเลือกทำ",
      "การรับข้อมูลเข้า (Input) หรือแสดงผลข้อมูล (Output) แบบทั่วไป",
      "จุดเชื่อมต่อผังงานในหน้าเดียวกัน"
    ],
    correctIndex: 2,
    hint: "รูปทรงจะเอียงๆ (ด้านขนาน) ทำหน้าที่ส่งเข้าหรือส่งออกข้อมูลแบบ I/O ทั่วไป",
    explanation: "สี่เหลี่ยมด้านขนาน (Input/Output) ใช้แสดงการรับหรือแสดงผลข้อมูลโดยไม่ระบุอุปกรณ์เฉพาะเจาะจง"
  },
  {
    id: 6,
    category: "สัญลักษณ์ผังงาน",
    question: "เมื่อโปรแกรมต้องมีการ 'ตรวจสอบเงื่อนไข' เช่น ตรวจสอบว่า 'คะแนน >= 50 หรือไม่' จะต้องใช้สัญลักษณ์ใด? 💎",
    options: [
      "สี่เหลี่ยมข้าวหลามตัด (Diamond / Decision)",
      "สี่เหลี่ยมผืนผ้า (Rectangle)",
      "วงรี (Oval)",
      "ลูกศรทิศทาง (Flowline)"
    ],
    correctIndex: 0,
    hint: "สัญลักษณ์รูปเพชรหรือข้าวหลามตัด จะมีทางแยกออก 2 ทาง เช่น จริง/เท็จ",
    explanation: "สัญลักษณ์การตัดสินใจ (Decision) ใช้รูปสี่เหลี่ยมข้าวหลามตัด ซึ่งจะมีเส้นทางออกจากสัญลักษณ์อย่างน้อย 2 ทาง (จริง/เท็จ หรือ ใช่/ไม่ใช่)"
  },
  {
    id: 7,
    category: "โครงสร้างผังงาน",
    question: "พิจารณารหัสลำลองต่อไปนี้:\n1. ต้มน้ำให้เดือด\n2. ใส่บะหมี่กึ่งสำเร็จรูป\n3. รอ 3 นาที\n4. ปิดไฟและเทใส่ชาม 🍜\nโครงสร้างนี้จัดเป็นโครงสร้างแบบใด?",
    options: [
      "โครงสร้างแบบเรียงลำดับ (Sequential Structure)",
      "โครงสร้างแบบทางเลือก (Selection Structure)",
      "โครงสร้างแบบทำซ้ำ (Iteration/Loop Structure)",
      "โครงสร้างแบบไม่เชิงเส้น (Non-linear Structure)"
    ],
    correctIndex: 0,
    hint: "ทำข้อ 1 -> 2 -> 3 -> 4 ตรงไปตรงมา ไม่มีทางแยกหรือย้อนกลับไปทำใหม่",
    explanation: "การทำงานที่ทำเรียงตามลำดับทีละขั้นตอนจากบนลงล่าง โดยไม่มีเงื่อนไขแยกทางเลือก เรียกว่า 'โครงสร้างแบบเรียงลำดับ (Sequential)'"
  },
  {
    id: 8,
    category: "สัญลักษณ์ผังงาน",
    question: "สัญลักษณ์รูป 'วงกลมขนาดเล็ก' (Connector) ในผังงานมีประโยชน์อย่างไร? ⭕",
    options: [
      "ใช้แสดงผลลัพธ์ออกทางจอภาพ",
      "ใช้เป็นจุดเชื่อมต่อเส้นทางการทำงานภายในหน้าเดียวกัน เพื่อไม่ให้เส้นทับซ้อนกัน",
      "ใช้กำหนดค่าตัวแปรเริ่มต้น",
      "ใช้หยุดการทำงานชั่วคราว"
    ],
    correctIndex: 1,
    hint: "เมื่อเส้น Flowline เริ่มรกหรือตัดกัน เราจะใช้วงกลมเล็กๆ นี้เป็นจุดพักและจุดเชื่อม",
    explanation: "Connector (รูปวงกลม) ใช้เชื่อมต่อเส้นทางการไหลของผังงานในหน้าเดียวกัน ช่วยลดความซับซ้อนของเส้น Flowline ที่อาจตัดกัน"
  },
  {
    id: 9,
    category: "การวิเคราะห์ตรรกะ",
    question: "กำหนดรหัสลำลอง:\n1. รับค่า X = 15\n2. IF X > 10 THEN\n     แสดงผล 'PASS'\n   ELSE\n     แสดงผล 'FAIL'\n3. จบการทำงาน 💡\nผลลัพธ์ที่ได้คือข้อใด?",
    options: [
      "PASS",
      "FAIL",
      "15",
      "เกิดข้อผิดพลาด"
    ],
    correctIndex: 0,
    hint: "ลองแทนค่า X ด้วย 15 ดูว่า (15 > 10) เป็นจริง หรือ เป็นเท็จ?",
    explanation: "เนื่องจากค่า X คือ 15 ซึ่งมากกว่า 10 เงื่อนไข (15 > 10) จึงเป็น 'จริง' โปรแกรมจะแสดงผล 'PASS'"
  },
  {
    id: 10,
    category: "การวิเคราะห์ตรรกะ",
    question: "กำหนดรหัสลำลอง:\n1. ซื้อของรวม 600 บาท\n2. ถ้า ยอดซื้อ >= 500 ได้รับส่วนลด 50 บาท\n3. จ่ายเงิน = ยอดซื้อ - ส่วนลด 🛍️\nนักเรียนจะต้องจ่ายเงินกี่บาท?",
    options: [
      "600 บาท",
      "550 บาท",
      "500 บาท",
      "450 บาท"
    ],
    correctIndex: 1,
    hint: "600 มากกว่าหรือเท่ากับ 500 ไหม? ถ้าใช่ก็เอา 600 ลบด้วย 50 บาทจ้า",
    explanation: "ยอดซื้อ 600 บาท เข้าเงื่อนไข >= 500 บาท จึงได้ลด 50 บาท -> จ่ายจริง 600 - 50 = 550 บาท"
  },
  {
    id: 11,
    category: "ผังงาน (Flowchart)",
    question: "เส้นทางออกจากสัญลักษณ์ 'การตัดสินใจ (Decision)' จะมีลักษณะเฉพาะอย่างไร? 🔀",
    options: [
      "มีเส้นทางออกเพียงเส้นเดียวเสมอ",
      "มีเส้นทางออก 2 เส้นทางขึ้นไป โดยต้องระบุเงื่อนไขกำกับ เช่น 'จริง (True)' หรือ 'เท็จ (False)'",
      "ไม่มีเส้นทางออก ต้องวนลูปเสมอ",
      "ไม่จำเป็นต้องมีเส้นลูกศร"
    ],
    correctIndex: 1,
    hint: "การตัดสินใจคือทางแยก จึงต้องมีอย่างน้อย 2 ทางเลือก (ใช่/ไม่ใช่ หรือ จริง/เท็จ)",
    explanation: "สัญลักษณ์การตัดสินใจจะมีทางเลือกออกอย่างน้อย 2 ทางเสมอ (เช่น ใช่/ไม่ใช่ หรือ จริง/เท็จ)"
  },
  {
    id: 12,
    category: "โครงสร้างผังงาน",
    question: "การวิ่งรอบสนามฟุตบอลจำนวน 5 รอบ ตรงกับโครงสร้างการทำงานแบบใด? 🏃‍♂️",
    options: [
      "โครงสร้างแบบเรียงลำดับ (Sequence)",
      "โครงสร้างแบบทางเลือกทางเดียว (Single Selection)",
      "โครงสร้างแบบทำซ้ำ (Loop / Iteration)",
      "โครงสร้างแบบหลายทางเลือก (Multiple Selection)"
    ],
    correctIndex: 2,
    hint: "วิ่งวนรอบที่ 1, 2, 3, 4, 5 คือการทำพฤติกรรมเดิมซ้ำๆ",
    explanation: "การทำกิจกรรมเดิมซ้ำๆ ตามจำนวนรอบหรือจนกว่าจะครบเงื่อนไข เป็นโครงสร้างแบบทำซ้ำ (Loop/Iteration)"
  },
  {
    id: 13,
    category: "การวิเคราะห์ผังงาน",
    question: "พิจารณาการวนซ้ำ: เริ่มต้น Count = 1 -> ทำซ้ำโดยเพิ่มค่า Count ทีละ 1 จนกระทั่ง Count > 3 -> จบการทำงาน 🔄\nโปรแกรมนี้จะทำงานวนซ้ำทั้งหมดกี่รอบ?",
    options: [
      "2 รอบ",
      "3 รอบ (รอบที่ Count = 1, 2, 3)",
      "4 รอบ",
      "ไม่จำกัดรอบ"
    ],
    correctIndex: 1,
    hint: "รอบที่ 1 (Count=1), รอบที่ 2 (Count=2), รอบที่ 3 (Count=3)... เมื่อ Count กลายเป็น 4 จะหยุดทันที",
    explanation: "รอบที่ 1 (Count=1), รอบที่ 2 (Count=2), รอบที่ 3 (Count=3) พอถึง Count=4 จะมากกว่า 3 จึงหลุดจากการวนซ้ำ รวมทำงาน 3 รอบ"
  },
  {
    id: 14,
    category: "รหัสลำลอง (Pseudocode)",
    question: "ข้อใดแสดงการเขียนรหัสลำลองเพื่อ 'รับค่าคะแนนสอบ แล้วตรวจสอบว่าผ่านหรือไม่ (ผ่านที่ 50 คะแนน)' ได้เหมาะสมที่สุด? 💻",
    options: [
      "INPUT score -> IF score >= 50 THEN PRINT 'Pass' ELSE PRINT 'Fail'",
      "START -> PRINT score -> STOP",
      "CALCULATE score = 50 -> DISPLAY score",
      "REPEAT score UNTIL score == 50"
    ],
    correctIndex: 0,
    hint: "ต้องมีคำสั่งรับค่า (INPUT) ตามด้วยการเช็คเงื่อนไข (IF-THEN-ELSE)",
    explanation: "การรับค่าใช้ INPUT แล้วใช้ IF-THEN-ELSE ตรวจสอบเงื่อนไข >= 50 เพื่อแสดงผล Pass หรือ Fail อย่างชัดเจน"
  },
  {
    id: 15,
    category: "ข้อควรระวังในการเขียนผังงาน",
    question: "ข้อใดเป็น 'ข้อผิดพลาด' ที่ไม่ควรเกิดขึ้นในการเขียนผังงาน (Flowchart)? ⚠️",
    options: [
      "มีจุดเริ่มต้นและจุดสิ้นสุดอย่างละ 1 จุด",
      "เส้น Flowline มีหัวลูกศรกำกับทิศทางการไหลที่ชัดเจน",
      "มีเส้น Flowline วิ่งเข้าสู่สัญลักษณ์ แต่ไม่มีเส้นทางออกจากผังงานสู่จุด End (Dead End)",
      "ข้อความในสัญลักษณ์มีความกระชับและเข้าใจง่าย"
    ],
    correctIndex: 2,
    hint: "เหมือนเดินเข้าเขาวงกตแล้วเจอทางตัน เดินทางไปไม่ถึงจุดหมายปลายทาง (End)",
    explanation: "ผังงานที่ดีจะต้องไม่มีทางตัน (Dead end) ทุกเส้นทางการไหลต้องสามารถเดินทางไปสู่จุดสิ้นสุด (End) ได้อย่างสมบูรณ์"
  },
  {
    id: 16,
    category: "การประยุกต์ใช้ในชีวิตประจำวัน",
    question: "สถานการณ์: 'เซนเซอร์ตรวจจับแสงไฟหน้าบ้าน ถ้ามืด (Light < 20) ให้เปิดไฟ ถ้าไม่มืดให้ปิดไฟ' 💡 ข้อใดระบุเงื่อนไขใน Decision ได้ถูกต้อง?",
    options: [
      "Light == 100",
      "Light < 20 ?",
      "Turn on light",
      "Sensor Ready"
    ],
    correctIndex: 1,
    hint: "เงื่อนไขในการตัดสินใจต้องเป็นประโยคคำถามเปรียบเทียบ เช่น 'Light < 20 ?'",
    explanation: "เงื่อนไขที่ต้องใส่ในสัญลักษณ์ Decision คือ การเปรียบเทียบค่า เช่น 'Light < 20 ?' เพื่อตัดสินใจเปิดหรือปิดไฟ"
  },
  {
    id: 17,
    category: "สัญลักษณ์ผังงาน",
    question: "สัญลักษณ์รูปลูกศร (Flowline) ในผังงานทำหน้าที่อะไร? ➡️",
    options: [
      "แสดงผลลัพธ์ของโปรแกรม",
      "แสดงทิศทางการไหลของการทำงานจากขั้นตอนหนึ่งไปยังอีกขั้นตอนหนึ่ง",
      "ใช้สำหรับรับค่าจากคีย์บอร์ด",
      "ใช้คำนวณผลทางคณิตศาสตร์"
    ],
    correctIndex: 1,
    hint: "หัวลูกศรชี้ไปทางไหน การทำงานของโปรแกรมก็วิ่งไปทางนั้น",
    explanation: "Flowline (ลูกศร) ทำหน้าที่เชื่อมโยงขั้นตอนและชี้ทิศทางการทำงานจากบนลงล่าง หรือจากซ้ายไปขวา"
  },
  {
    id: 18,
    category: "การวิเคราะห์ตรรกะ",
    question: "ถ้าต้องการตรวจสอบว่า 'จำนวนเต็ม N เป็นเลขคู่หรือเลขคี่' 🔢 ตรรกะในข้อใดถูกต้อง?",
    options: [
      "ถ้า N หารด้วย 2 ลงตัว (เศษ = 0) แสดงว่าเป็นเลขคู่ มิฉะนั้นเป็นเลขคี่",
      "ถ้า N > 2 แสดงว่าเป็นเลขคู่ มิฉะนั้นเป็นเลขคี่",
      "ถ้า N + 2 = 4 แสดงว่าเป็นเลขคู่ มิฉะนั้นเป็นเลขคี่",
      "ถ้า N * 2 > 0 แสดงว่าเป็นเลขคู่ มิฉะนั้นเป็นเลขคี่"
    ],
    correctIndex: 0,
    hint: "เช่น 4 หาร 2 ได้ 2 เศษ 0 เป็นเลขคู่ ส่วน 5 หาร 2 เหลือเศษ 1 เป็นเลขคี่",
    explanation: "เลขคู่คือจำนวนที่หารด้วย 2 แล้วเหลือเศษ 0 (N mod 2 == 0) ถ้าเหลือเศษ 1 จะเป็นเลขคี่"
  },
  {
    id: 19,
    category: "เปรียบเทียบรหัสลำลองและผังงาน",
    question: "ข้อใดเปรียบเทียบความแตกต่างระหว่าง 'รหัสลำลอง' กับ 'ผังงาน' ได้ถูกต้อง? ⚖️",
    options: [
      "รหัสลำลองใช้รูปภาพ ส่วนผังงานใช้ข้อความบรรยาย",
      "รหัสลำลองสื่อสารด้วยข้อความภาษาธรรมชาติ ส่วนผังงานสื่อสารด้วยภาพและสัญลักษณ์รูปทรงเรขาคณิต",
      "รหัสลำลองใช้ได้เฉพาะภาษาอังกฤษเท่านั้น ส่วนผังงานใช้ได้เฉพาะภาษาไทย",
      "รหัสลำลองรันบนคอมพิวเตอร์ได้ทันที แต่ผังงานรันไม่ได้"
    ],
    correctIndex: 1,
    hint: "Pseudocode = Code/Text (ตัวหนังสือ), Flowchart = Chart/Diagram (ภาพและรูปทรง)",
    explanation: "รหัสลำลองเป็นตัวหนังสือ/ข้อความ (Text-based) ส่วนผังงานเป็นการใช้รูปภาพสัญลักษณ์ (Graphic/Diagram-based)"
  },
  {
    id: 20,
    category: "การแก้ปัญหาด้วยอัลกอริทึม",
    question: "ขั้นตอนแรกที่สำคัญที่สุดในการพัฒนาโปรแกรมตามหลักการวิทยาการคำนวณคืออะไร? 🚀",
    options: [
      "การเขียนโค้ดภาษาคอมพิวเตอร์ทันที",
      "การวิเคราะห์และทำความเข้าใจปัญหา (Problem Analysis)",
      "การตกแต่งหน้าจอโปรแกรมให้สวยงาม",
      "การตั้งราคาขายโปรแกรม"
    ],
    correctIndex: 1,
    hint: "ก่อนจะลงมือแก้ปัญหา เราต้องรู้ก่อนว่า 'โจทย์ต้องการอะไร และมีข้อมูลอะไรบ้าง'",
    explanation: "การวิเคราะห์ปัญหาและทำความเข้าใจความต้องการ เป็นขั้นตอนแรกที่สำคัญที่สุดก่อนออกแบบรหัสลำลองและผังงาน"
  }
];

// ==========================================
// 4. AVATAR SELECTION
// ==========================================
function chooseAvatar(avatarEmoji) {
  sound.click();
  selectedAvatar = avatarEmoji;
  gameState.student.avatar = avatarEmoji;

  const options = document.querySelectorAll(".avatar-option");
  options.forEach(opt => {
    if (opt.getAttribute("data-avatar") === avatarEmoji) {
      opt.classList.add("selected");
    } else {
      opt.classList.remove("selected");
    }
  });

  const preview = document.getElementById("avatarPreviewText");
  if (preview) {
    preview.innerText = `ตัวละครของคุณ: ${avatarEmoji}`;
  }
}

// ==========================================
// 5. NAVIGATION & VIEW CONTROLLER
// ==========================================
function switchView(viewId) {
  sound.click();
  const views = ["welcomeView", "lessonView", "quizView", "resultView", "leaderboardView", "adminView"];
  views.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add("hidden");
    }
  });

  const target = document.getElementById(viewId);
  if (target) {
    target.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // View specific setups
  if (viewId === "leaderboardView") {
    loadLeaderboard();
  }
}

// ==========================================
// 6. LESSON MODULE
// ==========================================
function showLessonTab(tab) {
  sound.click();
  
  document.getElementById("btnTabPseudo").className = tab === 'pseudocode' 
    ? "px-5 py-2.5 rounded-xl font-bold bg-indigo-600 text-white shadow-lg shadow-indigo-500/30 transition"
    : "px-5 py-2.5 rounded-xl font-medium bg-slate-800 text-slate-400 hover:text-white transition";
    
  document.getElementById("btnTabFlow").className = tab === 'flowchart' 
    ? "px-5 py-2.5 rounded-xl font-bold bg-cyan-600 text-white shadow-lg shadow-cyan-500/30 transition"
    : "px-5 py-2.5 rounded-xl font-medium bg-slate-800 text-slate-400 hover:text-white transition";

  document.getElementById("btnTabStruct").className = tab === 'structure' 
    ? "px-5 py-2.5 rounded-xl font-bold bg-rose-600 text-white shadow-lg shadow-rose-500/30 transition"
    : "px-5 py-2.5 rounded-xl font-medium bg-slate-800 text-slate-400 hover:text-white transition";

  document.getElementById("lessonPseudoContent").classList.toggle("hidden", tab !== 'pseudocode');
  document.getElementById("lessonFlowContent").classList.toggle("hidden", tab !== 'flowchart');
  document.getElementById("lessonStructContent").classList.toggle("hidden", tab !== 'structure');
}

// ==========================================
// 7. GAME ENGINE (QUIZ & POWER-UPS)
// ==========================================
function startQuest() {
  const nameInput = document.getElementById("studentName").value.trim();
  const roomInput = document.getElementById("studentRoom").value.trim();
  const noInput = document.getElementById("studentNo").value.trim();

  if (!nameInput) {
    alert("กรุณากรอก 'ชื่อ-นามสกุล' ของนักเรียนก่อนเริ่มเล่นนะครับ 🚀");
    document.getElementById("studentName").focus();
    return;
  }

  gameState.student.name = nameInput;
  gameState.student.room = roomInput || "ม.1";
  gameState.student.no = noInput || "-";
  gameState.student.avatar = selectedAvatar || "🐱";
  gameState.currentQuestionIndex = 0;
  gameState.score = 0;
  gameState.streak = 0;
  gameState.maxStreak = 0;
  gameState.hp = 3;
  gameState.startTime = new Date();
  gameState.answers = [];
  gameState.wrongQuestions = [];
  
  // Reset Power-Ups
  gameState.powerUps = {
    fiftyFifty: 2,
    shield: 1,
    doubleScore: 2,
    hint: 2,
    healHp: 1
  };
  gameState.activeShield = false;
  gameState.activeDoubleScore = false;

  sound.combo();
  updateGameHeader();
  renderQuestion();
  startTimer();
  switchView("quizView");
}

function startTimer() {
  clearInterval(gameState.timerInterval);
  const timerDisplay = document.getElementById("gameTimer");
  
  gameState.timerInterval = setInterval(() => {
    const elapsed = Math.floor((new Date() - gameState.startTime) / 1000);
    gameState.timeSpentSeconds = elapsed;
    const mins = Math.floor(elapsed / 60).toString().padStart(2, '0');
    const secs = (elapsed % 60).toString().padStart(2, '0');
    if (timerDisplay) {
      timerDisplay.innerText = `${mins}:${secs}`;
    }
  }, 1000);
}

function updateGameHeader() {
  // Student avatar & name
  const nameEl = document.getElementById("hudStudentName");
  if (nameEl) {
    nameEl.innerHTML = `<span class="text-xl mr-1.5">${gameState.student.avatar}</span> ${escapeHtml(gameState.student.name)}`;
  }

  // Score display
  const scoreEl = document.getElementById("gameScore");
  if (scoreEl) scoreEl.innerText = gameState.score;

  // Streak display
  const streakEl = document.getElementById("gameStreak");
  if (streakEl) {
    streakEl.innerText = `x${gameState.streak}`;
    if (gameState.streak >= 3) {
      streakEl.parentElement.classList.add("animate-pulse");
    } else {
      streakEl.parentElement.classList.remove("animate-pulse");
    }
  }

  // Question progress
  const qProgressEl = document.getElementById("qProgress");
  if (qProgressEl) {
    qProgressEl.innerText = `${gameState.currentQuestionIndex + 1} / ${QUESTION_BANK.length}`;
  }

  const progressBar = document.getElementById("progressBarFill");
  if (progressBar) {
    const percent = ((gameState.currentQuestionIndex) / QUESTION_BANK.length) * 100;
    progressBar.style.width = `${percent}%`;
  }

  // HP display
  const hpContainer = document.getElementById("hpContainer");
  if (hpContainer) {
    let heartsHtml = "";
    for (let i = 0; i < gameState.maxHp; i++) {
      if (i < gameState.hp) {
        heartsHtml += `<span class="text-2xl filter drop-shadow animate-bounce-subtle">💖</span>`;
      } else {
        heartsHtml += `<span class="text-2xl heart-lost">🖤</span>`;
      }
    }
    hpContainer.innerHTML = heartsHtml;
  }

  // Update Power-ups hotbar counts & states
  updatePowerUpsUI();
}

function updatePowerUpsUI() {
  const p = gameState.powerUps;
  
  // 50:50
  const btn50 = document.getElementById("btnPower50");
  const badge50 = document.getElementById("badgePower50");
  if (btn50 && badge50) {
    badge50.innerText = p.fiftyFifty;
    btn50.disabled = p.fiftyFifty <= 0;
  }

  // Shield
  const btnShield = document.getElementById("btnPowerShield");
  const badgeShield = document.getElementById("badgePowerShield");
  if (btnShield && badgeShield) {
    badgeShield.innerText = p.shield;
    btnShield.disabled = p.shield <= 0 || gameState.activeShield;
    if (gameState.activeShield) {
      btnShield.classList.add("ring-2", "ring-cyan-400", "bg-cyan-900/60");
    } else {
      btnShield.classList.remove("ring-2", "ring-cyan-400", "bg-cyan-900/60");
    }
  }

  // Double Score
  const btnDouble = document.getElementById("btnPowerDouble");
  const badgeDouble = document.getElementById("badgePowerDouble");
  if (btnDouble && badgeDouble) {
    badgeDouble.innerText = p.doubleScore;
    btnDouble.disabled = p.doubleScore <= 0 || gameState.activeDoubleScore;
    if (gameState.activeDoubleScore) {
      btnDouble.classList.add("ring-2", "ring-amber-400", "bg-amber-900/60");
    } else {
      btnDouble.classList.remove("ring-2", "ring-amber-400", "bg-amber-900/60");
    }
  }

  // Hint
  const btnHint = document.getElementById("btnPowerHint");
  const badgeHint = document.getElementById("badgePowerHint");
  if (btnHint && badgeHint) {
    badgeHint.innerText = p.hint;
    btnHint.disabled = p.hint <= 0;
  }

  // Heal HP
  const btnHeal = document.getElementById("btnPowerHeal");
  const badgeHeal = document.getElementById("badgePowerHeal");
  if (btnHeal && badgeHeal) {
    badgeHeal.innerText = p.healHp;
    btnHeal.disabled = p.healHp <= 0 || gameState.hp >= gameState.maxHp;
  }
}

// --- POWER-UP ACTIONS ---
function usePowerUp(type) {
  const q = QUESTION_BANK[gameState.currentQuestionIndex];
  if (!q) return;

  if (type === "5050" && gameState.powerUps.fiftyFifty > 0) {
    gameState.powerUps.fiftyFifty--;
    sound.powerUp();

    // Get wrong option indexes
    const wrongIndexes = [0, 1, 2, 3].filter(idx => idx !== q.correctIndex);
    // Randomly pick 2 wrong options to eliminate
    const shuffledWrong = wrongIndexes.sort(() => 0.5 - Math.random()).slice(0, 2);

    shuffledWrong.forEach(idx => {
      const btn = document.getElementById(`opt-btn-${idx}`);
      if (btn) {
        btn.classList.add("eliminated");
        btn.disabled = true;
      }
    });

    triggerMascotPopup("✨ โค้ดดี้ช่วยตัด 2 ชอยส์ที่ผิดให้แล้วน้า! ลุยเลย!");
  } 
  else if (type === "shield" && gameState.powerUps.shield > 0 && !gameState.activeShield) {
    gameState.powerUps.shield--;
    gameState.activeShield = true;
    sound.shield();
    triggerMascotPopup("🛡️ กางบาเรียป้องกันหัวใจแล้ว! หากตอบผิดในข้อนี้จะไม่เสียเลือด!");
  } 
  else if (type === "double" && gameState.powerUps.doubleScore > 0 && !gameState.activeDoubleScore) {
    gameState.powerUps.doubleScore--;
    gameState.activeDoubleScore = true;
    sound.powerUp();
    triggerMascotPopup("⚡ เปิดใช้งานคะแนนคูณ 2 (Double Score) ในข้อนี้แล้ว!");
  } 
  else if (type === "hint" && gameState.powerUps.hint > 0) {
    gameState.powerUps.hint--;
    sound.powerUp();
    const hintCard = document.getElementById("smartHintCard");
    const hintText = document.getElementById("smartHintText");
    if (hintCard && hintText) {
      hintText.innerText = q.hint || "ลองอ่านโจทย์และวิเคราะห์การทำงานทีละบรรทัดอย่างใจเย็นๆ นะครับ 💡";
      hintCard.classList.remove("hidden");
    }
    triggerMascotPopup("🔍 ส่องคำใบ้พิเศษสำเร็จ! ดูที่กล่องคำใบ้ด้านล่างได้เลยจ้า");
  } 
  else if (type === "heal" && gameState.powerUps.healHp > 0 && gameState.hp < gameState.maxHp) {
    gameState.powerUps.healHp--;
    gameState.hp = Math.min(gameState.maxHp, gameState.hp + 1);
    sound.heal();
    triggerSmallConfetti();
    triggerMascotPopup("💖 ดื่มโพชั่นฟื้นฟูเลือด +1 หัวใจแล้ว พร้อมลุยต่อ!");
  }

  updateGameHeader();
}

function triggerMascotPopup(message) {
  const mascotBubble = document.getElementById("mascotBubble");
  const mascotText = document.getElementById("mascotText");
  if (mascotBubble && mascotText) {
    mascotText.innerText = message;
    mascotBubble.classList.remove("hidden");
    setTimeout(() => {
      mascotBubble.classList.add("hidden");
    }, 4000);
  }
}

function renderQuestion() {
  const q = QUESTION_BANK[gameState.currentQuestionIndex];
  if (!q) return;

  // Reset active buffs per question
  gameState.activeShield = false;
  gameState.activeDoubleScore = false;

  const categoryTag = document.getElementById("qCategory");
  const qText = document.getElementById("qText");
  const optionsContainer = document.getElementById("optionsContainer");
  const feedbackBox = document.getElementById("feedbackBox");
  const btnNext = document.getElementById("btnNextQuestion");
  const smartHintCard = document.getElementById("smartHintCard");

  if (categoryTag) categoryTag.innerHTML = `<span class="mr-1.5">🎯</span> ${q.category}`;
  if (qText) qText.innerText = q.question;

  if (feedbackBox) feedbackBox.classList.add("hidden");
  if (btnNext) btnNext.classList.add("hidden");
  if (smartHintCard) smartHintCard.classList.add("hidden");

  let optionsHtml = "";
  q.options.forEach((opt, idx) => {
    const letters = ["A", "B", "C", "D"];
    const cuteIcons = ["🌟", "💎", "🚀", "🍀"];
    optionsHtml += `
      <button onclick="handleSelectAnswer(${idx})" id="opt-btn-${idx}" class="quiz-option w-full p-4 rounded-2xl bg-slate-800/80 hover:bg-slate-700/80 text-left flex items-start space-x-3 cursor-pointer group">
        <span class="w-9 h-9 rounded-xl bg-slate-700 text-indigo-300 font-bold flex items-center justify-center text-sm group-hover:bg-indigo-600 group-hover:text-white transition flex-shrink-0">
          ${letters[idx]}
        </span>
        <span class="text-slate-200 text-base leading-relaxed pt-1 flex-grow">${opt}</span>
        <span class="text-sm opacity-60 group-hover:opacity-100 transition">${cuteIcons[idx]}</span>
      </button>
    `;
  });

  if (optionsContainer) optionsContainer.innerHTML = optionsHtml;
  updateGameHeader();
}

function handleSelectAnswer(selectedIndex) {
  const q = QUESTION_BANK[gameState.currentQuestionIndex];
  const isCorrect = selectedIndex === q.correctIndex;
  
  // Disable all options
  const optionButtons = document.querySelectorAll(".quiz-option");
  optionButtons.forEach(btn => btn.disabled = true);

  const selectedBtn = document.getElementById(`opt-btn-${selectedIndex}`);
  const correctBtn = document.getElementById(`opt-btn-${q.correctIndex}`);

  // Track answer
  gameState.answers.push({
    qId: q.id,
    selectedIndex,
    isCorrect,
    questionText: q.question
  });

  if (isCorrect) {
    sound.correct();
    gameState.streak++;
    if (gameState.streak > gameState.maxStreak) {
      gameState.maxStreak = gameState.streak;
    }
    const bonus = gameState.streak >= 2 ? (gameState.streak - 1) * 25 : 0;
    let gained = 100 + bonus;
    
    // Double score multiplier if active
    if (gameState.activeDoubleScore) {
      gained *= 2;
      triggerMascotPopup(`⚡ ดับเบิ้ลคะแนนสำเร็จ! รับไปเน้นๆ +${gained} คะแนน!`);
    } else if (gameState.streak >= 3) {
      triggerMascotPopup(`🔥 คอมโบติดลมบน x${gameState.streak}! สุดยอดมากเจ้าหนูโค้ดดี้! 🐾`);
    }

    gameState.score += gained;

    if (selectedBtn) {
      selectedBtn.classList.add("correct");
    }

    triggerSmallConfetti();
  } else {
    sound.wrong();
    gameState.streak = 0;
    gameState.wrongQuestions.push(q.id);

    if (gameState.activeShield) {
      triggerMascotPopup("🛡️ โล่บาเรียทำงาน! ป้องกันไม่ให้เสียหัวใจในข้อนี้เรียบร้อย!");
    } else {
      gameState.hp--;
      triggerMascotPopup("😿 โอ๊ะ เสียหัวใจไป 1 ดวง! สู้ๆ นะ ยังมีตัวช่วยอยู่น้า!");
    }

    if (selectedBtn) {
      selectedBtn.classList.add("incorrect");
    }
    if (correctBtn) {
      correctBtn.classList.add("correct");
    }

    const quizBox = document.getElementById("quizCard");
    if (quizBox) {
      quizBox.classList.add("animate-shake");
      setTimeout(() => quizBox.classList.remove("animate-shake"), 500);
    }
  }

  updateGameHeader();

  // Show Feedback
  const feedbackBox = document.getElementById("feedbackBox");
  const feedbackText = document.getElementById("feedbackText");
  const feedbackTitle = document.getElementById("feedbackTitle");
  const btnNext = document.getElementById("btnNextQuestion");

  if (feedbackBox && feedbackText && feedbackTitle) {
    feedbackBox.classList.remove("hidden");
    if (isCorrect) {
      feedbackBox.className = "mt-6 p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300";
      feedbackTitle.innerHTML = `<span class="text-xl mr-2">🎉</span> ถูกต้องยอดเยี่ยม! ${gameState.streak > 1 ? `(Combo x${gameState.streak})` : ''}`;
    } else {
      feedbackBox.className = "mt-6 p-4 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-rose-300";
      feedbackTitle.innerHTML = `<span class="text-xl mr-2">💔</span> ยังไม่ถูกต้องนะเจ้าตัวเล็ก!`;
    }
    feedbackText.innerText = q.explanation;
  }

  if (btnNext) {
    btnNext.classList.remove("hidden");
    if (gameState.hp <= 0) {
      btnNext.innerHTML = `ดูผลคะแนน (พลังชีวิตหมด) 💀`;
      btnNext.className = "w-full py-3.5 rounded-xl font-bold bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white shadow-lg shadow-rose-600/30 transition text-center";
    } else if (gameState.currentQuestionIndex >= QUESTION_BANK.length - 1) {
      btnNext.innerHTML = `ดูสรุปผลภารกิจ 🏁✨`;
      btnNext.className = "w-full py-3.5 rounded-xl font-bold btn-glow-success text-white shadow-lg transition text-center";
    } else {
      btnNext.innerHTML = `ลุยข้อถัดไป 🚀`;
      btnNext.className = "w-full py-3.5 rounded-xl font-bold btn-glow-primary text-white shadow-lg transition text-center";
    }
  }
}

function nextQuestion() {
  sound.click();
  if (gameState.hp <= 0 || gameState.currentQuestionIndex >= QUESTION_BANK.length - 1) {
    endGame();
    return;
  }

  gameState.currentQuestionIndex++;
  renderQuestion();
}

function endGame() {
  clearInterval(gameState.timerInterval);
  gameState.endTime = new Date();
  const totalSeconds = Math.floor((gameState.endTime - gameState.startTime) / 1000);
  gameState.timeSpentSeconds = totalSeconds;

  const correctCount = gameState.answers.filter(a => a.isCorrect).length;
  const isPassed = (correctCount / QUESTION_BANK.length) >= 0.7;

  if (isPassed) {
    sound.victory();
    triggerFullConfetti();
  } else {
    sound.gameOver();
  }

  // Update Result View
  document.getElementById("resStudentName").innerHTML = `<span class="text-2xl mr-2">${gameState.student.avatar}</span> ${escapeHtml(gameState.student.name)}`;
  document.getElementById("resStudentInfo").innerText = `ชั้น ${gameState.student.room} | เลขที่ ${gameState.student.no}`;
  document.getElementById("resScore").innerText = gameState.score;
  document.getElementById("resCorrect").innerText = `${correctCount} / ${QUESTION_BANK.length}`;
  document.getElementById("resPercent").innerText = `${((correctCount / QUESTION_BANK.length) * 100).toFixed(0)}%`;
  
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  document.getElementById("resTime").innerText = `${mins} นาที ${secs} วินาที`;

  const badgeEl = document.getElementById("resBadge");
  const badgeTitle = document.getElementById("resBadgeTitle");
  if (isPassed) {
    badgeEl.className = "w-24 h-24 mx-auto rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-5xl shadow-lg shadow-amber-500/30 animate-float";
    badgeEl.innerHTML = `👑`;
    badgeTitle.innerText = "ภารกิจสำเร็จ! ยอดนักโปรแกรมเมอร์ ม.1 🌟";
    badgeTitle.className = "text-xl font-bold text-amber-400 mt-3";
    document.getElementById("btnCert").classList.remove("hidden");
  } else {
    badgeEl.className = "w-24 h-24 mx-auto rounded-full bg-slate-700 border-2 border-slate-500 flex items-center justify-center text-5xl shadow-lg";
    badgeEl.innerHTML = `🛡️`;
    badgeTitle.innerText = "พยายามได้ดีมาก! ลองทบทวนบทเรียนแล้วมาพิชิตใหม่นะ 💪";
    badgeTitle.className = "text-xl font-bold text-slate-300 mt-3";
    document.getElementById("btnCert").classList.add("hidden");
  }

  // Render review list
  renderResultReview();

  // Save to LocalStorage & Send to Google Sheets
  saveResultLocally(correctCount);
  syncToGoogleSheets(correctCount);

  switchView("resultView");
}

function renderResultReview() {
  const container = document.getElementById("reviewList");
  if (!container) return;

  let html = "";
  gameState.answers.forEach((ans, idx) => {
    const q = QUESTION_BANK.find(item => item.id === ans.qId);
    if (!q) return;

    html += `
      <div class="p-4 rounded-xl ${ans.isCorrect ? 'bg-emerald-950/30 border border-emerald-500/20' : 'bg-rose-950/30 border border-rose-500/20'}">
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs font-bold px-2.5 py-0.5 rounded ${ans.isCorrect ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}">
            ข้อที่ ${idx + 1} (${q.category})
          </span>
          <span class="text-sm font-semibold ${ans.isCorrect ? 'text-emerald-400' : 'text-rose-400'}">
            ${ans.isCorrect ? '✅ ถูกต้อง' : '❌ ตอบผิด'}
          </span>
        </div>
        <p class="text-sm text-slate-200 mb-2">${q.question}</p>
        <div class="text-xs text-slate-400 space-y-1">
          <p><span class="text-slate-500">คำตอบของคุณ:</span> ${q.options[ans.selectedIndex]}</p>
          ${!ans.isCorrect ? `<p><span class="text-emerald-400 font-semibold">คำตอบที่ถูกต้อง:</span> ${q.options[q.correctIndex]}</p>` : ''}
          <p class="text-indigo-300 italic pt-1">💡 คำอธิบาย: ${q.explanation}</p>
        </div>
      </div>
    `;
  });
  container.innerHTML = html;
}

// ==========================================
// 8. LEADERBOARD & STORAGE
// ==========================================
function saveResultLocally(correctCount) {
  try {
    let localData = JSON.parse(localStorage.getItem("codequest_records") || "[]");
    const record = {
      id: Date.now(),
      name: gameState.student.name,
      room: gameState.student.room,
      no: gameState.student.no,
      avatar: gameState.student.avatar || "🐱",
      score: gameState.score,
      correctCount: correctCount,
      totalQuestions: QUESTION_BANK.length,
      timeSpent: gameState.timeSpentSeconds,
      date: new Date().toLocaleString("th-TH"),
      wrongQuestions: gameState.wrongQuestions
    };
    localData.push(record);
    localStorage.setItem("codequest_records", JSON.stringify(localData));
  } catch (e) {
    console.error("Local storage save error", e);
  }
}

async function syncToGoogleSheets(correctCount) {
  const syncStatus = document.getElementById("syncStatus");
  if (syncStatus) {
    syncStatus.innerHTML = `<span class="text-amber-400 text-xs"><i class="fa-solid fa-spinner fa-spin mr-1"></i> กำลังส่งข้อมูลไปยัง Google Sheets...</span>`;
  }

  const payload = {
    name: gameState.student.name,
    room: gameState.student.room,
    no: gameState.student.no,
    avatar: gameState.student.avatar || "🐱",
    score: correctCount,
    maxScore: QUESTION_BANK.length,
    gameScore: gameState.score,
    timeSpent: gameState.timeSpentSeconds,
    wrongQuestions: gameState.wrongQuestions,
    answers: gameState.answers.map(a => ({ qId: a.qId, isCorrect: a.isCorrect }))
  };

  const endpoint = currentGasUrl || DEFAULT_GAS_URL;

  if (!endpoint || endpoint.includes("placeholder")) {
    if (syncStatus) {
      syncStatus.innerHTML = `<span class="text-slate-400 text-xs">💾 บันทึกผลคะแนนในเครื่องเรียบร้อยแล้ว</span>`;
    }
    return;
  }

  try {
    await fetch(endpoint, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (syncStatus) {
      syncStatus.innerHTML = `<span class="text-emerald-400 text-xs">✨ ส่งคะแนนเข้า Google Sheets เรียบร้อยแล้ว!</span>`;
    }
  } catch (err) {
    console.warn("GAS POST error (fallback to local)", err);
    if (syncStatus) {
      syncStatus.innerHTML = `<span class="text-amber-400 text-xs">💾 บันทึกผลคะแนนในเครื่องเรียบร้อย</span>`;
    }
  }
}

async function loadLeaderboard() {
  const tbody = document.getElementById("leaderboardBody");
  if (!tbody) return;

  tbody.innerHTML = `
    <tr>
      <td colspan="5" class="text-center py-8 text-slate-400">
        <i class="fa-solid fa-spinner fa-spin text-2xl mb-2 text-indigo-400"></i>
        <p>กำลังโหลดตารางอันดับ...</p>
      </td>
    </tr>
  `;

  let records = [];

  // Try fetching from Google Sheet API if configured
  if (currentGasUrl && !currentGasUrl.includes("placeholder")) {
    try {
      const res = await fetch(`${currentGasUrl}?action=getLeaderboard`);
      const json = await res.json();
      if (json.status === "success" && json.data && json.data.length > 0) {
        records = json.data;
      }
    } catch (e) {
      console.warn("Could not fetch remote leaderboard, loading local data", e);
    }
  }

  // Fallback to local storage if remote empty
  if (records.length === 0) {
    const local = JSON.parse(localStorage.getItem("codequest_records") || "[]");
    records = local.map(r => ({
      name: r.name,
      room: r.room,
      avatar: r.avatar || "🐱",
      score: r.score,
      timeSpent: r.timeSpent
    }));
    
    // Sort local records
    records.sort((a, b) => (b.score !== a.score) ? b.score - a.score : a.timeSpent - b.timeSpent);
  }

  if (records.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="text-center py-8 text-slate-500">
          ยังไม่มีข้อมูลผู้เล่น มาร่วมเป็นคนแรกกันเลย! 🚀✨
        </td>
      </tr>
    `;
    return;
  }

  let html = "";
  records.slice(0, 15).forEach((item, idx) => {
    let rankBadge = `${idx + 1}`;
    let rowClass = "border-b border-slate-800 hover:bg-slate-800/40 transition";
    
    if (idx === 0) {
      rankBadge = `🥇`;
      rowClass += " bg-amber-500/10";
    } else if (idx === 1) {
      rankBadge = `🥈`;
    } else if (idx === 2) {
      rankBadge = `🥉`;
    }

    const mins = Math.floor(Number(item.timeSpent || 0) / 60);
    const secs = Number(item.timeSpent || 0) % 60;
    const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

    html += `
      <tr class="${rowClass}">
        <td class="py-3 px-4 text-center font-bold text-lg">${rankBadge}</td>
        <td class="py-3 px-4 font-medium text-slate-100 flex items-center space-x-2">
          <span class="text-xl">${item.avatar || "🐱"}</span>
          <span>${escapeHtml(item.name || "ไม่ระบุชื่อ")}</span>
        </td>
        <td class="py-3 px-4 text-center text-slate-400">${escapeHtml(item.room || "-")}</td>
        <td class="py-3 px-4 text-center font-bold font-game text-amber-400">${item.score || 0}</td>
        <td class="py-3 px-4 text-center text-slate-400 font-game text-xs">${timeStr}</td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

// ==========================================
// 9. CERTIFICATE GENERATOR
// ==========================================
function openCertificateModal() {
  sound.click();
  const correctCount = gameState.answers.filter(a => a.isCorrect).length;
  const percent = ((correctCount / QUESTION_BANK.length) * 100).toFixed(0);

  document.getElementById("certName").innerText = `${gameState.student.avatar} ${gameState.student.name}`;
  document.getElementById("certInfo").innerText = `ชั้นมัธยมศึกษาปีที่ ${gameState.student.room} เลขที่ ${gameState.student.no}`;
  document.getElementById("certScoreText").innerText = `ได้คะแนน ${correctCount} / ${QUESTION_BANK.length} คะแนน (${percent}%)`;
  
  const today = new Date();
  const thaiMonths = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
  const thaiDate = `${today.getDate()} ${thaiMonths[today.getMonth()]} พ.ศ. ${today.getFullYear() + 543}`;
  document.getElementById("certDate").innerText = `ให้ไว้ ณ วันที่ ${thaiDate}`;

  document.getElementById("certificateModal").classList.remove("hidden");
}

function closeCertificateModal() {
  sound.click();
  document.getElementById("certificateModal").classList.add("hidden");
}

function printCertificate() {
  sound.click();
  window.print();
}

// ==========================================
// 10. TEACHER & RESEARCH DASHBOARD (Admin)
// ==========================================
let researchChart = null;

function handleAdminLogin() {
  const passInput = document.getElementById("adminPasswordInput").value;
  if (passInput === ADMIN_PASS) {
    sound.combo();
    document.getElementById("adminLoginForm").classList.add("hidden");
    document.getElementById("adminContent").classList.remove("hidden");
    
    // Load Gas URL into input
    document.getElementById("gasUrlInput").value = currentGasUrl;
    loadTeacherAnalytics();
  } else {
    sound.wrong();
    alert("รหัสผ่านไม่ถูกต้อง! กรุณาลองใหม่อีกครั้ง");
    document.getElementById("adminPasswordInput").value = "";
    document.getElementById("adminPasswordInput").focus();
  }
}

function saveGasUrl() {
  sound.click();
  const url = document.getElementById("gasUrlInput").value.trim();
  currentGasUrl = url;
  localStorage.setItem("codequest_gas_url", url);
  alert("บันทึก Google Apps Script Web App URL เรียบร้อยแล้ว ✅");
  loadTeacherAnalytics();
}

async function loadTeacherAnalytics() {
  const syncBtn = document.getElementById("btnSyncAdmin");
  if (syncBtn) {
    syncBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i> กำลังโหลด...`;
  }

  let records = [];

  // Try Remote Fetch
  if (currentGasUrl && !currentGasUrl.includes("placeholder")) {
    try {
      const res = await fetch(`${currentGasUrl}?action=getAllData`);
      const json = await res.json();
      if (json.status === "success" && json.data) {
        records = json.data;
      }
    } catch (e) {
      console.warn("GAS fetch failed, fallback to local data", e);
    }
  }

  // Local fallback
  if (records.length === 0) {
    const local = JSON.parse(localStorage.getItem("codequest_records") || "[]");
    records = local.map((r, idx) => ({
      id: idx + 1,
      timestamp: r.date,
      name: `${r.avatar || '🐱'} ${r.name}`,
      room: r.room,
      no: r.no,
      score: r.correctCount,
      maxScore: r.totalQuestions || 20,
      percent: `${((r.correctCount / (r.totalQuestions || 20)) * 100).toFixed(0)}%`,
      timeSpent: r.timeSpent,
      isPassed: (r.correctCount / (r.totalQuestions || 20)) >= 0.7 ? "ผ่าน" : "ไม่ผ่าน",
      wrongQuestions: Array.isArray(r.wrongQuestions) ? r.wrongQuestions.join(", ") : (r.wrongQuestions || "-")
    }));
  }

  if (syncBtn) {
    syncBtn.innerHTML = `<i class="fa-solid fa-rotate mr-1"></i> ซิงค์ข้อมูลล่าสุด`;
  }

  calculateResearchStats(records);
  renderTeacherTable(records);
}

function calculateResearchStats(records) {
  const total = records.length;
  document.getElementById("statTotalStudents").innerText = total;

  if (total === 0) {
    document.getElementById("statMean").innerText = "-";
    document.getElementById("statSD").innerText = "-";
    document.getElementById("statPassRate").innerText = "-";
    document.getElementById("statMaxMin").innerText = "-";
    document.getElementById("missedQuestionsList").innerHTML = `<p class="text-sm text-slate-500">ยังไม่มีข้อมูลสำหรับวิเคราะห์</p>`;
    return;
  }

  const scores = records.map(r => Number(r.score || 0));
  const maxScore = Math.max(...scores);
  const minScore = Math.min(...scores);
  
  // Mean (x̄)
  const sum = scores.reduce((a, b) => a + b, 0);
  const mean = sum / total;
  document.getElementById("statMean").innerText = `${mean.toFixed(2)} / 20`;

  // Standard Deviation (S.D.)
  const variance = scores.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / (total > 1 ? total - 1 : 1);
  const sd = Math.sqrt(variance);
  document.getElementById("statSD").innerText = sd.toFixed(2);

  // Passing Rate (>= 14/20 is 70%)
  const passedCount = scores.filter(s => s >= 14).length;
  const passRate = ((passedCount / total) * 100).toFixed(1);
  document.getElementById("statPassRate").innerText = `${passRate}% (${passedCount}/${total} คน)`;
  document.getElementById("statMaxMin").innerText = `สูงสุด: ${maxScore} | ต่ำสุด: ${minScore}`;

  // Item Analysis: Find most frequently missed questions
  const wrongCounter = {};
  QUESTION_BANK.forEach(q => wrongCounter[q.id] = 0);

  records.forEach(r => {
    if (r.wrongQuestions && r.wrongQuestions !== "-") {
      const qIds = r.wrongQuestions.toString().split(",").map(s => Number(s.trim())).filter(n => !isNaN(n));
      qIds.forEach(id => {
        if (wrongCounter[id] !== undefined) {
          wrongCounter[id]++;
        }
      });
    }
  });

  const sortedWrong = Object.keys(wrongCounter)
    .map(id => ({ id: Number(id), count: wrongCounter[id], rate: ((wrongCounter[id] / total) * 100).toFixed(1) }))
    .sort((a, b) => b.count - a.count);

  renderMissedQuestionsAnalysis(sortedWrong.slice(0, 5), total);
  renderScoreDistributionChart(scores);
}

function renderMissedQuestionsAnalysis(topMissed, totalStudents) {
  const container = document.getElementById("missedQuestionsList");
  if (!container) return;

  if (totalStudents === 0 || topMissed.every(m => m.count === 0)) {
    container.innerHTML = `<p class="text-sm text-slate-400">นักเรียนทำได้ดีเยี่ยม ยังไม่มีข้อที่ตอบผิดอย่างมีนัยสำคัญ 🎉</p>`;
    return;
  }

  let html = "";
  topMissed.forEach((item, idx) => {
    const q = QUESTION_BANK.find(x => x.id === item.id);
    if (!q) return;

    html += `
      <div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-700/60 space-y-1.5">
        <div class="flex items-center justify-between text-xs">
          <span class="font-bold text-rose-400">อันดับ ${idx + 1}: ข้อที่ ${q.id} (${q.category})</span>
          <span class="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">ตอบผิด ${item.count} คน (${item.rate}%)</span>
        </div>
        <p class="text-xs text-slate-200">${q.question}</p>
        <p class="text-xs text-emerald-400">💡 เฉลย: ${q.options[q.correctIndex]}</p>
        <p class="text-xs text-indigo-300/90 italic">ข้อเสนอแนะเพื่อการสอนซ่อมเสริม: เน้นย้ำหัวข้อ "${q.category}" ในคาบถัดไป</p>
      </div>
    `;
  });

  container.innerHTML = html;
}

function renderScoreDistributionChart(scores) {
  const canvas = document.getElementById("scoreChart");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  
  // Buckets: 0-5, 6-10, 11-13, 14-17, 18-20
  const buckets = [0, 0, 0, 0, 0];
  scores.forEach(s => {
    if (s <= 5) buckets[0]++;
    else if (s <= 10) buckets[1]++;
    else if (s <= 13) buckets[2]++;
    else if (s <= 17) buckets[3]++;
    else buckets[4]++;
  });

  if (researchChart) {
    researchChart.destroy();
  }

  researchChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['0 - 5 คะแนน (ปรับปรุง)', '6 - 10 คะแนน (พอใช้)', '11 - 13 คะแนน (ปานกลาง)', '14 - 17 คะแนน (ดี)', '18 - 20 คะแนน (ดีมาก)'],
      datasets: [{
        label: 'จำนวนนักเรียน (คน)',
        data: buckets,
        backgroundColor: [
          'rgba(244, 63, 94, 0.75)',
          'rgba(245, 158, 11, 0.75)',
          'rgba(99, 102, 241, 0.75)',
          'rgba(6, 182, 212, 0.75)',
          'rgba(16, 185, 129, 0.75)'
        ],
        borderColor: [
          '#f43f5e',
          '#f59e0b',
          '#6366f1',
          '#06b6d4',
          '#10b981'
        ],
        borderWidth: 1.5,
        borderRadius: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { stepSize: 1, color: '#94a3b8' },
          grid: { color: 'rgba(148, 163, 184, 0.1)' }
        },
        x: {
          ticks: { color: '#cbd5e1', font: { size: 11 } },
          grid: { display: false }
        }
      }
    }
  });
}

function renderTeacherTable(records) {
  const tbody = document.getElementById("adminTableBody");
  if (!tbody) return;

  if (records.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="text-center py-8 text-slate-500">
          ยังไม่มีข้อมูลนักเรียนในระบบ
        </td>
      </tr>
    `;
    return;
  }

  let html = "";
  records.forEach((r, idx) => {
    const isPass = r.isPassed === "ผ่าน" || (Number(r.score) >= 14);
    const mins = Math.floor(Number(r.timeSpent || 0) / 60);
    const secs = Number(r.timeSpent || 0) % 60;
    const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

    html += `
      <tr class="border-b border-slate-800 hover:bg-slate-800/40 text-xs transition">
        <td class="py-3 px-3 text-center text-slate-400">${idx + 1}</td>
        <td class="py-3 px-3 font-semibold text-slate-100">${escapeHtml(r.name)}</td>
        <td class="py-3 px-3 text-center text-slate-300">${escapeHtml(r.room)} / ${escapeHtml(r.no)}</td>
        <td class="py-3 px-3 text-center font-bold ${isPass ? 'text-emerald-400' : 'text-rose-400'}">
          ${r.score} / ${r.maxScore || 20}
        </td>
        <td class="py-3 px-3 text-center">
          <span class="px-2 py-0.5 rounded text-[11px] font-bold ${isPass ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}">
            ${isPass ? 'ผ่าน' : 'ไม่ผ่าน'}
          </span>
        </td>
        <td class="py-3 px-3 text-center text-slate-400 font-game">${timeStr}</td>
        <td class="py-3 px-3 text-slate-400 truncate max-w-[120px]" title="${escapeHtml(r.wrongQuestions)}">${escapeHtml(r.wrongQuestions || "-")}</td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

function exportDataToCSV() {
  sound.click();
  const local = JSON.parse(localStorage.getItem("codequest_records") || "[]");
  if (local.length === 0) {
    alert("ไม่มีข้อมูลสำหรับส่งออก");
    return;
  }

  let csvContent = "\uFEFFลำดับ,ชื่อ-นามสกุล,ห้อง,เลขที่,คะแนน,คะแนนเต็ม,เวลาที่ใช้(วินาที),สถานะ,ข้อที่ผิด,วันที่\n";
  local.forEach((r, i) => {
    const isPass = (r.correctCount / (r.totalQuestions || 20)) >= 0.7 ? "ผ่าน" : "ไม่ผ่าน";
    const wrong = Array.isArray(r.wrongQuestions) ? r.wrongQuestions.join(";") : (r.wrongQuestions || "-");
    csvContent += `${i + 1},"${r.name}","${r.room}","${r.no}",${r.correctCount},${r.totalQuestions || 20},${r.timeSpent},"${isPass}","${wrong}","${r.date}"\n`;
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `รายงานคะแนน_วิทยาการคำนวณ_ม1_${new Date().toISOString().slice(0,10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function printResearchReport() {
  sound.click();
  window.print();
}

function generateMockData() {
  sound.click();
  const sampleAvatars = ["🐱", "🦊", "🐼", "🚀", "🧙‍♂️", "🦄", "🤖", "🐻"];
  const sampleNames = [
    "เด็กชายกิตติศักดิ์ เจริญดี", "เด็กหญิงณัฐชยา เพชรประดับ", "เด็กชายนภดล สุขสมบูรณ์", 
    "เด็กหญิงธัญญารัตน์ วงศ์สว่าง", "เด็กชายปิยะณัฐ เมฆา", "เด็กหญิงวราภรณ์ แจ่มใส",
    "เด็กชายอิทธิพล ทวีสุข", "เด็กหญิงศศิธร บุญญา", "เด็กชายภูริณัฐ ทองดี", "เด็กหญิงพิมพ์ลดา แก้วใส"
  ];

  const mockRecords = sampleNames.map((name, idx) => {
    const score = Math.floor(Math.random() * 8) + 13; // 13 - 20
    const wrongList = [];
    while (wrongList.length < (20 - score)) {
      const r = Math.floor(Math.random() * 20) + 1;
      if (!wrongList.includes(r)) wrongList.push(r);
    }
    return {
      id: Date.now() + idx,
      name: name,
      avatar: sampleAvatars[idx % sampleAvatars.length],
      room: "ม.1/1",
      no: (idx + 1).toString(),
      score: score * 100 + (score * 25),
      correctCount: score,
      totalQuestions: 20,
      timeSpent: Math.floor(Math.random() * 180) + 100,
      date: new Date().toLocaleString("th-TH"),
      wrongQuestions: wrongList
    };
  });

  localStorage.setItem("codequest_records", JSON.stringify(mockRecords));
  loadTeacherAnalytics();
  alert("สร้างข้อมูลจำลองนักเรียน 10 คน เรียบร้อยแล้ว! สำหรับทดสอบ Dashboard 📊✨");
}

// ==========================================
// 11. VISUAL UTILITIES & CONFETTI
// ==========================================
function triggerSmallConfetti() {
  if (typeof confetti === 'function') {
    confetti({
      particleCount: 30,
      spread: 60,
      origin: { y: 0.8 },
      colors: ['#6366f1', '#06b6d4', '#10b981', '#f59e0b']
    });
  }
}

function triggerFullConfetti() {
  if (typeof confetti === 'function') {
    confetti({
      particleCount: 140,
      spread: 100,
      origin: { y: 0.6 },
      colors: ['#f59e0b', '#10b981', '#6366f1', '#f43f5e', '#06b6d4', '#ec4899']
    });
  }
}

function toggleAudio() {
  const isMuted = sound.toggleMute();
  const btn = document.getElementById("btnMute");
  if (btn) {
    btn.innerHTML = isMuted 
      ? `🔇` 
      : `🔊`;
  }
}

function escapeHtml(string) {
  if (!string) return "";
  return String(string)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ==========================================
// 12. INITIALIZATION
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  console.log("🚀 CodeQuest Game Engine with Power-ups & Cute Avatars Initialized!");
  document.body.addEventListener("click", () => sound.init(), { once: true });
});
