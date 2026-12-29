let qCounter = 0;

// Tự động tải danh sách bài nghe khi mở trang
document.addEventListener("DOMContentLoaded", () => {
  loadExams();

  // Nghe thử file MP3 ngay khi chọn từ máy tính
  document.getElementById("audioFile").addEventListener("change", (e) => {
    const file = e.target.files[0];
    const preview = document.getElementById("audioPreview");
    if (file) {
      preview.src = URL.createObjectURL(file);
      preview.style.display = "block";
    } else {
      preview.style.display = "none";
    }
  });
});

function showLoading(text) {
  document.getElementById("loadingText").textContent = text;
  document.getElementById("loadingOverlay").classList.add("active");
}
function hideLoading() {
  document.getElementById("loadingOverlay").classList.remove("active");
}

// ==========================================
// 1. THÊM THẺ CÂU HỎI THEO 5 DẠNG
// ==========================================
function addQuestion(loai) {
  qCounter++;
  const qId = "q_" + Date.now() + "_" + qCounter;
  const container = document.getElementById("questionsContainer");

  const labels = {
    tracnghiem: "Trắc nghiệm A/B/C/D",
    dientu: "Điền từ vào chỗ trống",
    chontranh: "Nghe và chọn tranh",
    noitranh: "Nối tranh với từ",
    doanvan: "Điền từ vào đoạn văn"
  };

  const card = document.createElement("div");
  card.className = "q-card";
  card.dataset.id = qId;
  card.dataset.loai = loai;

  let bodyHTML = `
    <div class="form-group">
      <label>Nội dung / Yêu cầu câu hỏi *</label>
      <input type="text" class="q-text" placeholder="${
        loai === 'dientu' ? 'VD: She goes to school by ____.' : 'Nhập câu hỏi hoặc yêu cầu...'
      }">
    </div>
  `;

  if (loai === "tracnghiem") {
    bodyHTML += `
      <div class="form-grid">
        <input type="text" class="opt-A" placeholder="Đáp án A">
        <input type="text" class="opt-B" placeholder="Đáp án B">
        <input type="text" class="opt-C" placeholder="Đáp án C">
        <input type="text" class="opt-D" placeholder="Đáp án D">
      </div>
      <div class="form-group" style="margin-top:10px;">
        <label>Đáp án đúng:</label>
        <select class="q-correct">
          <option value="A">Đáp án A</option>
          <option value="B">Đáp án B</option>
          <option value="C">Đáp án C</option>
          <option value="D">Đáp án D</option>
        </select>
      </div>
    `;
  } else if (loai === "dientu") {
    bodyHTML += `
      <div class="form-group">
        <label>Đáp án đúng (nhập nhiều đáp án chấp nhận được cách nhau bằng dấu phẩy)</label>
        <input type="text" class="q-correct" placeholder="VD: bike, bicycle">
      </div>
    `;
  } else if (loai === "chontranh") {
    bodyHTML += `
      <div class="img-grid chontranh-list"></div>
      <button type="button" class="btn btn-outline btn-sm" style="margin-top:10px;" onclick="addChoiceImage(this)">+ Thêm ảnh (tối đa 4)</button>
    `;
  } else if (loai === "noitranh") {
    bodyHTML += `
      <div class="noitranh-list"></div>
      <button type="button" class="btn btn-outline btn-sm" style="margin-top:6px;" onclick="addMatchPair(this)">+ Thêm cặp Ảnh - Từ</button>
    `;
  } else if (loai === "doanvan") {
    bodyHTML += `
      <div class="form-group">
        <label>Nội dung đoạn văn (bọc từ cần điền trong dấu [ngoặc vuông]) *</label>
        <textarea class="q-passage" rows="5" placeholder="VD: My name is [Nam]. I go to school by [bike/bicycle] every [morning]."></textarea>
        <small style="color:#64748b;">Mẹo: Dùng dấu <b>/</b> nếu 1 chỗ trống có nhiều đáp án đúng (VD: <b>[2/two]</b>).</small>
      </div>
    `;
  }

  card.innerHTML = `
    <div class="q-header">
      <span class="q-badge">Question <span class="q-num"></span> • ${labels[loai]}</span>
      <button type="button" class="btn btn-danger btn-sm" onclick="removeQuestion(this)">Xóa câu</button>
    </div>
    ${bodyHTML}
  `;

  container.appendChild(card);

  // Mặc định tạo sẵn 2 ảnh cho Chọn tranh hoặc 2 cặp cho Nối tranh
  if (loai === "chontranh") {
    const btn = card.querySelector("button[onclick^='addChoiceImage']");
    addChoiceImage(btn);
    addChoiceImage(btn);
  } else if (loai === "noitranh") {
    const btn = card.querySelector("button[onclick^='addMatchPair']");
    addMatchPair(btn);
    addMatchPair(btn);
  }

  updateQuestionNumbers();
}

function removeQuestion(btn) {
  btn.closest(".q-card").remove();
  updateQuestionNumbers();
}

function updateQuestionNumbers() {
  document.querySelectorAll(".q-card").forEach((card, idx) => {
    card.querySelector(".q-num").textContent = idx + 1;
  });
}

// Thêm ô ảnh cho dạng Chọn tranh
function addChoiceImage(btn) {
  const card = btn.closest(".q-card");
  const list = card.querySelector(".chontranh-list");
  if (list.children.length >= 4) return alert("Tối đa 4 bức tranh cho mỗi câu!");

  const qId = card.dataset.id;
  const idx = list.children.length;
  const slot = document.createElement("div");
  slot.className = "img-slot";
  slot.innerHTML = `
    <input type="file" class="img-input" accept="image/*" style="width:100%; font-size:0.8rem;" onchange="previewImg(this)">
    <img src="" alt="Chưa chọn ảnh" style="display:none;">
    <label style="display:flex; align-items:center; justify-content:center; gap:5px; cursor:pointer; margin-top:6px;">
      <input type="radio" name="correct_${qId}" value="${idx}" ${idx === 0 ? "checked" : ""}> Đáp án đúng
    </label>
  `;
  list.appendChild(slot);
}

// Thêm cặp cho dạng Nối tranh với từ
function addMatchPair(btn) {
  const list = btn.closest(".q-card").querySelector(".noitranh-list");
  const row = document.createElement("div");
  row.className = "pair-row";
  row.innerHTML = `
    <div>
      <img src="" alt="Ảnh" style="display:none; margin-bottom:4px;">
      <input type="file" class="pair-img" accept="image/*" style="width:100px; font-size:0.75rem;" onchange="previewImg(this)">
    </div>
    <input type="text" class="pair-word" placeholder="Nhập từ tương ứng với ảnh...">
    <button type="button" class="btn btn-danger btn-sm" onclick="this.parentElement.remove()">✕</button>
  `;
  list.appendChild(row);
}

function previewImg(input) {
  const file = input.files[0];
  const img = input.parentElement.querySelector("img");
  if (file && img) {
    img.src = URL.createObjectURL(file);
    img.style.display = "block";
  }
}

// ==========================================
// 2. LƯU ĐỀ: TẢI AUDIO + ẢNH LÊN CLOUDINARY RỒI GHI SHEETS
// ==========================================
async function saveExam() {
  const lop = document.getElementById("examClass").value;
  const tenBai = document.getElementById("examTitle").value.trim();
  const soLanNghe = document.getElementById("listenLimit").value;
  const deadlineVal = document.getElementById("examDeadline").value;
  const audioFile = document.getElementById("audioFile").files[0];
  const qCards = document.querySelectorAll(".q-card");

  if (!tenBai) return alert("Vui lòng nhập tên bài nghe!");
  if (!audioFile) return alert("Vui lòng chọn file âm thanh (.mp3)!");
  if (qCards.length === 0) return alert("Vui lòng thêm ít nhất 1 câu hỏi!");

  try {
    // Bước A: Tải file MP3 lên Cloudinary
    showLoading("Đang tải file âm thanh lên Cloudinary...");
    const audioUploaded = await uploadToCloudinary(audioFile, "video");

    // Bước B: Gom dữ liệu từng câu hỏi & tải ảnh nếu có
    const cauHoiList = [];
    for (let i = 0; i < qCards.length; i++) {
      const card = qCards[i];
      const loai = card.dataset.loai;
      const id = card.dataset.id;
      const cauHoi = card.querySelector(".q-text").value.trim();
      if (!cauHoi) throw new Error(`Câu ${i + 1} chưa nhập nội dung câu hỏi!`);

      if (loai === "tracnghiem") {
        const luaChon = {
          A: card.querySelector(".opt-A").value.trim(),
          B: card.querySelector(".opt-B").value.trim(),
          C: card.querySelector(".opt-C").value.trim(),
          D: card.querySelector(".opt-D").value.trim()
        };
        const dapAnDung = card.querySelector(".q-correct").value;
        cauHoiList.push({ id, loai, cauHoi, luaChon, dapAnDung });

      } else if (loai === "dientu") {
        const dapAnDung = card.querySelector(".q-correct").value.trim();
        if (!dapAnDung) throw new Error(`Câu ${i + 1} chưa nhập đáp án đúng!`);
        cauHoiList.push({ id, loai, cauHoi, dapAnDung });

      } else if (loai === "chontranh") {
        const slots = card.querySelectorAll(".img-slot");
        const hinhAnh = [];
        let dapAnDung = 0;

        for (let j = 0; j < slots.length; j++) {
          const file = slots[j].querySelector(".img-input").files[0];
          if (!file) throw new Error(`Câu ${i + 1}: Ảnh số ${j + 1} chưa được chọn!`);
          showLoading(`Đang tải ảnh câu ${i + 1} (${j + 1}/${slots.length})...`);
          const imgUp = await uploadToCloudinary(file, "image");
          hinhAnh.push(imgUp);
          if (slots[j].querySelector("input[type='radio']").checked) dapAnDung = j;
        }
        cauHoiList.push({ id, loai, cauHoi, hinhAnh, dapAnDung });

      } else if (loai === "noitranh") {
        const rows = card.querySelectorAll(".pair-row");
        if (rows.length < 2) throw new Error(`Câu ${i + 1} cần ít nhất 2 cặp nối!`);
        const capNoi = [];

        for (let j = 0; j < rows.length; j++) {
          const file = rows[j].querySelector(".pair-img").files[0];
          const tu = rows[j].querySelector(".pair-word").value.trim();
          if (!file || !tu) throw new Error(`Câu ${i + 1}: Cặp số ${j + 1} thiếu ảnh hoặc từ!`);
          showLoading(`Đang tải ảnh nối câu ${i + 1} (${j + 1}/${rows.length})...`);
          const imgUp = await uploadToCloudinary(file, "image");
          capNoi.push({ url: imgUp.url, publicId: imgUp.publicId, tu });
        }
        cauHoiList.push({ id, loai, cauHoi, capNoi });

      } else if (loai === "doanvan") {
        const rawText = card.querySelector(".q-passage").value.trim();
        if (!rawText) throw new Error(`Câu ${i + 1} chưa nhập nội dung đoạn văn!`);

        const dapAnList = [];
        const doanVan = rawText.replace(/\[([^\]]+)\]/g, (_, ans) => {
          const idx = dapAnList.length;
          dapAnList.push(ans.trim());
          return `{{${idx}}}`;
        });

        if (dapAnList.length === 0) {
          throw new Error(`Câu ${i + 1}: Bạn chưa bọc từ cần điền nào trong dấu [ngoặc vuông]!`);
        }
        cauHoiList.push({ id, loai, cauHoi, doanVan, dapAnList });
      }
    }

    // Bước C: Gửi toàn bộ đề sang Google Sheets
    showLoading("Đang lưu bài nghe vào Google Sheets...");
    const hanNopISO = deadlineVal ? deadlineVal + ":00+07:00" : "";
    const res = await callAPI({
      action: "createExam",
      lop,
      tenBai,
      linkAudio: audioUploaded.url,
      publicId: audioUploaded.publicId,
      soLanNghe,
      hanNop: hanNopISO,
      cauHoi: cauHoiList
    });

    hideLoading();
    if (res.success) {
      alert("✅ " + res.message);
      // Reset form sau khi tạo xong
      document.getElementById("examTitle").value = "";
      document.getElementById("examDeadline").value = "";
      document.getElementById("audioFile").value = "";
      document.getElementById("audioPreview").style.display = "none";
      document.getElementById("questionsContainer").innerHTML = "";
      loadExams();
    } else {
      alert("❌ Lỗi: " + res.message);
    }
  } catch (err) {
    hideLoading();
    alert("❌ " + err.message);
  }
}

// ==========================================
// 3. QUẢN LÝ DANH SÁCH ĐỀ (XEM / ĐÓNG / MỞ / XÓA)
// ==========================================
let cachedExams = [];

async function loadExams() {
  const listEl = document.getElementById("examList");
  listEl.innerHTML = "Đang tải danh sách bài nghe...";

  try {
    const res = await callAPI({ action: "getAllExams" });
    if (!res.success || res.exams.length === 0) {
      cachedExams = [];
      listEl.innerHTML = "<p style='color:#64748b;'>Chưa có bài nghe nào được tạo.</p>";
      return;
    }

    cachedExams = res.exams;
    listEl.innerHTML = res.exams.map(ex => `
      <div class="exam-item">
        <div>
          <strong>[${ex.lop}] ${ex.tenBai}</strong>
          <div class="exam-meta">
            Số câu: <b>${ex.soCau}</b> •
            Lượt nghe: <b>${Number(ex.soLanNghe) === 0 ? "Không giới hạn" : ex.soLanNghe + " lần"}</b> •
            Hạn nộp: <b>${ex.hanNop}</b> •
            Trạng thái: <span class="${ex.trangThai === 'Mở' ? 'status-open' : 'status-closed'}">${ex.trangThai}</span>
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="viewExam('${ex.idDe}')">
            👁️ Xem đề
          </button>
          <button class="btn btn-outline btn-sm" onclick="openDeadlineModal('${ex.idDe}')">
            ⏰ Sửa hạn
          </button>
          <button class="btn btn-outline btn-sm" onclick="toggleStatus('${ex.idDe}', '${ex.trangThai}')">
            ${ex.trangThai === 'Mở' ? '🔒 Đóng đề' : '🔓 Mở lại'}
          </button>
          <button class="btn btn-danger btn-sm" onclick="deleteExam('${ex.idDe}', '${ex.tenBai}')">
            🗑️ Xóa đề
          </button>
        </div>
      </div>
    `).join("");
  } catch (err) {
    listEl.innerHTML = "<p style='color:#dc2626;'>Không tải được danh sách. Kiểm tra lại link SCRIPT_URL trong config.js!</p>";
  }
}

function escapeHTML(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function viewExam(idDe) {
  const ex = cachedExams.find(item => item.idDe === idDe);
  if (!ex) return alert("Không tìm thấy dữ liệu đề!");

  const labels = {
    tracnghiem: "Trắc nghiệm A/B/C/D",
    dientu: "Điền từ",
    chontranh: "Chọn tranh",
    noitranh: "Nối tranh với từ",
    doanvan: "Điền từ vào đoạn văn"
  };

  const questionsHTML = (ex.cauHoi || []).map((q, idx) => {
    let content = "";

    if (q.loai === "tracnghiem") {
      content = `<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:8px; margin-top:8px;">` +
        ["A", "B", "C", "D"].map(k => {
          if (!q.luaChon || !q.luaChon[k]) return "";
          const isRight = q.dapAnDung === k;
          return `
            <div style="padding:8px 10px; border-radius:8px; border:1px solid ${isRight ? '#16a34a' : '#e2e8f0'}; background:${isRight ? '#dcfce7' : '#f8fafc'}; color:${isRight ? '#166534' : '#334155'}; font-weight:${isRight ? '600' : '400'};">
              ${isRight ? '✅ ' : ''}<b>${k}.</b> ${escapeHTML(q.luaChon[k])}
            </div>
          `;
        }).join("") + `</div>`;

    } else if (q.loai === "dientu") {
      content = `
        <div style="margin-top:8px; padding:8px 12px; border-radius:8px; background:#dcfce7; border:1px solid #16a34a; color:#166534;">
          ✅ <b>Đáp án đúng:</b> ${escapeHTML(q.dapAnDung)}
        </div>
      `;

    } else if (q.loai === "chontranh") {
      const letters = ["A", "B", "C", "D"];
      content = `<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:10px; margin-top:8px;">` +
        (q.hinhAnh || []).map((img, i) => {
          const isRight = Number(q.dapAnDung) === i;
          return `
            <div style="padding:6px; border-radius:8px; text-align:center; border:2px solid ${isRight ? '#16a34a' : '#e2e8f0'}; background:${isRight ? '#dcfce7' : '#fff'};">
              <img src="${img.url}" style="width:100%; height:140px; object-fit:contain; background:#f8fafc; border-radius:6px;">
              <div style="margin-top:4px; font-size:0.85rem; font-weight:${isRight ? '700' : '500'}; color:${isRight ? '#166534' : '#475569'};">
                ${isRight ? '✅ ' : ''}Picture ${letters[i]}
              </div>
            </div>
          `;
        }).join("") + `</div>`;

    } else if (q.loai === "noitranh") {
      content = `<div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">` +
        (q.capNoi || []).map((pair, i) => `
          <div style="display:flex; align-items:center; gap:12px; padding:6px 10px; border-radius:8px; background:#f0fdf4; border:1px solid #bbf7d0;">
            <img src="${pair.url}" style="width:70px; height:52px; object-fit:cover; border-radius:6px; border:1px solid #cbd5e1;">
            <span style="font-weight:700; color:#16a34a;">➔</span>
            <span style="font-weight:600; color:#166534;">✅ ${escapeHTML(pair.tu)}</span>
          </div>
        `).join("") + `</div>`;

    } else if (q.loai === "doanvan") {
      const safePassage = escapeHTML(q.doanVan || "").replace(/\n/g, "<br>");
      const filledPassage = safePassage.replace(/\{\{(\d+)\}\}/g, (_, blankIdx) => {
        const ans = (q.dapAnList || [])[Number(blankIdx)] || "";
        return `<span style="display:inline-block; padding:1px 8px; margin:0 2px; border-radius:6px; background:#dcfce7; border:1px solid #16a34a; color:#166534; font-weight:700;">(${Number(blankIdx) + 1}) ${escapeHTML(ans)}</span>`;
      });
      content = `<div style="margin-top:8px; padding:12px; border-radius:8px; background:#f8fafc; border:1px solid #e2e8f0; line-height:1.9;">${filledPassage}</div>`;
    }

    return `
      <div style="padding:14px; border:1px solid #e2e8f0; border-radius:10px; margin-bottom:12px; background:#fff;">
        <div style="font-size:0.8rem; color:#4f46e5; font-weight:600; margin-bottom:4px;">
          Question ${idx + 1} • ${labels[q.loai] || q.loai}
        </div>
        <div style="font-weight:600; color:#0f172a;">${escapeHTML(q.cauHoi)}</div>
        ${content}
      </div>
    `;
  }).join("");

  // Tạo cửa sổ xem đề (Modal)
  closeExamModal();
  const overlay = document.createElement("div");
  overlay.id = "examViewModal";
  overlay.style.cssText = "position:fixed; inset:0; background:rgba(15,23,42,0.6); z-index:9999; display:flex; align-items:center; justify-content:center; padding:16px;";
  overlay.onclick = (e) => { if (e.target === overlay) closeExamModal(); };

  overlay.innerHTML = `
    <div style="background:#f8fafc; width:100%; max-width:760px; max-height:90vh; border-radius:14px; overflow:hidden; display:flex; flex-direction:column; box-shadow:0 20px 50px rgba(0,0,0,0.25);">
      <div style="padding:16px 20px; background:#fff; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; gap:10px;">
        <div>
          <h3 style="margin:0; font-size:1.1rem; color:#0f172a;">[${escapeHTML(ex.lop)}] ${escapeHTML(ex.tenBai)}</h3>
          <div style="font-size:0.83rem; color:#64748b; margin-top:3px;">
            ${ex.soCau} câu • Lượt nghe: ${Number(ex.soLanNghe) === 0 ? "Không giới hạn" : ex.soLanNghe + " lần"} • Hạn nộp: ${escapeHTML(ex.hanNop)}
          </div>
        </div>
        <button type="button" class="btn btn-danger btn-sm" onclick="closeExamModal()">✕ Đóng</button>
      </div>
      <div style="padding:16px 20px; overflow-y:auto;">
        <div style="margin-bottom:14px; padding:12px; background:#fff; border:1px solid #e2e8f0; border-radius:10px;">
          <div style="font-size:0.85rem; font-weight:600; color:#334155; margin-bottom:6px;">🎧 File âm thanh của đề:</div>
          <audio id="modalAudioPlayer" controls style="width:100%;" src="${ex.linkAudio}"></audio>
        </div>
        ${questionsHTML || "<p style='color:#64748b;'>Đề này chưa có câu hỏi nào.</p>"}
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
}

function closeExamModal() {
  const modal = document.getElementById("examViewModal");
  if (modal) {
    const audio = modal.querySelector("audio");
    if (audio) audio.pause();
    modal.remove();
  }
}

async function toggleStatus(idDe, currentStatus) {
  const newStatus = currentStatus === "Mở" ? "Đóng" : "Mở";
  showLoading("Đang cập nhật trạng thái...");
  await callAPI({ action: "toggleExamStatus", idDe, trangThai: newStatus });
  hideLoading();
  loadExams();
}

async function deleteExam(idDe, tenBai) {
  const ok = await showConfirm(
    `Bạn có chắc muốn XÓA vĩnh viễn bài "${tenBai}"?\n(File âm thanh và hình ảnh trên Cloudinary cũng sẽ bị xóa sạch)`,
    "Xác nhận xóa đề",
    "Xóa vĩnh viễn",
    true
  );
  if (!ok) return;
  showLoading("Đang xóa đề và dọn file trên Cloudinary...");
  const res = await callAPI({ action: "deleteExam", idDe });
  hideLoading();
  alert(res.message || "Đã xóa!");
  loadExams();
}

function openDeadlineModal(idDe) {
  const ex = cachedExams.find(item => item.idDe === idDe);
  if (!ex) return alert("Không tìm thấy dữ liệu đề!");

  closeDeadlineModal();
  const overlay = document.createElement("div");
  overlay.id = "deadlineModal";
  overlay.style.cssText = "position:fixed; inset:0; background:rgba(15,23,42,0.55); z-index:9999; display:flex; align-items:center; justify-content:center; padding:16px;";
  overlay.onclick = (e) => { if (e.target === overlay) closeDeadlineModal(); };

  overlay.innerHTML = `
    <div style="background:#fff; width:100%; max-width:420px; border-radius:14px; padding:20px; box-shadow:0 20px 50px rgba(0,0,0,0.25);">
      <h3 style="margin:0 0 6px; font-size:1.05rem; color:#0f172a;">⏰ Cài / Sửa hạn nộp</h3>
      <div style="font-size:0.86rem; color:#64748b; margin-bottom:14px;">
        [${escapeHTML(ex.lop)}] <b>${escapeHTML(ex.tenBai)}</b>
      </div>
      <label style="display:block; font-size:0.86rem; font-weight:600; color:#334155; margin-bottom:6px;">
        Chọn ngày giờ hết hạn (để trống = Không giới hạn):
      </label>
      <input type="datetime-local" id="editDeadlineInput" value="${ex.hanNopRaw || ""}"
        style="width:100%; padding:10px; border:1.5px solid #cbd5e1; border-radius:8px; box-sizing:border-box; margin-bottom:16px;">
      <div style="display:flex; justify-content:flex-end; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('editDeadlineInput').value=''">Xóa hạn</button>
        <button type="button" class="btn btn-outline btn-sm" onclick="closeDeadlineModal()">Hủy</button>
        <button type="button" class="btn btn-primary btn-sm" onclick="saveNewDeadline('${ex.idDe}')">💾 Lưu hạn nộp</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
}

function closeDeadlineModal() {
  const modal = document.getElementById("deadlineModal");
  if (modal) modal.remove();
}

async function saveNewDeadline(idDe) {
  const newDeadline = document.getElementById("editDeadlineInput").value;
  closeDeadlineModal();
  showLoading("Đang cập nhật hạn nộp...");
  const res = await callAPI({ action: "updateExamDeadline", idDe, hanNop: newDeadline });
  hideLoading();
  if (!res.success) alert(res.message || "Lỗi cập nhật hạn nộp!");
  loadExams();
}