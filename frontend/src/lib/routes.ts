/**
 * QUY TẮC ĐỊA CHỈ (URL) CỦA TOÀN BỘ WEBSITE — sửa URL chỉ cần sửa file này.
 *
 * Mỗi trang (View) có 1 địa chỉ "sạch", không dùng dấu #:
 *   landing            /
 *   auth               /login  hoặc  /register
 *   reset-password     /reset-password?token=...
 *   topics             /topics
 *   topic-detail       /topics/:slug
 *   practice           /practice/:problemId?topic=:slug
 *   flashcards         /flashcards
 *   flashcard-library  /flashcards/library
 *   create-flashcard   /flashcards/new
 *   flashcard-detail   /flashcards/:setId
 *   flashcard-match    /flashcards/:setId/match        (setId có thể là "12,15,20")
 *   admin              /admin  |  /admin/:tab  |  /admin/league/:sub
 *                      /admin/league/seasons/new | /admin/league/seasons/:id | /admin/league/seasons/:id/edit
 *   forbidden          /forbidden
 *   Các trang còn lại: /<tên view>  (vd. /profile, /settings, /scoring-guide)
 *
 * Hai hàm chính:
 *   buildPath(view, params)  -> chuỗi địa chỉ để đưa lên thanh địa chỉ
 *   parseLocation(location)  -> đọc địa chỉ hiện tại ra view + tham số
 * Link cũ dạng "/#practice?problem=x" vẫn được đọc (parseLegacyHash) rồi tự đổi sang địa chỉ mới.
 */
import type { AuthMode, View } from '@/types';
import type { AdminTab, LeagueSubTab } from '@/pages/admin/admin.types';

export type SeasonMode = 'none' | 'edit' | 'view';

export interface RouteParams {
  problemId?: string;
  topicSlug?: string;
  authMode?: AuthMode;
  adminTab?: AdminTab;
  leagueSub?: LeagueSubTab;
  seasonMode?: SeasonMode;
  seasonId?: string;
  flashcardSetId?: string;
}

export interface ParsedRoute extends RouteParams {
  view: View;
}

/** Trang có địa chỉ đơn giản: /<đoạn> <-> view */
const SIMPLE_VIEWS: Partial<Record<View, string>> = {
  'reset-password': 'reset-password',
  onboarding: 'onboarding',
  'self-rate': 'self-rate',
  quiz: 'quiz',
  result: 'result',
  topics: 'topics',
  profile: 'profile',
  progress: 'progress',
  history: 'history',
  settings: 'settings',
  'scoring-guide': 'scoring-guide',
  league: 'league',
  contest: 'contest',
  flashcards: 'flashcards',
  forbidden: 'forbidden',
};

const ADMIN_TABS: AdminTab[] = ['dashboard', 'users', 'problems', 'templates', 'generator', 'flashcards', 'league', 'logs', 'profile'];
const LEAGUE_SUBS: LeagueSubTab[] = ['overview', 'seasons', 'leaderboard', 'summary'];

/** Mã hóa 1 đoạn đường dẫn, giữ nguyên dấu phẩy cho danh sách id bộ thẻ ("12,15,20") */
const seg = (s: string) => encodeURIComponent(s).replace(/%2C/gi, ',');

// ── Tạo địa chỉ từ view ──────────────────────────────────────────────────────
export function buildPath(view: View, p: RouteParams = {}): string {
  switch (view) {
    case 'landing':
      return '/';
    case 'auth':
      return p.authMode === 'signup' ? '/register' : '/login';
    case 'topic-detail':
      return p.topicSlug ? `/topics/${seg(p.topicSlug)}` : '/topics';
    case 'practice': {
      const base = p.problemId ? `/practice/${seg(p.problemId)}` : '/practice';
      return p.topicSlug ? `${base}?topic=${encodeURIComponent(p.topicSlug)}` : base;
    }
    case 'flashcard-library':
      return '/flashcards/library';
    case 'create-flashcard':
      return '/flashcards/new';
    case 'flashcard-detail':
      return p.flashcardSetId ? `/flashcards/${seg(p.flashcardSetId)}` : '/flashcards';
    case 'flashcard-match':
      return p.flashcardSetId ? `/flashcards/${seg(p.flashcardSetId)}/match` : '/flashcards';
    case 'admin':
      return buildAdminPath(p);
    default:
      return `/${SIMPLE_VIEWS[view] ?? view}`;
  }
}

function buildAdminPath(p: RouteParams): string {
  const tab = p.adminTab ?? 'dashboard';
  if (tab === 'dashboard') return '/admin';
  if (tab !== 'league') return `/admin/${tab}`;

  const sub = p.leagueSub ?? 'overview';
  if (sub !== 'seasons') return sub === 'overview' ? '/admin/league' : `/admin/league/${sub}`;
  // Trang cấu hình mùa giải: tạo mới / xem / sửa
  if (p.seasonMode === 'edit') return p.seasonId ? `/admin/league/seasons/${seg(p.seasonId)}/edit` : '/admin/league/seasons/new';
  if (p.seasonMode === 'view' && p.seasonId) return `/admin/league/seasons/${seg(p.seasonId)}`;
  return '/admin/league/seasons';
}

// ── Đọc địa chỉ ra view ──────────────────────────────────────────────────────
export function parseLocation(loc: { pathname: string; search: string; hash: string }): ParsedRoute {
  // Link cũ còn dùng dấu # (bookmark, link chia sẻ trước đây, link footer "#topics")
  const legacy = parseLegacyHash(loc.hash);
  if (legacy) return legacy;
  return parsePath(loc.pathname, new URLSearchParams(loc.search));
}

function parsePath(pathname: string, query: URLSearchParams): ParsedRoute {
  const parts = pathname
    .split('/')
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });
  const [first, second, third, fourth] = parts;

  if (!first) return { view: 'landing' };
  if (first === 'login') return { view: 'auth', authMode: 'login' };
  if (first === 'register') return { view: 'auth', authMode: 'signup' };

  if (first === 'topics' && second) return { view: 'topic-detail', topicSlug: second };

  if (first === 'practice') {
    return { view: 'practice', problemId: second, topicSlug: query.get('topic') ?? undefined };
  }

  if (first === 'flashcards' && second) {
    if (second === 'library') return { view: 'flashcard-library' };
    if (second === 'new') return { view: 'create-flashcard' };
    if (third === 'match') return { view: 'flashcard-match', flashcardSetId: second };
    return { view: 'flashcard-detail', flashcardSetId: second };
  }

  if (first === 'admin') {
    const adminTab = ADMIN_TABS.includes(second as AdminTab) ? (second as AdminTab) : 'dashboard';
    if (adminTab !== 'league') return { view: 'admin', adminTab };
    const leagueSub = LEAGUE_SUBS.includes(third as LeagueSubTab) ? (third as LeagueSubTab) : 'overview';
    if (leagueSub === 'seasons' && fourth) {
      if (fourth === 'new') return { view: 'admin', adminTab, leagueSub, seasonMode: 'edit' };
      return { view: 'admin', adminTab, leagueSub, seasonId: fourth, seasonMode: parts[4] === 'edit' ? 'edit' : 'view' };
    }
    return { view: 'admin', adminTab, leagueSub };
  }

  const simple = (Object.keys(SIMPLE_VIEWS) as View[]).find((v) => SIMPLE_VIEWS[v] === first);
  // Địa chỉ không tồn tại -> về trang chủ
  return { view: simple ?? 'landing' };
}

// ── Tương thích link cũ dạng "#view?key=value" ──────────────────────────────
const KNOWN_VIEWS: View[] = [
  'landing', 'auth', 'reset-password', 'onboarding', 'self-rate', 'quiz', 'league', 'contest', 'result',
  'practice', 'topics', 'topic-detail', 'profile', 'progress', 'history', 'settings', 'admin',
  'scoring-guide', 'flashcards', 'flashcard-detail', 'flashcard-library', 'create-flashcard',
  'flashcard-match', 'forbidden',
];

/** Trả về null nếu # không phải link trang cũ (vd. "#features" là neo cuộn trong trang chủ) */
export function parseLegacyHash(hash: string): ParsedRoute | null {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!clean) return null;
  const [viewPart, queryPart] = clean.split('?');
  if (!KNOWN_VIEWS.includes(viewPart as View)) return null;
  const view = viewPart as View;
  const q = new URLSearchParams(queryPart ?? '');
  const mode = q.get('mode') ?? undefined;
  return {
    view,
    problemId: q.get('problem') ?? undefined,
    topicSlug: q.get('topic') ?? undefined,
    authMode: view === 'auth' ? (mode as AuthMode | undefined) : undefined,
    adminTab: (q.get('tab') as AdminTab | null) ?? undefined,
    leagueSub: (q.get('sub') as LeagueSubTab | null) ?? (q.get('tab') === 'league' ? 'overview' : undefined),
    seasonMode: view === 'admin' && (mode === 'edit' || mode === 'view') ? mode : undefined,
    seasonId: q.get('season') ?? undefined,
    flashcardSetId: q.get('set') ?? undefined,
  };
}

/** Địa chỉ hiện tại trên thanh địa chỉ (để so sánh tránh đẩy trùng vào lịch sử) */
export function currentPath(): string {
  return window.location.pathname + window.location.search;
}
