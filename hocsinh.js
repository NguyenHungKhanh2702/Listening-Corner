let loadedExams = [];
let currentExam = null;
let studentInfo = { lop: "", hoTen: "" };
let userAnswers = {}; // Lưu bài làm theo id câu hỏi
let matchSelectedImg = {}; // Trạng thái đang chọn ảnh ở câu nối tranh

// Biến theo dõi thời gian & chống gian lận
let examStarted = false;
let startTimeObj = null;
let startTimeStr = "";
let tabLeaveCount = 0;
let lastLeaveTimestamp = 0;
let studentIP = "";

// Biến điều khiển trình phát âm thanh
let usedListens = 0;
let isNewListen = true;

function showLoading(text) {
  document.getElementById("loadingText").textContent = text;
  document.getElementById("loadingOverlay").classList.add("active");
}
function hideLoading() {
  document.getElementById("loadingOverlay").classList.remove("active");
}
function normalizeName(str) {
  return String(str || "").trim().toLowerCase().replace(/\s+/g, " ");
}
function formatTime(sec) {
  if (!sec || isNaN(sec)) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
function formatVNDateTime(d) {
  const pad = n => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

// Lấy IP công khai ngầm ngay khi mở trang
async function fetchStudentIP() {
  try {
    const res = await fetch("https://api.ipify.org?format=json");
    const data = await res.json();
    studentIP = data.ip || "";
  } catch (e) {
    studentIP = "";
  }
}
fetchStudentIP();

// ==========================================
// 1. TÌM BÀI NGHE ĐANG MỞ THEO LỚP
// ==========================================
async function findExams() {
  const lop = document.getElementById("studentClass").value;
  const hoTen = document.getElementById("studentName").value.trim();

  if (hoTen.length < 2) return alert("Vui lòng nhập đầy đủ họ và tên của bạn!");

  studentInfo = { lop, hoTen };
  showLoading("Đang tìm bài nghe cho " + lop + "...");

  try {
    const res = await callAPI({ action: "getActiveExams", lop });
    hideLoading();

    const listEl = document.getElementById("availableExams");
    if (!res.success || !res.exams || res.exams.length === 0) {
      listEl.innerHTML = `<p style="color:#64748b; text-align:center;">Hiện chưa có bài nghe nào đang mở (hoặc đã hết hạn nộp) cho <b>${lop}</b>.</p>`;
      return;
    }

    loadedExams = res.exams;
    listEl.innerHTML = `<h3 style="margin-bottom:10px; font-size:1rem;">Chọn bài nghe để bắt đầu:</h3>` +
      loadedExams.map((ex, idx) => `
        <div class="exam-item">
          <div>
            <strong>${ex.tenBai}</strong>
            <div class="exam-meta">
              Số câu: <b>${ex.cauHoi.length}</b> •
              Số lượt nghe: <b>${ex.soLanNghe === 0 ? "Không giới hạn" : ex.soLanNghe + " lần"}</b>
              ${ex.hanNop ? ` • Hạn nộp: <b>${ex.hanNop}</b>` : ""}
            </div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" onclick="startExam(${idx})">
            ▶️ Vào làm bài
          </button>
        </div>
      `).join("");
  } catch (err) {
    hideLoading();
    alert("Lỗi kết nối máy chủ! Vui lòng kiểm tra mạng và thử lại.");
  }
}

// ==========================================
// 2. BẮT ĐẦU LÀM BÀI & DỰNG 5 DẠNG CÂU HỎI
// ==========================================
async function startExam(idx) {
  const ex = loadedExams[idx];
  const localKey = `submitted_${ex.idDe}_${normalizeName(studentInfo.hoTen)}`;
  if (localStorage.getItem(localKey)) {
    return alert(`Học sinh ${studentInfo.hoTen} đã nộp bài "${ex.tenBai}" trên thiết bị này rồi, không được nộp lần 2!`);
  }
  const ok = await showConfirm(
    "1. Tuyệt đối KHÔNG thoát trình duyệt, không chuyển sang tab hay ứng dụng khác trong lúc làm bài.\n\n" +
    "2. Chỉ cần thoát màn hình DÙ CHỈ 1 LẦN, hệ thống sẽ tự động tính 0 ĐIỂM (vẫn cho làm hết bài nhưng điểm cuối cùng là 0 và báo về phụ huynh).\n\n" +
    "Em đã hiểu rõ quy định và sẵn sàng làm bài trung thực chưa?",
    "⚠️ Quy định làm bài nghe",
    "Đã hiểu, vào làm bài"
  );
  if (!ok) return;

  currentExam = ex;
  userAnswers = {};
  matchSelectedImg = {};
  tabLeaveCount = 0;
  usedListens = 0;
  isNewListen = true;
  examStarted = true;
  startTimeObj = new Date();
  startTimeStr = formatVNDateTime(startTimeObj);

  // Chuyển màn hình
  document.getElementById("stepLogin").classList.add("hidden");
  document.getElementById("stepExam").classList.remove("hidden");
  document.getElementById("studentBannerInfo").textContent = `${studentInfo.hoTen} (${studentInfo.lop})`;
  document.getElementById("examTitleDisplay").textContent = ex.tenBai;

  setupAudioPlayer(ex.linkAudio, ex.soLanNghe);
  renderQuestions(ex.cauHoi);
  window.scrollTo(0, 0);
}

// Cấu hình trình phát âm thanh khóa tua & đếm lượt nghe
function setupAudioPlayer(url, maxListens) {
  const audio = document.getElementById("hiddenAudio");
  const btn = document.getElementById("playPauseBtn");
  const barFill = document.getElementById("audioBarFill");
  const curEl = document.getElementById("audioCurrentTime");
  const durEl = document.getElementById("audioDuration");

  audio.src = url;
  audio.load();
  updateListenBadge();

  audio.onloadedmetadata = () => { durEl.textContent = formatTime(audio.duration); };
  audio.ontimeupdate = () => {
    curEl.textContent = formatTime(audio.currentTime);
    if (audio.duration) {
      barFill.style.width = `${(audio.currentTime / audio.duration) * 100}%`;
    }
  };
  audio.onended = () => {
    isNewListen = true;
    barFill.style.width = "100%";
    if (maxListens > 0 && usedListens >= maxListens) {
      btn.disabled = true;
      btn.textContent = "🔒 Đã hết lượt nghe";
      btn.classList.replace("btn-primary", "btn-outline");
    } else {
      btn.textContent = "▶️ Nghe lại lần tiếp theo";
    }
  };
  const audioBox = document.querySelector(".audio-box");
  audio.onplay = () => audioBox.classList.add("is-playing");
  audio.onpause = () => audioBox.classList.remove("is-playing");
}

function updateListenBadge() {
  const badge = document.getElementById("listenBadge");
  const max = currentExam.soLanNghe;
  if (max === 0) {
    badge.textContent = `Đã nghe: ${usedListens} lần (Không giới hạn)`;
  } else {
    const left = Math.max(0, max - usedListens);
    badge.textContent = `Còn lại: ${left}/${max} lượt nghe`;
  }
}

function toggleAudio() {
  const audio = document.getElementById("hiddenAudio");
  const btn = document.getElementById("playPauseBtn");
  const max = currentExam.soLanNghe;

  if (audio.paused) {
    if (isNewListen) {
      if (max > 0 && usedListens >= max) {
        return alert("Bạn đã dùng hết số lượt nghe cho phép!");
      }
      usedListens++;
      isNewListen = false;
      updateListenBadge();
    }
    audio.play();
    btn.textContent = "⏸️ Tạm dừng";
  } else {
    audio.pause();
    btn.textContent = "▶️ Tiếp tục nghe";
  }
}

// Hàm xáo trộn mảng ngẫu nhiên (Fisher-Yates)
function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
// Dựng giao diện 5 dạng câu hỏi
function renderQuestions(list) {
  const container = document.getElementById("examQuestions");
  container.innerHTML = "";

  list.forEach((q, idx) => {
    const card = document.createElement("div");
    card.className = "card";
    let inner = `<h3 style="margin-bottom:8px; font-size:1.05rem;">Question ${idx + 1}: ${q.cauHoi}</h3>`;

    if (q.loai === "tracnghiem") {
      const displayLetters = ["A", "B", "C", "D"];
      const validKeys = ["A", "B", "C", "D"].filter(k => q.luaChon && q.luaChon[k]);
      const shuffledKeys = shuffleArray(validKeys);

      inner += `<div class="mc-options">`;
      shuffledKeys.forEach((origKey, i) => {
        inner += `
          <label class="mc-option">
            <input type="radio" name="mc_${q.id}" value="${origKey}" onchange="userAnswers['${q.id}'] = '${origKey}'">
            <span><b>${displayLetters[i]}.</b> ${q.luaChon[origKey]}</span>
          </label>
        `;
      });
      inner += `</div>`;

    } else if (q.loai === "dientu") {
      inner += `
        <input type="text" placeholder="Nhập đáp án của bạn vào đây..."
          oninput="userAnswers['${q.id}'] = this.value">
      `;

    } else if (q.loai === "chontranh") {
      const letters = ["A", "B", "C", "D"];
      inner += `<div class="pick-img-grid" id="pick_${q.id}">`;
      (q.hinhAnh || []).forEach((img, imgIdx) => {
        inner += `
          <div class="pick-img-card" onclick="selectChoiceImage('${q.id}', ${imgIdx}, this)">
            <img src="${img.url}" alt="Picture ${letters[imgIdx]}">
            <div class="pick-img-label">Picture ${letters[imgIdx]}</div>
          </div>
        `;
      });
      inner += `</div>`;

    } else if (q.loai === "noitranh") {
      userAnswers[q.id] = {};
      const shuffledImgs = shuffleArray(q.anhList || []);
      const shuffledWords = shuffleArray(q.tuList || []);

      inner += `
        <p style="font-size:0.86rem; color:#64748b; margin-bottom:6px;">
          👉 Chạm vào <b>1 bức tranh (bên trái)</b> rồi chạm vào <b>từ tương ứng (bên phải)</b> để nối.
        </p>
        <div class="match-wrap" id="match_${q.id}">
          <div class="match-col">
            ${shuffledImgs.map((a, i) => `
              <div class="match-img-item" data-img-idx="${a.idx}" onclick="clickMatchImg('${q.id}', ${a.idx})">
                <img src="${a.url}" alt="Ảnh ${i + 1}">
                <div class="match-tag hidden" id="tag_${q.id}_${a.idx}"></div>
              </div>
            `).join("")}
          </div>
          <div class="match-col">
            ${shuffledWords.map(word => `
              <div class="match-word-item" data-word="${word.replace(/"/g, '&quot;')}" onclick="clickMatchWord('${q.id}', this.dataset.word)">
                ${word}
              </div>
            `).join("")}
          </div>
        </div>
      `;

    } else if (q.loai === "doanvan") {
      userAnswers[q.id] = {};
      const safeText = (q.doanVan || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\n/g, "<br>");

      const htmlPassage = safeText.replace(/\{\{(\d+)\}\}/g, (_, blankIdx) => {
        const num = Number(blankIdx) + 1;
        return `<input type="text" class="cloze-input" placeholder="(${num})" oninput="userAnswers['${q.id}'][${blankIdx}] = this.value">`;
      });

      inner += `<div class="cloze-passage">${htmlPassage}</div>`;
    }

    card.innerHTML = inner;
    container.appendChild(card);
  });
}

// Chọn tranh
function selectChoiceImage(qId, imgIdx, el) {
  userAnswers[qId] = imgIdx;
  document.querySelectorAll(`#pick_${qId} .pick-img-card`).forEach(c => c.classList.remove("selected"));
  el.classList.add("selected");
}

// Nối tranh với từ (Chạm-để-nối)
function clickMatchImg(qId, imgIdx) {
  matchSelectedImg[qId] = imgIdx;
  refreshMatchUI(qId);
}

function clickMatchWord(qId, word) {
  const activeImg = matchSelectedImg[qId];
  if (activeImg === undefined || activeImg === null) {
    return alert("Hãy chạm chọn 1 bức tranh ở cột bên trái trước nhé!");
  }
  // Gỡ từ này nếu trước đó đã nối với ảnh khác
  const pairs = userAnswers[qId] || {};
  for (const key in pairs) {
    if (pairs[key] === word) delete pairs[key];
  }
  pairs[activeImg] = word;
  userAnswers[qId] = pairs;
  matchSelectedImg[qId] = null;
  refreshMatchUI(qId);
}

function refreshMatchUI(qId) {
  const wrap = document.getElementById(`match_${qId}`);
  const pairs = userAnswers[qId] || {};
  const pairedWords = Object.values(pairs);

  wrap.querySelectorAll(".match-img-item").forEach(el => {
    const idx = Number(el.dataset.imgIdx);
    const tag = document.getElementById(`tag_${qId}_${idx}`);
    el.classList.remove("match-active", "match-paired");

    if (matchSelectedImg[qId] === idx) el.classList.add("match-active");
    if (pairs[idx]) {
      el.classList.add("match-paired");
      tag.textContent = "🔗 " + pairs[idx];
      tag.classList.remove("hidden");
    } else {
      tag.classList.add("hidden");
    }
  });

  wrap.querySelectorAll(".match-word-item").forEach(el => {
    el.classList.toggle("match-paired", pairedWords.includes(el.dataset.word));
  });
}

// ==========================================
// 3. GIÁM SÁT RỜI MÀN HÌNH (CHỐNG GIAN LẬN)
// ==========================================
function recordTabLeave() {
  if (!examStarted) return;
  const now = Date.now();
  if (now - lastLeaveTimestamp < 1500) return;
  lastLeaveTimestamp = now;

  tabLeaveCount++;
  const warnEl = document.getElementById("tabWarnText");
  warnEl.textContent = `🚫 Đã thoát màn hình ${tabLeaveCount} lần (Bài thi sẽ bị tính 0 điểm!)`;
  warnEl.style.color = "#dc2626";
  warnEl.style.fontWeight = "700";
}

// Chỉ bắt khi học sinh thực sự chuyển tab, thoát app hoặc tắt màn hình
document.addEventListener("visibilitychange", () => {
  if (document.hidden) recordTabLeave();
});

// ==========================================
// 4. NỘP BÀI
// ==========================================
async function submitStudentExam() {
  const ok = await showConfirm(
    "Bạn có chắc chắn muốn nộp bài ngay bây giờ không?",
    "Xác nhận nộp bài",
    "Nộp bài ngay"
  );
  if (!ok) return;

  // Dừng âm thanh & tắt đếm rời màn hình
  const audio = document.getElementById("hiddenAudio");
  audio.pause();
  examStarted = false;

  const diffSec = Math.max(1, Math.floor((Date.now() - startTimeObj.getTime()) / 1000));
  const thoiGianLam = `${Math.floor(diffSec / 60)}p ${diffSec % 60}s`;

  showLoading("Đang chấm điểm và gửi bài cho giáo viên...");

  try {
    const res = await callAPI({
      action: "submitExam",
      idDe: currentExam.idDe,
      lop: studentInfo.lop,
      hoTen: studentInfo.hoTen,
      batDau: startTimeStr,
      thoiGianLam,
      roiTab: tabLeaveCount,
      ip: studentIP,
      baiLam: userAnswers
    });

    hideLoading();

    if (!res.success) {
      alert("❌ " + (res.message || "Không thể nộp bài!"));
      if (!res.duplicate) examStarted = true; // Nếu lỗi mạng thì cho nộp lại
      return;
    }

    // Lưu dấu đã nộp vào trình duyệt
    const localKey = `submitted_${currentExam.idDe}_${normalizeName(studentInfo.hoTen)}`;
    localStorage.setItem(localKey, "1");

    // Hiện màn hình hoàn thành
    document.getElementById("stepExam").classList.add("hidden");
    document.getElementById("stepDone").classList.remove("hidden");
    document.getElementById("doneStudentInfo").textContent =
      `${studentInfo.hoTen} (${studentInfo.lop}) • ${currentExam.tenBai}`;

    if (CONFIG.SHOW_SCORE_AFTER_SUBMIT) {
      document.getElementById("scoreDisplayWrap").classList.remove("hidden");
      document.getElementById("finalScore").textContent = `${res.diem} điểm`;

      if (res.viPham) {
        document.getElementById("finalScore").style.color = "#dc2626";
        document.getElementById("finalCorrectCount").innerHTML = `
          <div>Số câu/ý làm đúng: <b>${res.soCauDung}</b></div>
          <div style="margin-top:12px; padding:12px; border-radius:10px; background:#fef2f2; border:1.5px solid #ef4444; color:#991b1b; font-size:0.92rem; line-height:1.5; text-align:left;">
            ${res.canhBaoViPham}
          </div>
        `;
      } else {
        document.getElementById("finalScore").style.color = "";
        document.getElementById("finalCorrectCount").textContent = `Số câu/ý đúng: ${res.soCauDung}`;
      }
    }
    renderResultMascot(res.soCauDung, res.diem, res.viPham || tabLeaveCount > 0);
    window.scrollTo(0, 0);
  } catch (err) {
    hideLoading();
    examStarted = true;
    alert("Lỗi mạng khi nộp bài! Đừng tắt trang, hãy bấm Nộp bài lại một lần nữa.");
  }
}

// ==========================================
// LINH VẬT BÉ ROBOT TAI NGHE (SOUNDBOT) 7 TRẠNG THÁI
// ==========================================
function renderResultMascot(soCauDungStr, diemNum, isCheating) {
  const actor = document.getElementById("resultMascot");
  const titleEl = document.getElementById("doneTitle");
  const scoreEl = document.getElementById("finalScore");
  if (!actor) return;

  // Tính % làm đúng khớp với 6 mức điểm
  const parts = String(soCauDungStr || "0/0").split("/");
  const dung = Number(parts[0]) || 0;
  const tong = Number(parts[1]) || 0;
  const tyLe = tong > 0 ? (dung / tong) * 100 : (Number(diemNum) || 0) * 10;

  let mood = "warn";
  let accentMain = "#3b82f6";
  let accentDark = "#1d4ed8";
  let ledColor = "#38bdf8";
  let visorTop = "#0f172a";
  let visorBot = "#1e293b";
  let faceSvg = "";
  let topPropSvg = "";
  let handsSvg = "";

  if (isCheating) {
    // 🚨 GIAN LẬN (Rời tab -> 0 điểm)
    mood = "cheat";
    accentMain = "#ef4444";
    accentDark = "#991b1b";
    ledColor = "#ff4d4f";
    visorTop = "#2a0808";
    visorBot = "#450a0a";
    if (titleEl) titleEl.textContent = "Đã nộp bài (Vi phạm quy định)";
    if (scoreEl) scoreEl.style.color = "#dc2626";
    faceSvg = `
      <path d="M62 72 L78 80 L62 86" fill="none" stroke="${ledColor}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M118 72 L102 80 L118 86" fill="none" stroke="${ledColor}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M76 96 L83 92 L90 96 L97 92 L104 96" fill="none" stroke="${ledColor}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    `;
    topPropSvg = `
      <g class="mascot-blink">
        <path d="M78 40 C78 24 102 24 102 40 Z" fill="#ef4444" stroke="#991b1b" stroke-width="2.5"/>
        <rect x="74" y="38" width="32" height="6" rx="3" fill="#1e293b"/>
        <line x1="90" y1="12" x2="90" y2="20" stroke="#ef4444" stroke-width="3.5" stroke-linecap="round"/>
        <line x1="68" y1="18" x2="74" y2="24" stroke="#ef4444" stroke-width="3.5" stroke-linecap="round"/>
        <line x1="112" y1="18" x2="106" y2="24" stroke="#ef4444" stroke-width="3.5" stroke-linecap="round"/>
      </g>
    `;
    handsSvg = `
      <ellipse cx="44" cy="144" rx="11" ry="14" transform="rotate(20 44 144)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
      <ellipse cx="136" cy="144" rx="11" ry="14" transform="rotate(-20 136 144)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
    `;
  } else if (tyLe >= 100) {
    // 🌟 100% XUẤT SẮC
    mood = "perfect";
    accentMain = "#2563eb";
    accentDark = "#1e40af";
    ledColor = "#facc15";
    if (titleEl) titleEl.textContent = "Đã nộp bài thành công!";
    if (scoreEl) scoreEl.style.color = "#16a34a";
    faceSvg = `
      <path d="M70 69 L73 75.5 L80 76.3 L75 81 L76.2 88 L70 84.5 L63.8 88 L65 81 L60 76.3 L67 75.5 Z" fill="#facc15"/>
      <path d="M110 69 L113 75.5 L120 76.3 L115 81 L116.2 88 L110 84.5 L103.8 88 L105 81 L100 76.3 L107 75.5 Z" fill="#facc15"/>
      <ellipse cx="59" cy="89" rx="5.5" ry="3" fill="#fb7185" opacity="0.75"/>
      <ellipse cx="121" cy="89" rx="5.5" ry="3" fill="#fb7185" opacity="0.75"/>
      <path d="M78 92 Q90 104 102 92 Z" fill="#38bdf8"/>
    `;
    topPropSvg = `
      <g class="mascot-float">
        <path d="M71 40 L75 21 L83 31 L90 16 L97 31 L105 21 L109 40 Z" fill="#facc15" stroke="#ca8a04" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="90" cy="15" r="3" fill="#fef08a"/>
        <text x="16" y="42" font-size="18">✨</text>
        <text x="146" y="40" font-size="18">⭐</text>
      </g>
    `;
    handsSvg = `
      <ellipse cx="28" cy="118" rx="11" ry="15" transform="rotate(-38 28 118)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
      <ellipse cx="152" cy="118" rx="11" ry="15" transform="rotate(38 152 118)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
    `;
  } else if (tyLe >= 80) {
    // 👏 80% - <100% RẤT TỐT
    mood = "great";
    accentMain = "#10b981";
    accentDark = "#047857";
    ledColor = "#34d399";
    if (titleEl) titleEl.textContent = "Đã nộp bài thành công!";
    if (scoreEl) scoreEl.style.color = "#16a34a";
    faceSvg = `
      <path d="M61 81 Q70 70 79 81" fill="none" stroke="${ledColor}" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M101 81 Q110 70 119 81" fill="none" stroke="${ledColor}" stroke-width="4.5" stroke-linecap="round"/>
      <ellipse cx="59" cy="89" rx="5.5" ry="3" fill="#fb7185" opacity="0.65"/>
      <ellipse cx="121" cy="89" rx="5.5" ry="3" fill="#fb7185" opacity="0.65"/>
      <path d="M80 92 Q90 100 100 92" fill="none" stroke="${ledColor}" stroke-width="3.6" stroke-linecap="round"/>
    `;
    topPropSvg = `
      <line x1="90" y1="42" x2="90" y2="25" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
      <circle cx="90" cy="21" r="7" fill="${accentMain}" stroke="#ffffff" stroke-width="2"/>
      <g class="mascot-float">
        <text x="16" y="46" font-size="18">🎵</text>
        <text x="148" y="42" font-size="16">🎶</text>
      </g>
    `;
    handsSvg = `
      <ellipse cx="32" cy="126" rx="11" ry="14" transform="rotate(-25 32 126)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
      <ellipse cx="148" cy="126" rx="11" ry="14" transform="rotate(25 148 126)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
    `;
  } else if (tyLe >= 60) {
    // 👍 60% - <80% KHÁ
    mood = "good";
    accentMain = "#3b82f6";
    accentDark = "#1d4ed8";
    ledColor = "#38bdf8";
    if (titleEl) titleEl.textContent = "Đã nộp bài thành công!";
    if (scoreEl) scoreEl.style.color = "#2563eb";
    faceSvg = `
      <rect x="63" y="70" width="14" height="19" rx="7" fill="${ledColor}"/>
      <rect x="103" y="70" width="14" height="19" rx="7" fill="${ledColor}"/>
      <circle cx="67.5" cy="75" r="2.6" fill="#ffffff"/>
      <circle cx="107.5" cy="75" r="2.6" fill="#ffffff"/>
      <ellipse cx="58" cy="90" rx="5" ry="2.6" fill="#fb7185" opacity="0.5"/>
      <ellipse cx="122" cy="90" rx="5" ry="2.6" fill="#fb7185" opacity="0.5"/>
      <path d="M81 94 Q90 100 99 94" fill="none" stroke="${ledColor}" stroke-width="3.2" stroke-linecap="round"/>
    `;
    topPropSvg = `
      <line x1="90" y1="42" x2="90" y2="25" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
      <circle cx="90" cy="21" r="7" fill="${accentMain}" stroke="#ffffff" stroke-width="2"/>
    `;
    handsSvg = `
      <ellipse cx="38" cy="142" rx="10" ry="13" transform="rotate(15 38 142)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
      <ellipse cx="148" cy="124" rx="10" ry="14" transform="rotate(30 148 124)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
    `;
  } else if (tyLe >= 40) {
    // ⚠️ 40% - <60% TRUNG BÌNH
    mood = "mid";
    accentMain = "#f59e0b";
    accentDark = "#b45309";
    ledColor = "#fbbf24";
    if (titleEl) titleEl.textContent = "Đã nộp bài thành công!";
    if (scoreEl) scoreEl.style.color = "#d97706";
    faceSvg = `
      <rect x="63" y="74" width="14" height="13" rx="6" fill="${ledColor}"/>
      <rect x="103" y="74" width="14" height="13" rx="6" fill="${ledColor}"/>
      <circle cx="67.5" cy="78" r="2.2" fill="#ffffff"/>
      <circle cx="107.5" cy="78" r="2.2" fill="#ffffff"/>
      <line x1="81" y1="96" x2="99" y2="96" stroke="${ledColor}" stroke-width="3.4" stroke-linecap="round"/>
    `;
    topPropSvg = `
      <line x1="90" y1="42" x2="90" y2="25" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
      <circle cx="90" cy="21" r="7" fill="${accentMain}" stroke="#ffffff" stroke-width="2"/>
      <path class="mascot-drop" d="M138 52 Q144 63 138 69 Q132 63 138 52 Z" fill="#38bdf8"/>
    `;
    handsSvg = `
      <ellipse cx="42" cy="145" rx="10" ry="13" transform="rotate(12 42 145)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
      <ellipse cx="138" cy="145" rx="10" ry="13" transform="rotate(-12 138 145)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
    `;
  } else if (tyLe > 20) {
    // ❗ >20% - <40% CHƯA ĐẠT
    mood = "poor";
    accentMain = "#f97316";
    accentDark = "#c2410c";
    ledColor = "#60a5fa";
    if (titleEl) titleEl.textContent = "Đã nộp bài thành công!";
    if (scoreEl) scoreEl.style.color = "#ea580c";
    faceSvg = `
      <path d="M60 76 L76 71" stroke="${ledColor}" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M120 76 L104 71" stroke="${ledColor}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="70" cy="83" r="6.5" fill="${ledColor}"/>
      <circle cx="110" cy="83" r="6.5" fill="${ledColor}"/>
      <circle cx="68" cy="81" r="2.2" fill="#ffffff"/>
      <circle cx="108" cy="81" r="2.2" fill="#ffffff"/>
      <path d="M81 98 Q90 92 99 98" fill="none" stroke="${ledColor}" stroke-width="3.2" stroke-linecap="round"/>
      <path class="mascot-drop" d="M62 91 Q65 98 62 101 Q59 98 62 91 Z" fill="#38bdf8"/>
      <path class="mascot-drop" d="M118 91 Q121 98 118 101 Q115 98 118 91 Z" fill="#38bdf8"/>
    `;
    topPropSvg = `
      <path d="M90 42 Q88 32 82 25" fill="none" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
      <circle cx="80" cy="23" r="6.5" fill="${accentMain}" stroke="#ffffff" stroke-width="2"/>
    `;
    handsSvg = `
      <ellipse cx="44" cy="147" rx="10" ry="12" transform="rotate(8 44 147)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
      <ellipse cx="136" cy="147" rx="10" ry="12" transform="rotate(-8 136 147)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
    `;
  } else {
    // 📢 0% - 20% NHẮC NHỞ NGHIÊM KHẮC
    mood = "warn";
    accentMain = "#ef4444";
    accentDark = "#b91c1c";
    ledColor = "#f87171";
    if (titleEl) titleEl.textContent = "Đã nộp bài thành công!";
    if (scoreEl) scoreEl.style.color = "#dc2626";
    faceSvg = `
      <path d="M61 73 L78 78" stroke="${ledColor}" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M119 73 L102 78" stroke="${ledColor}" stroke-width="3.8" stroke-linecap="round"/>
      <circle cx="70" cy="84" r="6" fill="${ledColor}"/>
      <circle cx="110" cy="84" r="6" fill="${ledColor}"/>
      <path d="M82 97 Q90 92 98 97" fill="none" stroke="${ledColor}" stroke-width="3.2" stroke-linecap="round"/>
    `;
    topPropSvg = `
      <line x1="90" y1="42" x2="90" y2="25" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
      <circle cx="90" cy="21" r="7" fill="${accentMain}" stroke="#ffffff" stroke-width="2"/>
      <g class="mascot-float">
        <circle cx="148" cy="44" r="13" fill="#fef3c7" stroke="#f59e0b" stroke-width="2.5"/>
        <text x="148" y="50" text-anchor="middle" font-size="17" font-weight="900" fill="#d97706">!</text>
      </g>
    `;
    handsSvg = `
      <ellipse cx="44" cy="146" rx="10" ry="13" transform="rotate(15 44 146)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
      <ellipse cx="136" cy="146" rx="10" ry="13" transform="rotate(-15 136 146)" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2"/>
    `;
  }

  actor.className = `mascot-actor mood-${mood}`;
  actor.innerHTML = `
    <svg class="mascot-svg" viewBox="0 0 180 160" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="botShell" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="100%" stop-color="#e2e8f0"/>
        </linearGradient>
        <linearGradient id="botVisor" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${visorTop}"/>
          <stop offset="100%" stop-color="${visorBot}"/>
        </linearGradient>
        <linearGradient id="botAccent" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${accentMain}"/>
          <stop offset="100%" stop-color="${accentDark}"/>
        </linearGradient>
      </defs>

      <!-- Quai tai nghe phòng thu -->
      <path d="M32 88 C32 28 148 28 148 88" fill="none" stroke="url(#botAccent)" stroke-width="11" stroke-linecap="round"/>
      <path d="M40 82 C40 36 140 36 140 82" fill="none" stroke="#ffffff" stroke-width="2.5" opacity="0.3" stroke-linecap="round"/>

      <!-- Phụ kiện đỉnh đầu (Ăng-ten / Vương miện / Đèn báo động) -->
      ${topPropSvg}

      <!-- Cổ & Thân Robot -->
      <rect x="77" y="118" width="26" height="12" rx="5" fill="#94a3b8"/>
      <path d="M52 160 C52 130 64 124 90 124 C116 124 128 130 128 160 Z" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2.5"/>

      <!-- Thanh sóng âm trên ngực -->
      <rect x="72" y="136" width="36" height="15" rx="7.5" fill="#0f172a"/>
      <rect x="80" y="142" width="3.5" height="6" rx="1.8" fill="${ledColor}"/>
      <rect x="86" y="139" width="3.5" height="9" rx="1.8" fill="${ledColor}"/>
      <rect x="92" y="141" width="3.5" height="7" rx="1.8" fill="${ledColor}"/>
      <rect x="98" y="143" width="3.5" height="5" rx="1.8" fill="${ledColor}"/>

      <!-- Hai tay -->
      ${handsSvg}

      <!-- Đầu Robot bóng mịn -->
      <rect x="38" y="42" width="104" height="80" rx="34" fill="url(#botShell)" stroke="#cbd5e1" stroke-width="2.5"/>
      <!-- Ánh sáng bóng trên trán -->
      <path d="M62 49 Q90 45 118 49" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.85"/>

      <!-- Chụp tai nghe 2 bên -->
      <rect x="22" y="66" width="18" height="36" rx="9" fill="url(#botAccent)"/>
      <rect x="26" y="73" width="5" height="22" rx="2.5" fill="#ffffff" opacity="0.35"/>
      <rect x="140" y="66" width="18" height="36" rx="9" fill="url(#botAccent)"/>
      <rect x="149" y="73" width="5" height="22" rx="2.5" fill="#ffffff" opacity="0.35"/>

      <!-- Mặt kính tối màu + Vệt phản chiếu kính -->
      <rect x="48" y="55" width="84" height="54" rx="22" fill="url(#botVisor)" stroke="#334155" stroke-width="2"/>
      <path d="M56 71 Q64 59 86 59 L74 75 Z" fill="#ffffff" opacity="0.1"/>

      <!-- Biểu cảm đèn LED -->
      ${faceSvg}
    </svg>
  `;

  // Kích hoạt hiệu ứng trồi lên từ sau dòng chữ
  void actor.offsetWidth;
  actor.classList.add("is-rising");
}