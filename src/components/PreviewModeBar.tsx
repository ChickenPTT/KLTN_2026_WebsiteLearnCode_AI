import { useState } from 'react';
import { ChevronDown, ChevronUp, Eye, RotateCcw, Shield, User as UserIcon, UserX } from 'lucide-react';
import { isPreviewMode } from '@/lib/appMode';
import { useAuth } from '@/hooks/useAuth';
import { resetPreviewStore } from '@/lib/previewMockApi';
import { contestApi } from '@/lib/contestApi';
import type { UserRole } from '@/data/mockAuth';
import type { View } from '@/types';
import type { AdminTab, LeagueSubTab } from '@/pages/admin/admin.types';

interface PreviewModeBarProps {
  currentView: View;
  currentAdminTab: AdminTab;
  currentLeagueSub: LeagueSubTab;
  currentSeasonMode: 'none' | 'edit' | 'view';
  onNavigate: (
    view: View,
    params?: {
      problemId?: string;
      adminTab?: AdminTab;
      leagueSub?: LeagueSubTab;
      seasonMode?: 'none' | 'edit' | 'view';
      seasonId?: string;
      flashcardSetId?: string;
    },
    previewRole?: UserRole | null,
  ) => void;
  onGoContest: (attemptId: number) => void;
}

const ROUTE_OPTIONS: { group: string; items: { value: string; label: string }[] }[] = [
  {
    group: 'User Views',
    items: [
      { value: 'landing', label: 'Landing Page (/)' },
      { value: 'auth', label: 'Auth / Login (/login)' },
      { value: 'onboarding', label: 'Onboarding (/onboarding)' },
      { value: 'self-rate', label: 'Assessment (/self-rate)' },
      { value: 'topics', label: 'Topics (/topics)' },
      { value: 'topic-detail', label: 'Topic Detail (/topics/array)' },
      { value: 'practice', label: 'Practice (/practice/1)' },
      { value: 'history', label: 'History (/history)' },
      { value: 'progress', label: 'Progress (/progress)' },
      { value: 'profile', label: 'Profile (/profile)' },
      { value: 'settings', label: 'Settings (/settings)' },
      { value: 'scoring-guide', label: 'Scoring Guide (/scoring-guide)' },
      { value: 'flashcards', label: 'Flashcards (/flashcards)' },
      { value: 'flashcard-detail', label: 'Flashcard Detail (/flashcards/1)' },
      { value: 'flashcard-library', label: 'Flashcard Library (/flashcards/library)' },
      { value: 'create-flashcard', label: 'Create Flashcard (/flashcards/new)' },
      { value: 'flashcard-match', label: 'Flashcard Match (/flashcards/1/match)' },
      { value: 'league', label: 'League (/league)' },
      { value: 'contest', label: 'Contest Arena (/contest)' },
    ],
  },
  {
    group: 'Admin Views',
    items: [
      { value: 'admin:dashboard', label: 'Admin Dashboard (/admin)' },
      { value: 'admin:users', label: 'Admin Users (/admin/users)' },
      { value: 'admin:problems', label: 'Admin Problems (/admin/problems)' },
      { value: 'admin:templates', label: 'Admin Templates (/admin/templates)' },
      { value: 'admin:generator', label: 'Admin AI Generator (/admin/generator)' },
      { value: 'admin:flashcards', label: 'Admin Flashcards (/admin/flashcards)' },
      { value: 'admin:league:overview', label: 'Admin League Overview' },
      { value: 'admin:league:seasons', label: 'Admin League Seasons' },
      { value: 'admin:league:season-edit', label: 'Admin Season Config (Edit)' },
      { value: 'admin:league:season-view', label: 'Admin Season Config (View)' },
      { value: 'admin:league:leaderboard', label: 'Admin League Leaderboard' },
      { value: 'admin:league:summary', label: 'Admin League Summary' },
      { value: 'admin:logs', label: 'Admin Audit Logs (/admin/logs)' },
      { value: 'admin:profile', label: 'Admin Profile (/admin/profile)' },
    ],
  },
];

export function PreviewModeBar({
  currentView,
  currentAdminTab,
  currentLeagueSub,
  currentSeasonMode,
  onNavigate,
  onGoContest,
}: PreviewModeBarProps) {
  const { user, switchPreviewAccount } = useAuth();
  const [expanded, setExpanded] = useState(false);

  if (!isPreviewMode) return null;

  const currentRoleLabel =
    user?.role === 'admin'
      ? 'Admin'
      : user?.role === 'teacher'
        ? 'Giảng viên'
        : user?.role === 'student'
          ? 'Sinh viên'
          : 'Khách';

  const handleSwitchRole = (role: UserRole | null) => {
    switchPreviewAccount(role);
    if (!role) {
      if (['admin', 'profile', 'settings', 'progress', 'history', 'create-flashcard', 'contest', 'onboarding', 'self-rate', 'result'].includes(currentView)) {
        onNavigate('landing', {}, null);
      }
      return;
    }
    if (role === 'admin' || role === 'teacher') {
      onNavigate('admin', { adminTab: currentView === 'admin' ? currentAdminTab : 'dashboard' }, role);
    } else if (currentView === 'admin' || currentView === 'auth' || currentView === 'forbidden') {
      onNavigate('topics', {}, role);
    }
  };

  const handleJumpRoute = async (val: string) => {
    if (!val) return;
    if (val.startsWith('admin:')) {
      const nextRole: UserRole = user?.role === 'teacher' ? 'teacher' : 'admin';
      if (user?.role !== 'admin' && user?.role !== 'teacher') {
        switchPreviewAccount('admin');
      }
      const [, tab, sub] = val.split(':');
      if (tab === 'league') {
        if (sub === 'season-edit') {
          onNavigate('admin', { adminTab: 'league', leagueSub: 'seasons', seasonMode: 'edit', seasonId: '1' }, nextRole);
        } else if (sub === 'season-view') {
          onNavigate('admin', { adminTab: 'league', leagueSub: 'seasons', seasonMode: 'view', seasonId: '1' }, nextRole);
        } else {
          onNavigate('admin', { adminTab: 'league', leagueSub: (sub as LeagueSubTab) ?? 'overview', seasonMode: 'none' }, nextRole);
        }
      } else {
        onNavigate('admin', { adminTab: (tab as AdminTab) ?? 'dashboard', seasonMode: 'none' }, nextRole);
      }
      return;
    }

    if (val === 'auth') {
      switchPreviewAccount(null);
      onNavigate('auth', {}, null);
      return;
    }

    let nextRole: UserRole | null = user?.role ?? null;
    const needsStudent = ['onboarding', 'self-rate', 'history', 'progress', 'profile', 'settings', 'create-flashcard', 'contest'];
    if (needsStudent.includes(val) && (!user || user.role !== 'student')) {
      switchPreviewAccount('student');
      nextRole = 'student';
    } else if (!user && val !== 'landing') {
      switchPreviewAccount('student');
      nextRole = 'student';
    } else if ((user?.role === 'admin' || user?.role === 'teacher') && (val === 'landing' || val === 'topics')) {
      switchPreviewAccount('student');
      nextRole = 'student';
    }

    if (val === 'practice') {
      onNavigate('practice', { problemId: '1' }, nextRole);
      return;
    }
    if (val === 'flashcard-detail' || val === 'flashcard-match') {
      onNavigate(val as View, { flashcardSetId: '1' }, nextRole);
      return;
    }
    if (val === 'contest') {
      const attempt = await contestApi.start();
      onGoContest(attempt.id);
      return;
    }
    onNavigate(val as View, {}, nextRole);
  };

  const selectedRouteValue =
    currentView === 'admin'
      ? currentAdminTab === 'league'
        ? currentLeagueSub === 'seasons' && currentSeasonMode === 'edit'
          ? 'admin:league:season-edit'
          : currentLeagueSub === 'seasons' && currentSeasonMode === 'view'
            ? 'admin:league:season-view'
            : `admin:league:${currentLeagueSub}`
        : `admin:${currentAdminTab}`
      : currentView;

  return (
    <div
      style={{
        position: 'fixed',
        right: '14px',
        bottom: '14px',
        zIndex: 9999,
        fontFamily: 'var(--font-sans, Arial, Helvetica, sans-serif)',
      }}
    >
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          title="Mở bảng điều khiển Frontend Preview Mode"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 13px',
            borderRadius: '999px',
            border: '1px solid rgba(139, 92, 246, 0.55)',
            background: 'rgba(15, 23, 42, 0.92)',
            color: '#e9d5ff',
            fontSize: '12px',
            fontWeight: 700,
            boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
            cursor: 'pointer',
            backdropFilter: 'blur(8px)',
          }}
        >
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: '#a855f7',
              display: 'inline-block',
            }}
          />
          <span>Preview Mode · {currentRoleLabel}</span>
          <ChevronUp size={14} />
        </button>
      ) : (
        <div
          style={{
            width: 'min(340px, calc(100vw - 28px))',
            borderRadius: '14px',
            border: '1px solid rgba(139, 92, 246, 0.45)',
            background: 'rgba(15, 23, 42, 0.96)',
            color: '#f1f5f9',
            padding: '12px',
            boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
            backdropFilter: 'blur(10px)',
            fontSize: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: '#c4b5fd' }}>
              <Eye size={14} />
              <span>FRONTEND PREVIEW MODE</span>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                padding: '2px',
              }}
              title="Thu gọn"
            >
              <ChevronDown size={16} />
            </button>
          </div>

          <p style={{ margin: '0 0 10px', fontSize: '11px', color: '#94a3b8', lineHeight: 1.4 }}>
            Đang dùng <strong>Mock Data</strong> (không gọi Backend). Chấm code, AI &amp; thi đấu chỉ là mô phỏng cục bộ.
          </p>

          <div style={{ marginBottom: '10px' }}>
            <div style={{ fontSize: '11px', color: '#cbd5e1', fontWeight: 600, marginBottom: '5px' }}>
              Chuyển nhanh tài khoản ({currentRoleLabel}):
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
              <button
                type="button"
                onClick={() => handleSwitchRole('student')}
                style={{
                  padding: '5px 4px',
                  borderRadius: '8px',
                  border: user?.role === 'student' ? '1px solid #3b82f6' : '1px solid #334155',
                  background: user?.role === 'student' ? 'rgba(59,130,246,0.22)' : '#1e293b',
                  color: '#e2e8f0',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '3px',
                }}
              >
                <UserIcon size={11} /> SV
              </button>
              <button
                type="button"
                onClick={() => handleSwitchRole('teacher')}
                style={{
                  padding: '5px 4px',
                  borderRadius: '8px',
                  border: user?.role === 'teacher' ? '1px solid #10b981' : '1px solid #334155',
                  background: user?.role === 'teacher' ? 'rgba(16,185,129,0.22)' : '#1e293b',
                  color: '#e2e8f0',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                GV
              </button>
              <button
                type="button"
                onClick={() => handleSwitchRole('admin')}
                style={{
                  padding: '5px 4px',
                  borderRadius: '8px',
                  border: user?.role === 'admin' ? '1px solid #a855f7' : '1px solid #334155',
                  background: user?.role === 'admin' ? 'rgba(168,85,247,0.25)' : '#1e293b',
                  color: '#e2e8f0',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '3px',
                }}
              >
                <Shield size={11} /> Admin
              </button>
              <button
                type="button"
                onClick={() => handleSwitchRole(null)}
                style={{
                  padding: '5px 4px',
                  borderRadius: '8px',
                  border: !user ? '1px solid #f59e0b' : '1px solid #334155',
                  background: !user ? 'rgba(245,158,11,0.2)' : '#1e293b',
                  color: '#e2e8f0',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '3px',
                }}
              >
                <UserX size={11} /> Khách
              </button>
            </div>
          </div>

          <div style={{ marginBottom: '10px' }}>
            <label style={{ display: 'block', fontSize: '11px', color: '#cbd5e1', fontWeight: 600, marginBottom: '4px' }}>
              Đi tới màn hình (User / Admin):
            </label>
            <select
              value={selectedRouteValue}
              onChange={(e) => {
                void handleJumpRoute(e.target.value);
              }}
              style={{
                width: '100%',
                padding: '6px 8px',
                borderRadius: '8px',
                border: '1px solid #334155',
                background: '#0f172a',
                color: '#f8fafc',
                fontSize: '12px',
              }}
            >
              {ROUTE_OPTIONS.map((grp) => (
                <optgroup key={grp.group} label={grp.group}>
                  {grp.items.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              resetPreviewStore();
              window.location.reload();
            }}
            style={{
              width: '100%',
              padding: '6px 10px',
              borderRadius: '8px',
              border: '1px solid #334155',
              background: '#1e293b',
              color: '#cbd5e1',
              fontSize: '11px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <RotateCcw size={12} /> Khôi phục Mock Data ban đầu
          </button>
        </div>
      )}
    </div>
  );
}
