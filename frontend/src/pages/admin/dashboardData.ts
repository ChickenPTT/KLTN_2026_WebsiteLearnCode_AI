import type { SkillLevel } from '@/types';
import type { UserRecord } from './admin.types';

export interface LevelDistributionItem {
  level: SkillLevel;
  displayName: string;
  count: number;
  percentage: number;
  color: string;
}

export interface OverviewModuleStat {
  id: string;
  title: string;
  iconName: string;
  mainMetric: string;
  subMetrics: { label: string; value: string }[];
  targetTab: 'problems' | 'templates' | 'generator';
  badgeText: string;
  badgeType: 'success' | 'info' | 'purple';
}


// ── 2. DYNAMIC LEVEL DISTRIBUTION CALCULATION ──
export function calculateLevelDistribution(users: UserRecord[]): {
  totalCount: number;
  items: LevelDistributionItem[];
} {
  if (!users || users.length === 0) {
    return {
      totalCount: 0,
      items: [
        { level: 'expert', displayName: 'Nâng cao (Expert)', count: 0, percentage: 0, color: '#a995ff' },
        { level: 'advanced', displayName: 'Khá (Advanced)', count: 0, percentage: 0, color: '#f5c95d' },
        { level: 'intermediate', displayName: 'Trung bình (Intermediate)', count: 0, percentage: 0, color: '#5e8dfa' },
        { level: 'basic', displayName: 'Cơ bản (Basic)', count: 0, percentage: 0, color: '#78d39e' },
        { level: 'beginner', displayName: 'Mới bắt đầu (Beginner)', count: 0, percentage: 0, color: '#7d8599' },
      ],
    };
  }

  // Count levels from users solvedCount or assigned distribution
  const counts: Record<SkillLevel, number> = {
    expert: 0,
    advanced: 0,
    intermediate: 0,
    basic: 0,
    beginner: 0,
  };

  users.forEach((u) => {
    if (u.solvedCount >= 20) counts.expert += 1;
    else if (u.solvedCount >= 12) counts.advanced += 1;
    else if (u.solvedCount >= 8) counts.intermediate += 1;
    else if (u.solvedCount >= 5) counts.basic += 1;
    else counts.beginner += 1;
  });

  const total = users.length;

  const items: LevelDistributionItem[] = [
    {
      level: 'expert',
      displayName: 'Nâng cao (Expert)',
      count: counts.expert,
      percentage: Math.round((counts.expert / total) * 1000) / 10,
      color: '#a995ff',
    },
    {
      level: 'advanced',
      displayName: 'Khá (Advanced)',
      count: counts.advanced,
      percentage: Math.round((counts.advanced / total) * 1000) / 10,
      color: '#f5c95d',
    },
    {
      level: 'intermediate',
      displayName: 'Trung bình (Intermediate)',
      count: counts.intermediate,
      percentage: Math.round((counts.intermediate / total) * 1000) / 10,
      color: '#5e8dfa',
    },
    {
      level: 'basic',
      displayName: 'Cơ bản (Basic)',
      count: counts.basic,
      percentage: Math.round((counts.basic / total) * 1000) / 10,
      color: '#78d39e',
    },
    {
      level: 'beginner',
      displayName: 'Mới bắt đầu (Beginner)',
      count: counts.beginner,
      percentage: Math.round((counts.beginner / total) * 1000) / 10,
      color: '#7d8599',
    },
  ];

  return { totalCount: total, items };
}

// ── 3. CONTENT & AI MODULE OVERVIEW GENERATOR ──
export function getOverviewModules(
  problemCount: number,
  templateCount: number,
  aiGeneratedTotal = 0,
  aiSuccessRate = 0,
  aiGeneratedPublished = 0,
  publicProblemCount = problemCount,
  topicCount = 0,
): OverviewModuleStat[] {
  return [
    {
      id: 'mod-problems',
      title: 'Quản lý Bài tập',
      iconName: 'Code2',
      mainMetric: `${problemCount} bài tập`,
      subMetrics: [
        { label: 'Công khai', value: `${publicProblemCount} bài` },
        { label: 'Chủ đề', value: `${topicCount} chủ đề` },
      ],
      targetTab: 'problems',
      badgeText: 'Ngân hàng bài tập',
      badgeType: 'info',
    },
    {
      id: 'mod-templates',
      title: 'Template bài mẫu AI',
      iconName: 'FileSpreadsheet',
      mainMetric: `${templateCount} Template`,
      subMetrics: [
        { label: 'Cấp độ', value: '4 cấp độ' },
        { label: 'Cập nhật', value: 'Tuần này' },
      ],
      targetTab: 'templates',
      badgeText: 'Bộ bài mẫu AI',
      badgeType: 'success',
    },
    {
      id: 'mod-generator',
      title: 'Sinh đề thi bằng AI',
      iconName: 'Sparkles',
      mainMetric: `${aiGeneratedTotal} lượt yêu cầu`,
      subMetrics: [
        { label: 'Tỷ lệ thành công', value: `${aiSuccessRate}%` },
        { label: 'Xuất bản', value: `${aiGeneratedPublished} bài mới` },
      ],
      targetTab: 'generator',
      badgeText: 'Mnemonic AI Engine',
      badgeType: 'purple',
    },
  ];
}
