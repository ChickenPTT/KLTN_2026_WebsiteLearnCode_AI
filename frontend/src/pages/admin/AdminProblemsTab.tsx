import { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Filter,
  Eye,
  Edit3,
  Trash2,
  Globe,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FlaskConical,
  Layers,
  ListOrdered,
  Type,
  KeyRound,
  MoveHorizontal,
  Link2,
  AlignJustify,
  Repeat,
  ArrowDownWideNarrow,
  TreePine,
  Share2,
  Play,
  Check,
  X,
  Code2,
  Clock,
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react';
import { TOPICS, type PracticeProblem, type SkillLevel, LEVEL_COLORS, LEVEL_LABELS, LEVEL_OPTIONS } from '@/types';
import { normalizeDifficulty } from '@/lib/difficulty';
import { AdminGeneratorModal } from './AdminGeneratorModal';
import { SearchableSelect, type SelectOption } from '@/components/SearchableSelect';
import { Pagination } from '@/components/Pagination';
import { problemsApi, type BackendProblem, type BackendVerifyResult } from '@/lib/api';
import { LANGUAGE_IDS, languageFromId, toPracticeProblem, type CodeLanguage } from '@/lib/problemsApi';

const TOPIC_ICON_MAP: Record<string, LucideIcon> = {
  Array: ListOrdered,
  String: Type,
  'Hash Table': KeyRound,
  'Two Pointers': MoveHorizontal,
  'Linked List': Link2,
  Stack: Layers,
  Queue: AlignJustify,
  Recursion: Repeat,
  Sorting: ArrowDownWideNarrow,
  'Binary Search': Search,
  Tree: TreePine,
  Graph: Share2,
};

const SOURCE_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Tất cả nguồn tạo' },
  { value: 'manual', label: 'Đề thêm tay' },
  { value: 'ai', label: 'AI Generate' },
];

const TOPIC_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Tất cả kiểu bài' },
  ...TOPICS.map((t) => ({ value: t, label: t })),
];

const DIFF_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Mọi cấp độ (5 levels)' },
  ...LEVEL_OPTIONS,
];

const VERIFY_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Tất cả kiểm thử' },
  { value: 'verified', label: 'Đã test AI' },
  { value: 'pending', label: 'Chờ kiểm thử' },
];

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'public', label: 'Public' },
  { value: 'draft', label: 'Bản nháp' },
];

const DIFFICULTY_COLORS: Record<string, { bg: string; color: string; border: string; label: string }> = {
  // 5 Canonical Levels
  beginner: { bg: `${LEVEL_COLORS.beginner}1f`, color: LEVEL_COLORS.beginner, border: `${LEVEL_COLORS.beginner}4d`, label: LEVEL_LABELS.beginner },
  basic: { bg: `${LEVEL_COLORS.basic}1f`, color: LEVEL_COLORS.basic, border: `${LEVEL_COLORS.basic}4d`, label: LEVEL_LABELS.basic },
  intermediate: { bg: `${LEVEL_COLORS.intermediate}1f`, color: LEVEL_COLORS.intermediate, border: `${LEVEL_COLORS.intermediate}4d`, label: LEVEL_LABELS.intermediate },
  advanced: { bg: `${LEVEL_COLORS.advanced}1f`, color: LEVEL_COLORS.advanced, border: `${LEVEL_COLORS.advanced}4d`, label: LEVEL_LABELS.advanced },
  expert: { bg: `${LEVEL_COLORS.expert}1f`, color: LEVEL_COLORS.expert, border: `${LEVEL_COLORS.expert}4d`, label: LEVEL_LABELS.expert },
  // Level 1: Easy / Dễ -> beginner
  Easy: { bg: `${LEVEL_COLORS.beginner}1f`, color: LEVEL_COLORS.beginner, border: `${LEVEL_COLORS.beginner}4d`, label: LEVEL_LABELS.beginner },
  easy: { bg: `${LEVEL_COLORS.beginner}1f`, color: LEVEL_COLORS.beginner, border: `${LEVEL_COLORS.beginner}4d`, label: LEVEL_LABELS.beginner },
  Dễ: { bg: `${LEVEL_COLORS.beginner}1f`, color: LEVEL_COLORS.beginner, border: `${LEVEL_COLORS.beginner}4d`, label: LEVEL_LABELS.beginner },
  dễ: { bg: `${LEVEL_COLORS.beginner}1f`, color: LEVEL_COLORS.beginner, border: `${LEVEL_COLORS.beginner}4d`, label: LEVEL_LABELS.beginner },
  // Level 2: Medium-dễ / Medium-easy -> basic
  'Medium-dễ': { bg: `${LEVEL_COLORS.basic}1f`, color: LEVEL_COLORS.basic, border: `${LEVEL_COLORS.basic}4d`, label: LEVEL_LABELS.basic },
  'medium-dễ': { bg: `${LEVEL_COLORS.basic}1f`, color: LEVEL_COLORS.basic, border: `${LEVEL_COLORS.basic}4d`, label: LEVEL_LABELS.basic },
  'Medium-easy': { bg: `${LEVEL_COLORS.basic}1f`, color: LEVEL_COLORS.basic, border: `${LEVEL_COLORS.basic}4d`, label: LEVEL_LABELS.basic },
  'medium-easy': { bg: `${LEVEL_COLORS.basic}1f`, color: LEVEL_COLORS.basic, border: `${LEVEL_COLORS.basic}4d`, label: LEVEL_LABELS.basic },
  'Cơ bản': { bg: `${LEVEL_COLORS.basic}1f`, color: LEVEL_COLORS.basic, border: `${LEVEL_COLORS.basic}4d`, label: LEVEL_LABELS.basic },
  'cơ bản': { bg: `${LEVEL_COLORS.basic}1f`, color: LEVEL_COLORS.basic, border: `${LEVEL_COLORS.basic}4d`, label: LEVEL_LABELS.basic },
  // Level 3: Medium / Trung bình -> intermediate
  Medium: { bg: `${LEVEL_COLORS.intermediate}1f`, color: LEVEL_COLORS.intermediate, border: `${LEVEL_COLORS.intermediate}4d`, label: LEVEL_LABELS.intermediate },
  medium: { bg: `${LEVEL_COLORS.intermediate}1f`, color: LEVEL_COLORS.intermediate, border: `${LEVEL_COLORS.intermediate}4d`, label: LEVEL_LABELS.intermediate },
  'Trung bình': { bg: `${LEVEL_COLORS.intermediate}1f`, color: LEVEL_COLORS.intermediate, border: `${LEVEL_COLORS.intermediate}4d`, label: LEVEL_LABELS.intermediate },
  'trung bình': { bg: `${LEVEL_COLORS.intermediate}1f`, color: LEVEL_COLORS.intermediate, border: `${LEVEL_COLORS.intermediate}4d`, label: LEVEL_LABELS.intermediate },
  // Level 4: Medium-khó / Medium-hard -> advanced
  'Medium-khó': { bg: `${LEVEL_COLORS.advanced}1f`, color: LEVEL_COLORS.advanced, border: `${LEVEL_COLORS.advanced}4d`, label: LEVEL_LABELS.advanced },
  'medium-khó': { bg: `${LEVEL_COLORS.advanced}1f`, color: LEVEL_COLORS.advanced, border: `${LEVEL_COLORS.advanced}4d`, label: LEVEL_LABELS.advanced },
  'Medium-hard': { bg: `${LEVEL_COLORS.advanced}1f`, color: LEVEL_COLORS.advanced, border: `${LEVEL_COLORS.advanced}4d`, label: LEVEL_LABELS.advanced },
  'medium-hard': { bg: `${LEVEL_COLORS.advanced}1f`, color: LEVEL_COLORS.advanced, border: `${LEVEL_COLORS.advanced}4d`, label: LEVEL_LABELS.advanced },
  Khá: { bg: `${LEVEL_COLORS.advanced}1f`, color: LEVEL_COLORS.advanced, border: `${LEVEL_COLORS.advanced}4d`, label: LEVEL_LABELS.advanced },
  khá: { bg: `${LEVEL_COLORS.advanced}1f`, color: LEVEL_COLORS.advanced, border: `${LEVEL_COLORS.advanced}4d`, label: LEVEL_LABELS.advanced },
  // Level 5: Hard / Khó -> expert
  Hard: { bg: `${LEVEL_COLORS.expert}1f`, color: LEVEL_COLORS.expert, border: `${LEVEL_COLORS.expert}4d`, label: LEVEL_LABELS.expert },
  hard: { bg: `${LEVEL_COLORS.expert}1f`, color: LEVEL_COLORS.expert, border: `${LEVEL_COLORS.expert}4d`, label: LEVEL_LABELS.expert },
  Khó: { bg: `${LEVEL_COLORS.expert}1f`, color: LEVEL_COLORS.expert, border: `${LEVEL_COLORS.expert}4d`, label: LEVEL_LABELS.expert },
  khó: { bg: `${LEVEL_COLORS.expert}1f`, color: LEVEL_COLORS.expert, border: `${LEVEL_COLORS.expert}4d`, label: LEVEL_LABELS.expert },
  'Nâng cao': { bg: `${LEVEL_COLORS.expert}1f`, color: LEVEL_COLORS.expert, border: `${LEVEL_COLORS.expert}4d`, label: LEVEL_LABELS.expert },
  'nâng cao': { bg: `${LEVEL_COLORS.expert}1f`, color: LEVEL_COLORS.expert, border: `${LEVEL_COLORS.expert}4d`, label: LEVEL_LABELS.expert },
};

interface AddManualFormValues {
  title: string;
  topic: string;
  difficulty: SkillLevel;
  description: string;
  constraints: string;
  language: CodeLanguage;
  referenceSolution: string;
  testCases: { input: string; expectedOutput: string }[];
}

const EMPTY_ADD_FORM: AddManualFormValues = {
  title: '',
  topic: TOPICS[0],
  difficulty: 'basic',
  description: '',
  constraints: '1 ≤ N ≤ 10⁵',
  language: 'java',
  referenceSolution: '',
  testCases: [{ input: '', expectedOutput: '' }],
};

const LANGUAGE_OPTIONS: SelectOption[] = [
  { value: 'java', label: 'Java' },
  { value: 'python', label: 'Python' },
];

const CONSTRAINTS_SEPARATOR = '\n\nRàng buộc:\n';

function splitStatement(statement: string): { description: string; constraints: string } {
  const separatorIndex = statement.lastIndexOf(CONSTRAINTS_SEPARATOR);
  if (separatorIndex < 0) {
    return { description: statement, constraints: '' };
  }
  const description = statement.substring(0, separatorIndex);
  const constraints = statement.substring(separatorIndex + CONSTRAINTS_SEPARATOR.length);
  return { description: description, constraints: constraints };
}

function toAdminPracticeProblem(backendProblem: BackendProblem): PracticeProblem {
  const practiceProblem = toPracticeProblem(backendProblem);
  let referenceSolution: string | undefined = undefined;
  if (backendProblem.referenceSolution) {
    referenceSolution = backendProblem.referenceSolution;
  }
  const isVerified = backendProblem.sourceType !== 'AI_GENERATED' || backendProblem.status === 'PUBLISHED';
  return {
    ...practiceProblem,
    referenceSolution: referenceSolution,
    isVerified: isVerified,
  };
}

function toErrorMessage(error: unknown, fallbackMessage: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallbackMessage;
}

interface AdminProblemsTabProps {
  problems: PracticeProblem[];
  onAddProblem: (newProb?: PracticeProblem) => void;
  onEditProblem: (problem: PracticeProblem) => void;
  onDeleteProblem: (id: string) => void;
  onTogglePublicStatus: (id: string) => void;
  onViewDetail: (problem: PracticeProblem) => void;
  onAddGeneratedProblems?: (newProblems: PracticeProblem[]) => void;
  onGoGenerator?: () => void;
}

export function AdminProblemsTab({
  problems,
  onAddProblem,
  onEditProblem,
  onDeleteProblem,
  onTogglePublicStatus,
  onViewDetail,
  onAddGeneratedProblems,
  onGoGenerator,
}: AdminProblemsTabProps) {
  // Approval Tab State ('pending': Đề cần duyệt | 'approved': Đề đã duyệt)
  const [activeApprovalTab, setActiveApprovalTab] = useState<'pending' | 'approved'>('pending');

  // Search & Filters
  const [searchKey, setSearchKey] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [diffFilter, setDiffFilter] = useState<string>('all');
  const [verifyFilter, setVerifyFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modals state
  const [deletingProblem, setDeletingProblem] = useState<PracticeProblem | null>(null);
  const [testingProblem, setTestingProblem] = useState<PracticeProblem | null>(null);
  const [viewingProblem, setViewingProblem] = useState<PracticeProblem | null>(null);
  const [editingProblem, setEditingProblem] = useState<PracticeProblem | null>(null);
  const [isAddingModalOpen, setIsAddingModalOpen] = useState(false);
  const [isGenModalOpen, setIsGenModalOpen] = useState(false);

  // Local verification state map
  const [verifiedMap, setVerifiedMap] = useState<Record<string, boolean>>({});

  const [addFormData, setAddFormData] = useState<AddManualFormValues>(EMPTY_ADD_FORM);
  const [isSavingAdd, setIsSavingAdd] = useState(false);
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<BackendVerifyResult | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  let sandboxPassedCount = 0;
  let sandboxAllPassed = false;
  if (verifyResult) {
    sandboxPassedCount = verifyResult.results.filter((testCaseResult) => {
      return testCaseResult.passed;
    }).length;
    sandboxAllPassed = verifyResult.results.length > 0 && sandboxPassedCount === verifyResult.results.length;
  }

  let formModalTitle = 'Thêm bài tập mới';
  let formModalSubtitle = 'Bài mới được lưu ở trạng thái Bản nháp và nằm trong tab "Đề cần duyệt" cho tới khi được công khai.';
  let formSubmitLabel = 'Tạo bài mới';
  if (editingProblem) {
    formModalTitle = 'Chỉnh sửa bài tập';
    formModalSubtitle = 'Thay đổi được lưu thẳng vào hệ thống. Nếu sửa test case hoặc lời giải mẫu, nên chạy kiểm thử lại.';
    formSubmitLabel = 'Lưu thay đổi';
  }
  if (isSavingAdd) {
    formSubmitLabel = 'Đang lưu...';
  }

  // Check if a problem is verified (Manual is default verified true, AI follows verifiedMap or prob.isVerified)
  const isProblemVerified = (prob: PracticeProblem) => {
    if (verifiedMap[prob.id] !== undefined) return verifiedMap[prob.id];
    if (!prob.isAiGenerated) return true; // Manual problems are verified by default
    return prob.isVerified === true;
  };

  // Count total pending vs approved problems
  const totalPendingCount = useMemo(() => {
    return problems.filter((p) => p.isPublic === false || !isProblemVerified(p)).length;
  }, [problems, verifiedMap]);

  const totalApprovedCount = useMemo(() => {
    return problems.filter((p) => p.isPublic !== false && isProblemVerified(p)).length;
  }, [problems, verifiedMap]);

  const runVerification = async (problem: PracticeProblem) => {
    setIsVerifying(true);
    setVerifyResult(null);
    setVerifyError(null);
    try {
      const result = await problemsApi.verify(Number(problem.id));
      setVerifyResult(result);
    } catch (error) {
      setVerifyError(toErrorMessage(error, 'Không chạy được kiểm thử. Vui lòng thử lại.'));
    } finally {
      setIsVerifying(false);
    }
  };

  const openSandbox = (problem: PracticeProblem) => {
    setTestingProblem(problem);
    void runVerification(problem);
  };

  const closeSandbox = () => {
    if (isVerifying) {
      return;
    }
    setTestingProblem(null);
    setVerifyResult(null);
    setVerifyError(null);
  };

  const handleTogglePublicClick = (prob: PracticeProblem) => {
    const verified = isProblemVerified(prob);
    // If problem is AI generated and NOT verified yet, require Sandbox testing first
    if (prob.isAiGenerated && !verified && prob.isPublic === false) {
      openSandbox(prob);
      return;
    }
    onTogglePublicStatus(prob.id);
  };

  // Filtered problems list according to active tab and selected filters
  const filteredProblems = useMemo(() => {
    return problems.filter((p) => {
      const verified = isProblemVerified(p);
      const isPublic = p.isPublic !== false;

      // 1. Approval tab match ('pending': Đề cần duyệt | 'approved': Đề đã duyệt)
      if (activeApprovalTab === 'pending' && (isPublic && verified)) return false;
      if (activeApprovalTab === 'approved' && (!isPublic || !verified)) return false;

      // 2. Source filter match (Thêm tay vs AI Generate)
      if (sourceFilter === 'manual' && p.isAiGenerated) return false;
      if (sourceFilter === 'ai' && !p.isAiGenerated) return false;

      // 3. Search match
      const isSearchMatch =
        p.title.toLowerCase().includes(searchKey.toLowerCase()) ||
        p.description.toLowerCase().includes(searchKey.toLowerCase()) ||
        p.topic.toLowerCase().includes(searchKey.toLowerCase());
      if (!isSearchMatch) return false;

      // 4. Topic match
      if (topicFilter !== 'all' && p.topic !== topicFilter) return false;

      // 5. Difficulty match
      if (diffFilter !== 'all' && p.difficulty !== diffFilter) return false;

      // 6. Verification status match
      if (verifyFilter === 'verified' && !verified) return false;
      if (verifyFilter === 'pending' && verified) return false;

      // 7. Public/Draft status match
      if (statusFilter === 'public' && !isPublic) return false;
      if (statusFilter === 'draft' && isPublic) return false;

      return true;
    });
  }, [problems, activeApprovalTab, sourceFilter, searchKey, topicFilter, diffFilter, verifyFilter, statusFilter, verifiedMap]);

  // ── PAGINATION LOGIC ──
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.ceil(filteredProblems.length / pageSize) || 1;
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startItemIdx = (safeCurrentPage - 1) * pageSize + 1;

  const paginatedProblems = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredProblems.slice(start, start + pageSize);
  }, [filteredProblems, safeCurrentPage, pageSize]);

  // Handlers that reset page to 1
  const handleTabChange = (tab: 'pending' | 'approved') => {
    setActiveApprovalTab(tab);
    setCurrentPage(1);
  };
  const handleSourceFilterChange = (val: string) => {
    setSourceFilter(val);
    setCurrentPage(1);
  };
  const handleSearchChange = (val: string) => {
    setSearchKey(val);
    setCurrentPage(1);
  };
  const handleTopicFilterChange = (val: string) => {
    setTopicFilter(val);
    setCurrentPage(1);
  };
  const handleDiffFilterChange = (val: string) => {
    setDiffFilter(val);
    setCurrentPage(1);
  };
  const handleVerifyFilterChange = (val: string) => {
    setVerifyFilter(val);
    setCurrentPage(1);
  };
  const handleStatusFilterChange = (val: string) => {
    setStatusFilter(val);
    setCurrentPage(1);
  };

  const openAddModal = () => {
    setEditingProblem(null);
    setAddFormData(EMPTY_ADD_FORM);
    setAddError(null);
    setIsAddingModalOpen(true);
  };

  const openEditModal = async (problem: PracticeProblem) => {
    setEditingProblem(problem);
    setAddFormData(EMPTY_ADD_FORM);
    setAddError(null);
    setIsAddingModalOpen(true);
    setIsLoadingEdit(true);
    try {
      const editData = await problemsApi.getForEdit(Number(problem.id));
      const statementParts = splitStatement(editData.statement ?? '');

      let topic: string = TOPICS[0];
      if (editData.topic) {
        topic = editData.topic;
      }

      let testCases = editData.testCases.map((testCase) => {
        return { input: testCase.input, expectedOutput: testCase.expectedOutput };
      });
      if (testCases.length === 0) {
        testCases = [{ input: '', expectedOutput: '' }];
      }

      let referenceSolution = '';
      if (editData.referenceSolution) {
        referenceSolution = editData.referenceSolution;
      }

      setAddFormData({
        title: editData.title,
        topic: topic,
        difficulty: normalizeDifficulty(editData.level, 'basic'),
        description: statementParts.description,
        constraints: statementParts.constraints,
        language: languageFromId(editData.languageId),
        referenceSolution: referenceSolution,
        testCases: testCases,
      });
    } catch (error) {
      setAddError(toErrorMessage(error, 'Không tải được dữ liệu bài tập để chỉnh sửa.'));
    } finally {
      setIsLoadingEdit(false);
    }
  };

  const handleSaveAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    setAddError(null);

    const title = addFormData.title.trim();
    if (title === '') {
      setAddError('Vui lòng nhập tên bài tập.');
      return;
    }

    const description = addFormData.description.trim();
    if (description === '') {
      setAddError('Vui lòng nhập mô tả đề bài.');
      return;
    }

    const statementLines: string[] = [description];
    const constraints = addFormData.constraints.trim();
    if (constraints !== '') {
      statementLines.push('');
      statementLines.push('Ràng buộc:');
      statementLines.push(constraints);
    }

    const filledTestCases = addFormData.testCases
      .map((testCase) => {
        return {
          input: testCase.input.trim(),
          expectedOutput: testCase.expectedOutput.trim(),
        };
      })
      .filter((testCase) => {
        return testCase.input !== '' || testCase.expectedOutput !== '';
      });

    const hasIncompleteTestCase = filledTestCases.some((testCase) => {
      return testCase.input === '' || testCase.expectedOutput === '';
    });

    if (filledTestCases.length === 0 || hasIncompleteTestCase) {
      setAddError('Mỗi test case cần đủ input và expected output (ít nhất 1 test case).');
      return;
    }

    let referenceSolution: string | null = addFormData.referenceSolution.trim();
    if (referenceSolution === '') {
      referenceSolution = null;
    }

    const payload = {
      title: title,
      statement: statementLines.join('\n'),
      topic: addFormData.topic,
      level: addFormData.difficulty,
      languageId: LANGUAGE_IDS[addFormData.language],
      referenceSolution: referenceSolution,
      testCases: filledTestCases,
    };

    try {
      setIsSavingAdd(true);
      if (editingProblem) {
        const updatedProblem = await problemsApi.update(Number(editingProblem.id), payload);
        onEditProblem(toAdminPracticeProblem(updatedProblem));
        setVerifiedMap((previousMap) => {
          const updatedMap = { ...previousMap };
          delete updatedMap[editingProblem.id];
          return updatedMap;
        });
        setEditingProblem(null);
      } else {
        const createdProblem = await problemsApi.create(payload);
        onAddProblem(toAdminPracticeProblem(createdProblem));
        setActiveApprovalTab('pending');
        setCurrentPage(1);
      }
      setIsAddingModalOpen(false);
      setAddFormData(EMPTY_ADD_FORM);
    } catch (error) {
      if (editingProblem) {
        setAddError(toErrorMessage(error, 'Không lưu được thay đổi. Vui lòng thử lại.'));
      } else {
        setAddError(toErrorMessage(error, 'Không tạo được bài tập. Vui lòng thử lại.'));
      }
    } finally {
      setIsSavingAdd(false);
    }
  };

  const closeAddModal = () => {
    if (isSavingAdd) {
      return;
    }
    setAddError(null);
    setIsAddingModalOpen(false);
    if (editingProblem) {
      setEditingProblem(null);
      setAddFormData(EMPTY_ADD_FORM);
    }
  };

  const updateAddTestCase = (index: number, field: 'input' | 'expectedOutput', value: string) => {
    setAddFormData((previousForm) => {
      const updatedTestCases = previousForm.testCases.map((testCase, testCaseIndex) => {
        if (testCaseIndex === index) {
          return { ...testCase, [field]: value };
        }
        return testCase;
      });
      return { ...previousForm, testCases: updatedTestCases };
    });
  };

  const addTestCaseRow = () => {
    setAddFormData((previousForm) => {
      const updatedTestCases = [...previousForm.testCases, { input: '', expectedOutput: '' }];
      return { ...previousForm, testCases: updatedTestCases };
    });
  };

  const removeTestCaseRow = (index: number) => {
    setAddFormData((previousForm) => {
      const updatedTestCases = previousForm.testCases.filter((_testCase, testCaseIndex) => {
        return testCaseIndex !== index;
      });
      return { ...previousForm, testCases: updatedTestCases };
    });
  };

  return (
    <div className="admin-tab-content">
      {/* 1. Generator Popup Modal */}
      <AdminGeneratorModal
        isOpen={isGenModalOpen}
        onClose={() => setIsGenModalOpen(false)}
        onGenerateSuccess={(newProblems) => {
          onAddGeneratedProblems?.(newProblems);
          setActiveApprovalTab('pending');
        }}
      />

      {/* 2. Delete Problem Confirmation Modal */}
      {deletingProblem && (
        <div className="dialog-overlay" onClick={() => setDeletingProblem(null)}>
          <div className="dialog-box" onClick={(e) => e.stopPropagation()}>
            <div className="dialog-icon danger">
              <AlertTriangle size={28} />
            </div>
            <h3 className="dialog-title">Xóa bài tập khỏi hệ thống?</h3>
            <p className="dialog-message">
              Bạn có chắc chắn muốn xóa bài "<strong>{deletingProblem.title}</strong>" không? Thao tác này sẽ gỡ bài khỏi ngân hàng đề thi.
            </p>
            <div className="dialog-actions">
              <button
                className="dialog-cancel"
                onClick={() => setDeletingProblem(null)}
              >
                Hủy bỏ
              </button>
              <button
                className="dialog-confirm danger"
                onClick={() => {
                  onDeleteProblem(deletingProblem.id);
                  setDeletingProblem(null);
                }}
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Sandbox Test & Verification Modal */}
      {testingProblem && (
        <div className="dialog-overlay" onClick={closeSandbox}>
          <div className="dialog-box manual-problem-dialog" onClick={(event) => event.stopPropagation()}>
            <div className="manual-problem-header">
              <div className="sandbox-header-info">
                <div className="sandbox-header-icon">
                  <FlaskConical size={22} />
                </div>
                <div>
                  <h3 className="manual-problem-title">Chạy kiểm thử bằng lời giải mẫu</h3>
                  <p className="manual-problem-subtitle">
                    Bài tập: <strong>{testingProblem.title}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="manual-problem-close"
                onClick={closeSandbox}
                disabled={isVerifying}
                title="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            <div className="manual-problem-body">
              {isVerifying && (
                <div className="sandbox-state-box">
                  <Clock size={18} /> Đang chạy lời giải mẫu trên toàn bộ test case, vui lòng đợi...
                </div>
              )}

              {!isVerifying && verifyError && (
                <div className="manual-problem-error">
                  <AlertTriangle size={14} /> {verifyError}
                </div>
              )}

              {!isVerifying && verifyResult && (
                <>
                  <div className={`sandbox-summary ${sandboxAllPassed ? 'is-passed' : 'is-failed'}`}>
                    {sandboxAllPassed ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                    <span>
                      Đạt {sandboxPassedCount}/{verifyResult.results.length} test case
                    </span>
                  </div>

                  <div className="sandbox-result-list">
                    {verifyResult.results.map((testCaseResult, index) => (
                      <div
                        key={index}
                        className={`sandbox-result-item ${testCaseResult.passed ? 'is-passed' : 'is-failed'}`}
                      >
                        <div className="sandbox-result-head">
                          <span className="sandbox-result-name">Test case #{index + 1}</span>
                          <span className="sandbox-result-badge">
                            {testCaseResult.passed ? 'Đạt' : 'Không đạt'}
                          </span>
                          <span className="sandbox-result-metrics">
                            {testCaseResult.status ?? ''}
                            {testCaseResult.time ? ` | ${testCaseResult.time}s` : ''}
                            {testCaseResult.memory ? ` | ${testCaseResult.memory} KB` : ''}
                          </span>
                        </div>
                        <div className="sandbox-result-grid">
                          <div>
                            <div className="sandbox-result-label">Input</div>
                            <pre className="sandbox-result-code">{testCaseResult.input}</pre>
                          </div>
                          <div>
                            <div className="sandbox-result-label">Expected output</div>
                            <pre className="sandbox-result-code">{testCaseResult.expectedOutput}</pre>
                          </div>
                          <div>
                            <div className="sandbox-result-label">Actual output</div>
                            <pre className="sandbox-result-code">{testCaseResult.actualOutput ?? ''}</pre>
                          </div>
                        </div>
                        {testCaseResult.errorOutput && (
                          <pre className="sandbox-result-code sandbox-result-error">{testCaseResult.errorOutput}</pre>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="manual-problem-footer">
              {!isVerifying && verifyResult && sandboxAllPassed && testingProblem.isPublic === false && (
                <p className="manual-problem-hint">
                  Lời giải mẫu đã đạt toàn bộ test case. Bấm nút bên dưới để đánh dấu đã kiểm thử và công khai bài tập.
                </p>
              )}
              <div className="manual-problem-actions">
                <button
                  type="button"
                  className="dialog-cancel"
                  onClick={closeSandbox}
                  disabled={isVerifying}
                >
                  Đóng
                </button>
                <button
                  type="button"
                  className="dialog-cancel"
                  onClick={() => runVerification(testingProblem)}
                  disabled={isVerifying}
                >
                  <Play size={14} /> Chạy lại
                </button>
                <button
                  type="button"
                  className="dialog-confirm manual-problem-submit"
                  disabled={isVerifying || !sandboxAllPassed}
                  onClick={() => {
                    setVerifiedMap((previousMap) => ({ ...previousMap, [testingProblem.id]: true }));
                    if (testingProblem.isPublic === false) {
                      onTogglePublicStatus(testingProblem.id);
                    }
                    closeSandbox();
                  }}
                >
                  <Check size={16} />
                  {testingProblem.isPublic === false ? 'Xác nhận và công khai' : 'Xác nhận đã kiểm thử'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. VIEW DETAIL PROBLEM MODAL */}
      {viewingProblem && (
        <div className="dialog-overlay" onClick={() => setViewingProblem(null)}>
          <div className="dialog-box" style={{ maxWidth: '680px', textAlign: 'left', padding: '28px 32px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <span
                    style={{
                      fontSize: '11px',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontWeight: 600,
                      background: (DIFFICULTY_COLORS[normalizeDifficulty(viewingProblem.difficulty) || viewingProblem.difficulty] || DIFFICULTY_COLORS.beginner).bg,
                      color: (DIFFICULTY_COLORS[normalizeDifficulty(viewingProblem.difficulty) || viewingProblem.difficulty] || DIFFICULTY_COLORS.beginner).color,
                      border: `1px solid ${(DIFFICULTY_COLORS[normalizeDifficulty(viewingProblem.difficulty) || viewingProblem.difficulty] || DIFFICULTY_COLORS.beginner).border}`,
                    }}
                  >
                    {DIFFICULTY_COLORS[normalizeDifficulty(viewingProblem.difficulty) || viewingProblem.difficulty]?.label || LEVEL_LABELS[viewingProblem.difficulty] || viewingProblem.difficulty}
                  </span>
                  <span className="prob-topic-badge" style={{ fontSize: '11.5px', padding: '2px 8px' }}>
                    {viewingProblem.topic}
                  </span>
                  {viewingProblem.isAiGenerated ? (
                    <span className="prob-badge-tag ai">AI Generate</span>
                  ) : (
                    <span className="prob-badge-tag manual">Thêm tay</span>
                  )}
                </div>
                <h2 className="dialog-title admin-modal-title" style={{ fontSize: '20px', fontWeight: 700, margin: 0 }}>
                  {viewingProblem.title}
                </h2>
              </div>
              <button className="dialog-close" onClick={() => setViewingProblem(null)}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '70vh', overflowY: 'auto', paddingRight: '4px' }}>
              {/* Mô tả */}
              <div>
                <h4 className="admin-modal-section-title">Mô tả bài tập</h4>
                <p className="admin-modal-section-body">
                  {viewingProblem.description}
                </p>
              </div>

              {/* Ví dụ Input / Output */}
              {viewingProblem.examples?.[0] && (
                <div className="admin-example-card" style={{ flexShrink: 0 }}>
                  <h4 className="admin-example-title">
                    <Code2 size={14} /> Ví dụ mẫu Input / Output
                  </h4>
                  <div className="admin-example-code-box">
                    <div><strong>Input:</strong> {viewingProblem.examples[0].input}</div>
                    <div><strong>Output:</strong> {viewingProblem.examples[0].output}</div>
                    {viewingProblem.examples[0].explanation && (
                      <div className="admin-example-explanation">
                        💡 {viewingProblem.examples[0].explanation}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Mã thực thi bài tập */}
              <div className="history-code-block" style={{ padding: '16px' }}>
                <h4 className="tpl-detail-heading" style={{ margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Code2 size={16} style={{ color: '#5e8dfa' }} /> Mã thực thi bài tập
                </h4>
                <pre className="gen-code-preview" style={{ padding: '14px', borderRadius: '8px', overflow: 'auto', maxHeight: '50vh' }}>
                  <code>{viewingProblem.referenceSolution || '// Bài này chưa có mã thực thi'}</code>
                </pre>
              </div>
            </div>

            <div className="dialog-actions" style={{ marginTop: '20px' }}>
              <button className="dialog-cancel" onClick={() => setViewingProblem(null)}>
                Đóng
              </button>
              <button
                className="dialog-confirm"
                style={{ background: '#4b78f5' }}
                onClick={() => {
                  const probToEdit = viewingProblem;
                  setViewingProblem(null);
                  openEditModal(probToEdit);
                }}
              >
                <Edit3 size={15} /> Chỉnh sửa bài này
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. ADD MANUAL PROBLEM MODAL */}
      {isAddingModalOpen && (
        <div className="dialog-overlay" onClick={closeAddModal}>
          <div className="dialog-box manual-problem-dialog" onClick={(event) => event.stopPropagation()}>
            <div className="manual-problem-header">
              <div>
                <h3 className="manual-problem-title">{formModalTitle}</h3>
                <p className="manual-problem-subtitle">{formModalSubtitle}</p>
              </div>
              <button
                type="button"
                className="manual-problem-close"
                onClick={closeAddModal}
                title="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            <form className="manual-problem-form" onSubmit={handleSaveAdd}>
              <div className="manual-problem-body">
                {isLoadingEdit && (
                  <div className="sandbox-state-box">
                    <Clock size={18} /> Đang tải dữ liệu bài tập...
                  </div>
                )}
                <section className="manual-problem-section">
                  <h4 className="manual-problem-section-title">Thông tin chung</h4>

                  <label className="manual-problem-field">
                    <span className="manual-problem-label">
                      Tên bài tập <span className="manual-problem-required">*</span>
                    </span>
                    <input
                      type="text"
                      className="admin-modal-input"
                      placeholder="Ví dụ: Tìm phần tử lớn thứ hai trong mảng"
                      maxLength={255}
                      value={addFormData.title}
                      onChange={(event) => setAddFormData({ ...addFormData, title: event.target.value })}
                    />
                  </label>

                  <div className="manual-problem-grid-3">
                    <div className="manual-problem-field">
                      <span className="manual-problem-label">Chủ đề / Kiểu bài</span>
                      <SearchableSelect
                        options={TOPICS.map((topic) => ({ label: topic, value: topic }))}
                        value={addFormData.topic}
                        onChange={(value) => setAddFormData({ ...addFormData, topic: value })}
                        showSearch={true}
                      />
                    </div>

                    <div className="manual-problem-field">
                      <span className="manual-problem-label">Độ khó</span>
                      <SearchableSelect
                        options={LEVEL_OPTIONS}
                        value={addFormData.difficulty}
                        onChange={(value) => setAddFormData({ ...addFormData, difficulty: value as SkillLevel })}
                        showSearch={false}
                      />
                    </div>

                    <div className="manual-problem-field">
                      <span className="manual-problem-label">Ngôn ngữ lời giải</span>
                      <SearchableSelect
                        options={LANGUAGE_OPTIONS}
                        value={addFormData.language}
                        onChange={(value) => setAddFormData({ ...addFormData, language: value as CodeLanguage })}
                        showSearch={false}
                      />
                    </div>
                  </div>
                </section>

                <section className="manual-problem-section">
                  <h4 className="manual-problem-section-title">Đề bài</h4>

                  <label className="manual-problem-field">
                    <span className="manual-problem-label">
                      Mô tả chi tiết <span className="manual-problem-required">*</span>
                    </span>
                    <textarea
                      className="admin-modal-input manual-problem-textarea"
                      rows={6}
                      placeholder="Mô tả yêu cầu bài toán, định dạng input và output..."
                      value={addFormData.description}
                      onChange={(event) => setAddFormData({ ...addFormData, description: event.target.value })}
                    />
                  </label>

                  <label className="manual-problem-field">
                    <span className="manual-problem-label">Ràng buộc</span>
                    <textarea
                      className="admin-modal-input manual-problem-textarea"
                      rows={2}
                      placeholder="Ví dụ: 1 ≤ N ≤ 10⁵"
                      value={addFormData.constraints}
                      onChange={(event) => setAddFormData({ ...addFormData, constraints: event.target.value })}
                    />
                  </label>
                </section>

                <section className="manual-problem-section">
                  <div className="manual-problem-section-head">
                    <h4 className="manual-problem-section-title">
                      Test cases <span className="manual-problem-count">{addFormData.testCases.length}</span>
                    </h4>
                    <button
                      type="button"
                      className="manual-problem-add-row"
                      onClick={addTestCaseRow}
                    >
                      <Plus size={14} /> Thêm test case
                    </button>
                  </div>
                  <p className="manual-problem-hint">
                    Test case đầu tiên được hiển thị cho học viên làm ví dụ mẫu. Cần ít nhất 1 test case có đủ input và expected output.
                  </p>

                  <div className="manual-testcase-list">
                    <div className="manual-testcase-row manual-testcase-head">
                      <span>#</span>
                      <span>Input</span>
                      <span>Expected output</span>
                      <span />
                    </div>
                    {addFormData.testCases.map((testCase, index) => (
                      <div key={index} className="manual-testcase-row">
                        <span className="manual-testcase-index">{index + 1}</span>
                        <textarea
                          className="admin-modal-input manual-problem-code"
                          rows={2}
                          placeholder={`Input #${index + 1}`}
                          value={testCase.input}
                          onChange={(event) => updateAddTestCase(index, 'input', event.target.value)}
                        />
                        <textarea
                          className="admin-modal-input manual-problem-code"
                          rows={2}
                          placeholder={`Output #${index + 1}`}
                          value={testCase.expectedOutput}
                          onChange={(event) => updateAddTestCase(index, 'expectedOutput', event.target.value)}
                        />
                        <button
                          type="button"
                          className="manual-testcase-remove"
                          disabled={addFormData.testCases.length <= 1}
                          onClick={() => removeTestCaseRow(index)}
                          title="Xóa test case"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="manual-problem-section">
                  <h4 className="manual-problem-section-title">Lời giải mẫu</h4>
                  <p className="manual-problem-hint">
                    Không bắt buộc. Lời giải mẫu dùng để chạy kiểm thử các test case trước khi công khai bài.
                  </p>
                  <textarea
                    className="admin-modal-input manual-problem-code"
                    rows={8}
                    spellCheck={false}
                    placeholder="Dán code lời giải đúng (Java hoặc Python theo ngôn ngữ đã chọn)..."
                    value={addFormData.referenceSolution}
                    onChange={(event) => setAddFormData({ ...addFormData, referenceSolution: event.target.value })}
                  />
                </section>
              </div>

              <div className="manual-problem-footer">
                {addError && (
                  <div className="manual-problem-error">
                    <AlertTriangle size={14} /> {addError}
                  </div>
                )}
                <div className="manual-problem-actions">
                  <button
                    type="button"
                    className="dialog-cancel"
                    onClick={closeAddModal}
                    disabled={isSavingAdd}
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="dialog-confirm manual-problem-submit"
                    disabled={isSavingAdd || isLoadingEdit}
                  >
                    {editingProblem ? <Check size={16} /> : <Plus size={16} />} {formSubmitLabel}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── HEADER ROW ── */}
      <div className="admin-header-row">
        <div>
          <h1 className="admin-page-title">Quản lý Ngân hàng Bài tập & Trạng thái Công khai</h1>
          <p className="admin-page-sub">
            Ngân hàng hiện có <strong>{problems.length}</strong> bài tập ({totalPendingCount} đề cần duyệt & {totalApprovedCount} đề đã duyệt).
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            className="dialog-cancel"
            onClick={() => {
              if (onGoGenerator) onGoGenerator();
              else setIsGenModalOpen(true);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: '#a995ff',
              borderColor: 'rgba(169, 149, 255, 0.3)',
              background: 'rgba(169, 149, 255, 0.1)',
            }}
          >
            <Sparkles size={16} /> Generate đề thi AI
          </button>
          <button
            className="assessment-primary"
            onClick={openAddModal}
          >
            <Plus size={16} /> Thêm bài mới
          </button>
        </div>
      </div>

      {/* ── UNIFIED CONTROL BAR (PILL TABS + FILTERS) ── */}
      <div className={`admin-unified-control-bar theme-${activeApprovalTab}`}>
        {/* Left Pill Toggle Tabs */}
        <div className="unified-toggle-tabs">
          <button
            type="button"
            className={`unified-tab-btn ${activeApprovalTab === 'pending' ? 'is-active' : ''}`}
            onClick={() => handleTabChange('pending')}
          >
            <Clock size={15} />
            <span>Đề cần duyệt ({totalPendingCount})</span>
          </button>
          <button
            type="button"
            className={`unified-tab-btn ${activeApprovalTab === 'approved' ? 'is-active' : ''}`}
            onClick={() => handleTabChange('approved')}
          >
            <CheckCircle2 size={15} />
            <span>Đề đã duyệt ({totalApprovedCount})</span>
          </button>
        </div>

        <div className="unified-v-divider" />

        {/* Dropdown Filters Group */}
        <div className="unified-filters-group">
          {/* Lọc theo Nguồn tạo (Thêm tay / AI Generate) */}
          <SearchableSelect
            options={SOURCE_OPTIONS}
            value={sourceFilter}
            onChange={handleSourceFilterChange}
            placeholder="Nguồn tạo"
            showSearch={false}
          />

          {/* Lọc theo Kiểu bài / Chủ đề */}
          <SearchableSelect
            options={TOPIC_OPTIONS}
            value={topicFilter}
            onChange={handleTopicFilterChange}
            placeholder="Kiểu bài"
          />

          {/* Lọc theo Độ khó */}
          <SearchableSelect
            options={DIFF_OPTIONS}
            value={diffFilter}
            onChange={handleDiffFilterChange}
            placeholder="Độ khó"
            showSearch={false}
          />

          {/* Lọc theo Trạng thái Công khai */}
          <SearchableSelect
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={handleStatusFilterChange}
            placeholder="Trạng thái"
            showSearch={false}
          />
        </div>
      </div>

      {/* ── MAIN CONTENT CONTAINER (DATA TABLE LIST - NO OUTER HEAVY BORDER FRAME) ── */}
      <div className={`admin-framed-tab-box theme-${activeApprovalTab}`}>
        {/* Header Info */}
        <div className="admin-framed-tab-header">
          <div className="framed-tab-info-tag">
            {activeApprovalTab === 'pending' ? (
              <span className="info-tag-content manual">
                <Clock size={13} /> Khung Đề cần kiểm thử & chờ duyệt ({filteredProblems.length} bài)
              </span>
            ) : (
              <span className="info-tag-content ai">
                <CheckCircle2 size={13} /> Khung Bài tập đã duyệt & Công khai ({filteredProblems.length} bài)
              </span>
            )}
          </div>
        </div>

        {/* Content Body: Data Table */}
        <div className="admin-framed-tab-body">
          {filteredProblems.length > 0 ? (
            <>
              <div className="admin-table-container">
                <table className="admin-problems-table">
                  <thead>
                    <tr>
                      <th style={{ width: '35px', textAlign: 'center' }}>#</th>
                      <th>Tên bài tập</th>
                      <th>Kiểu bài / Chủ đề</th>
                      <th>Độ khó</th>
                      <th>Công khai</th>
                      <th style={{ textAlign: 'center', width: '120px' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedProblems.map((prob, idx) => {
                      const TopicIcon = TOPIC_ICON_MAP[prob.topic] || Layers;
                      const normDiff = normalizeDifficulty(prob.difficulty);
                      const diffStyle = normDiff ? DIFFICULTY_COLORS[normDiff] : (DIFFICULTY_COLORS[prob.difficulty] || DIFFICULTY_COLORS.beginner);
                      const isVerified = isProblemVerified(prob);
                      const isPublic = prob.isPublic !== false;

                      return (
                        <tr key={prob.id}>
                          {/* 1. STT */}
                          <td style={{ textAlign: 'center', fontWeight: 600, color: 'var(--text-muted)' }}>
                            {startItemIdx + idx}
                          </td>

                          {/* 2. Tên bài tập */}
                          <td>
                            <div className="prob-title-wrap">
                              <div className="prob-title-text" title={prob.title}>
                                <span>{prob.title}</span>
                              </div>
                              <div className="prob-desc-snippet" title={prob.description}>
                                {prob.description}
                              </div>
                            </div>
                          </td>

                          {/* 3. Kiểu bài / Chủ đề */}
                          <td>
                            <div className="prob-topic-badge">
                              <TopicIcon size={13} style={{ color: '#5e8dfa' }} />
                              <span>{prob.topic}</span>
                            </div>
                          </td>

                          {/* 4. Độ khó */}
                          <td>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '2px 8px',
                                borderRadius: '12px',
                                fontSize: '11.5px',
                                fontWeight: 600,
                                background: diffStyle.bg,
                                color: diffStyle.color,
                                border: `1px solid ${diffStyle.border}`,
                              }}
                            >
                              {diffStyle.label}
                            </span>
                          </td>





                          {/* 6. Công khai Toggle Switch */}
                          <td>
                            <div
                              className="toggle-switch-wrap"
                              onClick={() => handleTogglePublicClick(prob)}
                              title={
                                !isVerified
                                  ? 'Cần chạy test Sandbox thành công trước khi công khai bài này'
                                  : isPublic
                                    ? 'Nhấp để chuyển sang Bản nháp (Ẩn)'
                                    : 'Nhấp để công khai bài tập'
                              }
                            >
                              <div className={`toggle-switch-btn ${isPublic ? 'is-public' : ''}`}>
                                <div className="toggle-switch-knob" />
                              </div>
                              <span className={`toggle-switch-label ${isPublic ? 'is-public' : ''}`}>
                                {isPublic ? 'Public' : 'Bản nháp'}
                              </span>
                            </div>
                          </td>

                          {/* 7. Bộ thao tác (ICON ONLY) */}
                          <td>
                            <div className="action-icon-group" style={{ justifyContent: 'center' }}>
                              {/* Icon Xem Chi Tiết */}
                              <button
                                type="button"
                                className="icon-action-btn view"
                                onClick={() => {
                                  setViewingProblem(prob);
                                  onViewDetail(prob);
                                }}
                                title="Xem chi tiết bài tập"
                              >
                                <Eye size={14} />
                              </button>

                              {/* Icon Chạy Test Sandbox */}
                              <button
                                type="button"
                                className="icon-action-btn test"
                                onClick={() => openSandbox(prob)}
                                title="Chạy kiểm thử bằng lời giải mẫu"
                              >
                                <Play size={14} />
                              </button>

                              {/* Icon Chỉnh Sửa */}
                              <button
                                type="button"
                                className="icon-action-btn edit"
                                onClick={() => openEditModal(prob)}
                                title="Chỉnh sửa bài tập"
                              >
                                <Edit3 size={14} />
                              </button>

                              {/* Icon Xóa */}
                              <button
                                type="button"
                                className="icon-action-btn delete"
                                onClick={() => setDeletingProblem(prob)}
                                title="Xóa bài tập"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* ── PAGINATION CONTROLS BAR ── */}
              <Pagination
                currentPage={safeCurrentPage}
                totalPages={totalPages}
                pageSize={pageSize}
                totalItems={filteredProblems.length}
                onPageChange={setCurrentPage}
                onPageSizeChange={(newSize) => {
                  setPageSize(newSize);
                  setCurrentPage(1);
                }}
              />
            </>
          ) : (
            <div
              style={{
                padding: '48px 24px',
                textAlign: 'center',
                color: 'var(--text-muted)',
                background: 'var(--surface-2)',
                borderRadius: '12px',
                border: '1px dashed var(--border)',
              }}
            >
              <p style={{ margin: '0 0 8px', fontSize: '15px', fontWeight: 600, color: 'var(--text)' }}>
                Không tìm thấy bài tập nào phù hợp với bộ lọc hiện tại.
              </p>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                Thử thay đổi từ khóa tìm kiếm hoặc chọn lại các bộ lọc cấp độ, kiểu bài.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
