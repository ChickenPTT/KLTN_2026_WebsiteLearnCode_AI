/**
 * Bộ xử lý API giả lập hoàn toàn trên bộ nhớ trình duyệt khi VITE_APP_MODE=preview.
 * Đảm bảo 0 request tới Backend trong Preview Mode.
 */
import type {
  AdminDashboardStats,
  AdminFlashcardStats,
  AdminUser,
  AuditLog,
  AuthResponse,
  BackendFlashcardDeck,
  BackendHistoryDetail,
  BackendHistoryItem,
  BackendProblem,
  BackendRole,
  BackendSelfAssessmentItem,
  BackendTopicBandItem,
  CreateDeckRequest,
  FlashcardStudyProgress,
  GridCell,
  PairResult,
  PublicStats,
  QuizResultResponse,
  QuizRoundSummary,
  QuizSession,
  QuizType,
  RoundResponse,
  Template,
  Topic,
  UpdateDeckRequest,
  UserStats,
} from '@/lib/api';
import type {
  AchievementItem,
  AttemptView,
  ContestCurrent,
  ContestRunResult,
  ContestSeason,
  ContestSubmitResult,
  LeaderboardRow,
  MyStanding,
  ProblemSlot,
} from '@/lib/contestApi';
import type { AdminPoolProblem, AdminSeasonView, SeasonWrite } from '@/lib/adminContestApi';
import type { AnalyzeResponse, RunResponse, TestCaseResult, VerifyResult } from '@/lib/problemsApi';
import type { UserRole } from '@/data/mockAuth';
import {
  createInitialAdminUsers,
  createInitialAuditLogs,
  createInitialFlashcardDecks,
  createInitialHistory,
  createInitialLeagueData,
  createInitialProblems,
  createInitialQuizHistory,
  createInitialSelfAssessments,
  createInitialStudyProgress,
  createInitialTemplates,
  createInitialTopicBands,
  createInitialTopics,
  createInitialUserStats,
  getWeeklySubmissionTimeline,
  PREVIEW_ACCOUNTS,
  PROBLEM_SLUG_TO_ID,
  toBackendUser,
  type PreviewAccount,
} from '@/data/previewMockData';
import { LEVEL_COLORS, TOPIC_INFOS } from '@/types';

export class PreviewHttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'PreviewHttpError';
  }
}

const PREVIEW_SESSION_KEY = 'preview_auth_role';

interface InternalQuizState {
  sessionId: number;
  quizType: QuizType;
  deckId: number | null;
  deckName: string | null;
  deckWordCount: number;
  createdAt: string;
  termPairs: { termId: number; term: string; definition: string }[];
  currentRound: number;
  totalRounds: number;
  matchedTermIds: Set<number>;
  wrongTermIds: Set<number>;
  roundMatched: number;
  roundTotal: number;
  roundSummaries: QuizRoundSummary[];
  completed: boolean;
}

interface InternalContestAttempt {
  view: AttemptView;
  poolProblems: AdminPoolProblem[];
}

interface PreviewStore {
  accounts: PreviewAccount[];
  currentAccountId: number | null;
  adminUsers: AdminUser[];
  topics: Topic[];
  problems: BackendProblem[];
  templates: Template[];
  historyItems: BackendHistoryItem[];
  historyDetails: Record<number, BackendHistoryDetail>;
  selfAssessments: Record<number, BackendSelfAssessmentItem[]>;
  topicBands: Record<number, BackendTopicBandItem[]>;
  userStats: UserStats;
  decks: BackendFlashcardDeck[];
  studyProgress: FlashcardStudyProgress[];
  quizHistory: QuizSession[];
  quizStates: Record<number, InternalQuizState>;
  auditLogs: AuditLog[];
  seasonViews: AdminSeasonView[];
  poolsBySeason: Record<number, AdminPoolProblem[]>;
  leaderboards: Record<number, LeaderboardRow[]>;
  achievements: AchievementItem[];
  registeredSeasonIds: Set<number>;
  contestAttempts: Record<number, InternalContestAttempt>;
  nextId: number;
}

function createStore(): PreviewStore {
  const accounts = PREVIEW_ACCOUNTS.map((a) => ({ ...a }));
  const adminUsers = createInitialAdminUsers();
  const topics = createInitialTopics();
  const problems = createInitialProblems();
  const templates = createInitialTemplates(topics);
  const { items: historyItems, details: historyDetails } = createInitialHistory(problems);
  const selfAssessments = createInitialSelfAssessments();
  const topicBands = createInitialTopicBands();
  const userStats = createInitialUserStats();
  const decks = createInitialFlashcardDecks();
  const studyProgress = createInitialStudyProgress(decks);
  const quizHistory = createInitialQuizHistory(decks);
  const auditLogs = createInitialAuditLogs();
  const league = createInitialLeagueData(problems);

  let initialRole: UserRole | null = null;
  try {
    const saved = sessionStorage.getItem(PREVIEW_SESSION_KEY) as UserRole | null;
    if (saved === 'student' || saved === 'teacher' || saved === 'admin') {
      initialRole = saved;
    }
  } catch {
    // ignore
  }
  const initialAcc = initialRole ? accounts.find((a) => a.uiRole === initialRole) : null;

  return {
    accounts,
    currentAccountId: initialAcc ? initialAcc.id : null,
    adminUsers,
    topics,
    problems,
    templates,
    historyItems,
    historyDetails,
    selfAssessments,
    topicBands,
    userStats,
    decks,
    studyProgress,
    quizHistory,
    quizStates: {},
    auditLogs,
    seasonViews: league.seasonViews,
    poolsBySeason: league.poolsBySeason,
    leaderboards: league.leaderboards,
    achievements: league.achievements,
    registeredSeasonIds: new Set([1]),
    contestAttempts: {},
    nextId: 2000,
  };
}

let store: PreviewStore = createStore();

function genId(): number {
  store.nextId += 1;
  return store.nextId;
}

function persistRole(role: UserRole | null) {
  try {
    if (role) sessionStorage.setItem(PREVIEW_SESSION_KEY, role);
    else sessionStorage.removeItem(PREVIEW_SESSION_KEY);
  } catch {
    // ignore
  }
}

function getCurrentAccount(): PreviewAccount | null {
  if (!store.currentAccountId) return null;
  return store.accounts.find((a) => a.id === store.currentAccountId) ?? null;
}

function requireAccount(): PreviewAccount {
  const acc = getCurrentAccount();
  if (!acc) throw new PreviewHttpError(401, 'Chưa đăng nhập trong Preview Mode.');
  return acc;
}

function addAudit(action: string, target: string) {
  const acc = getCurrentAccount();
  store.auditLogs.unshift({
    id: genId(),
    action,
    user: acc?.fullName ?? 'Preview User',
    target: `[Preview] ${target}`,
    time: 'Vừa xong',
  });
}

function makeAuthResponse(acc: PreviewAccount): AuthResponse {
  return {
    accessToken: `preview-jwt-${acc.uiRole}-${acc.id}`,
    tokenType: 'Bearer',
    expiresInSeconds: 3600,
    user: toBackendUser(acc),
  };
}

/** Chuyển nhanh tài khoản Preview (User / Teacher / Admin / Guest) không qua HTTP */
export function switchPreviewRole(role: UserRole | null): AuthResponse | null {
  if (!role) {
    store.currentAccountId = null;
    persistRole(null);
    return null;
  }
  const acc = store.accounts.find((a) => a.uiRole === role);
  if (!acc) return null;
  store.currentAccountId = acc.id;
  persistRole(role);
  return makeAuthResponse(acc);
}

export function getPreviewAuthSession(): AuthResponse | null {
  const acc = getCurrentAccount();
  return acc ? makeAuthResponse(acc) : null;
}

export function resetPreviewStore() {
  store = createStore();
}

function parseJsonBody<T = Record<string, unknown>>(init?: RequestInit): T {
  if (!init?.body || typeof init.body !== 'string') return {} as T;
  try {
    return JSON.parse(init.body) as T;
  } catch {
    return {} as T;
  }
}

const delay = (ms = 80) => new Promise((r) => setTimeout(r, ms));

function computeDashboardStats(): AdminDashboardStats {
  const timeline = getWeeklySubmissionTimeline();
  const total7d = timeline.reduce((s, d) => s + d.count, 0);
  const passed7d = timeline.reduce((s, d) => s + d.passed, 0);
  const aiTotal = store.problems.filter((p) => p.sourceType === 'AI_GENERATED').length;
  const aiPub = store.problems.filter((p) => p.sourceType === 'AI_GENERATED' && p.status === 'PUBLISHED').length;

  const topicCounts: Record<string, number> = {};
  store.problems.forEach((p) => {
    const t = p.topic || 'Khác';
    topicCounts[t] = (topicCounts[t] ?? 0) + 1;
  });
  const totalProbs = Math.max(1, store.problems.length);
  const colors = ['#5e8dfa', '#a995ff', '#78d39e', '#f5c95d', '#38bdf8'];
  const topTopics = Object.entries(topicCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count], i) => ({
      name,
      count,
      percentage: Math.round((count / totalProbs) * 100),
      color: colors[i % colors.length],
    }));

  return {
    totalUsers: store.adminUsers.length,
    totalTemplates: store.templates.length,
    submissionsToday: timeline[timeline.length - 1]?.count ?? 0,
    aiAccuracy: 94.2,
    weeklySubmissions: timeline,
    topTopics,
    levelDistribution: [
      { level: 'Mới bắt đầu', count: 6, percentage: 25, color: LEVEL_COLORS.beginner },
      { level: 'Cơ bản', count: 6, percentage: 25, color: LEVEL_COLORS.basic },
      { level: 'Trung bình', count: 6, percentage: 25, color: LEVEL_COLORS.intermediate },
      { level: 'Khá', count: 4, percentage: 17, color: LEVEL_COLORS.advanced },
      { level: 'Nâng cao', count: 2, percentage: 8, color: LEVEL_COLORS.expert },
    ],
    auditLogs: store.auditLogs.slice(0, 8),
    totalSubmissions7d: total7d,
    passedSubmissions7d: passed7d,
    totalAiGeneratedProblems: aiTotal,
    publishedAiGeneratedProblems: aiPub,
  };
}

function computePublicStats(): PublicStats {
  const timeline = getWeeklySubmissionTimeline();
  const total7d = timeline.reduce((s, d) => s + d.count, 0);
  const passed7d = timeline.reduce((s, d) => s + d.passed, 0);
  const publishedCount = store.problems.filter((p) => p.status === 'PUBLISHED').length;

  return {
    totalUsers: store.adminUsers.length,
    totalTemplates: store.templates.length,
    totalProblems: store.problems.length,
    publishedProblems: publishedCount,
    submissionsToday: timeline[timeline.length - 1]?.count ?? 0,
    totalSubmissions7d: total7d,
    passedSubmissions7d: passed7d,
    passRate: total7d > 0 ? Math.round((passed7d / total7d) * 100) : 90,
  };
}

function buildQuizRound(qState: InternalQuizState): RoundResponse {
  const startIdx = (qState.currentRound - 1) * 6;
  const slice = qState.termPairs.slice(startIdx, startIdx + 6);
  const cells: GridCell[] = [];

  slice.forEach((p) => {
    cells.push({
      cellId: `t-${qState.currentRound}-${p.termId}`,
      termId: p.termId,
      cellType: 'TERM',
      displayText: p.term,
    });
    cells.push({
      cellId: `d-${qState.currentRound}-${p.termId}`,
      termId: p.termId,
      cellType: 'DEFINITION',
      displayText: p.definition,
    });
  });

  // Trộn xác định vị trí giữa TERM và DEFINITION
  for (let i = cells.length - 1; i > 0; i--) {
    const j = (i * 7 + qState.currentRound * 3) % (i + 1);
    const tmp = cells[i];
    cells[i] = cells[j];
    cells[j] = tmp;
  }

  qState.roundMatched = 0;
  qState.roundTotal = slice.length;

  return {
    sessionId: qState.sessionId,
    roundNumber: qState.currentRound,
    totalRounds: qState.totalRounds,
    timeLimit: 60,
    timeRemaining: 60,
    cells,
    matchedPairs: 0,
    totalPairs: slice.length,
  };
}

function buildSimulatedCodeTests(
  samples: { input: string; expectedOutput: string }[],
  sourceCode: string,
  allCasesCount = 3,
): { passed: boolean; testResults: TestCaseResult[] } {
  const trimmed = sourceCode.trim();
  const looksEdited =
    trimmed.length > 60 &&
    !trimmed.includes('// Đọc dữ liệu từ input, in kết quả ra màn hình') &&
    !trimmed.includes('# Đọc dữ liệu từ input, in kết quả ra màn hình');

  const baseSamples =
    samples.length > 0
      ? samples
      : [
          { input: '2 7 11 15\n9', expectedOutput: '0 1' },
          { input: '3 2 4\n6', expectedOutput: '1 2' },
        ];

  const cases = Array.from({ length: Math.max(baseSamples.length, allCasesCount) }, (_, idx) => {
    const s = baseSamples[idx % baseSamples.length];
    const passThis = looksEdited ? true : idx === 0 && trimmed.length > 35;
    return {
      input: s.input,
      expectedOutput: s.expectedOutput,
      actualOutput: passThis ? s.expectedOutput : '[Preview Mô phỏng] Output chưa khớp (chưa sửa code mẫu)',
      passed: passThis,
      status: passThis ? 'Accepted (Preview Simulated)' : 'Wrong Answer (Preview Simulated)',
      time: '0.032',
      memory: 34816,
      errorOutput: passThis ? null : 'Preview Mode: Đây là kết quả mô phỏng cục bộ (không chạy Judge0 thật).',
    };
  });

  return {
    passed: cases.every((c) => c.passed),
    testResults: cases,
  };
}

function resolveProblemByIdOrSlug(rawId: string): BackendProblem | undefined {
  const decoded = decodeURIComponent(rawId).trim();
  const num = Number(decoded);
  if (Number.isFinite(num) && num > 0) {
    return store.problems.find((p) => p.id === num);
  }
  const mappedId = PROBLEM_SLUG_TO_ID[decoded.toLowerCase()];
  if (mappedId) {
    return store.problems.find((p) => p.id === mappedId);
  }
  return store.problems[0];
}

function getActiveSeasonView(): AdminSeasonView | undefined {
  return store.seasonViews.find((v) => v.season.status === 'ACTIVE') ?? store.seasonViews[0];
}

function buildContestStanding(seasonId: number): MyStanding {
  const acc = getCurrentAccount();
  if (!acc) {
    return {
      attemptsUsed: 0,
      attemptsLeft: 3,
      inProgressAttemptId: null,
      best: null,
      rank: null,
      attempts: [],
      registered: false,
    };
  }
  const seasonAttempts = Object.values(store.contestAttempts)
    .filter((a) => a.view.seasonId === seasonId)
    .map((a) => a.view);
  const inProgress = seasonAttempts.find((a) => a.status === 'IN_PROGRESS');
  const finished = seasonAttempts.filter((a) => a.status === 'FINISHED');
  const bestView = finished.sort((a, b) => b.solvedCount - a.solvedCount || a.totalTimeSeconds - b.totalTimeSeconds)[0];

  const rows = store.leaderboards[seasonId] ?? [];
  const myRow = rows.find((r) => r.me);

  return {
    attemptsUsed: seasonAttempts.length,
    attemptsLeft: Math.max(0, 3 - seasonAttempts.length),
    inProgressAttemptId: inProgress?.id ?? null,
    best: bestView
      ? {
          attemptNo: bestView.attemptNo,
          solvedCount: bestView.solvedCount,
          totalTimeSeconds: bestView.totalTimeSeconds,
          durationSeconds: bestView.durationSeconds,
        }
      : myRow
        ? {
            attemptNo: 1,
            solvedCount: myRow.solvedCount,
            totalTimeSeconds: myRow.totalTimeSeconds,
            durationSeconds: myRow.durationSeconds,
          }
        : null,
    rank: myRow?.rank ?? null,
    attempts: seasonAttempts.map((v) => ({
      id: v.id,
      attemptNo: v.attemptNo,
      status: v.status,
      startedAt: v.startedAt,
      finishedAt: v.finishedAt,
      solvedCount: v.solvedCount,
      totalTimeSeconds: v.totalTimeSeconds,
      durationSeconds: v.durationSeconds,
    })),
    registered: store.registeredSeasonIds.has(seasonId),
  };
}

function currentContestPayload(): ContestCurrent {
  const active = getActiveSeasonView();
  const acc = getCurrentAccount();
  return {
    season: active ? active.season : null,
    me: active && acc ? buildContestStanding(active.season.id) : null,
    serverNow: new Date().toISOString(),
  };
}

function recomputeSeasonDatesStatus(startAt: string, endAt: string): ContestSeason['status'] {
  const now = Date.now();
  const s = new Date(startAt).getTime();
  const e = new Date(endAt).getTime();
  if (now < s) return 'UPCOMING';
  if (now > e) return 'ENDED';
  return 'ACTIVE';
}

export async function handlePreviewApi<T>(rawPath: string, init: RequestInit = {}): Promise<T> {
  await delay(60);

  const method = (init.method ?? 'GET').toUpperCase();
  const [pathname, queryStr] = rawPath.split('?');
  const query = new URLSearchParams(queryStr ?? '');
  const body = parseJsonBody<Record<string, unknown>>(init);

  // ── 1. PUBLIC STATS ──
  if (pathname === '/api/public/stats' && method === 'GET') {
    return computePublicStats() as T;
  }

  // ── 2. AUTH & ACCOUNT ──
  if (pathname === '/api/auth/refresh' && method === 'POST') {
    return getPreviewAuthSession() as T;
  }
  if (pathname === '/api/auth/login' && method === 'POST') {
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const found = store.accounts.find((a) => a.email === email && a.password === password);
    if (!found) {
      throw new PreviewHttpError(401, 'Email hoặc mật khẩu Preview không đúng. Thử: student@demo.com / admin@demo.com (mật khẩu: demo1234).');
    }
    store.currentAccountId = found.id;
    persistRole(found.uiRole);
    return makeAuthResponse(found) as T;
  }
  if (pathname === '/api/auth/register/send-code' && method === 'POST') {
    return { required: false, resendAfterSeconds: 0 } as T;
  }
  if (pathname === '/api/auth/register' && method === 'POST') {
    const email = String(body.email ?? '').trim().toLowerCase();
    const fullName = String(body.fullName ?? 'Sinh viên Preview').trim();
    const password = String(body.password ?? 'demo1234');
    if (store.accounts.some((a) => a.email === email)) {
      throw new PreviewHttpError(400, 'Email này đã tồn tại trong danh sách Preview.');
    }
    const id = genId();
    const acc: PreviewAccount = {
      id,
      email,
      password,
      fullName,
      role: 'STUDENT',
      uiRole: 'student',
      onboardingCompleted: false,
      createdAt: new Date().toISOString(),
      solvedCount: 0,
    };
    store.accounts.push(acc);
    store.adminUsers.unshift({
      id,
      fullName,
      email,
      role: 'STUDENT',
      active: true,
      createdAt: acc.createdAt,
      solvedCount: 0,
    });
    store.currentAccountId = id;
    persistRole('student');
    return makeAuthResponse(acc) as T;
  }
  if (pathname === '/api/auth/google' && method === 'POST') {
    const student = store.accounts[0];
    store.currentAccountId = student.id;
    persistRole('student');
    return makeAuthResponse(student) as T;
  }
  if (pathname === '/api/auth/logout' && method === 'POST') {
    store.currentAccountId = null;
    persistRole(null);
    return undefined as T;
  }
  if (pathname === '/api/auth/me/onboarding' && method === 'POST') {
    const acc = requireAccount();
    acc.onboardingCompleted = true;
    return toBackendUser(acc) as T;
  }
  if (pathname === '/api/auth/me' && method === 'PUT') {
    const acc = requireAccount();
    if (typeof body.fullName === 'string' && body.fullName.trim()) {
      acc.fullName = body.fullName.trim();
    }
    if (typeof body.email === 'string' && body.email.trim()) {
      acc.email = body.email.trim().toLowerCase();
    }
    store.adminUsers = store.adminUsers.map((u) =>
      u.id === acc.id ? { ...u, fullName: acc.fullName, email: acc.email } : u,
    );
    return toBackendUser(acc) as T;
  }
  if (pathname === '/api/auth/me/change-password' && method === 'POST') {
    const acc = requireAccount();
    if (typeof body.currentPassword === 'string' && body.currentPassword !== acc.password) {
      throw new PreviewHttpError(400, 'Mật khẩu hiện tại không đúng (gợi ý Preview: demo1234).');
    }
    if (typeof body.newPassword === 'string' && body.newPassword.length >= 6) {
      acc.password = body.newPassword;
    }
    return undefined as T;
  }
  if (pathname === '/api/auth/password/forgot' && method === 'POST') {
    return { resendAfterSeconds: 30, expiresInMinutes: 10 } as T;
  }
  if (pathname === '/api/auth/password/reset/verify' && method === 'POST') {
    return { maskedEmail: 'st***@demo.com (Preview Mode)' } as T;
  }
  if (pathname === '/api/auth/password/reset' && method === 'POST') {
    return undefined as T;
  }

  // ── 3. SELF-ASSESSMENT & TOPIC BANDS & USER STATS ──
  if (pathname === '/api/auth/me/self-assessment' && method === 'GET') {
    const acc = requireAccount();
    return (store.selfAssessments[acc.id] ?? []) as T;
  }
  if (pathname === '/api/auth/me/self-assessment/locked-topics' && method === 'GET') {
    return ['Array'] as T;
  }
  if (pathname === '/api/auth/me/self-assessment' && method === 'PUT') {
    const acc = requireAccount();
    const items = Array.isArray(body) ? (body as BackendSelfAssessmentItem[]) : [];
    store.selfAssessments[acc.id] = items;
    acc.onboardingCompleted = true;
    return toBackendUser(acc) as T;
  }
  if (pathname === '/api/auth/me/topic-bands' && method === 'GET') {
    const acc = requireAccount();
    return (store.topicBands[acc.id] ?? []) as T;
  }
  if (pathname === '/api/auth/me/topic-bands' && method === 'PUT') {
    const acc = requireAccount();
    const updates = Array.isArray(body) ? (body as BackendTopicBandItem[]) : [];
    const current = [...(store.topicBands[acc.id] ?? [])];
    updates.forEach((u) => {
      const idx = current.findIndex((c) => c.topic.toLowerCase() === u.topic.toLowerCase());
      if (idx >= 0) current[idx] = u;
      else current.push(u);
    });
    store.topicBands[acc.id] = current;
    return current as T;
  }
  if (pathname === '/api/user/stats' && method === 'GET') {
    requireAccount();
    return { ...store.userStats } as T;
  }

  // ── 4. TOPICS, TEMPLATES, PROBLEMS & JUDGE SIMULATION ──
  if (pathname === '/api/topics' && method === 'GET') {
    return store.topics as T;
  }
  if (pathname === '/api/template' && method === 'GET') {
    return store.templates as T;
  }
  if (pathname === '/api/template' && method === 'POST') {
    const topicName = String(body.topic ?? 'Array');
    const topicObj =
      store.topics.find((t) => t.name.toLowerCase() === topicName.toLowerCase()) ??
      ({ id: genId(), name: topicName, colorTag: '#5e8dfa' } as Topic);
    if (!store.topics.some((t) => t.id === topicObj.id)) store.topics.push(topicObj);

    const created: Template = {
      id: genId(),
      name: String(body.name ?? 'Template mới (Preview)'),
      topic: topicObj,
      level: String(body.level ?? 'basic'),
      generatorType: (body.generatorType as Template['generatorType']) ?? 'INTEGER_ARRAY',
      minN: (body.minN as number) ?? 5,
      maxN: (body.maxN as number) ?? 100,
      minValue: (body.minValue as number) ?? 0,
      maxValue: (body.maxValue as number) ?? 100,
      statementPattern: String(body.statementPattern ?? ''),
      referenceSolutionCode: String(body.referenceSolutionCode ?? ''),
      languageId: Number(body.languageId ?? 62),
      createdAt: new Date().toISOString(),
    };
    store.templates.unshift(created);
    addAudit('CREATE', `Tạo template "${created.name}"`);
    return created as T;
  }
  if (pathname.startsWith('/api/template/') && pathname !== '/api/template/generate') {
    const id = Number(pathname.split('/').pop());
    if (method === 'PUT') {
      const idx = store.templates.findIndex((t) => t.id === id);
      if (idx < 0) throw new PreviewHttpError(404, 'Không tìm thấy template.');
      const topicName = String(body.topic ?? store.templates[idx].topic.name);
      const topicObj = store.topics.find((t) => t.name.toLowerCase() === topicName.toLowerCase()) ?? store.templates[idx].topic;
      store.templates[idx] = {
        ...store.templates[idx],
        name: String(body.name ?? store.templates[idx].name),
        topic: topicObj,
        level: String(body.level ?? store.templates[idx].level),
        generatorType: (body.generatorType as Template['generatorType']) ?? store.templates[idx].generatorType,
        minN: (body.minN as number | null) ?? null,
        maxN: (body.maxN as number | null) ?? null,
        minValue: (body.minValue as number | null) ?? null,
        maxValue: (body.maxValue as number | null) ?? null,
        statementPattern: String(body.statementPattern ?? store.templates[idx].statementPattern),
        referenceSolutionCode: String(body.referenceSolutionCode ?? store.templates[idx].referenceSolutionCode),
        languageId: Number(body.languageId ?? store.templates[idx].languageId),
      };
      addAudit('UPDATE', `Cập nhật template "${store.templates[idx].name}"`);
      return store.templates[idx] as T;
    }
    if (method === 'DELETE') {
      const target = store.templates.find((t) => t.id === id);
      store.templates = store.templates.filter((t) => t.id !== id);
      addAudit('DELETE', `Xóa template "${target?.name ?? id}"`);
      return undefined as T;
    }
  }
  if (pathname === '/api/template/generate' && method === 'POST') {
    const tplId = Number(body.template_id ?? 0);
    const useAi = Boolean(body.use_ai_paraphrase);
    const tpl = store.templates.find((t) => t.id === tplId) ?? store.templates[0];
    const id = genId();
    const titlePrefix = useAi ? '[Preview AI Sáng tác]' : '[Preview Biến thể]';
    const created: BackendProblem = {
      id,
      statement: `${titlePrefix} ${tpl.name}\n\n${tpl.statementPattern}\n\n(Lưu ý Preview Mode: Đề bài được mô phỏng cục bộ từ Template #${tpl.id}.)`,
      topic: tpl.topic.name,
      level: tpl.level,
      languageId: tpl.languageId,
      status: 'DRAFT',
      sourceType: 'AI_GENERATED',
      createdAt: new Date().toISOString(),
      samples: [{ input: '5\n1 3 5 7 9', expectedOutput: '25' }],
      testCaseCount: 4,
      templateName: `${titlePrefix} ${tpl.name} #${id}`,
      referenceSolution: tpl.referenceSolutionCode,
    };
    store.problems.unshift(created);
    addAudit('CREATE', `Sinh đề mô phỏng từ template "${tpl.name}"`);
    return {
      ...created,
      template: tpl,
      testCases: created.samples.map((s, idx) => ({ id: genId() + idx, input: s.input, expectedOutput: s.expectedOutput })),
    } as T;
  }

  if (pathname === '/api/problems' && method === 'GET') {
    return store.problems.filter((p) => p.status === 'PUBLISHED') as T;
  }
  if (pathname === '/api/problems/manage' && method === 'GET') {
    return store.problems.map((p) => ({
      ...p,
      testCases: p.samples.map((s, i) => ({ id: p.id * 100 + i, input: s.input, expectedOutput: s.expectedOutput })),
      template: null,
    })) as T;
  }
  if (pathname === '/api/problems/drafts' && method === 'GET') {
    return store.problems.filter((p) => p.status === 'DRAFT') as T;
  }
  if (pathname.startsWith('/api/problems/')) {
    const parts = pathname.split('/').filter(Boolean); // ['api', 'problems', id, action?]
    const rawId = parts[2] ?? '';
    const action = parts[3];
    const prob = resolveProblemByIdOrSlug(rawId);

    if (!action && method === 'GET') {
      if (!prob) throw new PreviewHttpError(404, 'Không tìm thấy bài tập.');
      return prob as T;
    }
    if (!action && method === 'DELETE') {
      if (prob) {
        store.problems = store.problems.filter((p) => p.id !== prob.id);
        addAudit('DELETE', `Xóa bài tập "${prob.templateName ?? prob.id}"`);
      }
      return undefined as T;
    }
    if (action === 'verify' && method === 'POST') {
      if (!prob) throw new PreviewHttpError(404, 'Không tìm thấy bài tập.');
      const res: VerifyResult = {
        allPassed: true,
        results: (prob.samples.length > 0 ? prob.samples : [{ input: 'sample', expectedOutput: 'ok' }]).map((s) => ({
          input: s.input,
          expectedOutput: s.expectedOutput,
          actualOutput: s.expectedOutput,
          passed: true,
          status: 'Accepted (Preview Simulated)',
          time: '0.025',
          memory: 32768,
          errorOutput: 'Preview Mode: Kiểm thử mẫu mô phỏng cục bộ (không gọi Judge0 thật).',
        })),
      };
      return res as T;
    }
    if ((action === 'publish' || action === 'unpublish') && method === 'PUT') {
      if (!prob) throw new PreviewHttpError(404, 'Không tìm thấy bài tập.');
      prob.status = action === 'publish' ? 'PUBLISHED' : 'DRAFT';
      addAudit('TOGGLE', `${action === 'publish' ? 'Xuất bản' : 'Chuyển nháp'} bài "${prob.templateName ?? prob.id}"`);
      return prob as T;
    }
  }

  if (pathname === '/api/run' && method === 'POST') {
    const prob = resolveProblemByIdOrSlug(String(body.problem_id ?? '1'));
    const code = String(body.source_code ?? '');
    const sim: RunResponse = buildSimulatedCodeTests(prob?.samples ?? [], code, 2);
    return sim as T;
  }

  if (pathname === '/api/analyze' && method === 'POST') {
    const prob = resolveProblemByIdOrSlug(String(body.problem_id ?? '1')) ?? store.problems[0];
    const code = String(body.source_code ?? '');
    const langId = Number(body.language_id ?? 62);
    const sim = buildSimulatedCodeTests(prob.samples, code, 3);
    const passedCount = sim.testResults.filter((r) => r.passed).length;

    const aiFeedback = sim.passed
      ? {
          errorType: 'none',
          suspectedLines: [],
          explanation:
            '[Preview Mode — AI Mô phỏng] Code của bạn đã vượt qua các test mô phỏng. Ở API Mode, kết quả được chấm trực tiếp bởi Judge0 & AI phân tích.',
          hint: 'Có thể chuyển về API Mode để chạy chấm bài thật trên máy chủ.',
          severity: 'none',
        }
      : {
          errorType: 'logic',
          suspectedLines: [6],
          explanation:
            '[Preview Mode — AI Mô phỏng] Bài làm chưa qua hết test mô phỏng (hãy viết thêm logic thay vì giữ nguyên code khởi tạo).',
          hint: 'Đọc dữ liệu từ stdin/Scanner rồi xử lý theo yêu cầu đề bài.',
          severity: 'minor',
        };

    const histId = genId();
    const summary: BackendHistoryItem = {
      id: histId,
      problemId: prob.id,
      problemTitle: prob.templateName ?? `Bài #${prob.id}`,
      topic: prob.topic,
      level: prob.level,
      passed: sim.passed,
      submittedAt: new Date().toISOString(),
      languageId: langId,
      passedCount,
      totalCount: sim.testResults.length,
      maxTime: 0.032,
      maxMemory: 34816,
      aiSeverity: aiFeedback.severity,
    };
    store.historyItems.unshift(summary);
    store.historyDetails[histId] = { summary, sourceCode: code, aiFeedback };
    store.userStats.totalSubmissions += 1;
    if (sim.passed) store.userStats.solvedCount += 1;

    const res: AnalyzeResponse = {
      passed: sim.passed,
      testResults: sim.testResults,
      aiFeedback,
    };
    return res as T;
  }

  // ── 5. HISTORY ──
  if (pathname === '/api/history/me' && method === 'GET') {
    requireAccount();
    return [...store.historyItems] as T;
  }
  if (pathname.startsWith('/api/history/me/') && method === 'GET') {
    requireAccount();
    const id = Number(pathname.split('/').pop());
    const detail = store.historyDetails[id];
    if (!detail) throw new PreviewHttpError(404, 'Không tìm thấy lịch sử bài nộp.');
    return detail as T;
  }

  // ── 6. FLASHCARDS & QUIZ ──
  if (pathname === '/api/flashcard/decks' && method === 'GET') {
    return store.decks as T;
  }
  if (pathname === '/api/flashcard/decks/mine' && method === 'GET') {
    const acc = requireAccount();
    return store.decks.filter((d) => d.ownerId === acc.id) as T;
  }
  if (pathname === '/api/flashcard/decks/study-progress/mine' && method === 'GET') {
    requireAccount();
    return [...store.studyProgress] as T;
  }
  if (pathname === '/api/flashcard/decks/admin/stats' && method === 'GET') {
    const stats: AdminFlashcardStats = {
      totalDecks: store.decks.length,
      totalTerms: store.decks.reduce((s, d) => s + d.terms.length, 0),
      publicDecks: store.decks.filter((d) => d.isPublic).length,
      unpublicDecks: store.decks.filter((d) => !d.isPublic).length,
      adminDecks: store.decks.filter((d) => d.authorRole === 'admin').length,
      teacherDecks: store.decks.filter((d) => d.authorRole === 'teacher').length,
      studentDecks: store.decks.filter((d) => d.authorRole === 'student').length,
    };
    return stats as T;
  }
  if (pathname === '/api/flashcard/decks/admin/bulk-create' && method === 'POST') {
    const req = body as unknown as CreateDeckRequest;
    const acc = getCurrentAccount();
    const deck: BackendFlashcardDeck = {
      id: genId(),
      name: req.name,
      description: req.description ?? null,
      authorName: req.authorName ?? acc?.fullName ?? 'Admin Preview',
      authorRole: req.authorRole ?? 'admin',
      ownerId: acc?.id ?? 3,
      isPublic: req.isPublic ?? true,
      viewCount: 0,
      terms: (req.terms ?? []).map((t) => ({ id: genId(), term: t.term, definition: t.definition })),
      createdAt: new Date().toISOString(),
    };
    store.decks.unshift(deck);
    addAudit('CREATE', `Tạo bộ flashcard "${deck.name}"`);
    return deck as T;
  }
  if (pathname.match(/^\/api\/flashcard\/decks\/admin\/\d+\/bulk-update$/) && method === 'PUT') {
    const id = Number(pathname.split('/')[5]);
    const req = body as unknown as UpdateDeckRequest;
    const deck = store.decks.find((d) => d.id === id);
    if (!deck) throw new PreviewHttpError(404, 'Không tìm thấy bộ thẻ.');
    if (req.name !== undefined) deck.name = req.name;
    if (req.description !== undefined) deck.description = req.description;
    if (req.isPublic !== undefined) deck.isPublic = req.isPublic;
    if (req.terms) {
      deck.terms = req.terms.map((t) => ({ id: genId(), term: t.term, definition: t.definition }));
    }
    addAudit('UPDATE', `Cập nhật bộ flashcard "${deck.name}"`);
    return { ...deck } as T;
  }
  if (pathname === '/api/flashcard/decks' && method === 'POST') {
    const acc = requireAccount();
    const deck: BackendFlashcardDeck = {
      id: genId(),
      name: String(body.name ?? 'Bộ thẻ mới'),
      description: (body.description as string | null) ?? null,
      authorName: acc.fullName,
      authorRole: acc.uiRole,
      ownerId: acc.id,
      isPublic: false,
      viewCount: 0,
      terms: [],
      createdAt: new Date().toISOString(),
    };
    store.decks.unshift(deck);
    return deck as T;
  }
  if (pathname.match(/^\/api\/flashcard\/decks\/terms\/\d+$/)) {
    const termId = Number(pathname.split('/').pop());
    for (const d of store.decks) {
      const idx = d.terms.findIndex((t) => t.id === termId);
      if (idx >= 0) {
        if (method === 'PUT') {
          d.terms[idx] = {
            ...d.terms[idx],
            term: String(body.term ?? d.terms[idx].term),
            definition: String(body.definition ?? d.terms[idx].definition),
          };
          return d.terms[idx] as T;
        }
        if (method === 'DELETE') {
          d.terms.splice(idx, 1);
          return undefined as T;
        }
      }
    }
    return undefined as T;
  }
  if (pathname.match(/^\/api\/flashcard\/decks\/\d+/)) {
    const parts = pathname.split('/').filter(Boolean); // ['api', 'flashcard', 'decks', id, sub?]
    const deckId = Number(parts[3]);
    const sub = parts[4];
    const deck = store.decks.find((d) => d.id === deckId);
    if (!deck) throw new PreviewHttpError(404, 'Không tìm thấy bộ flashcard.');

    if (!sub && method === 'GET') return { ...deck } as T;
    if (!sub && method === 'PUT') {
      if (typeof body.name === 'string') deck.name = body.name;
      if (body.description !== undefined) deck.description = (body.description as string | null) ?? null;
      return { ...deck } as T;
    }
    if (!sub && method === 'DELETE') {
      store.decks = store.decks.filter((d) => d.id !== deckId);
      return undefined as T;
    }
    if (sub === 'terms' && method === 'GET') return deck.terms as T;
    if (sub === 'terms' && method === 'POST') {
      const term = { id: genId(), term: String(body.term ?? ''), definition: String(body.definition ?? '') };
      deck.terms.push(term);
      return term as T;
    }
    if (sub === 'public' && method === 'PATCH') {
      deck.isPublic = Boolean(body.isPublic);
      return { ...deck } as T;
    }
    if (sub === 'view' && method === 'POST') {
      deck.viewCount += 1;
      return undefined as T;
    }
    if (sub === 'study-progress' && method === 'POST') {
      const acc = getCurrentAccount();
      const item: FlashcardStudyProgress = {
        id: genId(),
        userId: acc?.id ?? 1,
        deckId,
        knownCards: Number(body.knownCards ?? deck.terms.length),
        totalCards: Number(body.totalCards ?? deck.terms.length),
        completedAt: new Date().toISOString(),
      };
      const idx = store.studyProgress.findIndex((p) => p.deckId === deckId);
      if (idx >= 0) store.studyProgress[idx] = item;
      else store.studyProgress.unshift(item);
      return item as T;
    }
  }

  // Quiz API
  if (pathname === '/api/flashcard/quiz/start' && method === 'POST') {
    const quizType = (body.quizType as QuizType) ?? 'BY_DECK';
    const deckId = body.deckId ? Number(body.deckId) : null;
    const deckIds = Array.isArray(body.deckIds) ? (body.deckIds as number[]).map(Number) : [];
    const selectedDecks =
      deckIds.length > 0
        ? store.decks.filter((d) => deckIds.includes(d.id))
        : deckId
          ? store.decks.filter((d) => d.id === deckId)
          : store.decks.slice(0, 1);

    const pairs = selectedDecks
      .flatMap((d) => d.terms.map((t) => ({ termId: t.id, term: t.term, definition: t.definition })))
      .slice(0, 18);

    const sessionId = genId();
    const totalRounds = Math.max(1, Math.ceil(pairs.length / 6));
    const qState: InternalQuizState = {
      sessionId,
      quizType,
      deckId: deckId ?? selectedDecks[0]?.id ?? null,
      deckName: selectedDecks.map((d) => d.name).join(' + ') || 'Tổng hợp Preview',
      deckWordCount: pairs.length,
      createdAt: new Date().toISOString(),
      termPairs: pairs,
      currentRound: 1,
      totalRounds,
      matchedTermIds: new Set(),
      wrongTermIds: new Set(),
      roundMatched: 0,
      roundTotal: 0,
      roundSummaries: [],
      completed: false,
    };
    store.quizStates[sessionId] = qState;
    return buildQuizRound(qState) as T;
  }
  if (pathname === '/api/flashcard/quiz/pair' && method === 'POST') {
    const sessionId = Number(body.sessionId);
    const cellId1 = String(body.cellId1 ?? '');
    const cellId2 = String(body.cellId2 ?? '');
    const qState = store.quizStates[sessionId];
    if (!qState) throw new PreviewHttpError(404, 'Phiên quiz không tồn tại.');

    const [type1, , tid1] = cellId1.split('-');
    const [type2, , tid2] = cellId2.split('-');
    const correct = type1 !== type2 && tid1 === tid2;
    const termId = Number(tid1);

    if (correct) {
      if (!qState.matchedTermIds.has(termId)) {
        qState.matchedTermIds.add(termId);
        qState.roundMatched += 1;
      }
    } else if (Number.isFinite(termId)) {
      qState.wrongTermIds.add(termId);
    }

    const roundCompleted = qState.roundMatched >= qState.roundTotal;
    if (roundCompleted) {
      qState.roundSummaries.push({
        roundNumber: qState.currentRound,
        score: qState.roundMatched,
        totalPairs: qState.roundTotal,
        timeSpent: 18,
        timeLimit: 60,
        timeout: false,
      });
    }
    const quizCompleted = roundCompleted && qState.currentRound >= qState.totalRounds;
    if (quizCompleted && !qState.completed) {
      qState.completed = true;
      store.quizHistory.unshift({
        id: qState.sessionId,
        quizType: qState.quizType,
        status: 'COMPLETED',
        currentRound: qState.currentRound,
        totalRounds: qState.totalRounds,
        createdAt: qState.createdAt,
        deckId: qState.deckId,
        deckName: qState.deckName,
        deckWordCount: qState.deckWordCount,
      });
    }

    const res: PairResult = {
      correct,
      matchedPairs: qState.roundMatched,
      totalPairs: qState.roundTotal,
      timeRemaining: 45,
      roundCompleted,
      quizCompleted,
    };
    return res as T;
  }
  if (pathname.startsWith('/api/flashcard/quiz/next-round/') && method === 'GET') {
    const sessionId = Number(pathname.split('/').pop());
    const qState = store.quizStates[sessionId];
    if (!qState) throw new PreviewHttpError(404, 'Không tìm thấy phiên quiz.');
    qState.currentRound = Math.min(qState.totalRounds, qState.currentRound + 1);
    return buildQuizRound(qState) as T;
  }
  if (pathname.startsWith('/api/flashcard/quiz/retry-wrong/') && method === 'POST') {
    const sessionId = Number(pathname.split('/').pop());
    const oldState = store.quizStates[sessionId];
    const wrong = oldState ? oldState.termPairs.filter((p) => oldState.wrongTermIds.has(p.termId)) : [];
    const pairs = wrong.length > 0 ? wrong : (oldState?.termPairs.slice(0, 6) ?? []);
    const newId = genId();
    const newState: InternalQuizState = {
      sessionId: newId,
      quizType: 'RETRY_WRONG',
      deckId: oldState?.deckId ?? null,
      deckName: oldState?.deckName ?? 'Ôn từ sai',
      deckWordCount: pairs.length,
      createdAt: new Date().toISOString(),
      termPairs: pairs,
      currentRound: 1,
      totalRounds: 1,
      matchedTermIds: new Set(),
      wrongTermIds: new Set(),
      roundMatched: 0,
      roundTotal: 0,
      roundSummaries: [],
      completed: false,
    };
    store.quizStates[newId] = newState;
    return buildQuizRound(newState) as T;
  }
  if (pathname.startsWith('/api/flashcard/quiz/result/') && method === 'GET') {
    const sessionId = Number(pathname.split('/').pop());
    const qState = store.quizStates[sessionId];
    if (!qState) throw new PreviewHttpError(404, 'Không tìm thấy kết quả.');
    const totalScore = qState.roundSummaries.reduce((s, r) => s + r.score, 0);
    const totalPairs = qState.roundSummaries.reduce((s, r) => s + r.totalPairs, 0);
    const res: QuizResultResponse = {
      sessionId,
      totalRounds: qState.totalRounds,
      totalScore,
      totalPairs,
      rounds: qState.roundSummaries,
      hasWrongTerms: qState.wrongTermIds.size > 0,
    };
    return res as T;
  }
  if (pathname === '/api/flashcard/quiz/history' && method === 'GET') {
    return [...store.quizHistory] as T;
  }

  // ── 7. USER CONTEST / LEAGUE ──
  if (pathname === '/api/contest/current' && method === 'GET') {
    return currentContestPayload() as T;
  }
  if (pathname === '/api/contest/seasons' && method === 'GET') {
    return store.seasonViews.map((v) => v.season) as T;
  }
  if (pathname === '/api/contest/achievements' && method === 'GET') {
    return [...store.achievements] as T;
  }
  if (pathname.match(/^\/api\/contest\/seasons\/\d+\/leaderboard$/) && method === 'GET') {
    const seasonId = Number(pathname.split('/')[4]);
    return [...(store.leaderboards[seasonId] ?? [])] as T;
  }
  if (pathname === '/api/contest/register') {
    const active = getActiveSeasonView();
    if (!active) throw new PreviewHttpError(400, 'Chưa có mùa giải.');
    if (method === 'POST') {
      store.registeredSeasonIds.add(active.season.id);
      active.season.participants += 1;
    } else if (method === 'DELETE') {
      store.registeredSeasonIds.delete(active.season.id);
      active.season.participants = Math.max(0, active.season.participants - 1);
    }
    return currentContestPayload() as T;
  }
  if (pathname === '/api/contest/attempts' && method === 'POST') {
    const active = getActiveSeasonView();
    if (!active) throw new PreviewHttpError(400, 'Chưa có mùa giải đang mở.');
    const existing = Object.values(store.contestAttempts).find(
      (a) => a.view.seasonId === active.season.id && a.view.status === 'IN_PROGRESS',
    );
    if (existing) return existing.view as T;

    const pool = (store.poolsBySeason[active.season.id] ?? []).filter((p) => p.selected);
    const chosen = pool.length > 0 ? pool : (store.poolsBySeason[active.season.id] ?? []).slice(0, 4);
    const id = genId();
    const now = Date.now();
    const attemptNo =
      Object.values(store.contestAttempts).filter((a) => a.view.seasonId === active.season.id).length + 1;
    const first = chosen[0];

    const slots: ProblemSlot[] = chosen.map((_, idx) => ({
      position: idx,
      status: idx === 0 ? 'OPEN' : 'LOCKED',
      submitCount: 0,
      timeSeconds: 0,
    }));

    const view: AttemptView = {
      id,
      seasonId: active.season.id,
      seasonName: active.season.name,
      attemptNo,
      maxAttempts: active.season.maxAttempts,
      status: 'IN_PROGRESS',
      startedAt: new Date(now).toISOString(),
      deadlineAt: new Date(now + active.season.timeLimitMinutes * 60_000).toISOString(),
      finishedAt: null,
      serverNow: new Date(now).toISOString(),
      solvedCount: 0,
      totalTimeSeconds: 0,
      durationSeconds: 0,
      problems: slots,
      current: first
        ? {
            position: 0,
            problemId: first.problemId,
            title: first.title,
            statement: first.statement,
            topic: first.topic,
            level: first.level,
            languageId: 62,
            samples: first.samples,
            openedAt: new Date(now).toISOString(),
          }
        : null,
    };

    store.contestAttempts[id] = { view, poolProblems: chosen };
    return { ...view } as T;
  }
  if (pathname.match(/^\/api\/contest\/attempts\/\d+/)) {
    const parts = pathname.split('/').filter(Boolean); // ['api', 'contest', 'attempts', id, action?]
    const attemptId = Number(parts[3]);
    const action = parts[4];
    const record = store.contestAttempts[attemptId];
    if (!record) throw new PreviewHttpError(404, 'Không tìm thấy lượt thi.');
    const v = record.view;
    v.serverNow = new Date().toISOString();

    if (!action && method === 'GET') return { ...v } as T;

    if (action === 'run' && method === 'POST') {
      const code = String(body.sourceCode ?? '');
      const sim: ContestRunResult = buildSimulatedCodeTests(v.current?.samples ?? [], code, 2);
      return sim as T;
    }

    const advanceSlot = (markAs: 'SOLVED' | 'SKIPPED') => {
      if (!v.current) return;
      const curIdx = v.current.position;
      const slot = v.problems[curIdx];
      if (slot) {
        slot.status = markAs;
        slot.submitCount += markAs === 'SOLVED' ? 1 : 0;
        slot.timeSeconds = 185;
        v.durationSeconds = v.durationSeconds + slot.timeSeconds;
        if (markAs === 'SOLVED') {
          v.solvedCount += 1;
          v.totalTimeSeconds += slot.timeSeconds;
        }
      }
      const nextIdx = curIdx + 1;
      if (nextIdx < v.problems.length && v.problems[nextIdx]) {
        v.problems[nextIdx].status = 'OPEN';
        const nextProb = record.poolProblems[nextIdx];
        v.current = nextProb
          ? {
              position: nextIdx,
              problemId: nextProb.problemId,
              title: nextProb.title,
              statement: nextProb.statement,
              topic: nextProb.topic,
              level: nextProb.level,
              languageId: 62,
              samples: nextProb.samples,
              openedAt: new Date().toISOString(),
            }
          : null;
      } else {
        v.status = 'FINISHED';
        v.finishedAt = new Date().toISOString();
        v.current = null;
      }
    };

    if (action === 'submit' && method === 'POST') {
      const code = String(body.sourceCode ?? '');
      const sim = buildSimulatedCodeTests(v.current?.samples ?? [], code, 3);
      if (sim.passed) {
        advanceSlot('SOLVED');
      } else if (v.current && v.problems[v.current.position]) {
        v.problems[v.current.position].submitCount += 1;
      }
      const res: ContestSubmitResult = {
        passed: sim.passed,
        passedCount: sim.testResults.filter((r) => r.passed).length,
        totalCount: sim.testResults.length,
        testResults: sim.testResults,
        attempt: { ...v },
      };
      return res as T;
    }

    if (action === 'skip' && method === 'POST') {
      advanceSlot('SKIPPED');
      return { ...v } as T;
    }

    if (action === 'finish' && method === 'POST') {
      v.problems.forEach((s) => {
        if (s.status === 'LOCKED' || s.status === 'OPEN') s.status = 'UNSOLVED';
      });
      v.status = 'FINISHED';
      v.finishedAt = new Date().toISOString();
      v.current = null;
      return { ...v } as T;
    }
  }

  // ── 8. ADMIN CONTEST SEASONS ──
  if (pathname === '/api/admin/contest/seasons' && method === 'GET') {
    return [...store.seasonViews] as T;
  }
  if (pathname === '/api/admin/contest/seasons' && method === 'POST') {
    const req = body as unknown as SeasonWrite;
    const id = genId();
    const created: AdminSeasonView = {
      season: {
        id,
        name: req.name,
        description: req.description ?? null,
        startAt: req.startAt,
        endAt: req.endAt,
        status: recomputeSeasonDatesStatus(req.startAt, req.endAt),
        problemCount: 0,
        maxAttempts: req.maxAttempts ?? 3,
        timeLimitMinutes: req.timeLimitMinutes ?? 90,
        participants: 0,
      },
      problems: [],
      hasAttempts: false,
    };
    store.seasonViews.unshift(created);
    store.poolsBySeason[id] = [];
    store.leaderboards[id] = [];
    addAudit('CREATE', `Tạo mùa giải "${req.name}"`);
    return created as T;
  }
  if (pathname.match(/^\/api\/admin\/contest\/seasons\/\d+/)) {
    const parts = pathname.split('/').filter(Boolean); // ['api', 'admin', 'contest', 'seasons', id, sub?, subId?]
    const seasonId = Number(parts[4]);
    const sub = parts[5];
    const subId = parts[6] ? Number(parts[6]) : undefined;
    const sv = store.seasonViews.find((v) => v.season.id === seasonId);
    if (!sv) throw new PreviewHttpError(404, 'Không tìm thấy mùa giải.');

    if (!sub && method === 'GET') return sv as T;
    if (!sub && method === 'PUT') {
      const req = body as unknown as SeasonWrite;
      sv.season.name = req.name;
      sv.season.startAt = req.startAt;
      sv.season.endAt = req.endAt;
      sv.season.status = recomputeSeasonDatesStatus(req.startAt, req.endAt);
      if (req.maxAttempts !== undefined) sv.season.maxAttempts = req.maxAttempts;
      if (req.timeLimitMinutes !== undefined) sv.season.timeLimitMinutes = req.timeLimitMinutes;
      addAudit('UPDATE', `Cập nhật mùa giải "${req.name}"`);
      return sv as T;
    }
    if (!sub && method === 'DELETE') {
      store.seasonViews = store.seasonViews.filter((v) => v.season.id !== seasonId);
      addAudit('DELETE', `Xóa mùa giải "${sv.season.name}"`);
      return undefined as T;
    }
    if (sub === 'problems' && method === 'PUT') {
      const ids = Array.isArray(body.problemIds) ? (body.problemIds as number[]) : [];
      const pool = store.poolsBySeason[seasonId] ?? [];
      pool.forEach((p) => {
        const idx = ids.indexOf(p.problemId);
        p.selected = idx >= 0;
        p.position = idx >= 0 ? idx : null;
      });
      sv.problems = ids
        .map((pid) => pool.find((p) => p.problemId === pid))
        .filter((p): p is AdminPoolProblem => !!p)
        .map((p, idx) => ({ position: idx, problemId: p.problemId, title: p.title, topic: p.topic, level: p.level }));
      sv.season.problemCount = sv.problems.length;
      return sv as T;
    }
    if (sub === 'pool') {
      const pool = (store.poolsBySeason[seasonId] ??= []);
      if (!body.templateId && !body.problemId && !subId && method === 'GET') {
        return [...pool] as T;
      }
      if (subId && method === 'DELETE') {
        store.poolsBySeason[seasonId] = pool.filter((p) => p.problemId !== subId);
        return undefined as T;
      }
      if (parts[6] === 'generate' && method === 'POST') {
        const tplId = Number(body.templateId);
        const tpl = store.templates.find((t) => t.id === tplId) ?? store.templates[0];
        const newId = genId();
        const item: AdminPoolProblem = {
          problemId: newId,
          title: `[Preview AI] ${tpl.name} #${newId}`,
          topic: tpl.topic.name,
          level: tpl.level,
          statement: `${tpl.statementPattern}\n\n(Sinh mô phỏng trong Preview Mode cho mùa giải "${sv.season.name}")`,
          samples: [{ input: '4\n2 4 6 8', expectedOutput: '20' }],
          testCaseCount: 4,
          sourceType: 'AI_GENERATED',
          selected: false,
          position: null,
          createdAt: new Date().toISOString(),
          referenceSolution: tpl.referenceSolutionCode,
        };
        pool.unshift(item);
        return item as T;
      }
      if (method === 'POST' && body.problemId) {
        const pid = Number(body.problemId);
        const existing = pool.find((p) => p.problemId === pid);
        if (existing) return existing as T;
        const prob = store.problems.find((p) => p.id === pid);
        if (!prob) throw new PreviewHttpError(404, 'Không tìm thấy bài tập.');
        const item: AdminPoolProblem = {
          problemId: prob.id,
          title: prob.templateName ?? `Bài tập #${prob.id}`,
          topic: prob.topic,
          level: prob.level,
          statement: prob.statement,
          samples: prob.samples,
          testCaseCount: prob.testCaseCount,
          sourceType: prob.sourceType,
          selected: false,
          position: null,
          createdAt: prob.createdAt,
          referenceSolution: prob.referenceSolution ?? null,
        };
        pool.unshift(item);
        return item as T;
      }
    }
  }

  // ── 9. ADMIN DASHBOARD, USERS & AUDIT LOGS ──
  if (pathname === '/api/admin/dashboard' && method === 'GET') {
    return computeDashboardStats() as T;
  }
  if (pathname === '/api/admin/audit-logs' && method === 'GET') {
    const actionFilter = query.get('action');
    const logs = actionFilter ? store.auditLogs.filter((l) => l.action === actionFilter) : store.auditLogs;
    return [...logs] as T;
  }
  if (pathname === '/api/admin/users' && method === 'GET') {
    const roleFilter = query.get('role');
    const search = (query.get('search') ?? '').trim().toLowerCase();
    const filtered = store.adminUsers.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (search && !u.fullName.toLowerCase().includes(search) && !u.email.toLowerCase().includes(search)) return false;
      return true;
    });
    return filtered as T;
  }
  if (pathname === '/api/admin/users' && method === 'POST') {
    const created: AdminUser = {
      id: genId(),
      fullName: String(body.fullName ?? 'Người dùng mới'),
      email: String(body.email ?? `user${store.nextId}@demo.com`).toLowerCase(),
      role: (body.role as BackendRole) ?? 'STUDENT',
      active: true,
      createdAt: new Date().toISOString(),
      solvedCount: 0,
    };
    store.adminUsers.unshift(created);
    addAudit('CREATE', `Thêm người dùng "${created.fullName}"`);
    return created as T;
  }
  if (pathname.match(/^\/api\/admin\/users\/\d+/)) {
    const parts = pathname.split('/').filter(Boolean); // ['api', 'admin', 'users', id, sub?]
    const uid = Number(parts[3]);
    const sub = parts[4];
    const target = store.adminUsers.find((u) => u.id === uid);
    if (!target) throw new PreviewHttpError(404, 'Không tìm thấy người dùng.');

    if (!sub && method === 'GET') return target as T;
    if (!sub && method === 'PUT') {
      if (typeof body.fullName === 'string') target.fullName = body.fullName;
      if (typeof body.email === 'string') target.email = body.email.toLowerCase();
      if (typeof body.role === 'string') target.role = body.role as BackendRole;
      addAudit('UPDATE', `Cập nhật tài khoản "${target.fullName}"`);
      return { ...target } as T;
    }
    if (!sub && method === 'DELETE') {
      store.adminUsers = store.adminUsers.filter((u) => u.id !== uid);
      addAudit('DELETE', `Xóa tài khoản "${target.fullName}"`);
      return undefined as T;
    }
    if (sub === 'toggle-status' && method === 'PATCH') {
      target.active = !target.active;
      addAudit('TOGGLE', `${target.active ? 'Mở khóa' : 'Khóa'} tài khoản "${target.fullName}"`);
      return { ...target } as T;
    }
    if (sub === 'history' && method === 'GET') {
      return [...store.historyItems] as T;
    }
    if (sub === 'self-assessment' && method === 'GET') {
      return (store.selfAssessments[uid] ?? store.selfAssessments[1] ?? []) as T;
    }
    if (sub === 'topic-bands' && method === 'GET') {
      return (store.topicBands[uid] ?? store.topicBands[1] ?? []) as T;
    }
  }

  console.warn(`[PreviewMockApi] Endpoint chưa có mock handler: ${method} ${rawPath}`);
  return undefined as T;
}

export { TOPIC_INFOS };
