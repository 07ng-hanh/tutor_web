# SPEC.md — Web quản lý dạy học 1-1 cho gia sư tiếng Anh (ESL & AEAS)

## 1. Mục tiêu
Xây dựng web cá nhân cho **MỘT người dùng duy nhất** (một gia sư tiếng Anh dạy 1-1):
- Theo dõi tiến độ từng học sinh theo từng môn.
- Dùng AI (Gemini qua Vercel AI SDK) biến ghi chú thô sau buổi dạy và bài làm của học sinh thành feedback có cấu trúc (kèm trích dẫn gốc), chờ giáo viên duyệt.
- Xuất báo cáo A4 bằng tiếng Việt cho phụ huynh mỗi 2 tuần (PNG/PDF) và tóm tắt Zalo 3–4 dòng sau mỗi buổi.
- Quản lý kho đề thi/bài tập nội bộ kèm nhãn.

Học sinh đầu tiên:
- Học **2 môn riêng**: `ESL` và `AEAS` (mỗi môn tham chiếu một template tham số riêng; khi xuất báo cáo A4 ở MVP-2 sẽ gộp cả 2 môn trên một trang).
- Thời gian: `14/12/2026` đến `28/02/2027`, trình độ đầu vào mục tiêu `A2–B1`.
- Mô hình dữ liệu hỗ trợ nhiều học sinh và nhiều môn ngay từ đầu.

## 2. Ràng buộc bắt buộc
1. **Một người dùng duy nhất**: Một tài khoản duy nhất được phép (`OWNER_EMAIL`). Đăng nhập bằng **mật khẩu đơn** (server tự ghép với `OWNER_EMAIL`), **tắt hoàn toàn đăng nhập Magic Link qua email** để tránh `email rate limit exceeded`. Khóa đăng ký công khai, không có tài khoản học sinh hay phụ huynh, không có link chia sẻ công khai. Phụ huynh chỉ nhận file PNG/PDF xuất ra.
2. **Không dùng bất kỳ loại biểu đồ nào**: Không radar, cột, đường. Chỉ dùng bảng. Mọi so sánh hiển thị bằng bảng.
3. **Không ghi âm, không chuyển audio thành transcript**: Kết quả nghe/nói nhập bằng ghi chú dạng text. File audio của đề thi chỉ lưu và gắn nhãn thủ công.
4. **Ngôn ngữ**: Giao diện và báo cáo dùng **tiếng Việt**. Nội dung học (thuật ngữ, từ vựng, câu ví dụ, câu trích của học sinh, các tên như `Expected` / `Actual`) giữ nguyên **tiếng Anh**.
5. **Mobile-first & PWA**: Ưu tiên thao tác trên điện thoại, cài được như PWA. Tác vụ thường gặp tối đa 3 thao tác. Ít trường nhập, tự điền mọi thông tin có thể suy ra (ngày, giai đoạn/phase, tuần, số buổi).
6. **Human-in-the-loop**: Mọi kết quả AI sinh ra chỉ là **bản nháp** (`draft`). Không tính vào tiến độ hay báo cáo cho đến khi giáo viên bấm `"Duyệt"` (`approved`).
7. **Ẩn danh trước khi gửi AI**: Trước khi gửi bất kỳ văn bản nào cho Gemini (từ MVP-1), thay tên thật của học sinh bằng mã học sinh (`student_code`).

## 3. Tech stack
- **Frontend/Fullstack**: Next.js (App Router) + TypeScript (`strict`, `noUncheckedIndexedAccess`) + Tailwind CSS + `shadcn/ui` + TanStack Table (`@tanstack/react-table`) + Zod (`zod`)
- **Backend/Auth/Storage**: Supabase (Postgres, Auth bằng Mật khẩu 1 chủ sở hữu qua `@supabase/ssr` — server tự ghép `OWNER_EMAIL`, tắt gửi email Magic Link; Private Storage bucket), bật Row Level Security (RLS) cho mọi bảng với policy một chủ sở hữu
- **AI (từ MVP-1)**: Vercel AI SDK + `@ai-sdk/google` (Gemini), structured JSON output kiểm tra bằng Zod. Model và API key đọc từ env (`GOOGLE_GENERATIVE_AI_API_KEY`, `GEMINI_MODEL`)
- **Xuất báo cáo (từ MVP-2)**: Component React khổ A4, PNG qua `satori`, PDF qua `@react-pdf/renderer`, nhúng font có đủ dấu tiếng Việt (`Be Vietnam Pro` hoặc `Noto Sans`), không dùng Puppeteer
- **Spaced Repetition (từ Giai đoạn 2)**: `ts-fsrs`
- **Deploy**: Vercel — sau mỗi MVP phải push nhánh lên GitHub và merge/push lên nhánh `main` để đảm bảo cập nhật trực tiếp lên https://hanh-tutor.vercel.app/

## 4. Data model (các thực thể)
- `owner_profile`: Hồ sơ singleton của chủ sở hữu duy nhất (`id = true`, `user_id`, `email`).
- `subject_templates`: Template cấu hình môn học (`ESL`, `AEAS`, hoặc môn mới), gồm danh sách tham số (tên, kiểu giá trị, nguồn dữ liệu) và các phase mặc định.
- `students`: Học sinh (`student_code`, `full_name`, `target_level`, `start_date`, `end_date`, `is_demo`).
- `subjects`: Môn học của từng học sinh, tham chiếu `subject_templates`, cho phép mở rộng `custom_parameters`.
- `plans` & `plan_phases`: Lộ trình các phase 2 tuần của từng học sinh + môn (thời gian, vocabulary, grammar, skills, assessment, trạng thái `on_track` / `delayed` / `completed`, `expected_metrics`).
- `sessions` & `session_subjects`: Buổi học (gắn 1 hoặc nhiều môn trong cùng buổi, ví dụ Buổi 1 đánh giá đầu vào cả `ESL` và `AEAS`).
- `notes`: Ghi chú thô theo buổi, gắn phân loại (`listening`, `speaking`, `reading`, `writing`, `vocab`, `grammar`, `aeas`, `homework`, `general`).
- `submissions`: Bài làm của học sinh (ảnh bài viết tay, PDF, text dán trực tiếp, audio đề tham chiếu lưu private Storage).
- `assessments`: Đánh giá theo buổi + môn (`is_intake`, `status`: `draft` | `approved`, `metrics`, `evidence`, `summary`).
- *(Các module sau)*: `assignments`, `vocab_cards`, `error_items`, `exams`, `reports`.

### Tham số đánh giá mặc định theo template
| Tham số | Môn | Kiểu giá trị | Nguồn dữ liệu |
|---|---|---|---|
| Level: listening, speaking, reading, writing | ESL | A1, A2, B1, B2 (thêm +/-) | Giáo viên / Assessment |
| Vocabulary | ESL | điểm quiz 0–100, nhóm từ yếu | Giáo viên / Quiz |
| Grammar | ESL | thì/cấu trúc đúng, sai, lỗi lặp | Ghi chú / Bài làm |
| Pronunciation | ESL | âm cuối, trọng âm, âm khó (danh sách) | Ghi chú giáo viên |
| Fluency | ESL | số từ/câu trả lời, số lần ngập ngừng, tự sửa | Giáo viên nhập |
| Confidence | ESL | 1–5 | Giáo viên nhập |
| School textbook | ESL | bài khó, mức độ | Giáo viên nhập |
| Learning style | ESL, AEAS | thích nói/đọc/trò chơi, thời gian tập trung | Giáo viên nhập |
| AEAS question types | AEAS | dạng đã quen, dạng sai nhiều, tốc độ | Luyện đề / Ghi chú |
| Score by section | AEAS | số câu đúng/tổng và thời gian theo từng phần | Bài làm AEAS |
| Tham số môn mới | tùy môn | giáo viên tự khai báo | Tự khai báo |

## 5. Lộ trình xây dựng theo từng Module
1. **MVP-0 (Cần trước 14/12)**: Đăng nhập mật khẩu 1 chủ sở hữu (không gửi email), học sinh + 2 môn riêng (`ESL` & `AEAS`) + template, Dashboard bảng, form đánh giá đầu vào Buổi 1 (kèm gợi ý điều chỉnh lộ trình), ghi chú thô, upload file bài làm lên Storage riêng tư, nút xóa toàn bộ dữ liệu học sinh, seed 1 học sinh demo, PWA.
2. **MVP-1**: Bảng Plan 5 phase, so sánh Expected vs Actual bằng bảng, cảnh báo chậm tiến độ, pipeline feedback Gemini + OCR + trích dẫn gốc + màn hình duyệt (`Duyệt`).
3. **MVP-2 (Cần trước 27/12)**: Báo cáo A4 tiếng Việt (gộp ESL + AEAS), sửa trực tiếp, xuất PNG/PDF, tóm tắt Zalo.
4. **Giai đoạn 2**: Chế độ buổi học 120 phút, kho đề, bài về nhà, lịch học tuần, ôn từ vựng `ts-fsrs`, giao diện tạo học sinh/môn mới.
5. **Sau Tết**: Ngân hàng lỗi lặp, trích từ vựng từ sách trường kèm CEFR, đếm buổi & học phí, xuất toàn bộ dữ liệu CSV/JSON.
