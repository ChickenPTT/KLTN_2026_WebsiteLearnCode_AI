import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Mail, X } from 'lucide-react';
import { authApi, errorMessage } from '@/lib/api';
import { isPreviewMode } from '@/lib/appMode';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Email điền sẵn (lấy từ ô đăng nhập hoặc tài khoản đang đăng nhập) */
  initialEmail?: string;
  /** Đã đăng nhập: khóa ô email, chỉ gửi tới email của tài khoản */
  lockEmail?: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Bảng "Quên mật khẩu": nhập email -> hệ thống gửi link đặt lại mật khẩu tới hộp thư.
 * Dùng ở trang Đăng nhập và ở Cài đặt > Bảo mật & Tài khoản.
 */
export function ForgotPasswordModal({ isOpen, onClose, initialEmail = '', lockEmail = false }: ForgotPasswordModalProps) {
  const [email, setEmail] = useState(initialEmail);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [expiresIn, setExpiresIn] = useState(30);
  const [resendIn, setResendIn] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Mỗi lần mở lại bảng: điền lại email, quay về bước nhập email
  useEffect(() => {
    if (!isOpen) return;
    setEmail(initialEmail);
    setSentTo(null);
    setError(null);
  }, [isOpen, initialEmail]);

  // Đếm ngược nút "Gửi lại"
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  // Esc để đóng
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    const target = email.trim();
    if (!EMAIL_RE.test(target)) {
      setError('Vui lòng nhập email hợp lệ.');
      return;
    }
    setSending(true);
    try {
      const res = await authApi.forgotPassword(target);
      setSentTo(target);
      setExpiresIn(res.expiresInMinutes);
      setResendIn(res.resendAfterSeconds);
    } catch (err) {
      setError(errorMessage(err, 'Không gửi được email, vui lòng thử lại sau.'));
    } finally {
      setSending(false);
    }
  };

  const iconCircle = (bg: string) => ({
    width: 60,
    height: 60,
    borderRadius: '50%',
    background: bg,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 14px',
  });

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div
        className="submit-result-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="forgot-title"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 440, width: 'calc(100% - 32px)', textAlign: 'center' }}
      >
        <button className="dialog-close" onClick={onClose} aria-label="Đóng">
          <X size={18} />
        </button>

        {!sentTo ? (
          <>
            <div style={iconCircle('linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)')}>
              <KeyRound size={26} color="#fff" />
            </div>
            <h2 id="forgot-title" className="submit-result-title" style={{ fontSize: 20, marginBottom: 8 }}>
              Quên mật khẩu?
            </h2>
            <p className="submit-result-sub" style={{ marginBottom: 18 }}>
              {lockEmail
                ? 'Chúng tôi sẽ gửi một đường link đặt lại mật khẩu tới email của tài khoản này.'
                : 'Nhập email bạn đã dùng để đăng ký. Chúng tôi sẽ gửi một đường link để bạn tạo mật khẩu mới.'}
            </p>

            <form onSubmit={send} style={{ textAlign: 'left' }}>
              <label className="auth-field">
                <span className="auth-label">Email</span>
                <div className="auth-input-wrap">
                  <Mail size={17} className="auth-input-icon" />
                  <input
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    autoFocus={!lockEmail}
                    value={email}
                    readOnly={lockEmail}
                    onChange={(e) => setEmail(e.target.value)}
                    style={lockEmail ? { opacity: 0.75, cursor: 'not-allowed' } : undefined}
                    required
                  />
                </div>
              </label>

              {error && (
                <div
                  style={{
                    background: 'rgba(239,68,68,0.12)',
                    border: '1px solid rgba(239,68,68,0.3)',
                    borderRadius: 8,
                    padding: '0.6rem 0.9rem',
                    marginTop: 12,
                    fontSize: '0.85rem',
                    color: '#f87171',
                  }}
                >
                  {error}
                </div>
              )}

              <button type="submit" className="auth-submit" disabled={sending} style={{ width: '100%', marginTop: 16 }}>
                {sending ? 'Đang gửi...' : 'Gửi link đặt lại mật khẩu'}
              </button>
            </form>
          </>
        ) : (
          <>
            <div style={iconCircle('linear-gradient(135deg, #22c55e 0%, #16a34a 100%)')}>
              <CheckCircle2 size={28} color="#fff" />
            </div>
            <h2 id="forgot-title" className="submit-result-title" style={{ fontSize: 20, marginBottom: 8 }}>
              Kiểm tra hộp thư của bạn
            </h2>
            <p className="submit-result-sub" style={{ marginBottom: 14 }}>
              {isPreviewMode
                ? `[Preview Mode — Mô phỏng] Không có email thật nào được gửi tới ${sentTo}.`
                : `${lockEmail ? 'Đã gửi' : 'Nếu email này đã đăng ký tài khoản, chúng tôi đã gửi'} link đặt lại mật khẩu tới ${sentTo}.`}
            </p>
            <ul
              style={{
                textAlign: 'left',
                fontSize: 13,
                lineHeight: 1.6,
                padding: '12px 14px 12px 30px',
                margin: '0 0 18px',
                borderRadius: 10,
                background: 'rgba(59, 130, 246, 0.08)',
                border: '1px solid rgba(59, 130, 246, 0.15)',
                color: 'inherit',
              }}
            >
              <li>Link có hiệu lực trong <strong>{expiresIn} phút</strong> và chỉ dùng được một lần.</li>
              <li>Không thấy email? Hãy xem thêm thư mục <strong>Spam</strong> hoặc <strong>Quảng cáo</strong>.</li>
              <li>Sau khi đổi mật khẩu, tài khoản sẽ được đăng xuất khỏi mọi thiết bị.</li>
            </ul>

            {error && (
              <div style={{ color: '#f87171', fontSize: 13, marginBottom: 12 }}>{error}</div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="secondary-button"
                onClick={() => send()}
                disabled={sending || resendIn > 0}
                style={{ flex: 1, opacity: sending || resendIn > 0 ? 0.6 : 1 }}
              >
                {sending ? 'Đang gửi...' : resendIn > 0 ? `Gửi lại (${resendIn}s)` : 'Gửi lại email'}
              </button>
              <button type="button" className="primary-button" onClick={onClose} style={{ flex: 1 }}>
                Đã hiểu
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
