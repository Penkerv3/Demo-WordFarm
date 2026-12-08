# CHI TIẾT 5 CHỨC VỤ (ROLES) & KỸ NĂNG NHÂN VẬT (`Pixel2DST`)

> **Nhân vật chính:** **Trình** (hiển thị theo Role: `Trình (Nông Dân)`, `Trình (Xạ Thủ)`, `Trình (Sát Thủ)`, `Trình (Hộ Vệ)`, `Trình (Pháp Sư)`).
> **Sprite chuẩn 32×32 px (`Model/Hero2D/`):** Đủ 8 hướng đi lại trên Nông Trại; trên sân khấu chiến đấu đứng **bên trái**, dùng hướng **`south-east.png`** (góc nghiêng 3/4 nhìn sang phải — thấy rõ cả mặt lẫn vũ khí hướng về phía quái vật!).
> **Thời gian ghép từ toàn cục:** **60 giây** (đổi mục tiêu quái tuyệt đối không reset đồng hồ).

---

## 1. BẢNG TỔNG QUAN 5 ROLE (ĐÃ CÂN BẰNG ✅)

| Role | Thư mục Sprite | Quả BỊ CẤM | Quả TỦ (+1 HP) | Vai Trò & Điểm Mạnh |
| :--- | :--- | :--- | :--- | :--- |
| **🧑‍🌾 Nông Dân** | `Farmer 2/` | Không cấm quả nào | Mọi quả (+25% Vàng) | Cày vàng, có **Bù Nhìn Rơm (2 HP)** đỡ đòn, hồi máu khi Combo. |
| **🏹 Xạ Thủ** | `Archer 3/` | ❌ **Bí Ngô** (5 HP) | ⭐ **Cà Rốt** (1→2 HP) | Bắn xa **bỏ qua Khiêu Khích**, tỷ lệ Chí Mạng cao, mở sẵn chữ đầu. |
| **🗡️ Sát Thủ** | `Assasin/` | ❌ **Dưa Hấu** (4 HP)<br>⚠️ Max 2 Bí Ngô | ⭐ **Cà Chua** (2→3 HP) | Dồn sát thương cực nhanh, né đòn, **Ám Sát Thần Tốc** đánh thêm lượt. |
| **🛡️ Hộ Vệ** | `Tanker/` | ❌ **Cà Chua** (2 HP) | ⭐ **Bí Ngô** (5→6 HP) | Máu siêu trâu (tối đa 18 HP), **Khiên Thánh** đỡ 100% & phản 1 DMG. |
| **🧙 Pháp Sư** | `Mage/` | ❌ **Khoai Tây** (3 HP) | ⭐ **Dưa Hấu** (4→5 HP) | Phóng cầu phép **bỏ qua Khiêu Khích**, 5 hệ nguyên tố, mở gợi ý tiếng Việt. |

---

## 2. CHI TIẾT KỸ NĂNG TỪNG ROLE & NỘI DUNG POPUP CUỘN GIẤY

### 🧑‍🌾 1. Nông Dân (`Farmer`)
- **Luật nông sản:** Tự do mang cả 5 loại quả (1–5 HP).
- **Kỹ năng chiến đấu:**
  - **Cận chiến (bị Khiêu Khích chặn):** Lao tới đánh gây 1 DMG.
  - **Độc quyền — Bù Nhìn Rơm (2 HP):** Đứng chắn phía trước, gánh 2 đòn sát thương đầu tiên thay cho nông sản.
  - **Vun Bón:** Đạt **Combo ×2** hồi ngay **+1 HP** cho Bù Nhìn hoặc nông sản bị thương.
- **Kỹ năng kinh tế:** **+25% Vàng thưởng** sau mỗi màn chiến thắng.
- **Nội dung Popup Cuộn Giấy:** *Bù Nhìn Rơm 2 HP đỡ đòn, Combo ×2 hồi 1 HP, +25% Vàng.*

### 🏹 2. Xạ Thủ (`Ranger`)
- **Luật nông sản:** ❌ Cấm **Bí Ngô** (quá nặng). ⭐ Tủ: **Cà Rốt** (+1 HP → 2 HP).
- **Kỹ năng chiến đấu:**
  - **Bắn Tên Tầm Xa:** Đứng yên bắn tên, **bỏ qua Khiêu Khích (Taunt)** của `Skeleton Swordsman` và bắn trúng **100%** quái Bay (`Flying Skull`), không bị phản điện từ `Jellyfish`.
  - **Chí Mạng Cà Rốt (Đã cân bằng ✅):** Mỗi quả Cà Rốt mang theo cộng **+15% Chí Mạng** (1 quả = 15%, 2 quả = 30%, 3 quả = **45%**). Khi nổ Chí Mạng gây **+1 DMG (Double Shot)**.
- **Kỹ năng học tập — Mắt Đại Bàng:** Tự động mở sẵn **chữ cái đầu tiên** của từ ở đầu đợt và khi duy trì Combo ≥ 2.
- **Nội dung Popup Cuộn Giấy:** *Bắn xa bỏ qua Khiêu Khích & Quái Bay. Mỗi Cà Rốt +15% Chí Mạng.*

### 🗡️ 3. Sát Thủ (`Assassin`)
- **Luật nông sản:** ❌ Cấm **Dưa Hấu** (lăn ồn). ⭐ Tủ: **Cà Chua** (+1 HP → 3 HP).
- **Gánh Nặng Bí Ngô:** Mang tối đa **2 quả Bí Ngô** (5 HP/quả). Mỗi quả trừ **3.0s** thời gian Thần Tốc (`0 quả = 10s`, `1 quả = 7s`, `2 quả = 4s`).
- **Kỹ năng chiến đấu:**
  - **Cận chiến Tốc Biến:** Đòn đánh đầu tiên mỗi đợt gây **×2 DMG (2 DMG)**.
  - **Thân Pháp Né Đòn (Đã cân bằng ✅):** **30%** né hoàn toàn đòn đánh của quái (0 DMG).
- **Kỹ năng học tập — Ám Sát Thần Tốc (Đã cân bằng ✅):**
  - Ghép đúng trong thời gian Thần Tốc (10s/7s/4s) → **Thưởng thêm 1 lượt đánh liên tiếp** (quái không kịp phản công; giới hạn **tối đa +1 lượt thưởng/hiệp** để cân bằng).
  - Ghép sai trong thời gian Thần Tốc → Tự thương **-1 HP**. (Hết 10s Thần Tốc vẫn tiếp tục ghép bình thường trong 60s không bị phạt).
- **Nội dung Popup Cuộn Giấy:** *Đòn đầu ×2 DMG, 30% né đòn. Đoán nhanh dưới 10s được đánh thêm 1 lượt.*

### 🛡️ 4. Hộ Vệ (`Paladin`)
- **Luật nông sản:** ❌ Cấm **Cà Chua** (vỏ mềm). ⭐ Tủ: **Bí Ngô** (+1 HP → **6 HP**, 3 quả = 18 HP).
- **Kỹ năng chiến đấu:**
  - **Cận chiến Dập Búa:** Bị Khiêu Khích chặn (phải đánh `Skeleton` trước).
  - **Khiên Thánh & Phản Đòn (Đã cân bằng ✅):** Đạt **Combo ×3** nhận **1 Khiên Thánh** chặn **100% sát thương** đợt quái đánh kế tiếp (chặn luôn phản điện của `Jellyfish`) và **phản lại 1 DMG** lên quái vừa đánh!
- **Nội dung Popup Cuộn Giấy:** *Siêu trâu với Bí Ngô 6 HP. Combo ×3 tạo Khiên Thánh đỡ 100% & phản 1 DMG.*

### 🧙 5. Pháp Sư (`Mage`)
- **Luật nông sản:** ❌ Cấm **Khoai Tây** (tắc nghẽn Mana). ⭐ Tủ: **Dưa Hấu** (+1 HP → **5 HP**).
- **Kỹ năng chiến đấu — Cầu Phép 5 Hệ Nguyên Tố (Bỏ qua Khiêu Khích & Quái Bay):**
  - Mỗi đòn phóng cầu phép ngẫu nhiên kích hoạt 1 trong 5 hệ (20% mỗi hệ):
    1. 🔥 **Lửa (Fire — 20%):** Cầu lửa (`Fire/fireball.png`) thiêu đốt mục tiêu (-1 HP cuối lượt).
    2. ⚡ **Điện (Lightning — 20%):** Tia sét (`Lightning-strike/chain-lightning.png`) đánh lan sang 1 quái kế bên (-1 HP, trúng cả `Ghost` tàng hình).
    3. 🌿 **Thảo (Nature — 20%):** Ánh sáng thảo mộc (`Heal/heal-aoe.png`) hồi phục ngay **+1 HP** cho 1 nông sản đang bị thương.
    4. ❄️ **Băng (Ice — 20%):** Thương băng (`Frost/ice-lance.png`) đóng băng làm chậm (+1 `⏱️` lượt quái).
    5. ✨ **Năng lượng phép thường (Arcane — 20%):** Đạn phép thuật (`Arcane/arcane-missiles.png`) gây sát thương năng lượng thuần (+1 DMG xuyên giáp!).
- **Kỹ năng học tập — Tuệ Nhãn:** Khi duy trì **Combo ≥ 2**, tự động mở sẵn **gợi ý nghĩa tiếng Việt** miễn phí.
- **Nội dung Popup Cuộn Giấy:** *Phép tầm xa 5 hệ (Lửa/Điện/Thảo/Băng/Năng lượng phép — 20% mỗi hệ), bỏ qua Khiêu Khích.*
