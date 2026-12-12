import type { DifficultyLevel, SkillLevel } from '@/types';

export type AdminTab = 'dashboard' | 'users' | 'problems' | 'templates' | 'generator' | 'flashcards' | 'league' | 'logs' | 'profile';

export type LeagueSubTab = 'overview' | 'seasons' | 'leaderboard' | 'summary';

export interface UserTopicStat {
  topic: string;
  solvedCount: number;
  level: SkillLevel;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'teacher' | 'admin';
  solvedCount: number;
  status: 'active' | 'suspended';
  joinDate: string;
  topicStats?: UserTopicStat[];
}

export interface ActivityLog {
  id: string;
  user: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'TOGGLE';
  target: string;
  time: string;
}

// Template mẫu đại diện cho 1 bài tập mẫu chuẩn dùng làm cơ sở cho AI sinh đề
export interface SampleTemplate {
  id: string;
  title: string;
  topic: string;
  level: SkillLevel;
  description: string;
  starterCode: string;
  solutionCode?: string;  sampleInput?: string;
  sampleOutput?: string;
  minLength?: number;
  maxLength?: number;
  minValue?: number;
  maxValue?: number;
  generatorType?: 'TWO_INTEGERS' | 'INTEGER_ARRAY' | 'STRING_BASIC';
  languageId?: number;
  updatedAt: string;
}

export interface GeneratedQuestion {
  id: string;
  title: string;
  topic: string;
  difficulty: SkillLevel;
  starterCode: string;
  description?: string;
  sampleInput?: string;
  sampleOutput?: string;
  isPublic?: boolean; // Trạng thái xuất bản / public
  tags?: string[];
  points?: number;
  initialCode?: string;
  testCases?: { input: string; output: string }[];
  aiGuidePrompt?: string;
}
