import { useState } from 'react';
import {
  Moon,
  Sun,
  Monitor,
  Globe,
  Bell,
  Lock,
  CheckCircle2,
  RotateCcw,
  Save,
  Code2,
  Trash2,
  KeyRound,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Header } from '@/layout/Header';
import { SearchableSelect } from '@/components/SearchableSelect';
import type { AuthMode } from '@/types';
import { DEFAULT_THEME, getSavedTheme, applyTheme, type ThemeOption } from '@/lib/theme';
import { ForgotPasswordModal } from '@/components/ForgotPasswordModal';
import { useAuth } from '@/hooks/useAuth';
import { authApi, errorMessage } from '@/lib/api';

export type { ThemeOption };

interface SettingsPageProps {
  onBack: () => void;
  onGoLanding?: () => void;
  onGoAuth?: (mode: AuthMode) => void;
  onGoTopics?: () => void;
  onGoProfile?: () => void;
  onGoProgress?: () => void;
  onGoHistory?: () => void;
  onGoAdmin?: () => void;
  onGoSettings?: () => void;
  onGoLeague?: () => void;
  onLoggedOut?: () => void;
  onGoFlashcards?: () => void;
  onGoFlashcardLibrary?: () => void;
}

export type LanguageOption = 'vi' | 'en';

export function SettingsPage({
  onBack,
  onGoLanding,
  onGoAuth,
  onGoTopics,
  onGoProfile,
  onGoProgress,
  onGoHistory,
  onGoAdmin,
  onGoSettings,
  onGoLeague,
  onLoggedOut,
  onGoFlashcards,
  onGoFlashcardLibrary,
}: SettingsPageProps) {
  // ── State cài đặt ──
  const [theme, setTheme] = useState<ThemeOption>(getSavedTheme);

  const [language, setLanguage] = useState<LanguageOption>(() => {
    return (localStorage.getItem('app_language') as LanguageOption) || 'vi';
  });

  // Editor Settings
  const [editorFontSize, setEditorFontSize] = useState<string>(() => {
    return localStorage.getItem('app_editor_font') || '14px';
  });
  const [editorTabSize, setEditorTabSize] = useState<string>(() => {
    return localStorage.getItem('app_editor_tab') || '2';
  });
  const [autoComplete, setAutoComplete] = useState<boolean>(() => {
    return localStorage.getItem('app_auto_complete') !== 'false';
  });
  const [autoSaveDraft, setAutoSaveDraft] = useState<boolean>(() => {
    return localStorage.getItem('app_auto_save') !== 'false';
  });

  // Notifications Settings
  const [emailNotif, setEmailNotif] = useState<boolean>(() => {
    return localStorage.getItem('app_email_notif') !== 'false';
  });
  const [streakNotif, setStreakNotif] = useState<boolean>(() => {
    return localStorage.getItem('app_streak_notif') !== 'false';
  });
  const [reminderTime, setReminderTime] = useState<string>(() => {
    return localStorage.getItem('app_reminder_time') || '20:00';
  });

  // Privacy & Password
  const [isPublicProfile, setIsPublicProfile] = useState<boolean>(() => {
    return localStorage.getItem('app_public_profile') !== 'false';
  });
  const [currPassword, setCurrPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  // Quên mật khẩu hiện tại -> gửi link đặt lại tới email của tài khoản
  const [forgotOpen, setForgotOpen] = useState(false);
  const { user } = useAuth();

  // Active Tab
  const [activeTab, setActiveTab] = useState<'appearance' | 'editor' | 'notifications' | 'security'>('appearance');

  // Feedback banner
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Lưu tất cả cài đặt
  const handleSaveSettings = () => {
    // Chỉ áp dụng theme sau khi người dùng nhấn Lưu.
    applyTheme(theme);
    localStorage.setItem('app_theme', theme);
    localStorage.setItem('app_language', language);
    localStorage.setItem('app_editor_font', editorFontSize);
    localStorage.setItem('app_editor_tab', editorTabSize);
    localStorage.setItem('app_auto_complete', String(autoComplete));
    localStorage.setItem('app_auto_save', String(autoSaveDraft));
    localStorage.setItem('app_email_notif', String(emailNotif));
    localStorage.setItem('app_streak_notif', String(streakNotif));
    localStorage.setItem('app_reminder_time', reminderTime);
    localStorage.setItem('app_public_profile', String(isPublicProfile));

    setToastMsg('Đã lưu tất cả thay đổi cài đặt thành công!');
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Reset về mặc định
  const handleResetDefaults = () => {
    setTheme(DEFAULT_THEME);
    setLanguage('vi');
    setEditorFontSize('14px');
    setEditorTabSize('2');
    setAutoComplete(true);
    setAutoSaveDraft(true);
    setEmailNotif(true);
    setStreakNotif(true);
    setReminderTime('20:00');
    setIsPublicProfile(true);

    // Nút Mặc định khôi phục và lưu ngay các giá trị mặc định.
    applyTheme(DEFAULT_THEME);
    localStorage.setItem('app_theme', DEFAULT_THEME);
    localStorage.setItem('app_language', 'vi');
    localStorage.setItem('app_editor_font', '14px');
    localStorage.setItem('app_editor_tab', '2');
    localStorage.setItem('app_auto_complete', 'true');
    localStorage.setItem('app_auto_save', 'true');
    localStorage.setItem('app_email_notif', 'true');
    localStorage.setItem('app_streak_notif', 'true');
    localStorage.setItem('app_reminder_time', '20:00');
    localStorage.setItem('app_public_profile', 'true');

    setToastMsg('Đã khôi phục và lưu các cài đặt mặc định!');
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Đổi mật khẩu
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (!currPassword) {
      setPwError('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 32) {
      setPwError('Mật khẩu mới phải từ 8 đến 32 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Mật khẩu xác nhận không trùng khớp.');
      return;
    }

    setPwSaving(true);
    try {
      await authApi.changePassword(currPassword, newPassword);
      setCurrPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setToastMsg('Đã cập nhật mật khẩu mới thành công!');
      setTimeout(() => setToastMsg(null), 3500);
    } catch (err) {
      setPwError(errorMessage(err));
    } finally {
      setPwSaving(false);
    }
  };

  // Chỉ xóa các khóa cache do ứng dụng chủ động đặt tên; không xóa session/token.
  const handleClearCache = () => {
    const cachePrefixes = ['app_cache_', 'mnemonic_cache_'];
    let removedCount = 0;

    const removePrefixedKeys = (storage: Storage) => {
      const keys = Object.keys(storage);
      keys.forEach((key) => {
        if (cachePrefixes.some((prefix) => key.startsWith(prefix))) {
          storage.removeItem(key);
          removedCount += 1;
        }
      });
    };

    try {
      removePrefixedKeys(sessionStorage);
      removePrefixedKeys(localStorage);
      setToastMsg(
        removedCount > 0
          ? `Đã xóa ${removedCount} mục cache tạm của ứng dụng.`
          : 'Không tìm thấy dữ liệu cache tạm cần xóa.'
      );
    } catch {
      setToastMsg('Không thể xóa cache tạm. Vui lòng thử lại.');
    }
    setTimeout(() => setToastMsg(null), 3500);
  };

  return (
    <div className="site-shell">
      <Header
        onGoLanding={onGoLanding}
        onGoAuth={onGoAuth}
        onGoTopics={onGoTopics}
        onGoFlashcards={onGoFlashcards}
        onGoFlashcardLibrary={onGoFlashcardLibrary}
        onGoProfile={onGoProfile}
        onGoProgress={onGoProgress}
        onGoHistory={onGoHistory}
        onGoAdmin={onGoAdmin}
        onGoSettings={onGoSettings}
        onGoLeague={onGoLeague}
        onLoggedOut={onLoggedOut}
        activeView="settings"
      />

      <main className="history-page-main" style={{ maxWidth: '1000px', margin: '0 auto', padding: '32px 24px' }}>
        {/* Toast thông báo */}
        {toastMsg && (
          <div
            style={{
              position: 'fixed',
              top: '80px',
              right: '24px',
              zIndex: 9999,
              background: '#1e293b',
              border: '1px solid #3b82f6',
              color: '#38bdf8',
              padding: '12px 20px',
              borderRadius: '10px',
              boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '14px',
              fontWeight: 500,
            }}
          >
            <CheckCircle2 size={18} />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Tiêu đề */}
        <div style={{ marginBottom: '24px' }}>

          <div className="settings-header-row">
            <div>
              <h1 className="admin-page-title" style={{ margin: 0 }}>
                Cài Đặt Hệ Thống
              </h1>
              <p className="admin-page-sub" style={{ marginTop: '6px' }}>
                Tùy chỉnh giao diện, ngôn ngữ, môi trường lập trình và quyền riêng tư tài khoản.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                className="secondary-button"
                onClick={handleResetDefaults}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}
              >
                <RotateCcw size={14} /> Mặc định
              </button>

              <button
                className="primary-button"
                onClick={handleSaveSettings}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}
              >
                <Save size={14} /> Lưu cài đặt
              </button>
            </div>
          </div>
        </div>

        {/* Layout Bố cục Cài đặt 2 Cột */}
        <div className="settings-layout-grid">
          {/* Sidebar Menu Cài đặt */}
          <div
            className="admin-card-box"
            style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}
          >
            <button
              onClick={() => setActiveTab('appearance')}
              className={`user-dropdown-item ${activeTab === 'appearance' ? 'is-active' : ''}`}
              style={{ padding: '12px 14px', borderRadius: '8px', fontSize: '14px', justifyContent: 'flex-start' }}
            >
              <Moon size={17} /> Giao diện & Ngôn ngữ
            </button>

            <button
              onClick={() => setActiveTab('editor')}
              className={`user-dropdown-item ${activeTab === 'editor' ? 'is-active' : ''}`}
              style={{ padding: '12px 14px', borderRadius: '8px', fontSize: '14px', justifyContent: 'flex-start' }}
            >
              <Code2 size={17} /> Môi trường Soạn thảo
            </button>

            <button
              onClick={() => setActiveTab('notifications')}
              className={`user-dropdown-item ${activeTab === 'notifications' ? 'is-active' : ''}`}
              style={{ padding: '12px 14px', borderRadius: '8px', fontSize: '14px', justifyContent: 'flex-start' }}
            >
              <Bell size={17} /> Thông báo & Nhắc nhở
            </button>

            <button
              onClick={() => setActiveTab('security')}
              className={`user-dropdown-item ${activeTab === 'security' ? 'is-active' : ''}`}
              style={{ padding: '12px 14px', borderRadius: '8px', fontSize: '14px', justifyContent: 'flex-start' }}
            >
              <Lock size={17} /> Bảo mật & Tài khoản
            </button>
          </div>

          {/* Content Chi Tiết Theo Tab */}
          <div className="admin-card-box" style={{ padding: '24px' }}>
            {/* TAB 1: GIAO DIỆN & NGÔN NGỮ */}
            {activeTab === 'appearance' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
                    Chủ đề giao diện (Theme)
                  </h3>
                  <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                    Chọn giao diện hiển thị phù hợp với thị giác khi thực hành lập trình.
                  </p>

                  <div className="settings-theme-grid">
                    {/* Dark Theme Option */}
                    <div
                      onClick={() => setTheme('dark')}
                      style={{
                        padding: '16px',
                        borderRadius: '10px',
                        border: `2px solid ${theme === 'dark' ? '#3b82f6' : 'var(--border-divider)'}`,
                        background: '#090b10',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          background: '#1e293b',
                          color: '#38bdf8',
                          display: 'grid',
                          placeItems: 'center',
                          margin: '0 auto 10px',
                        }}
                      >
                        <Moon size={20} />
                      </div>
                      <div style={{ fontSize: '14px', fontWeight: 600, color: '#f1f5f9' }}>Giao diện Tối</div>
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>Dark Theme (Nền tối)</div>
                    </div>

                    {/* Light Theme Option */}
                    <div
                      onClick={() => setTheme('light')}
                      style={{
                        padding: '16px',
                        borderRadius: '10px',
                        border: `2px solid ${theme === 'light' ? '#3b82f6' : 'var(--border-divider)'}`,
                        background: '#f8fafc',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          background: '#e2e8f0',
                          color: '#0284c7',
                          display: 'grid',
                          placeItems: 'center',
                          margin: '0 auto 10px',
                        }}
                      >
                        <Sun size={20} />
                      </div>
                      <div style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>Giao diện Sáng</div>
                      <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>Light Theme (Nền sáng)</div>
                    </div>

                    {/* System Theme Option */}
                    <div
                      onClick={() => setTheme('system')}
                      style={{
                        padding: '16px',
                        borderRadius: '10px',
                        border: `2px solid ${theme === 'system' ? '#3b82f6' : 'var(--border-divider)'}`,
                        background: '#161b26',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          background: '#283248',
                          color: '#a78bfa',
                          display: 'grid',
                          placeItems: 'center',
                          margin: '0 auto 10px',
                        }}
                      >
                        <Monitor size={20} />
                      </div>
                      <div style={{ fontSize: '14px', fontWeight: 600, color: '#f1f5f9' }}>Theo hệ thống</div>
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>Tự động sync OS</div>
                    </div>
                  </div>
                </div>

                <div style={{ height: '1px', background: 'var(--border-divider)' }} />

                {/* Ngôn ngữ */}
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
                    Ngôn ngữ hiển thị (Language)
                  </h3>
                  <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                    Chọn ngôn ngữ ưu tiên cho giao diện người dùng và thuật ngữ bài tập.
                  </p>

                  <div style={{ width: '100%', maxWidth: '280px' }}>
                    <SearchableSelect
                      options={[
                        { label: '🇻🇳 Tiếng Việt (Việt Nam)', value: 'vi' },
                        { label: '🇺🇸 English (United States)', value: 'en' },
                      ]}
                      value={language}
                      onChange={(val) => setLanguage(val as LanguageOption)}
                      icon={<Globe size={15} />}
                      showSearch={false}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: MÔI TRƯỜNG SOẠN THẢO CODE */}
            {activeTab === 'editor' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
                    Cấu hình Trình Soạn Thảo (Code Editor)
                  </h3>
                  <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
                    Tùy chỉnh font chữ, độ thụt lề và tính năng hỗ trợ gõ code trong bài luyện tập.
                  </p>
                </div>

                <div className="settings-two-col">
                  <div>
                    <label style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: '8px' }}>
                      Kích thước font chữ (Font Size)
                    </label>
                    <SearchableSelect
                      options={[
                        { label: '12px (Nhỏ)', value: '12px' },
                        { label: '14px (Khuyên dùng)', value: '14px' },
                        { label: '16px (Vừa)', value: '16px' },
                        { label: '18px (Lớn)', value: '18px' },
                      ]}
                      value={editorFontSize}
                      onChange={(val) => setEditorFontSize(val)}
                      showSearch={false}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: '8px' }}>
                      Tab Size (Độ rộng Tab)
                    </label>
                    <SearchableSelect
                      options={[
                        { label: '2 Spaces (Mặc định)', value: '2' },
                        { label: '4 Spaces (Tiêu chuẩn Java/Python)', value: '4' },
                      ]}
                      value={editorTabSize}
                      onChange={(val) => setEditorTabSize(val)}
                      showSearch={false}
                    />
                  </div>
                </div>

                <div style={{ height: '1px', background: 'var(--border-divider)' }} />

                {/* Tự động gợi ý & Lưu draft */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <div>
                      <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        Tự động đóng ngoặc & gợi ý thông minh (Auto Bracket & Autocomplete)
                      </span>
                      <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                        Tự động hoàn thành dấu `()`, `{}` và hiển thị gợi ý cú pháp khi gõ code.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={autoComplete}
                      onChange={(e) => setAutoComplete(e.target.checked)}
                      style={{ width: '18px', height: '18px', accentColor: '#3b82f6', cursor: 'pointer' }}
                    />
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <div>
                      <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        Tự động lưu bản nháp mã nguồn (Auto-save Drafts)
                      </span>
                      <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                        Lưu tự động code bạn đang viết mỗi 5 giây để không lo mất bài khi lỡ tải lại trang.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={autoSaveDraft}
                      onChange={(e) => setAutoSaveDraft(e.target.checked)}
                      style={{ width: '18px', height: '18px', accentColor: '#3b82f6', cursor: 'pointer' }}
                    />
                  </label>
                </div>
              </div>
            )}

            {/* TAB 3: THÔNG BÁO & NHẮC NHỞ */}
            {activeTab === 'notifications' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
                    Thông Báo & Nhắc Nhở Học Tập
                  </h3>
                  <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
                    Quản lý kênh nhận thông báo và thiết lập chuỗi nhắc nhở luyện tập hàng ngày.
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <div>
                      <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        Nhận Email thông báo bài tập mới & Cập nhật hệ thống
                      </span>
                      <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                        Gửi email cho bạn mỗi khi Giáo viên/AI xuất bản bộ đề luyện tập mới.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={emailNotif}
                      onChange={(e) => setEmailNotif(e.target.checked)}
                      style={{ width: '18px', height: '18px', accentColor: '#3b82f6', cursor: 'pointer' }}
                    />
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <div>
                      <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        Nhắc nhở giữ chuỗi học tập (Streak Reminder)
                      </span>
                      <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                        Cảnh báo khi bạn chưa làm bài tập trong ngày để không bị đứt chuỗi Streak.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={streakNotif}
                      onChange={(e) => setStreakNotif(e.target.checked)}
                      style={{ width: '18px', height: '18px', accentColor: '#3b82f6', cursor: 'pointer' }}
                    />
                  </label>
                </div>

                {streakNotif && (
                  <div className="admin-card-box" style={{ padding: '14px 18px', width: '100%', maxWidth: '280px' }}>
                    <label className="auth-label" style={{ display: 'block', marginBottom: '6px' }}>
                      Thời gian nhắc nhở hàng ngày
                    </label>
                    <input
                      type="time"
                      value={reminderTime}
                      onChange={(e) => setReminderTime(e.target.value)}
                      className="admin-modal-input"
                    />
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: BẢO MẬT & TÀI KHOẢN */}
            {activeTab === 'security' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
                    Quyền Riêng Tư & Bảo Mật Mật Khẩu
                  </h3>
                  <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
                    Quản lý hiển thị hồ sơ cá nhân và đổi mật khẩu truy cập tài khoản.
                  </p>

                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <div>
                      <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        Công khai Tiến độ & Thành tích trên Bảng Xếp Hạng
                      </span>
                      <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                        Cho phép học viên khác nhìn thấy điểm số và các bài tập bạn đã hoàn thành.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={isPublicProfile}
                      onChange={(e) => setIsPublicProfile(e.target.checked)}
                      style={{ width: '18px', height: '18px', accentColor: '#3b82f6', cursor: 'pointer' }}
                    />
                  </label>
                </div>

                <div style={{ height: '1px', background: 'var(--border-divider)' }} />

                {/* Form Đổi Mật Khẩu */}
                <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '420px' }}>
                  <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                    Thay đổi mật khẩu tài khoản
                  </h4>

                  <div className="auth-field">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span className="auth-label">Mật khẩu hiện tại</span>
                      <button
                        type="button"
                        className="auth-forgot-link"
                        onClick={() => setForgotOpen(true)}
                        style={{ fontSize: '12.5px' }}
                      >
                        Quên mật khẩu?
                      </button>
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={currPassword}
                      required
                      onChange={(e) => setCurrPassword(e.target.value)}
                      placeholder="••••••••"
                      className="admin-modal-input"
                    />
                  </div>

                  <div className="auth-field">
                    <span className="auth-label">Mật khẩu mới</span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      required
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Từ 8 đến 32 ký tự"
                      className="admin-modal-input"
                    />
                  </div>

                  <div className="auth-field">
                    <span className="auth-label">Xác nhận mật khẩu mới</span>
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        required
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Nhập lại mật khẩu mới"
                        className="admin-modal-input"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 0, color: '#64748b' }}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  {pwError && (
                    <div
                      style={{
                        background: 'rgba(239,68,68,0.12)',
                        border: '1px solid rgba(239,68,68,0.3)',
                        borderRadius: '8px',
                        padding: '0.6rem 0.9rem',
                        fontSize: '0.85rem',
                        color: '#f87171',
                      }}
                    >
                      {pwError}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="primary-button"
                    disabled={pwSaving}
                    style={{ marginTop: '8px', width: 'fit-content', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <KeyRound size={14} /> {pwSaving ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
                  </button>
                </form>

                {/* Quên mật khẩu khi đã đăng nhập (vd. tài khoản tạo bằng Google chưa từng đặt mật khẩu) */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '16px',
                    flexWrap: 'wrap',
                    padding: '14px 16px',
                    borderRadius: '10px',
                    background: 'rgba(59, 130, 246, 0.08)',
                    border: '1px solid rgba(59, 130, 246, 0.15)',
                  }}
                >
                  <div style={{ flex: '1 1 260px' }}>
                    <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      Không nhớ mật khẩu hiện tại?
                    </span>
                    <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                      Gửi link đặt lại mật khẩu tới <strong>{user?.email ?? 'email của bạn'}</strong>. Tài khoản đăng
                      nhập bằng Google cũng có thể dùng cách này để tạo mật khẩu.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setForgotOpen(true)}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}
                  >
                    <KeyRound size={14} /> Gửi link đặt lại
                  </button>
                </div>

                <ForgotPasswordModal
                  isOpen={forgotOpen}
                  onClose={() => setForgotOpen(false)}
                  initialEmail={user?.email ?? ''}
                  lockEmail={!!user?.email}
                />

                <div style={{ height: '1px', background: 'var(--border-divider)' }} />

                {/* Xóa Cache & Dữ liệu bộ nhớ đệm */}
                <div>
                  <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#ef4444', marginBottom: '6px' }}>
                    Dọn dẹp bộ nhớ đệm (Clear App Cache)
                  </h4>
                  <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                    Chỉ xóa dữ liệu cache tạm do ứng dụng quản lý; không ảnh hưởng đến đăng nhập và cài đặt của bạn.
                  </p>
                  <button
                    type="button"
                    className="history-view-btn danger"
                    onClick={handleClearCache}
                    style={{ padding: '8px 16px', fontSize: '13px' }}
                  >
                    <Trash2 size={14} /> Xóa Cache tạm
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
