# Mnemonic — Luyện code theo năng lực (Frontend)

Giao diện web của hệ thống **Mnemonic**, nền tảng luyện lập trình theo năng lực: người học tự đánh giá trình độ, luyện bài theo chủ đề, nộp code và được chấm tự động, học bằng flashcard và thi đấu theo mùa giải (league).

> Đây là repo **Frontend**. Backend (Spring Boot) được nằm ở repo riêng

## Tính năng chính

**Người học**
- Đăng ký / đăng nhập (email + mật khẩu, Google), khôi phục mật khẩu
- Tự đánh giá trình độ theo chủ đề (onboarding) và theo dõi tiến độ
- Luyện bài theo chủ đề với trình soạn thảo code (Monaco Editor), nộp bài và xem kết quả chấm
- Lịch sử nộp bài, bảng tiến độ
- Flashcard: học, ghép thẻ, tự tạo bộ thẻ
- League / Contest: thi đấu theo mùa, bảng xếp hạng, huy hiệu, phần thưởng

**Quản trị / Giảng viên**
- Dashboard thống kê
- Quản lý bài tập, template, sinh đề tự động, import từ Excel
- Quản lý người dùng, flashcard, mùa giải / contest, nhật ký hệ thống (audit log)

## Công nghệ

React 18 · TypeScript · Vite · Tailwind CSS · Monaco Editor · Lucide Icons · Docker + Caddy

## Yêu cầu

- Node.js 20 trở lên (Docker build dùng Node 22)
- npm

## Cài đặt

```bash
git clone <link-repo-frontend>
cd DATN_FE
npm install
```

## Chạy dự án

Frontend có **2 chế độ chạy**, chọn bằng biến `VITE_APP_MODE`.

### Cách 1 — Preview mode (không cần backend)

Dùng dữ liệu mẫu có sẵn trong code, phù hợp để xem giao diện nhanh.

Tạo file `.env.local` ở thư mục gốc:

```env
VITE_APP_MODE=preview
```

Chạy:

```bash
npm run dev
```

Mở http://localhost:5173. Trong preview mode có thanh công cụ để chuyển nhanh giữa các vai trò, hoặc đăng nhập bằng tài khoản demo:

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Sinh viên | `student@demo.com` | `demo1234` |
| Giảng viên | `teacher@demo.com` | `demo1234` |
| Quản trị viên | `admin@demo.com` | `demo1234` |

> Dữ liệu ở preview mode chỉ là dữ liệu giả lập, không được lưu lại lên máy chủ.

### Cách 2 — API mode (kết nối backend thật)

1. Chạy backend Spring Boot tại `http://localhost:8080` (xem hướng dẫn ở repo backend).
2. Tạo file `.env.local` (hoặc để trống `VITE_APP_MODE`):

```env
VITE_APP_MODE=api
VITE_GOOGLE_CLIENT_ID=<google-oauth-client-id>   # tuỳ chọn, bỏ trống thì ẩn nút đăng nhập Google
```

3. Chạy:

```bash
npm run dev
```

Khi chạy dev, mọi request `/api/*` được Vite proxy sang `http://localhost:8080` (cấu hình trong `vite.config.ts`).

## Biến môi trường

| Biến | Mô tả | Mặc định |
|---|---|---|
| `VITE_APP_MODE` | `preview` (dữ liệu mẫu) hoặc `api` (backend thật) | `api` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Client ID (công khai). Bỏ trống thì ẩn nút Google | — |
| `VITE_API_BASE_URL` | Địa chỉ gốc của API. Bỏ trống thì gọi `/api` cùng domain | — |

Mẫu cấu hình xem ở `.env.local.example`. File `.env.local` đã nằm trong `.gitignore`, không được commit.

## Các lệnh npm

| Lệnh | Tác dụng |
|---|---|
| `npm run dev` | Chạy môi trường phát triển |
| `npm run build` | Build bản production vào thư mục `dist/` |
| `npm run preview` | Chạy thử bản build |
| `npm run lint` | Kiểm tra ESLint |
| `npm run typecheck` | Kiểm tra kiểu TypeScript |
| `npm test` | Chạy test |

## Build & triển khai bằng Docker

`Dockerfile` build file tĩnh rồi dùng **Caddy** phục vụ, đồng thời chuyển tiếp `/api/*` sang backend (cùng domain nên cookie refresh token hoạt động).

```bash
docker build \
  --build-arg VITE_GOOGLE_CLIENT_ID=<google-client-id> \
  -t mnemonic-fe .

docker run -p 80:80 \
  -e BACKEND_HOST=<host-backend>:8080 \
  mnemonic-fe
```

| Biến runtime | Mô tả | Mặc định |
|---|---|---|
| `SITE_ADDRESS` | Để trống: chạy HTTP cổng 80. Điền tên miền: Caddy tự lấy HTTPS (Let's Encrypt) | `:80` |
| `BACKEND_HOST` | Địa chỉ backend để Caddy chuyển tiếp `/api/*` | `backend:8080` |

## Cấu trúc thư mục

```
src/
├── components/   Thành phần dùng chung (modal, menu, route guard...)
├── hooks/        Auth và các hook dữ liệu
├── layout/       Header, Footer
├── lib/          Gọi API, tiện ích, chế độ preview
├── data/         Dữ liệu mẫu cho preview mode
├── pages/
│   ├── user/     Trang của người học (kèm league/)
│   └── admin/    Trang quản trị
└── styles/       Design tokens (light/dark)
tests/            Test
scripts/          Script chạy test
```

## Ghi chú

- Access token chỉ lưu trong bộ nhớ, refresh token nằm trong cookie httpOnly do backend cấp.
- Giao diện hỗ trợ light / dark theme.