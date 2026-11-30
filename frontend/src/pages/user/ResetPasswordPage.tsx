import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronRight, Eye, EyeOff, Lock } from 'lucide-react';
import { Brand } from '@/components/Brand';
import { ForgotPasswordModal } from '@/components/ForgotPasswordModal';
import { authApi, errorMessage } from '@/lib/api';

interface ResetPasswordPageProps {
  onBack: () => void;
  /** Đặt lại xong (hoặc link hỏng) -> sang trang đăng nhập */
  onGoLogin: () => void;
  /** Gọi sau khi đổi mật khẩu thành công (vd. xóa phiên đăng nhập đang có trên máy này) */
  onResetDone?: () => Promise<void> | void;
}

/** Lấy token từ link trong email: .../reset-password?token=xxx (link cũ dạng #reset-password?token=xxx vẫn đọc được) */
function readTokenFromUrl(): string {
  const fromQuery = new URLSearchParams(window.location.search).get('token');
  if (fromQuery) return fromQuery;
  const hash = window.location.hash;
  const q = hash.indexOf('?');
  if (q < 0) return '';
  return new URLSearchParams(hash.slice(q + 1)).get('token') ?? '';
}

type Status = 'checking' | 'invalid' | 'ready' | 'done';

export function ResetPasswordPage({ onBack, onGoLogin, onResetDone }: ResetPasswordPageProps) {
  // Đọc token ngay lần render đầu (trước khi router viết lại địa chỉ trang)
  const [token] = useState(readTokenFromUrl);
  const [status, setStatus] = useState<Status>(token ? 'checking' : 'invalid');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  // Link hỏng/hết hạn -> mở bảng Quên mật khẩu để xin link mới ngay tại đây
  const [forgotOpen, setForgotOpen] = useState(false);
  const [error, setError] = useState<string | null>(
    token ? null : 'Đường link không đầy đủ. Hãy mở lại link trong email hoặc yêu cầu link mới.',
  );

  useEffect(() => {
    // Xóa token khỏi thanh địa chỉ để không lưu lại trong lịch sử trình duyệt
    window.history.replaceState(window.history.state, '', '/reset-password');
    if (!token) return;
    let cancelled = false;
    authApi
      .verifyResetToken(token)
      .then((res) => {
        if (cancelled) return;
        setMaskedEmail(res.maskedEmail);
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(errorMessage(err, 'Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.'));
        setStatus('invalid');
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8 || password.length > 32) {
      setError('Mật khẩu phải từ 8 đến 32 ký tự.');
      return;
    }
    if (password !== confirm) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setSaving(true);
    try {
      await authApi.resetPassword(token, password);
      setPassword('');
      setConfirm('');
      await onResetDone?.();
      setStatus('done');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const errorBox = error && (
    <div
      style={{
        background: 'rgba(239,68,68,0.12)',
        border: '1px solid rgba(239,68,68,0.3)',
        borderRadius: 8,
        padding: '0.6rem 0.9rem',
        marginBottom: '0.75rem',
        fontSize: '0.85rem',
        color: '#f87171',
      }}
    >
      {error}
    </div>
  );

  return (
    <div className="auth-shell">
      <div className="auth-visual">
        <div className="auth-visual-glow" />
        <div className="auth-visual-content">
          <Brand size={26} />
          <h2 className="auth-visual-title">
            Lấy lại quyền<br />truy cập tài khoản
          </h2>
          <p className="auth-visual-copy">
            Tạo mật khẩu mới để tiếp tục hành trình luyện code. Vì an toàn, mọi thiết bị đang đăng nhập
            sẽ được đăng xuất sau khi bạn đổi mật khẩu.
          </p>
        </div>
      </div>

      <div className="auth-form-side">
        <button className="auth-back" onClick={onBack}>
          <ArrowLeft size={18} /> Về trang chủ
        </button>

        <div className="auth-form-wrap">
          {status === 'checking' && (
            <>
              <h2 className="auth-form-title">Đặt lại mật khẩu</h2>
              <p className="auth-form-sub">Đang kiểm tra đường link...</p>
            </>
          )}

          {status === 'invalid' && (
            <>
              <div style={{ color: '#f59e0b', marginBottom: 12 }}>
                <AlertTriangle size={40} />
              </div>
              <h2 className="auth-form-title">Link không dùng được</h2>
              <p className="auth-form-sub">Link có thể đã hết hạn, đã được dùng hoặc đã có link mới hơn.</p>
              {errorBox}
              <button type="button" className="auth-submit" onClick={() => setForgotOpen(true)} style={{ width: '100%' }}>
                Gửi lại link mới <ChevronRight size={17} />
              </button>
              <p className="auth-switch">
                Nhớ ra mật khẩu rồi?
                <button type="button" onClick={onGoLogin}>Đăng nhập</button>
              </p>
            </>
          )}

          {status === 'ready' && (
            <>
              <h2 className="auth-form-title">Tạo mật khẩu mới</h2>
              <p className="auth-form-sub">
                Cho tài khoản <strong>{maskedEmail}</strong>
              </p>
              {errorBox}
              <form className="auth-form" onSubmit={handleSubmit}>
                <label className="auth-field">
                  <span className="auth-label">Mật khẩu mới</span>
                  <div className="auth-input-wrap">
                    <Lock size={17} className="auth-input-icon" />
                    <input
                      type={show ? 'text' : 'password'}
                      placeholder="Từ 8 đến 32 ký tự"
                      autoComplete="new-password"
                      autoFocus
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={8}
                      maxLength={32}
                    />
                    <button
                      type="button"
                      className="auth-eye"
                      onClick={() => setShow(!show)}
                      aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {show ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </label>

                <label className="auth-field">
                  <span className="auth-label">Xác nhận mật khẩu mới</span>
                  <div className="auth-input-wrap">
                    <Lock size={17} className="auth-input-icon" />
                    <input
                      type={show ? 'text' : 'password'}
                      placeholder="Nhập lại mật khẩu mới"
                      autoComplete="new-password"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      required
                      minLength={8}
                      maxLength={32}
                    />
                  </div>
                </label>

                <button type="submit" className="auth-submit" disabled={saving}>
                  {saving ? 'Đang lưu...' : 'Đổi mật khẩu'} <ChevronRight size={17} />
                </button>
              </form>
            </>
          )}

          {status === 'done' && (
            <>
              <div style={{ color: '#22c55e', marginBottom: 12 }}>
                <CheckCircle2 size={44} />
              </div>
              <h2 className="auth-form-title">Đổi mật khẩu thành công</h2>
              <p className="auth-form-sub">
                Bạn đã có thể đăng nhập bằng mật khẩu mới. Các thiết bị khác đã được đăng xuất.
              </p>
              <button type="button" className="auth-submit" onClick={onGoLogin} style={{ width: '100%' }}>
                Đăng nhập ngay <ChevronRight size={17} />
              </button>
            </>
          )}
        </div>
      </div>

      <ForgotPasswordModal isOpen={forgotOpen} onClose={() => setForgotOpen(false)} />
    </div>
  );
}
