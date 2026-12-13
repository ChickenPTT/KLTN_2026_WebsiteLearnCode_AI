import { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  Search,
  Play,
  Code2,
  Filter,
  AlignJustify,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CircleDashed,
  ArrowDownWideNarrow,
  KeyRound,
  Layers,
  Link2,
  ListOrdered,
  MoveHorizontal,
  Repeat,
  Share2,
  TreePine,
  Type,
  CheckCircle2,
  Clock,
  RotateCcw,
  type LucideIcon,
} from 'lucide-react';
import {
  type TopicInfo,
  type AuthMode,
  type SkillLevel,
  type PracticeProblem,
  LEVEL_COLORS,
  LEVEL_LABELS,
  LEVEL_ORDER,
} from '@/types';
import { useAuth } from '@/hooks/useAuth';
import { usePublishedProblems } from '@/hooks/usePublishedProblems';
import { useSubmissionStatus, type SubmissionStatus } from '@/hooks/useSubmissionStatus';
import { sameTopic } from '@/lib/problemsApi';
import { normalizeDifficulty } from '@/lib/difficulty';
import { Pagination } from '@/components/Pagination';
import { LoginModal } from '@/components/LoginModal';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Header } from '@/layout/Header';
import { Footer } from '@/layout/Footer';

const ICON_MAP: Record<string, LucideIcon> = {
  ListOrdered,
  Type,
  KeyRound,
  MoveHorizontal,
  Link2,
  Layers,
  AlignJustify,
  Repeat,
  ArrowDownWideNarrow,
  Search,
  TreePine,
  Share2,
};

const LEVEL_WEIGHT: Record<SkillLevel, number> = {
  beginner: 1,
  basic: 2,
  intermediate: 3,
  advanced: 4,
  expert: 5,
};

type ProblemStatus = 'todo' | 'failed' | 'passed';
type StatusFilter = 'all' | ProblemStatus;
type SortField = 'default' | 'title' | 'difficulty';
type SortDirection = 'asc' | 'desc';

const STATUS_FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'todo', label: 'Chưa làm' },
  { value: 'failed', label: 'Chưa đạt' },
  { value: 'passed', label: 'Đã đạt' },
];

function getProblemStatus(problemId: string, submissionMap: ReadonlyMap<string, SubmissionStatus>): ProblemStatus {
  const submissionStatus = submissionMap.get(problemId);
  if (submissionStatus === 'passed') {
    return 'passed';
  }
  if (submissionStatus === 'failed') {
    return 'failed';
  }
  return 'todo';
}

function getProblemLevel(problem: PracticeProblem): SkillLevel {
  const normalizedLevel = normalizeDifficulty(problem.difficulty);
  if (normalizedLevel) {
    return normalizedLevel;
  }
  return problem.difficulty;
}

function toShortDescription(description: string): string {
  const plainText = description
    .replace(/[#*`>_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (plainText.length > 160) {
    return plainText.substring(0, 157) + '...';
  }
  return plainText;
}

function renderStatusIcon(status: ProblemStatus) {
  if (status === 'passed') {
    return (
      <span className="topic-problem-status is-passed" title="Đã đạt">
        <CheckCircle2 size={17} />
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="topic-problem-status is-failed" title="Chưa đạt">
        <Clock size={17} />
      </span>
    );
  }
  return (
    <span className="topic-problem-status is-todo" title="Chưa làm">
      <CircleDashed size={17} />
    </span>
  );
}

interface TopicDetailPageProps {
  topic: TopicInfo;
  onBack: () => void;
  onGoPractice: (problemId: string) => void;
  onGoLanding: () => void;
  onGoAuth: (mode: AuthMode) => void;
  onGoTopics: () => void;
  onGoProfile?: () => void;
  onGoProgress?: () => void;
  onGoAdmin?: () => void;
  onGoSettings?: () => void;
  onGoLeague?: () => void;
  onLoggedOut?: () => void;
  onGoFlashcards?: () => void;
  onGoFlashcardLibrary?: () => void;
}

export function TopicDetailPage({
  topic,
  onBack,
  onGoPractice,
  onGoLanding,
  onGoAuth,
  onGoTopics,
  onGoProfile,
  onGoProgress,
  onGoAdmin,
  onGoSettings,
  onGoLeague,
  onLoggedOut,
  onGoFlashcards,
  onGoFlashcardLibrary,
}: TopicDetailPageProps) {
  const { user } = useAuth();
  const isLoggedIn = !!user;

  const [search, setSearch] = useState('');
  const [diffFilter, setDiffFilter] = useState<'all' | SkillLevel>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortField, setSortField] = useState<SortField>('default');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [showLoginModal, setShowLoginModal] = useState(false);

  // Trinh do tu danh gia cua hoc vien cho chu de nay (lay tu backend, khong doc localStorage)
  const { getSelfAssessment } = useAuth();
  const [userTopicLevel, setUserTopicLevel] = useState<SkillLevel | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    getSelfAssessment()
      .then((scores) => {
        if (!cancelled) setUserTopicLevel(scores.find((s) => sameTopic(s.topic, topic.name))?.level);
      })
      .catch(() => {
        if (!cancelled) setUserTopicLevel(undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [getSelfAssessment, topic.name]);

  const TopicIcon = ICON_MAP[topic.icon] ?? Code2;

  const { problems, loading, error, reload } = usePublishedProblems();
  const submissionMap = useSubmissionStatus();
  const allProblems = useMemo(() => problems.filter((p) => sameTopic(p.topic, topic.name)), [problems, topic]);
  // Dem tu du lieu that (topic co the duoc khoi phuc tu URL voi so lieu mau)
  const difficultyCounts = useMemo(() => {
    const counts: Record<SkillLevel, number> = { beginner: 0, basic: 0, intermediate: 0, advanced: 0, expert: 0 };
    allProblems.forEach((p) => {
      counts[p.difficulty] += 1;
    });
    return counts;
  }, [allProblems]);

  const problemsMatchingSearchAndLevel = useMemo(() => {
    const keyword = search.toLowerCase();
    return allProblems.filter((problem) => {
      const matchesSearch =
        problem.title.toLowerCase().includes(keyword) ||
        problem.description.toLowerCase().includes(keyword);
      const matchesLevel = diffFilter === 'all' || getProblemLevel(problem) === diffFilter;
      return matchesSearch && matchesLevel;
    });
  }, [allProblems, search, diffFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = { all: 0, todo: 0, failed: 0, passed: 0 };
    problemsMatchingSearchAndLevel.forEach((problem) => {
      counts.all += 1;
      counts[getProblemStatus(problem.id, submissionMap)] += 1;
    });
    return counts;
  }, [problemsMatchingSearchAndLevel, submissionMap]);

  const filteredProblems = useMemo(() => {
    const problemsMatchingStatus = problemsMatchingSearchAndLevel.filter((problem) => {
      if (statusFilter === 'all') {
        return true;
      }
      return getProblemStatus(problem.id, submissionMap) === statusFilter;
    });

    if (sortField === 'default') {
      return problemsMatchingStatus;
    }

    let directionFactor = 1;
    if (sortDirection === 'desc') {
      directionFactor = -1;
    }

    const sortedProblems = [...problemsMatchingStatus];
    sortedProblems.sort((firstProblem, secondProblem) => {
      let comparison = 0;
      if (sortField === 'title') {
        comparison = firstProblem.title.localeCompare(secondProblem.title, 'vi');
      } else {
        comparison = LEVEL_WEIGHT[getProblemLevel(firstProblem)] - LEVEL_WEIGHT[getProblemLevel(secondProblem)];
      }
      return comparison * directionFactor;
    });
    return sortedProblems;
  }, [problemsMatchingSearchAndLevel, statusFilter, submissionMap, sortField, sortDirection]);

  const handleSortClick = (field: 'title' | 'difficulty') => {
    if (sortField === field) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else {
        setSortDirection('asc');
      }
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const renderSortIcon = (field: 'title' | 'difficulty') => {
    if (sortField !== field) {
      return <ArrowUpDown size={13} className="topic-sort-icon" />;
    }
    if (sortDirection === 'asc') {
      return <ArrowUp size={13} className="topic-sort-icon is-active" />;
    }
    return <ArrowDown size={13} className="topic-sort-icon is-active" />;
  };

  const openProblem = (problemId: string) => {
    if (!isLoggedIn) {
      setShowLoginModal(true);
      return;
    }
    onGoPractice(problemId);
  };

  // Pagination Math
  const totalPages = Math.ceil(filteredProblems.length / pageSize) || 1;
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedProblems = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredProblems.slice(start, start + pageSize);
  }, [filteredProblems, safeCurrentPage, pageSize]);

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
        onGoAdmin={onGoAdmin}
        onGoSettings={onGoSettings}
        onGoLeague={onGoLeague}
        onLoggedOut={onLoggedOut}
      />

      <main className="topic-detail-main">
        <ErrorBoundary fallbackTitle="Không thể tải chi tiết chủ đề" onReset={onBack}>
        {/* Top navigation back button */}
        <div className="topic-detail-nav">
          <button
            type="button"
            className="topic-detail-back-btn"
            onClick={onBack}
            title="Quay lại danh sách các chủ đề"
          >
            <ArrowLeft size={16} /> Danh sách chủ đề
          </button>
        </div>

        {/* Hero Header */}
        <div className="topic-detail-hero">
          <div className="topic-detail-hero-icon">
            <TopicIcon size={32} strokeWidth={1.7} />
          </div>
          <div className="topic-detail-hero-text">
            <div className="topic-detail-eyebrow">Chủ đề luyện tập</div>
            <h1>{topic.name}</h1>
            <p>{topic.description}</p>
            <div className="topic-detail-stats-pills">
              <span className="stat-pill total">
                <Code2 size={14} /> {allProblems.length} bài tập
              </span>
              {(['beginner', 'basic', 'intermediate', 'advanced', 'expert'] as SkillLevel[]).map((lvl) => {
                const count = difficultyCounts[lvl];
                if (count === 0) return null;
                return (
                  <span
                    key={lvl}
                    className="stat-pill"
                    style={{
                      color: LEVEL_COLORS[lvl],
                      borderColor: `${LEVEL_COLORS[lvl]}44`,
                      background: `${LEVEL_COLORS[lvl]}15`,
                    }}
                  >
                    {LEVEL_LABELS[lvl]}: {count}
                  </span>
                );
              })}
              {userTopicLevel && (
                <span
                  className="stat-pill user-level"
                  style={{
                    color: LEVEL_COLORS[userTopicLevel],
                    borderColor: LEVEL_COLORS[userTopicLevel],
                    background: `${LEVEL_COLORS[userTopicLevel]}22`,
                    fontWeight: 600,
                  }}
                >
                  Trình độ của bạn: {LEVEL_LABELS[userTopicLevel]}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Search, Filter & Sort Controls */}
        <div className="topic-controls-bar">
          {/* Search Box */}
          <div className="topic-search-box">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              placeholder="Tìm kiếm bài tập..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          {/* Difficulty Filter Tabs */}
          <div className="topic-filter-tabs">
            <Filter size={14} className="filter-icon" />
            <button
              className={`filter-tab ${diffFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => {
                setDiffFilter('all');
                setCurrentPage(1);
              }}
            >
              Tất cả
            </button>
            {LEVEL_ORDER.map((lvl) => (
              <button
                key={lvl}
                className={`filter-tab ${diffFilter === lvl ? 'is-active' : ''}`}
                style={
                  diffFilter === lvl
                    ? {
                        borderColor: LEVEL_COLORS[lvl],
                        color: LEVEL_COLORS[lvl],
                        backgroundColor: `${LEVEL_COLORS[lvl]}18`,
                      }
                    : undefined
                }
                onClick={() => {
                  setDiffFilter(lvl);
                  setCurrentPage(1);
                }}
              >
                {LEVEL_LABELS[lvl]}
                {userTopicLevel === lvl && (
                  <span
                    style={{
                      marginLeft: '6px',
                      fontSize: '10px',
                      padding: '1px 5px',
                      borderRadius: '10px',
                      background: LEVEL_COLORS[lvl],
                      color: '#fff',
                    }}
                  >
                    Phù hợp
                  </span>
                )}
              </button>
            ))}
          </div>

          {isLoggedIn && (
            <div className="topic-filter-tabs topic-status-tabs">
              <CheckCircle2 size={14} className="filter-icon" />
              {STATUS_FILTER_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`filter-tab ${statusFilter === option.value ? 'is-active' : ''}`}
                  onClick={() => {
                    setStatusFilter(option.value);
                    setCurrentPage(1);
                  }}
                >
                  {option.label}
                  <span className="topic-status-count">{statusCounts[option.value]}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Problem Grid */}
        <div className="topic-problems-container">
          {loading ? (
            <div className="empty-problems-state">
              <Clock size={40} strokeWidth={1.2} />
              <h3>Đang tải bài tập...</h3>
            </div>
          ) : error ? (
            <div className="empty-problems-state">
              <Code2 size={40} strokeWidth={1.2} />
              <h3>Không tải được bài tập</h3>
              <p>{error}</p>
              <button className="assessment-ghost" onClick={reload}>Thử lại</button>
            </div>
          ) : allProblems.length === 0 ? (
            <div className="empty-problems-state">
              <Code2 size={40} strokeWidth={1.2} />
              <h3>Chưa có bài tập nào cho chủ đề này</h3>
              <p>Giảng viên chưa xuất bản bài tập thuộc chủ đề {topic.name}.</p>
            </div>
          ) : paginatedProblems.length === 0 ? (
            <div className="empty-problems-state">
              <Code2 size={40} strokeWidth={1.2} />
              <h3>Không tìm thấy bài tập phù hợp</h3>
              <p>Thử thay đổi từ khóa tìm kiếm hoặc chọn bộ lọc khác.</p>
            </div>
          ) : (
            <div className="topic-problem-table-wrap">
              <table className="topic-problem-table">
                <thead>
                  <tr>
                    <th className="topic-problem-col-status">Trạng thái</th>
                    <th className="topic-problem-col-index">#</th>
                    <th className="topic-problem-col-title">
                      <button
                        type="button"
                        className="topic-sort-header"
                        onClick={() => handleSortClick('title')}
                      >
                        Tên bài tập
                        {renderSortIcon('title')}
                      </button>
                    </th>
                    <th className="topic-problem-col-level">
                      <button
                        type="button"
                        className="topic-sort-header"
                        onClick={() => handleSortClick('difficulty')}
                      >
                        Độ khó
                        {renderSortIcon('difficulty')}
                      </button>
                    </th>
                    <th className="topic-problem-col-action">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedProblems.map((problem, index) => {
                    const problemStatus = getProblemStatus(problem.id, submissionMap);
                    const problemLevel = getProblemLevel(problem);
                    const levelColor = LEVEL_COLORS[problemLevel];
                    const rowNumber = (safeCurrentPage - 1) * pageSize + index + 1;

                    let actionLabel = 'Luyện';
                    let ActionIcon: LucideIcon = Play;
                    if (problemStatus === 'passed') {
                      actionLabel = 'Luyện lại';
                      ActionIcon = RotateCcw;
                    } else if (problemStatus === 'failed') {
                      actionLabel = 'Thử lại';
                    }

                    return (
                      <tr
                        key={problem.id}
                        className={`topic-problem-row is-${problemStatus}`}
                        tabIndex={0}
                        onClick={() => openProblem(problem.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            openProblem(problem.id);
                          }
                        }}
                      >
                        <td className="topic-problem-col-status">{renderStatusIcon(problemStatus)}</td>
                        <td className="topic-problem-col-index">{rowNumber}</td>
                        <td className="topic-problem-col-title">
                          <div className="topic-problem-title">{problem.title}</div>
                          <div className="topic-problem-desc">{toShortDescription(problem.description)}</div>
                        </td>
                        <td className="topic-problem-col-level">
                          <div className="topic-problem-level-cell">
                            <span
                              className="topic-problem-level"
                              style={{
                                color: levelColor,
                                backgroundColor: `${levelColor}18`,
                                borderColor: `${levelColor}55`,
                              }}
                            >
                              {LEVEL_LABELS[problemLevel]}
                            </span>
                            {userTopicLevel === problemLevel && (
                              <span className="topic-problem-fit">Phù hợp</span>
                            )}
                          </div>
                        </td>
                        <td className="topic-problem-col-action">
                          <button
                            type="button"
                            className={`topic-problem-action is-${problemStatus}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              openProblem(problem.id);
                            }}
                          >
                            <ActionIcon size={12} />
                            {actionLabel}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination Section */}
        {filteredProblems.length > 0 && (
          <Pagination
            currentPage={safeCurrentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={filteredProblems.length}
            onPageChange={(page) => {
              setCurrentPage(page);
              window.scrollTo({ top: 120, behavior: 'smooth' });
            }}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setCurrentPage(1);
            }}
          />
        )}
        </ErrorBoundary>
      </main>

      <Footer />

      {/* ── Modal yêu cầu đăng nhập ── */}
      <LoginModal
        isOpen={showLoginModal}
        actionLabel="Luyện bài"
        onLogin={(mode) => {
          setShowLoginModal(false);
          onGoAuth(mode);
        }}
        onClose={() => setShowLoginModal(false)}
      />
    </div>
  );
}
