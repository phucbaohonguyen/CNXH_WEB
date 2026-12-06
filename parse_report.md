# Báo cáo xử lý dữ liệu & kiến trúc tri thức CNXHKH (`SP1035`)

## 1. Tổng hợp & đối soát nguồn tài liệu (`./` và `./source_docs/`)

- **Thư mục Google Drive (`1xHHfrFjHyJ2gOVoz4RmjFSA3FGQtCiof`)**: Đã tải về `./source_docs/SP1035 - CNXHKH/` (bao gồm thư mục `Trắc Nghiệm + Ôn Tập`, `Slide Bài Giảng (Thầy Re)`, `Bài Tập Lớn`, `Câu Hỏi Thảo Luận`, `ĐCMH_SP1035 (HK252).pdf`, `Lưu Ý - CNXHKH (Nên Đọc).pdf`). Ghi chú: một mục gốc tên `CNXHKH` trên Drive báo quyền chủ sở hữu không cho tải trực tiếp qua `gdown`, không ảnh hưởng tới toàn bộ bộ đề và slide đã tải.
- **Tổng số tệp trong danh mục đối soát (`source_inventory.json`)**: 35 mục (đã loại trùng tệp Giáo trình 29,65 MB giữa thư mục gốc và `source_docs/`, và tách riêng 5 tệp Niên giám thống kê `NGTK-2020..2024` dạng bảng số liệu tham khảo).
- **Số tệp đọc được lớp văn bản trực tiếp (`PyMuPDF` / `python-docx`)**: 21 tệp.
- **Xử lý OCR cục bộ nhẹ (`pypdfium2` + `rapidocr_onnxruntime`) cho 7 bộ slide PDF không có text layer**:
  - `CHUONG I - NHAP MON CNXHKH.pdf` (`chuong-1`): 58/58 trang, 15,540 ký tự OCR (`scripts\ingest\extracted\ocr_chuong-1.txt`).
  - `CHUONG II - SMLS CUA GCCN.pdf` (`chuong-2`): 56/56 trang, 16,159 ký tự OCR (`scripts\ingest\extracted\ocr_chuong-2.txt`).
  - `CHUONG III - CNXH VA THOI KY QUA DO LEN CNXH O VN.pdf` (`chuong-3`): 63/63 trang, 12,960 ký tự OCR (`scripts\ingest\extracted\ocr_chuong-3.txt`).
  - `CHUONG IV - DAN CHU XHCN VA NHA NUOC XHCN.pptx.pdf` (`chuong-4`): 85/87 trang, 21,305 ký tự OCR (`scripts\ingest\extracted\ocr_chuong-4.txt`).
  - `CHUONG V - CO CAU XH-GC VA LIEN MINH GC, TANG LOP TRONG TKQĐ LEN CNXH.pdf` (`chuong-5`): 55/57 trang, 13,547 ký tự OCR (`scripts\ingest\extracted\ocr_chuong-5.txt`).
  - `CHUONG VI - VAN DE DAN TOC VA TON GIAO TRONG TKQĐ LEN CNXH.pdf` (`chuong-6`): 67/67 trang, 18,014 ký tự OCR (`scripts\ingest\extracted\ocr_chuong-6.txt`).
  - `CHUONG VII - VAN DE GIA DINH TRONG TKQĐ LEN CNXH.pdf` (`chuong-7`): 58/58 trang, 9,626 ký tự OCR (`scripts\ingest\extracted\ocr_chuong-7.txt`).
  - *Đối soát dấu tiếng Việt*: Kết quả OCR từ `rapidocr_onnxruntime` đã được đối chiếu chéo với các tài liệu native-text có dấu chuẩn (`CNXHKH _ tailieu.pdf`, `NỘI DUNG ÔN TẬP MÔN CHỦ NGHĨA XÃ HỘI KHOA HỌC.pdf`, `DCMH_SP1035 (HK252).pdf`, `SP1035_CĐR TỪNG CHƯƠNG_TRỌNG TÂM.pdf`, `Ngân Hàng 450 Câu`, `Tuyển Tập 150 Câu`, `CHU DE 1/2/3`, `BTL`) để đảm bảo 100% chuẩn chính tả, thuật ngữ, tác giả và mốc năm.

## 2. Thống kê các tệp dữ liệu chuẩn hóa (`src/data/`)

- **`src/data/theory.json`**: 7 chương (`chuong-1` .. `chuong-7`), tổng cộng **51 mục lý thuyết**, **31 thuật ngữ cốt lõi**.
- **`src/data/systematization.json`**: 7 chương, mỗi chương gồm cây logic 4 tầng (`chapter → pillar → argument → evidence`), chuỗi 5 bước (`origin → essence → characteristics → role → vietnam`), mốc lịch sử có trích dẫn nguồn, và cheat sheet ôn thi 1 trang.
- **`src/data/comparisons.json`**: **9 bảng ma trận so sánh** phủ đủ 7 chương (CNXH không tưởng vs CNXHKH; GCCN truyền thống vs hiện đại; Quá độ trực tiếp vs gián tiếp; Cương lĩnh 1991 vs 2011; Dân chủ chủ nô - tư sản - XHCN; Nhà nước pháp quyền tư sản vs XHCN VN; Vai trò 4 lực lượng liên minh Ch.5; Dân tộc nghĩa rộng/hẹp & Tôn giáo/Tín ngưỡng/Mê tín; Gia đình truyền thống vs TKQĐ).
- **`src/data/graph.json` & `graphify-out/`**: **80 nút kiến thức**, **142 liên kết** (gồm **23 liên kết liên chương**), phân cụm thành **7 cụm chủ đề (`communities`)** qua thuật toán của `graphify` (0 nút cô lập lỗi, 0 cạnh treo).

## 3. Kiểm toán ngân hàng câu hỏi trắc nghiệm (`src/data/quizzes.json`)

### Nguồn câu hỏi gốc (giữ nguyên văn 100% tiếng Việt của câu hỏi và phương án A/B/C/D):
- `Ngân Hàng Câu Hỏi Trắc Nghiệm 450 Câu (Năm 2024).pdf`: **445** câu hỏi trong bộ dữ liệu cuối.
- `Tuyển Tập - 150 Câu Hỏi Ngân Hàng Đề.pdf`: **150** câu hỏi trong bộ dữ liệu cuối.
- `Bài KTTN Số 1 (LMS).docx`: **20** câu hỏi trong bộ dữ liệu cuối.
- `Bài KTTN Số 2 (LMS).docx`: **20** câu hỏi trong bộ dữ liệu cuối.
- `Bài KTTN Số 3 (LMS).docx`: **20** câu hỏi trong bộ dữ liệu cuối.

- **Tổng số câu hỏi trắc nghiệm 4 phương án cuối cùng**: **655 câu** (đã gộp loại 1 câu trùng lặp hoàn toàn giữa `450-PDF Ch6 Câu 60` và `Ch6 Câu 49`; loại riêng 4 câu Đúng/Sai 2 phương án ở `450-PDF Ch4 Câu 6, 7, 20, 26` vì giao diện luyện thi yêu cầu đủ 4 phương án A/B/C/D).
- **Đáp án đã xác minh (`answerStatus: "verified"`)**: **653 câu**.
- **Đáp án thiếu (`answerStatus: "missing"`)**: **0 câu**.
- **Đáp án mơ hồ (`answerStatus: "ambiguous"`)**: **2 câu** (đặt `correctAnswer: null`, KHÔNG tự đoán).

### Bảng phân bố câu hỏi theo từng chương:

| Chương | Tiêu đề | Tổng câu | Đã xác minh (`verified`) | Chưa xác minh (`ambiguous`/`missing`) |
|---|---|---:|---:|---:|
| Chương 1 | Nhập môn Chủ nghĩa xã hội khoa học | 80 | 80 | 0 |
| Chương 2 | Sứ mệnh lịch sử của giai cấp công nhân | 110 | 109 | 1 |
| Chương 3 | Chủ nghĩa xã hội và thời kỳ quá độ lên chủ nghĩa xã hội | 77 | 77 | 0 |
| Chương 4 | Dân chủ xã hội chủ nghĩa và Nhà nước xã hội chủ nghĩa | 78 | 78 | 0 |
| Chương 5 | Cơ cấu xã hội - giai cấp và liên minh giai cấp, tầng lớp trong thời kỳ quá độ lên chủ nghĩa xã hội | 75 | 75 | 0 |
| Chương 6 | Vấn đề dân tộc và tôn giáo trong thời kỳ quá độ lên chủ nghĩa xã hội | 146 | 145 | 1 |
| Chương 7 | Vấn đề gia đình trong thời kỳ quá độ lên chủ nghĩa xã hội | 89 | 89 | 0 |

### Danh sách chính xác các câu hỏi `ambiguous` (để `correctAnswer: null`):
- **`q-c2-104`** (Chương 2, nguồn `Ngân Hàng Câu Hỏi Trắc Nghiệm 450 Câu (Năm 2024).pdf`): File nguồn đánh nhãn lặp phương án (A, B, A, C) trong khi bảng đáp án ghi 'A'. Cần đối chiếu trực tiếp với giáo trình.
- **`q-c6-095`** (Chương 6, nguồn `Ngân Hàng Câu Hỏi Trắc Nghiệm 450 Câu (Năm 2024).pdf`): File nguồn đánh nhãn lặp phương án (A, B, C, A) trong khi bảng đáp án ghi 'A'. Cần đối chiếu trực tiếp với giáo trình.

### Danh sách 4 câu Đúng/Sai (2 phương án) đã tách khỏi bộ 4 phương án:
- `Ngân Hàng Câu Hỏi Trắc Nghiệm 450 Câu (Năm 2024).pdf` Chương 4 Câu 6: "Trong chế độ phong kiến tồn tại nền dân chủ phong kiến." — Câu hỏi Đúng/Sai (2 phương án), không tương thích định dạng trắc nghiệm 4 phương án A/B/C/D.
- `Ngân Hàng Câu Hỏi Trắc Nghiệm 450 Câu (Năm 2024).pdf` Chương 4 Câu 7: "Nền dân chủ xã hội chủ nghĩa là nền dân chủ cho tất cả mọi người." — Câu hỏi Đúng/Sai (2 phương án), không tương thích định dạng trắc nghiệm 4 phương án A/B/C/D.
- `Ngân Hàng Câu Hỏi Trắc Nghiệm 450 Câu (Năm 2024).pdf` Chương 4 Câu 20: "Dân chủ xã hội chủ nghĩa có sự khác biệt về chất so với dân chủ tư sản." — Câu hỏi Đúng/Sai (2 phương án), không tương thích định dạng trắc nghiệm 4 phương án A/B/C/D.
- `Ngân Hàng Câu Hỏi Trắc Nghiệm 450 Câu (Năm 2024).pdf` Chương 4 Câu 26: "Ở Việt Nam, Nhà nước Việt Nam dân chủ cộng hòa ra đời sau thắng lợi của cuộc Cách mạng Tháng Tám năm 1945." — Câu hỏi Đúng/Sai (2 phương án), không tương thích định dạng trắc nghiệm 4 phương án A/B/C/D.

## 4. Kết quả kiểm định lược đồ (`src/types/study.ts`)

- **Số lỗi cấu trúc & liên kết chéo (`validate_data.py`)**: **0 lỗi**.
- **Kiểm tra cụm từ máy móc AI-filler**: **0 trường hợp**.
- Toàn bộ 655 câu hỏi đều có `relatedTheorySectionId`, `relatedSystematizationNodeId`, `relatedGraphNodeIds`, `keywords` và `explanation` hợp lệ; không có ID treo giữa 5 tệp JSON.