function showLoading(text) {
  document.getElementById("loadingText").textContent = text;
  document.getElementById("loadingOverlay").classList.add("active");
}
function hideLoading() {
  document.getElementById("loadingOverlay").classList.remove("active");
}

async function searchResults() {
  const lop = document.getElementById("lookupClass").value;
  const hoTen = document.getElementById("lookupName").value.trim();
  const container = document.getElementById("resultContainer");

  if (!hoTen) return alert("Vui lòng nhập họ tên học sinh cần tra cứu!");

  showLoading("Đang tìm kết quả bài làm...");

  try {
    const res = await callAPI({ action: "lookupResult", lop, hoTen });
    hideLoading();

    if (!res.success || !res.results || res.results.length === 0) {
      container.innerHTML = `
        <div class="card" style="text-align:center; color:#64748b;">
          Không tìm thấy kết quả nào của <b>${hoTen}</b> ở <b>${lop}</b>.<br>
          Vui lòng kiểm tra lại đúng lớp và chính tả họ tên.
        </div>
      `;
      return;
    }

    container.innerHTML = res.results.map(item => {
      const scoreVal = Number(item.diem) || 0;
      const levelClass = scoreVal >= 8 ? "score-high" : (scoreVal >= 5 ? "score-mid" : "score-low");
      return `
        <div class="result-card ${levelClass}">
          <div class="result-top">
            <div>
              <strong style="font-size:1.1rem;">${item.tenBai}</strong>
              <div style="font-size:0.86rem; color:#64748b; font-weight:600;">
                Học sinh: <b>${item.hoTen}</b> • Nộp lúc: ${item.thoiGianNop}
              </div>
            </div>
            <span class="score-pill">${item.diem} điểm</span>
          </div>

          <div style="font-size:0.94rem;">
            Số câu/ý đúng: <b>${item.soCauDung}</b>
          </div>

          <div class="teacher-note">
            <b>💬 Nhận xét của giáo viên:</b> ${item.nhanXet}
          </div>
        </div>
      `;
    }).join("");
  } catch (err) {
    hideLoading();
    alert("Lỗi kết nối máy chủ! Vui lòng thử lại sau.");
  }
}