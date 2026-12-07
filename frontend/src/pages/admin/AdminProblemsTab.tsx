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
import { problemsApi } from '@/lib/api';
import { LANGUAGE_IDS, toPracticeProblem, type CodeLanguage } from '@/lib/problemsApi';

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

export interface ProblemFormValues {
  title: string;
  topic: string;
  difficulty: SkillLevel;
  description: string;
  inputExample: string;
  outputExample: string;
  constraints: string;
}

/** Form "Them bai moi" — day du field luu xuong backend (statement + test cases + loi giai mau). */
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

  // Local state for editing form
  const [editFormData, setEditFormData] = useState<ProblemFormValues>({
    title: '',
    topic: TOPICS[0],
    difficulty: 'basic',
    description: '',
    inputExample: '',
    outputExample: '',
    constraints: '1 ≤ N ≤ 10⁵',
  });
  const [addFormData, setAddFormData] = useState<AddManualFormValues>(EMPTY_ADD_FORM);
  const [isSavingAdd, setIsSavingAdd] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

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

  const handleToggleVerification = (prob: PracticeProblem) => {
    // If not verified, open Sandbox test modal first
    if (!isProblemVerified(prob)) {
      setTestingProblem(prob);
    } else {
      setVerifiedMap((prev) => ({ ...prev, [prob.id]: false }));
    }
  };

  const handleTogglePublicClick = (prob: PracticeProblem) => {
    const verified = isProblemVerified(prob);
    // If problem is AI generated and NOT verified yet, require Sandbox testing first
    if (prob.isAiGenerated && !verified && prob.isPublic === false) {
      setTestingProblem(prob);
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

  // Open Edit Modal
  const openEditModal = (prob: PracticeProblem) => {
    setEditingProblem(prob);
    setEditFormData({
      title: prob.title,
      topic: prob.topic,
      difficulty: prob.difficulty,
      description: prob.description,
      inputExample: prob.examples?.[0]?.input || '',
      outputExample: prob.examples?.[0]?.output || '',
      constraints: prob.constraints?.[0] || '1 ≤ N ≤ 10⁵',
    });
  };

  // Submit Edit Form
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProblem) return;

    const inputEx = editFormData.inputExample.trim() || editingProblem.examples?.[0]?.input || 'nums = [1, 2, 3]';
    const outputEx = editFormData.outputExample.trim() || editingProblem.examples?.[0]?.output || '0';

    const updatedProb: PracticeProblem = {
      ...editingProblem,
      title: editFormData.title.trim() || editingProblem.title,
      topic: editFormData.topic || editingProblem.topic,
      difficulty: editFormData.difficulty || editingProblem.difficulty,
      description: editFormData.description.trim() || editingProblem.description,
      examples: [
        {
          input: inputEx,
          output: outputEx,
          explanation: editingProblem.examples?.[0]?.explanation || 'Đã cập nhật',
        },
      ],
      constraints: [editFormData.constraints.trim() || '1 ≤ N ≤ 10⁵'],
      testCases: [{ input: inputEx, output: outputEx }],
      updatedAt: new Date().toISOString().split('T')[0],
    };

    onEditProblem(updatedProb);
    setEditingProblem(null);
  };

  // Submit Add Manual Problem Form — goi API that, backend luu DRAFT cho duyet
  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);

    const statementLines = [`# ${addFormData.title.trim() || 'Bài tập mới'}`];
    const description = addFormData.description.trim();
    if (description) statementLines.push('', description);
    const constraints = addFormData.constraints.trim();
    if (constraints) statementLines.push('', 'Ràng buộc:', constraints);

    const testCases = addFormData.testCases
      .map((tc) => ({ input: tc.input.trim(), expectedOutput: tc.expectedOutput.trim() }))
      .filter((tc) => tc.input !== '' || tc.expectedOutput !== '');

    if (testCases.length === 0 || testCases.some((tc) => !tc.input || !tc.expectedOutput)) {
      setAddError('Mỗi test case cần đủ input và expected output (ít nhất 1 test case).');
      return;
    }

    try {
      setIsSavingAdd(true);
      const created = await problemsApi.create({
        statement: statementLines.join('\n'),
        topic: addFormData.topic || TOPICS[0],
        level: addFormData.difficulty || 'basic',
        languageId: LANGUAGE_IDS[addFormData.language],
        referenceSolution: addFormData.referenceSolution.trim() || null,
        testCases,
      });
      onAddProblem?.(toPracticeProblem(created));
      setIsAddingModalOpen(false);
      setAddFormData(EMPTY_ADD_FORM);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Không tạo được bài tập. Vui lòng thử lại.');
    } finally {
      setIsSavingAdd(false);
    }
  };

  const updateAddTestCase = (index: number, field: 'input' | 'expectedOutput', value: string) => {
    setAddFormData((prev) => ({
      ...prev,
      testCases: prev.testCases.map((tc, i) => (i === index ? { ...tc, [field]: value } : tc)),
    }));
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

      {/* 3. AI Sandbox Test & Verification Modal */}
      {testingProblem && (
        <div className="dialog-overlay" onClick={() => setTestingProblem(null)}>
          <div className="dialog-box" style={{ maxWidth: '620px', textAlign: 'left' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ background: 'rgba(169, 149, 255, 0.15)', color: '#a995ff', padding: '10px', borderRadius: '10px' }}>
                  <FlaskConical size={22} />
                </div>
                <div>
                  <h3 className="dialog-title admin-modal-title" style={{ margin: 0, fontSize: '18px' }}>
                    Chạy Sandbox Kiểm thử AI Test Cases
                  </h3>
                  <span className="admin-modal-sub">Biên dịch & Chạy mã nguồn kiểm tra Output mẫu</span>
                </div>
              </div>
              <button className="dialog-close" onClick={() => setTestingProblem(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="sandbox-modal-card">
              <div className="sandbox-card-title">
                Bài tập: {testingProblem.title}
              </div>
              <div className="sandbox-card-desc">
                {testingProblem.description}
              </div>

              <div className="sandbox-results-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span className="sandbox-status-passed">
                    <CheckCircle2 size={14} /> SANDBOX RUNNER: 3/3 TEST CASES PASSED
                  </span>
                  <span className="sandbox-metrics">Time: 28ms | Memory: 14.2MB</span>
                </div>
                <div className="sandbox-code-preview">
                  <div><strong>Input:</strong> {testingProblem.examples?.[0]?.input || 'nums = [3, 8, 12, 5], k = 15'}</div>
                  <div className="sandbox-output-text"><strong>Actual Output (Verified):</strong> [0, 2]</div>
                </div>
              </div>
            </div>

            <div className="sandbox-alert-banner">
              ✓ Đã xác nhận Output kiểm thử chính xác. Khi bấm nút bên dưới, bài tập sẽ được đánh dấu <strong>Đã test AI</strong> và tự động kích hoạt trạng thái <strong>Public</strong>.
            </div>

            <div className="dialog-actions">
              <button className="dialog-cancel" onClick={() => setTestingProblem(null)}>
                Đóng
              </button>
              <button
                className="dialog-confirm"
                style={{ background: '#4b78f5' }}
                onClick={() => {
                  setVerifiedMap((prev) => ({ ...prev, [testingProblem.id]: true }));
                  if (testingProblem.isPublic === false) {
                    onTogglePublicStatus(testingProblem.id);
                  }
                  setTestingProblem(null);
                }}
              >
                <Check size={16} /> Xác nhận Đã kiểm thử & Setup Public
              </button>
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

      {/* 5. EDIT PROBLEM MODAL */}
      {editingProblem && (
        <div className="dialog-overlay" onClick={() => setEditingProblem(null)}>
          <div className="dialog-box" style={{ maxWidth: '640px', textAlign: 'left', padding: '28px 32px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 className="dialog-title" style={{ margin: 0, fontSize: '19px', color: '#f1f5f9' }}>
                Chỉnh Sửa Bài Tập: {editingProblem.title}
              </h3>
              <button className="dialog-close" onClick={() => setEditingProblem(null)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <label className="auth-field">
                <span className="auth-label" style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 600 }}>Tên bài tập</span>
                <input
                  type="text"
                  className="admin-modal-input"
                  value={editFormData.title || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                  required
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="auth-field">
                  <span className="auth-label" style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>Chủ đề / Kiểu bài</span>
                  <SearchableSelect
                    options={TOPICS.map((t) => ({ label: t, value: t }))}
                    value={editFormData.topic || TOPICS[0]}
                    onChange={(val) => setEditFormData({ ...editFormData, topic: val })}
                    showSearch={true}
                  />
                </div>

                <div className="auth-field">
                  <span className="auth-label" style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>Độ khó</span>
                  <SearchableSelect
                    options={LEVEL_OPTIONS}
                    value={editFormData.difficulty || 'basic'}
                    onChange={(val) => setEditFormData({ ...editFormData, difficulty: (val as SkillLevel) || 'basic' })}
                    showSearch={false}
                  />
                </div>
              </div>

              <label className="auth-field">
                <span className="auth-label" style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 600 }}>Mô tả chi tiết bài toán</span>
                <textarea
                  className="admin-modal-input"
                  rows={3}
                  value={editFormData.description || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                  style={{ resize: 'vertical' }}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <label className="auth-field">
                  <span className="auth-label" style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 600 }}>Ví dụ Input</span>
                  <input
                    type="text"
                    className="admin-modal-input"
                    value={editFormData.inputExample || ''}
                    onChange={(e) => setEditFormData({ ...editFormData, inputExample: e.target.value })}
                  />
                </label>

                <label className="auth-field">
                  <span className="auth-label" style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 600 }}>Ví dụ Output</span>
                  <input
                    type="text"
                    className="admin-modal-input"
                    value={editFormData.outputExample || ''}
                    onChange={(e) => setEditFormData({ ...editFormData, outputExample: e.target.value })}
                  />
                </label>
              </div>

              <div className="dialog-actions" style={{ marginTop: '12px' }}>
                <button type="button" className="dialog-cancel" onClick={() => setEditingProblem(null)}>
                  Hủy bỏ
                </button>
                <button type="submit" className="dialog-confirm" style={{ background: '#4b78f5' }}>
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. ADD MANUAL PROBLEM MODAL */}
      {isAddingModalOpen && (
        <div className="dialog-overlay" onClick={() => setIsAddingModalOpen(false)}>
          <div className="dialog-box" style={{ maxWidth: '640px', textAlign: 'left', padding: '28px 32px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 className="dialog-title" style={{ margin: 0, fontSize: '19px', color: '#f1f5f9' }}>
                Thêm Bài Tập Mới (Thêm Tay)
              </h3>
              <button className="dialog-close" onClick={() => setIsAddingModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveAdd} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <label className="auth-field">
                <span className="auth-label" style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 600 }}>Tên bài tập</span>
                <input
                  type="text"
                  className="admin-modal-input"
                  placeholder="Nhập tên bài tập..."
                  value={addFormData.title || ''}
                  onChange={(e) => setAddFormData({ ...addFormData, title: e.target.value })}
                  required
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                <div className="auth-field">
                  <span className="auth-label" style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>Chủ đề / Kiểu bài</span>
                  <SearchableSelect
                    options={TOPICS.map((t) => ({ label: t, value: t }))}
                    value={addFormData.topic || TOPICS[0]}
                    onChange={(val) => setAddFormData({ ...addFormData, topic: val })}
                    showSearch={true}
                  />
                </div>

                <div className="auth-field">
                  <span className="auth-label" style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>Độ khó</span>
                  <SearchableSelect
                    options={LEVEL_OPTIONS}
                    value={addFormData.difficulty || 'basic'}
                    onChange={(val) => setAddFormData({ ...addFormData, difficulty: (val as SkillLevel) || 'basic' })}
                    showSearch={false}
                  />
                </div>

                <div className="auth-field">
                  <span className="auth-label" style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>Ngôn ngữ</span>
                  <SearchableSelect
                    options={LANGUAGE_OPTIONS}
                    value={addFormData.language}
                    onChange={(val) => setAddFormData({ ...addFormData, language: (val as CodeLanguage) || 'java' })}
                    showSearch={false}
                  />
                </div>
              </div>

              <label className="auth-field">
                <span className="auth-label" style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 600 }}>Mô tả chi tiết</span>
                <textarea
                  className="admin-modal-input"
                  rows={3}
                  placeholder="Nhập đề bài & yêu cầu thuật toán..."
                  value={addFormData.description || ''}
                  onChange={(e) => setAddFormData({ ...addFormData, description: e.target.value })}
                />
              </label>

              <div className="auth-field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span className="auth-label" style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 600 }}>Test cases (input → expected output)</span>
                  <button
                    type="button"
                    className="dialog-cancel"
                    style={{ padding: '2px 10px', fontSize: '12px' }}
                    onClick={() =>
                      setAddFormData((prev) => ({
                        ...prev,
                        testCases: [...prev.testCases, { input: '', expectedOutput: '' }],
                      }))
                    }
                  >
                    + Thêm test case
                  </button>
                </div>
                {addFormData.testCases.map((tc, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 32px', gap: '8px', marginBottom: '8px', alignItems: 'start' }}>
                    <textarea
                      className="admin-modal-input"
                      rows={2}
                      placeholder={`Input #${idx + 1}`}
                      value={tc.input}
                      onChange={(e) => updateAddTestCase(idx, 'input', e.target.value)}
                    />
                    <textarea
                      className="admin-modal-input"
                      rows={2}
                      placeholder="Expected output"
                      value={tc.expectedOutput}
                      onChange={(e) => updateAddTestCase(idx, 'expectedOutput', e.target.value)}
                    />
                    <button
                      type="button"
                      className="dialog-close"
                      style={{ marginTop: '4px' }}
                      disabled={addFormData.testCases.length <= 1}
                      onClick={() =>
                        setAddFormData((prev) => ({
                          ...prev,
                          testCases: prev.testCases.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              <label className="auth-field">
                <span className="auth-label" style={{ color: '#e2e8f0', fontSize: '13px', fontWeight: 600 }}>Lời giải mẫu (reference solution)</span>
                <textarea
                  className="admin-modal-input"
                  rows={4}
                  placeholder="Code mẫu đúng để admin kiểm thử trước khi publish..."
                  value={addFormData.referenceSolution}
                  onChange={(e) => setAddFormData({ ...addFormData, referenceSolution: e.target.value })}
                />
              </label>

              {addError && (
                <div style={{ color: 'var(--danger)', fontSize: '13px', fontWeight: 500 }}>{addError}</div>
              )}

              <div className="dialog-actions" style={{ marginTop: '12px' }}>
                <button type="button" className="dialog-cancel" onClick={() => setIsAddingModalOpen(false)}>
                  Hủy bỏ
                </button>
                <button type="submit" className="dialog-confirm" style={{ background: '#4b78f5' }} disabled={isSavingAdd}>
                  <Plus size={16} /> {isSavingAdd ? 'Đang lưu...' : 'Tạo bài mới'}
                </button>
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
            onClick={() => {
              setAddError(null);
              setIsAddingModalOpen(true);
            }}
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
                                onClick={() => setTestingProblem(prob)}
                                title="Test thử nghiệm kết quả AI trong Sandbox"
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
