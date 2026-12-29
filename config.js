// ==========================================
// 1. ĐIỀN THÔNG TIN CỦA BẠN VÀO ĐÂY
// ==========================================
const CONFIG = {
  SCRIPT_URL: "https://script.google.com/macros/s/AKfycbyrPg1LhJZeMK-oaXJ_-ozk3YkRx4qr_LsUUa347oozm9lowxzFMHW86pjXLSEAXICA/exec",
  CLOUDINARY_CLOUD_NAME: "kaj5e2m4",
  CLOUDINARY_UPLOAD_PRESET: "listening_corner", // Tên Upload Preset (Unsigned) bạn đã tạo
  SHOW_SCORE_AFTER_SUBMIT: true // true: hiện điểm sau khi nộp | false: chỉ báo đã nộp
};

// ==========================================
// 2. HÀM GỬI DỮ LIỆU SANG GOOGLE APPS SCRIPT
// ==========================================
async function callAPI(payload) {
  const response = await fetch(CONFIG.SCRIPT_URL, {
    method: "POST",
    // Dùng text/plain để trình duyệt không bị lỗi chặn CORS của Google
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });
  return await response.json();
}

// ==========================================
// 3. HÀM TẢI FILE (MP3 / ẢNH) LÊN CLOUDINARY
// ==========================================
// resourceType: "video" cho file âm thanh MP3, "image" cho hình ảnh
async function uploadToCloudinary(file, resourceType = "image") {
  const url = `https://api.cloudinary.com/v1_1/${CONFIG.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CONFIG.CLOUDINARY_UPLOAD_PRESET);

  const res = await fetch(url, { method: "POST", body: formData });
  const data = await res.json();

  if (!res.ok || !data.secure_url) {
    throw new Error(data.error?.message || "Lỗi tải file lên Cloudinary");
  }
  return { url: data.secure_url, publicId: data.public_id };
}

// Tự động tạo 3 quả bóng nước bay lềnh bềnh trong banner của cả 3 trang
document.addEventListener("DOMContentLoaded", () => {
  const header = document.querySelector(".header");
  if (!header) return;
  for (let i = 1; i <= 3; i++) {
    const b = document.createElement("span");
    b.className = `header-bubble b${i}`;
    header.appendChild(b);
  }
});

// ==========================================
// HỘP THOẠI THÔNG BÁO & XÁC NHẬN TÙY CHỈNH
// ==========================================
function openCustomModal({ title, message, icon, iconBg, isConfirm, okText, cancelText, isDanger }) {
  return new Promise((resolve) => {
    let overlay = document.getElementById("customModalOverlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "customModalOverlay";
      overlay.className = "custom-modal-overlay";
      overlay.innerHTML = `
        <div class="custom-modal-box" role="dialog" aria-modal="true">
          <div id="cmIcon" class="custom-modal-icon">🔔</div>
          <h3 id="cmTitle" class="custom-modal-title">Thông báo</h3>
          <p id="cmMsg" class="custom-modal-msg"></p>
          <div class="custom-modal-actions">
            <button type="button" id="cmCancel" class="btn btn-outline">Hủy</button>
            <button type="button" id="cmOk" class="btn btn-primary">Đồng ý</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
    }

    const iconEl = document.getElementById("cmIcon");
    const titleEl = document.getElementById("cmTitle");
    const msgEl = document.getElementById("cmMsg");
    const btnCancel = document.getElementById("cmCancel");
    const btnOk = document.getElementById("cmOk");

    iconEl.textContent = icon || "🔔";
    iconEl.className = "custom-modal-icon " + (iconBg || "cm-info");
    titleEl.textContent = title || "Thông báo";
    msgEl.textContent = message || "";

    btnCancel.style.display = isConfirm ? "inline-flex" : "none";
    btnCancel.textContent = cancelText || "Hủy bỏ";
    btnOk.textContent = okText || "Đã hiểu";
    btnOk.className = "btn " + (isDanger ? "btn-danger" : "btn-primary");

    overlay.classList.add("active");
    btnOk.focus();

    const close = (result) => {
      overlay.classList.remove("active");
      document.removeEventListener("keydown", onKey);
      resolve(result);
    };

    const onKey = (e) => {
      if (e.key === "Escape") close(false);
      if (e.key === "Enter") { e.preventDefault(); close(true); }
    };

    btnOk.onclick = () => close(true);
    btnCancel.onclick = () => close(false);
    overlay.onclick = (e) => {
      if (e.target === overlay && !isConfirm) close(true);
    };
    document.addEventListener("keydown", onKey);
  });
}

function showAlert(rawMsg) {
  const text = String(rawMsg || "");
  let icon = "🔔", iconBg = "cm-info", title = "Thông báo";

  if (text.includes("✅")) {
    icon = "✅"; iconBg = "cm-success"; title = "Thành công!";
  } else if (text.includes("❌") || text.toLowerCase().includes("lỗi")) {
    icon = "❌"; iconBg = "cm-danger"; title = "Có lỗi xảy ra";
  } else if (text.includes("⚠️") || text.includes("không được") || text.includes("hết")) {
    icon = "⚠️"; iconBg = "cm-warn"; title = "Lưu ý";
  }

  const cleanMsg = text.replace(/^[✅❌⚠️]\s*/, "");
  return openCustomModal({ title, message: cleanMsg, icon, iconBg, isConfirm: false, okText: "Đã hiểu" });
}

function showConfirm(message, title = "Xác nhận", okText = "Đồng ý", isDanger = false) {
  return openCustomModal({
    title,
    message,
    icon: isDanger ? "🗑️" : "📝",
    iconBg: isDanger ? "cm-danger" : "cm-info",
    isConfirm: true,
    okText,
    cancelText: "Hủy bỏ",
    isDanger
  });
}

// Tự động biến mọi lệnh alert() trên cả 3 trang thành hộp thoại đẹp
window.alert = (msg) => showAlert(msg);

// ==========================================
// TRANG TRÍ SOUNDBOT TOÀN THÂN & HƯỚNG DẪN 3 BƯỚC
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  const isStudent = document.body.classList.contains("theme-student");
  const isParent = document.body.classList.contains("theme-parent");
  if (!isStudent && !isParent) return;

  const cfg = isStudent ? {
    accent1: "#3b82f6",
    accent2: "#4f46e5",
    led: "#38bdf8",
    leftPills: ["🎧", "🎵", "A", "B"],
    quotes: [
      "Đeo tai nghe vào, tập trung 100% nhé! 🎧",
      "Nghe thật kỹ từ khóa trước khi chọn đáp án! ✨",
      "Nhớ KHÔNG rời màn hình khi đang làm bài nha! 🔒",
      "Chúc em đạt điểm tuyệt đối hôm nay! 🌟",
      "Kiểm tra loa hoặc tai nghe trước khi bấm bắt đầu nha! 🔊",
      "Bình tĩnh nghe từng câu, đừng vội chọn bừa nhé! 💡"
    ],
    steps: [
      { icon: "👤", title: "1. Nhập thông tin", desc: "Chọn đúng lớp và gõ đầy đủ họ tên của em." },
      { icon: "🎧", title: "2. Tập trung nghe", desc: "Nghe kỹ theo số lượt cho phép và điền đáp án." },
      { icon: "🏆", title: "3. Nộp bài & xem điểm", desc: "Kiểm tra lại một lượt rồi bấm Nộp bài nhé!" }
    ]
  } : {
    accent1: "#10b981",
    accent2: "#0d9488",
    led: "#34d399",
    leftPills: ["📋", "⭐", "✓", "💬"],
    quotes: [
      "Nhập đúng họ tên của con để xem điểm nhé! 📋",
      "Điểm và nhận xét được cập nhật ngay khi nộp bài ✨",
      "Đồng hành cùng con luyện nghe mỗi ngày! 💚",
      "Nếu không thấy kết quả, phụ huynh kiểm tra lại dấu tiếng Việt nhé! 🔎",
      "Mỗi bài nghe giúp con rèn phản xạ tiếng Anh tốt hơn mỗi ngày! 🌱"
    ],
    steps: [
      { icon: "🏫", title: "1. Chọn lớp của con", desc: "Chọn chính xác khối lớp mà con đang theo học." },
      { icon: "🔎", title: "2. Nhập họ và tên", desc: "Gõ đúng họ tên con đã dùng khi làm bài nghe." },
      { icon: "📊", title: "3. Xem điểm & nhận xét", desc: "Theo dõi số câu đúng và đánh giá từ giáo viên." }
    ]
  };

  // 1. Vùng bên trái: 4 thẻ icon nổi nhẹ
  const leftBox = document.createElement("div");
  leftBox.className = "deco-side-left";
  leftBox.setAttribute("aria-hidden", "true");
  leftBox.innerHTML = cfg.leftPills
    .map((item, i) => `<div class="deco-float-pill p${i + 1}">${item}</div>`)
    .join("");
  document.body.appendChild(leftBox);

  // 2. Vùng bên phải: Bé SoundBot toàn thân + Bong bóng thoại tương tác
  let quoteIdx = Math.floor(Math.random() * cfg.quotes.length);
  const rightBox = document.createElement("div");
  rightBox.className = "deco-side-right";
  rightBox.innerHTML = `
    <div id="botSpeechBubble" class="bot-speech">${cfg.quotes[quoteIdx]}</div>
    <div id="fullSoundBot" class="full-bot-wrap" title="Bấm vào SoundBot để xem lời nhắn!">
      <svg class="full-bot-svg" viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="fbShell" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="100%" stop-color="#e2e8f0"/>
          </linearGradient>
          <linearGradient id="fbAccent" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="${cfg.accent1}"/>
            <stop offset="100%" stop-color="${cfg.accent2}"/>
          </linearGradient>
          <linearGradient id="fbVisor" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#1e293b"/>
          </linearGradient>
        </defs>

        <!-- Bóng đổ dưới mặt đất -->
        <ellipse class="fb-shadow" cx="100" cy="236" rx="44" ry="9" fill="#0f172a"/>

        <!-- Toàn thân SoundBot bay lơ lửng -->
        <g class="fb-body-group">
          <!-- Quầng ánh sáng bay dưới 2 chân -->
          <ellipse cx="82" cy="218" rx="12" ry="4" fill="${cfg.led}" opacity="0.55"/>
          <ellipse cx="118" cy="218" rx="12" ry="4" fill="${cfg.led}" opacity="0.55"/>

          <!-- Hai chân robot bo tròn -->
          <rect x="70" y="184" width="24" height="30" rx="12" fill="url(#fbShell)" stroke="#cbd5e1" stroke-width="2.5"/>
          <rect x="106" y="184" width="24" height="30" rx="12" fill="url(#fbShell)" stroke="#cbd5e1" stroke-width="2.5"/>
          <rect x="73" y="204" width="18" height="8" rx="4" fill="url(#fbAccent)"/>
          <rect x="109" y="204" width="18" height="8" rx="4" fill="url(#fbAccent)"/>

          <!-- Tay trái -->
          <rect x="38" y="132" width="20" height="44" rx="10" transform="rotate(14 48 154)" fill="url(#fbShell)" stroke="#cbd5e1" stroke-width="2.5"/>

          <!-- Tay phải vẫy chào -->
          <g class="fb-arm-wave">
            <rect x="142" y="106" width="20" height="44" rx="10" transform="rotate(34 152 128)" fill="url(#fbShell)" stroke="#cbd5e1" stroke-width="2.5"/>
          </g>

          <!-- Cổ & Thân giữa -->
          <rect x="86" y="114" width="28" height="12" rx="5" fill="#94a3b8"/>
          <rect x="58" y="122" width="84" height="72" rx="30" fill="url(#fbShell)" stroke="#cbd5e1" stroke-width="2.5"/>

          <!-- Bảng sóng âm trên ngực -->
          <rect x="76" y="142" width="48" height="24" rx="11" fill="#0f172a"/>
          <rect x="86" y="152" width="4.5" height="8" rx="2.2" fill="${cfg.led}"/>
          <rect x="94" y="147" width="4.5" height="14" rx="2.2" fill="${cfg.led}"/>
          <rect x="102" y="150" width="4.5" height="11" rx="2.2" fill="${cfg.led}"/>
          <rect x="110" y="153" width="4.5" height="7" rx="2.2" fill="${cfg.led}"/>

          <!-- Quai tai nghe -->
          <path d="M40 82 C40 22 160 22 160 82" fill="none" stroke="url(#fbAccent)" stroke-width="11" stroke-linecap="round"/>

          <!-- Ăng-ten đỉnh đầu -->
          <line x1="100" y1="36" x2="100" y2="18" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
          <circle cx="100" cy="14" r="7" fill="${cfg.accent1}" stroke="#ffffff" stroke-width="2"/>

          <!-- Đầu Robot bóng mịn -->
          <rect x="46" y="36" width="108" height="82" rx="35" fill="url(#fbShell)" stroke="#cbd5e1" stroke-width="2.5"/>
          <path d="M72 44 Q100 40 128 44" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.85"/>

          <!-- Chụp tai nghe 2 bên -->
          <rect x="30" y="60" width="18" height="36" rx="9" fill="url(#fbAccent)"/>
          <rect x="34" y="67" width="5" height="22" rx="2.5" fill="#ffffff" opacity="0.35"/>
          <rect x="152" y="60" width="18" height="36" rx="9" fill="url(#fbAccent)"/>
          <rect x="161" y="67" width="5" height="22" rx="2.5" fill="#ffffff" opacity="0.35"/>

          <!-- Mặt kính tối màu + Mắt LED cười thân thiện -->
          <rect x="56" y="50" width="88" height="54" rx="22" fill="url(#fbVisor)" stroke="#334155" stroke-width="2"/>
          <path d="M64 66 Q72 54 94 54 L82 70 Z" fill="#ffffff" opacity="0.1"/>

          <rect x="72" y="65" width="14" height="19" rx="7" fill="${cfg.led}"/>
          <rect x="114" y="65" width="14" height="19" rx="7" fill="${cfg.led}"/>
          <circle cx="76.5" cy="70" r="2.6" fill="#ffffff"/>
          <circle cx="118.5" cy="70" r="2.6" fill="#ffffff"/>
          <ellipse cx="67" cy="85" rx="5" ry="2.6" fill="#fb7185" opacity="0.55"/>
          <ellipse cx="133" cy="85" rx="5" ry="2.6" fill="#fb7185" opacity="0.55"/>
          <path d="M91 89 Q100 96 109 89" fill="none" stroke="${cfg.led}" stroke-width="3.2" stroke-linecap="round"/>
        </g>
      </svg>
    </div>
  `;
  document.body.appendChild(rightBox);

  // Bấm vào SoundBot để đổi câu thoại
  const botEl = document.getElementById("fullSoundBot");
  const speechEl = document.getElementById("botSpeechBubble");
  if (botEl && speechEl) {
    botEl.addEventListener("click", () => {
      quoteIdx = (quoteIdx + 1) % cfg.quotes.length;
      speechEl.textContent = cfg.quotes[quoteIdx];
      speechEl.style.animation = "none";
      void speechEl.offsetWidth;
      speechEl.style.animation = "speechPop 0.35s ease";
    });
  }

  // 3. Vùng bên dưới form: Dải hướng dẫn 3 bước
  const container = document.querySelector(".container");
  if (container) {
    const guide = document.createElement("div");
    guide.className = "deco-bottom-guide";
    guide.innerHTML = cfg.steps.map(s => `
      <div class="guide-step-card">
        <div class="guide-step-icon">${s.icon}</div>
        <div class="guide-step-title">${s.title}</div>
        <div class="guide-step-desc">${s.desc}</div>
      </div>
    `).join("");
    container.appendChild(guide);
  }
});