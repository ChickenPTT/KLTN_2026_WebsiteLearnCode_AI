/**
 * Dữ liệu Mock nhất quán cho Frontend Preview Mode (VITE_APP_MODE=preview).
 * Tái sử dụng tối đa dữ liệu mock sẵn có: PRACTICE_PROBLEMS, TOPIC_INFOS, MOCK_USERS,
 * MOCK_SUBMISSIONS, MOCK_FLASHCARD_SETS, MOCK_USER_FLASHCARD_SETS, league/mockData,
 * SUBMISSION_TIMELINE_DATA.
 */
import { PRACTICE_PROBLEMS, TOPIC_INFOS } from '@/types';
import { MOCK_USERS, type UserRole } from '@/data/mockAuth';
import { MOCK_STREAK, MOCK_SUBMISSIONS, MOCK_TOPIC_PROGRESS, MOCK_XP } from '@/data/userMockData';
import {
  DEFAULT_ALGORITHM_CARDS,
  MOCK_FLASHCARD_SETS,
  MOCK_USER_FLASHCARD_SETS,
} from '@/data/flashcardMockData';
import {
  achievements as MOCK_LEAGUE_ACHIEVEMENTS,
  players as MOCK_LEAGUE_PLAYERS,
  seasons as MOCK_LEAGUE_SEASONS,
} from '@/pages/user/league/mockData';
import { SUBMISSION_TIMELINE_DATA } from '@/pages/admin/dashboardData';
import type {
  AdminUser,
  AuditLog,
  BackendFlashcardDeck,
  BackendHistoryDetail,
  BackendHistoryItem,
  BackendProblem,
  BackendRole,
  BackendSelfAssessmentItem,
  BackendTopicBandItem,
  BackendUser,
  FlashcardStudyProgress,
  QuizSession,
  Template,
  Topic,
} from '@/lib/api';
import type {
  AchievementItem,
  ContestSeason,
  LeaderboardRow,
} from '@/lib/contestApi';
import type { AdminPoolProblem, AdminSeasonView } from '@/lib/adminContestApi';

export interface PreviewAccount {
  id: number;
  email: string;
  password: string;
  fullName: string;
  role: BackendRole;
  uiRole: UserRole;
  onboardingCompleted: boolean;
  createdAt: string;
  solvedCount: number;
}

const ROLE_TO_BACKEND: Record<UserRole, BackendRole> = {
  student: 'STUDENT',
  teacher: 'TEACHER',
  admin: 'ADMIN',
};

/** 3 tài khoản Preview cố định (tái sử dụng từ MOCK_USERS với ID số) */
export const PREVIEW_ACCOUNTS: PreviewAccount[] = MOCK_USERS.map((u, idx) => ({
  id: idx + 1,
  email: u.email,
  password: u.password,
  fullName: u.name,
  role: ROLE_TO_BACKEND[u.role],
  uiRole: u.role,
  onboardingCompleted: !(u.isNewUser ?? false),
  createdAt: '2026-09-01T08:00:00Z',
  solvedCount: u.role === 'student' ? 4 : 0,
}));

export function toBackendUser(acc: PreviewAccount): BackendUser {
  return {
    id: acc.id,
    email: acc.email,
    fullName: acc.fullName,
    role: acc.role,
    onboardingCompleted: acc.onboardingCompleted,
    createdAt: acc.createdAt,
  };
}

/** Danh sách user cho Admin Users & Dashboard (nhất quán với leaderboard) */
export function createInitialAdminUsers(): AdminUser[] {
  const baseUsers: AdminUser[] = PREVIEW_ACCOUNTS.map((acc) => ({
    id: acc.id,
    fullName: acc.fullName,
    email: acc.email,
    role: acc.role,
    active: true,
    createdAt: acc.createdAt,
    solvedCount: acc.solvedCount,
  }));

  const extraStudents: AdminUser[] = MOCK_LEAGUE_PLAYERS.slice(0, 6).map((p, idx) => ({
    id: idx + 10,
    fullName: p.name,
    email: `sv${idx + 1}@mnemonic.edu.vn`,
    role: 'STUDENT',
    active: idx !== 4,
    createdAt: `2026-09-0${(idx % 8) + 2}T09:00:00Z`,
    solvedCount: Math.max(3, Math.min(28, Math.round(p.completed / 2))),
  }));

  return [...baseUsers, ...extraStudents];
}

export function createInitialTopics(): Topic[] {
  return TOPIC_INFOS.map((t, idx) => ({
    id: idx + 1,
    name: t.name,
    colorTag: '#5e8dfa',
  }));
}

const EXTRA_DRAFT_PROBLEMS: BackendProblem[] = [
  {
    id: 25,
    statement:
      'Tìm cặp phần tử có hiệu bằng K\n\nCho mảng số nguyên gồm N phần tử và số nguyên K. Đếm số cặp chỉ số (i, j) với i < j sao cho |a[i] - a[j]| = K.',
    topic: 'Array',
    level: 'basic',
    languageId: 62,
    status: 'DRAFT',
    sourceType: 'AI_GENERATED',
    createdAt: '2026-10-12T10:15:00Z',
    samples: [{ input: '5 2\n1 5 3 4 2', expectedOutput: '3' }],
    testCaseCount: 5,
    templateName: 'AI Biến thể - Cặp phần tử hiệu K',
    referenceSolution:
      'import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    // Mô phỏng lời giải mẫu\n  }\n}',
  },
  {
    id: 26,
    statement:
      'Kiểm tra chuỗi đối xứng bỏ qua ký tự đặc biệt\n\nĐọc một dòng chuỗi từ stdin, in YES nếu chuỗi đối xứng khi bỏ qua ký tự không phải chữ/số, ngược lại in NO.',
    topic: 'String',
    level: 'intermediate',
    languageId: 71,
    status: 'DRAFT',
    sourceType: 'AI_GENERATED',
    createdAt: '2026-10-13T14:20:00Z',
    samples: [{ input: 'A man, a plan, a canal: Panama', expectedOutput: 'YES' }],
    testCaseCount: 6,
    templateName: 'AI Đề mới - Palindrome Chuẩn hóa',
    referenceSolution:
      'import sys\ns = "".join(ch.lower() for ch in sys.stdin.read() if ch.isalnum())\nprint("YES" if s == s[::-1] else "NO")',
  },
  {
    id: 27,
    statement:
      'Độ sâu tối đa của cây nhị phân\n\nCho biểu diễn cây nhị phân theo mức, tính chiều cao lớn nhất từ gốc tới lá.',
    topic: 'Tree',
    level: 'advanced',
    languageId: 62,
    status: 'DRAFT',
    sourceType: 'AI_GENERATED',
    createdAt: '2026-10-14T09:05:00Z',
    samples: [{ input: '7\n3 9 20 -1 -1 15 7', expectedOutput: '3' }],
    testCaseCount: 4,
    templateName: 'AI Đề mới - Chiều cao Cây nhị phân',
    referenceSolution: '// Lời giải mẫu Preview Mode',
  },
];

/** Chuyển PRACTICE_PROBLEMS (24 bài) + 3 bài AI DRAFT thành kho bài tập dùng chung User & Admin */
export function createInitialProblems(): BackendProblem[] {
  const published: BackendProblem[] = PRACTICE_PROBLEMS.map((p, idx) => ({
    id: idx + 1,
    statement: `${p.title}\n\n${p.description}`,
    topic: p.topic,
    level: p.difficulty,
    languageId: 62,
    status: 'PUBLISHED',
    sourceType: 'MANUAL',
    createdAt: `2026-09-${String((idx % 20) + 1).padStart(2, '0')}T08:30:00Z`,
    samples: (p.examples ?? []).map((ex) => ({
      input: ex.input,
      expectedOutput: ex.output,
    })),
    testCaseCount: Math.max(2, p.examples?.length ?? 2),
    templateName: p.title,
    referenceSolution: p.starterCodes?.java ?? p.starterCode,
  }));

  return [...published, ...EXTRA_DRAFT_PROBLEMS];
}

export const PROBLEM_SLUG_TO_ID: Record<string, number> = Object.fromEntries(
  PRACTICE_PROBLEMS.map((p, idx) => [p.id.toLowerCase(), idx + 1]),
);

export function createInitialTemplates(topics: Topic[]): Template[] {
  const byName = (name: string): Topic =>
    topics.find((t) => t.name.toLowerCase() === name.toLowerCase()) ?? topics[0];

  return [
    {
      id: 1,
      name: 'Tìm cặp tổng bằng K trong mảng',
      topic: byName('Array'),
      level: 'beginner',
      generatorType: 'INTEGER_ARRAY',
      minN: 5,
      maxN: 100,
      minValue: -100,
      maxValue: 100,
      statementPattern: 'Cho mảng số nguyên N phần tử và giá trị mục tiêu K. Hãy tìm hai phần tử có tổng bằng K.',
      referenceSolutionCode: 'import java.util.*;\npublic class Main {\n  public static void main(String[] args) {}\n}',
      languageId: 62,
      createdAt: '2026-09-05T08:00:00Z',
    },
    {
      id: 2,
      name: 'Kiểm tra chuỗi đối xứng nâng cao',
      topic: byName('String'),
      level: 'basic',
      generatorType: 'STRING_BASIC',
      minN: 3,
      maxN: 120,
      minValue: null,
      maxValue: null,
      statementPattern: 'Kiểm tra chuỗi đầu vào có phải chuỗi Palindrome hay không.',
      referenceSolutionCode: 'import sys\ns = sys.stdin.read().strip()\nprint("YES" if s == s[::-1] else "NO")',
      languageId: 71,
      createdAt: '2026-09-07T10:00:00Z',
    },
    {
      id: 3,
      name: 'Đếm tần suất xuất hiện với Hash Map',
      topic: byName('Hash Table'),
      level: 'intermediate',
      generatorType: 'INTEGER_ARRAY',
      minN: 10,
      maxN: 500,
      minValue: 0,
      maxValue: 1000,
      statementPattern: 'Tìm phần tử xuất hiện nhiều nhất trong dãy số nguyên.',
      referenceSolutionCode: 'import java.util.*;\npublic class Main {\n  public static void main(String[] args) {}\n}',
      languageId: 62,
      createdAt: '2026-09-10T11:30:00Z',
    },
    {
      id: 4,
      name: 'Cân bằng biểu thức ngoặc đơn giản',
      topic: byName('Stack'),
      level: 'beginner',
      generatorType: 'STRING_BASIC',
      minN: 2,
      maxN: 200,
      minValue: null,
      maxValue: null,
      statementPattern: 'Xác định chuỗi dấu ngoặc (), [], {} có hợp lệ hay không.',
      referenceSolutionCode: 'import java.util.*;\npublic class Main {\n  public static void main(String[] args) {}\n}',
      languageId: 62,
      createdAt: '2026-09-12T15:00:00Z',
    },
    {
      id: 5,
      name: 'Tìm kiếm nhị phân trên dãy tăng dần',
      topic: byName('Binary Search'),
      level: 'basic',
      generatorType: 'INTEGER_ARRAY',
      minN: 5,
      maxN: 1000,
      minValue: -5000,
      maxValue: 5000,
      statementPattern: 'Tìm vị trí của giá trị X trong mảng đã sắp xếp tăng dần.',
      referenceSolutionCode: 'import java.util.*;\npublic class Main {\n  public static void main(String[] args) {}\n}',
      languageId: 62,
      createdAt: '2026-09-15T09:15:00Z',
    },
    {
      id: 6,
      name: 'Ước chung lớn nhất & Phép chia nguyên',
      topic: byName('Recursion'),
      level: 'beginner',
      generatorType: 'TWO_INTEGERS',
      minN: null,
      maxN: null,
      minValue: 1,
      maxValue: 100000,
      statementPattern: 'Cho hai số nguyên dương a và b, tính ước chung lớn nhất bằng thuật toán Euclid.',
      referenceSolutionCode: 'import sys, math\na, b = map(int, sys.stdin.read().split())\nprint(math.gcd(a, b))',
      languageId: 71,
      createdAt: '2026-09-18T14:40:00Z',
    },
  ];
}

/** Tạo lịch sử làm bài & chi tiết khớp trực tiếp với PRACTICE_PROBLEMS */
export function createInitialHistory(problems: BackendProblem[]): {
  items: BackendHistoryItem[];
  details: Record<number, BackendHistoryDetail>;
} {
  const findProblem = (titleKeyword: string, fallbackIdx: number): BackendProblem =>
    problems.find((p) => (p.templateName ?? p.statement).toLowerCase().includes(titleKeyword.toLowerCase())) ??
    problems[fallbackIdx];

  const items: BackendHistoryItem[] = [];
  const details: Record<number, BackendHistoryDetail> = {};
  let nextId = 101;

  MOCK_SUBMISSIONS.forEach((rec, recIdx) => {
    const matched = findProblem(rec.problem, recIdx);
    rec.attempts.forEach((att, attIdx) => {
      const id = nextId++;
      const passed = att.status === 'passed';
      const langId = att.language.toLowerCase() === 'python' ? 71 : 62;
      const runtimeSec = Number.parseFloat(att.runtime) ? Number.parseFloat(att.runtime) / 1000 : 0.045;
      const memKb = Number.parseFloat(att.memory) ? Math.round(Number.parseFloat(att.memory) * 1024) : 41984;
      const dayOffset = recIdx + attIdx;
      const date = new Date(Date.now() - dayOffset * 86_400_000).toISOString();

      const summary: BackendHistoryItem = {
        id,
        problemId: matched.id,
        problemTitle: matched.templateName ?? rec.problem,
        topic: matched.topic,
        level: matched.level,
        passed,
        submittedAt: date,
        languageId: langId,
        passedCount: att.testPassedCount,
        totalCount: att.testTotalCount,
        maxTime: runtimeSec,
        maxMemory: memKb,
        aiSeverity: passed ? 'none' : 'major',
      };

      items.push(summary);
      details[id] = {
        summary,
        sourceCode: att.code,
        aiFeedback: {
          errorType: passed ? 'none' : 'logic',
          suspectedLines: passed ? [] : [4, 5],
          explanation: att.feedback.overall,
          hint: att.feedback.suggestions[0] ?? att.feedback.complexity,
          severity: passed ? 'none' : 'major',
        },
      };
    });
  });

  return { items, details };
}

export function createInitialSelfAssessments(): Record<number, BackendSelfAssessmentItem[]> {
  return {
    1: [
      { topic: 'Array', level: 'intermediate' },
      { topic: 'String', level: 'basic' },
      { topic: 'Hash Table', level: 'basic' },
      { topic: 'Two Pointers', level: 'basic' },
      { topic: 'Linked List', level: 'basic' },
      { topic: 'Stack', level: 'intermediate' },
      { topic: 'Queue', level: 'beginner' },
      { topic: 'Recursion', level: 'basic' },
      { topic: 'Sorting', level: 'intermediate' },
      { topic: 'Binary Search', level: 'basic' },
      { topic: 'Tree', level: 'beginner' },
      { topic: 'Graph', level: 'beginner' },
    ],
  };
}

export function createInitialTopicBands(): Record<number, BackendTopicBandItem[]> {
  return {
    1: [
      { topic: 'Array', bandIndex: 2 },
      { topic: 'Stack', bandIndex: 2 },
      { topic: 'Linked List', bandIndex: 1 },
      { topic: 'Binary Search', bandIndex: 1 },
    ],
  };
}

export function createInitialUserStats() {
  return {
    streak: MOCK_STREAK,
    totalXp: MOCK_XP,
    solvedCount: 4,
    totalSubmissions: 9,
    topicProgress: { ...MOCK_TOPIC_PROGRESS },
    joinedAt: '2026-09-01T08:00:00Z',
  };
}

/** Chuyển Flashcard Mock thành BackendFlashcardDeck (ID số 1..11) */
export function createInitialFlashcardDecks(): BackendFlashcardDeck[] {
  const combined = [...MOCK_FLASHCARD_SETS, ...MOCK_USER_FLASHCARD_SETS];
  let termSeq = 1000;

  return combined.map((set, idx) => {
    const cards =
      set.cards && set.cards.length > 0
        ? set.cards
        : DEFAULT_ALGORITHM_CARDS.slice((idx % 2) * 4, (idx % 2) * 4 + 6);

    const isStudentOwn = set.authorRole === 'student';

    return {
      id: idx + 1,
      name: set.title,
      description: set.subtitle,
      authorName: set.authorName,
      authorRole: set.authorRole ?? 'admin',
      ownerId: isStudentOwn ? 1 : set.authorRole === 'teacher' ? 2 : 3,
      isPublic: set.isPublic ?? true,
      viewCount: set.viewCount,
      terms: cards.map((c) => ({
        id: ++termSeq,
        term: c.term,
        definition: c.definition,
      })),
      createdAt: `2026-09-${String((idx % 20) + 1).padStart(2, '0')}T08:00:00Z`,
    };
  });
}

export function createInitialStudyProgress(decks: BackendFlashcardDeck[]): FlashcardStudyProgress[] {
  return [
    {
      id: 1,
      userId: 1,
      deckId: decks[0]?.id ?? 1,
      knownCards: decks[0]?.terms.length ?? 12,
      totalCards: decks[0]?.terms.length ?? 12,
      completedAt: new Date(Date.now() - 3600_000).toISOString(),
    },
    {
      id: 2,
      userId: 1,
      deckId: decks[8]?.id ?? 9,
      knownCards: decks[8]?.terms.length ?? 3,
      totalCards: decks[8]?.terms.length ?? 3,
      completedAt: new Date(Date.now() - 86_400_000).toISOString(),
    },
  ];
}

export function createInitialQuizHistory(decks: BackendFlashcardDeck[]): QuizSession[] {
  return [
    {
      id: 501,
      quizType: 'BY_DECK',
      status: 'COMPLETED',
      currentRound: 2,
      totalRounds: 2,
      createdAt: new Date(Date.now() - 7200_000).toISOString(),
      deckId: decks[0]?.id ?? 1,
      deckName: decks[0]?.name ?? 'Thuật toán - 1',
      deckWordCount: decks[0]?.terms.length ?? 12,
    },
  ];
}

export function createInitialAuditLogs(): AuditLog[] {
  return [
    { id: 1, action: 'CREATE', user: 'Admin Demo', target: 'Tạo mùa giải Code Warriors - Mùa 04', time: '10 phút trước' },
    { id: 2, action: 'TOGGLE', user: 'Admin Demo', target: 'Xuất bản bài tập "Two Sum"', time: '32 phút trước' },
    { id: 3, action: 'UPDATE', user: 'Giảng viên Demo', target: 'Cập nhật template "Tìm cặp tổng bằng K"', time: '1 giờ trước' },
    { id: 4, action: 'CREATE', user: 'Admin Demo', target: 'Tạo bộ Flashcard "Thuật toán - 1"', time: '3 giờ trước' },
    { id: 5, action: 'DELETE', user: 'Admin Demo', target: 'Xóa bản nháp bài tập thử nghiệm #99', time: 'Hôm qua' },
  ];
}

/** Khởi tạo dữ liệu Đấu hạng nhất quán giữa User League & Admin League */
export function createInitialLeagueData(problems: BackendProblem[]): {
  seasonViews: AdminSeasonView[];
  poolsBySeason: Record<number, AdminPoolProblem[]>;
  leaderboards: Record<number, LeaderboardRow[]>;
  achievements: AchievementItem[];
} {
  const statusMap: Record<'active' | 'completed' | 'upcoming', ContestSeason['status']> = {
    active: 'ACTIVE',
    completed: 'ENDED',
    upcoming: 'UPCOMING',
  };

  const seasonViews: AdminSeasonView[] = [];
  const poolsBySeason: Record<number, AdminPoolProblem[]> = {};
  const leaderboards: Record<number, LeaderboardRow[]> = {};

  MOCK_LEAGUE_SEASONS.forEach((s, idx) => {
    const seasonId = idx + 1;
    const picked = problems.slice(idx * 4, idx * 4 + 4);
    const extraPool = problems.slice(16, 18);
    const poolAll = [...picked, ...extraPool];

    const poolItems: AdminPoolProblem[] = poolAll.map((p, pIdx) => ({
      problemId: p.id,
      title: p.templateName ?? `Bài tập #${p.id}`,
      topic: p.topic,
      level: p.level,
      statement: p.statement,
      samples: p.samples,
      testCaseCount: p.testCaseCount,
      sourceType: p.sourceType,
      selected: pIdx < 4,
      position: pIdx < 4 ? pIdx : null,
      createdAt: p.createdAt,
      referenceSolution: p.referenceSolution ?? null,
    }));

    poolsBySeason[seasonId] = poolItems;

    seasonViews.push({
      season: {
        id: seasonId,
        name: s.name,
        description: `Mùa giải lập trình thuật toán (${s.name})`,
        startAt: s.startDate,
        endAt: s.endDate,
        status: statusMap[s.status],
        problemCount: picked.length,
        maxAttempts: 3,
        timeLimitMinutes: 90,
        participants: s.participants,
      },
      problems: picked.map((p, pIdx) => ({
        position: pIdx,
        problemId: p.id,
        title: p.templateName ?? `Bài tập #${p.id}`,
        topic: p.topic,
        level: p.level,
      })),
      hasAttempts: s.status === 'completed',
    });

    if (s.status === 'upcoming') {
      leaderboards[seasonId] = [];
    } else {
      leaderboards[seasonId] = MOCK_LEAGUE_PLAYERS.slice(0, 15).map((p, rIdx) => {
        const solvedCount = Math.max(1, 4 - Math.floor(rIdx / 4));
        const attemptsUsed = Math.min(3, (rIdx % 3) + 1);
        const totalTimeSeconds = (18 + rIdx * 5) * 60 + ((rIdx * 17) % 60);
        return {
          rank: rIdx + 1,
          userId: rIdx === 6 ? 1 : rIdx + 10,
          name: rIdx === 6 ? 'Sinh viên Demo' : p.name,
          solvedCount,
          attemptsUsed,
          totalTimeSeconds,
          durationSeconds: totalTimeSeconds,
          me: rIdx === 6,
        };
      });
    }
  });

  const achievements: AchievementItem[] = MOCK_LEAGUE_ACHIEVEMENTS.map((a) => ({
    id: a.id,
    title: a.title,
    desc: a.desc,
    icon: a.icon,
    rarity: a.rarity,
    earned: a.earned,
    date: a.earned ? '2026-09-15T00:00:00Z' : null,
  }));

  return { seasonViews, poolsBySeason, leaderboards, achievements };
}

export function getWeeklySubmissionTimeline() {
  return SUBMISSION_TIMELINE_DATA['7d'].dataPoints.map((d) => ({
    day: d.label,
    count: d.total,
    passed: d.passed,
  }));
}
