<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Quy ước phát triển dự án (AGENTS.md)

## 1. Bắt buộc đọc trước khi sửa code
- Đọc tài liệu khớp phiên bản tại `node_modules/next/dist/docs/` trước khi viết code Next.js (`proxy.ts`, `cacheComponents`, `Suspense`, Server Actions, Route Handlers).
- Tham chiếu các skill trong `.agents/skills/` (`ui-ux-pro-max`, `shadcn`, `web-design-guidelines`) và các plugin skill đã cài (`supabase`, `supabase-postgres-best-practices`, `react-best-practices`, `ai-sdk`).

## 2. Quy tắc kiến trúc & nghiệp vụ (Bất di bất dịch)
- **Single-user strict**: Chỉ 1 tài khoản duy nhất khớp `OWNER_EMAIL`. Đăng nhập bằng **mật khẩu đơn** (server tự ghép `OWNER_EMAIL` gọi `signInWithPassword`), **không dùng Magic Link / gửi email OTP**, và không làm lộ `OWNER_EMAIL` trong HTML trang `/login`. Mọi Server Component, Server Action và Route Handler đều phải gọi `requireOwner()` hoặc `requireOwnerForAction()` từ `src/lib/supabase/auth.ts`. Không mở đăng ký công khai, không link chia sẻ công khai, không dùng `service_role` ở client.
- **Tự động commit & push sau mỗi việc**: Sau khi hoàn thành bất kỳ yêu cầu sửa code nào và đã kiểm chứng xanh (`typecheck`, `lint`, và `build` khi cần), tự động stage các file code liên quan (bỏ qua file/thư mục dữ liệu ngoài code không liên quan), commit và push thẳng lên nhánh hiện tại **và** merge/push lên nhánh `main` trên GitHub để cập nhật `https://hanh-tutor.vercel.app/` mà **không cần hỏi xác nhận lại**.
- **Zero charts**: Cấm dùng mọi thư viện hoặc thành phần biểu đồ (radar, cột, đường, SVG chart). Mọi so sánh phải là bảng HTML/TanStack Table.
- **Zero audio recording/transcription**: Không tích hợp ghi âm hay speech-to-text. Nghe/nói nhập qua ghi chú text; audio đề thi chỉ lưu và gắn nhãn thủ công.
- **Ngôn ngữ**: Toàn bộ giao diện, nhãn, thông báo, báo cáo dùng tiếng Việt. Giữ tiếng Anh cho thuật ngữ chuyên môn (`Expected`, `Actual`, `CEFR`, `Vocabulary`, `Grammar`, `Listening`, `Speaking`, `Reading`, `Writing`), từ vựng, câu ví dụ và câu trích của học sinh.
- **Human-in-the-loop (từ MVP-1)**: Mọi dữ liệu AI sinh ra mặc định là `status = 'draft'` và không bao giờ tính vào tiến độ/báo cáo trước khi giáo viên bấm `"Duyệt"`.
- **Ẩn danh AI (từ MVP-1)**: Luôn thay tên thật học sinh (`full_name`) bằng `student_code` trước khi gửi prompt cho Gemini.

## 3. Quy ước TypeScript, React & Next.js 16
- **TypeScript**: `strict: true` và `noUncheckedIndexedAccess: true`. Cấm `any`, cấm ép kiểu `as` bừa bãi; validate mọi input và AI output bằng schema **Zod** dùng chung trong `src/lib/schemas/`.
- **Cache Components (`cacheComponents: true`)**:
  - Root layout (`src/app/layout.tsx`) không gọi `cookies()` trực tiếp.
  - Mọi Server Component đọc `cookies()` hoặc truy vấn DB theo session phải nằm bên trong ranh giới `<Suspense>`.
  - Request interception dùng `src/proxy.ts` (export hàm `proxy`), không dùng `middleware.ts` đã deprecated.
- **Performance & Clean code**:
  - Không dùng barrel file (`index.ts` re-export). Import trực tiếp từ module cụ thể.
  - Song song hóa các truy vấn độc lập bằng `Promise.all()`.
  - Tách component nhỏ (< ~180 dòng/file), dễ đọc, đặt `htmlFor` và nhãn rõ ràng, kích thước vùng chạm tối thiểu 44px trên mobile.
- **Supabase & Postgres**:
  - Bật RLS cho mọi bảng trong `public`, tách riêng policy `select`, `insert`, `update` (`using` + `with check`), `delete` cho role `authenticated`, dùng `(select auth.uid())`, không dùng `auth.role()`, không dùng `SECURITY DEFINER`, không đọc `user_metadata` để phân quyền.
  - Mọi khóa ngoại (`*_id`) và `owner_id` phải có index.
  - Bucket `tutor-files` luôn private; truy cập file chỉ qua signed URL ngắn hạn do server cấp.
- **Dependencies**: Không cài thêm gói npm mới ngoài danh sách đã chốt trong `SPEC.md` nếu chưa hỏi và được người dùng đồng ý.

## 4. Quy tắc định dạng Phiếu nhận xét Writing (PDF A4)
- Không hiển thị mã học sinh (`student_code`) và không hiển thị mã/tên bài trên phiếu PDF.
- Luôn hiển thị đầy đủ đề bài (`taskPrompt`), không cắt gọn.
- Không hiển thị điểm tổng (`.../20`), không hiển thị mức CEFR (cả tổng thể lẫn từng kỹ năng), và không hiển thị thanh tiêu chí (`Content`, `Giao tiếp`, `Mạch lạc`, `Ngôn ngữ` / `/5`) ở trên header.
- Phần **Lời nhắn của giáo viên** chỉ giữ lại khuyến nghị cho học sinh dạng bullet point (`• ...`), không kèm điểm số hay CEFR rating.
- Mọi câu nhận xét, trích dẫn, giải thích và cách sửa phải viết đầy đủ, tuyệt đối không cắt bằng dấu `...` hoặc `…`.
- Không hiển thị footer (bỏ dòng "Phiếu sửa bài...", "Khổ A4").
- Không dùng các cụm `"Checklist"`, `"B1 Prelim"` / `"B1 Preliminary"`, `"Ví dụ cụ thể"`.
- Không hiển thị các nhãn/từ nằm trong dấu ngoặc vuông `[...]` (ví dụ `[unclear_communication]`).
