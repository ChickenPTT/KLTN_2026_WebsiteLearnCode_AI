/**
 * Cấu hình chế độ chạy Frontend:
 * - 'preview': Bật bằng VITE_APP_MODE=preview — chạy độc lập bằng dữ liệu Mock, không gọi Backend.
 * - 'api' (mặc định): Kết nối Backend Spring Boot thật như hiện tại.
 */
export type AppMode = 'preview' | 'api';

const rawMode = (import.meta.env.VITE_APP_MODE ?? '').trim().toLowerCase();

export const APP_MODE: AppMode = rawMode === 'preview' ? 'preview' : 'api';
export const isPreviewMode: boolean = APP_MODE === 'preview';
