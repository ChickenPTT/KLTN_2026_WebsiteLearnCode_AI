import { useEffect, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  ClipboardCheck,
  Lock,
} from 'lucide-react';
import {
  LEVEL_COLORS,
  LEVEL_LABELS,
  type SkillLevel,
  type TopicScore,
  TOPICS,
} from '@/types';
import { Header } from '@/layout/Header';
import { useAuth } from '@/hooks/useAuth';

interface AssessmentPageProps {
  onBack: () => void;
  onComplete: (scores: TopicScore[]) => void;
  onGoLanding?: () => void;
  onGoTopics?: () => void;
  onGoProfile?: () => void;
  onGoProgress?: () => void;
}

const LEVELS: SkillLevel[] = ['beginner', 'basic', 'intermediate', 'advanced', 'expert'];

export function AssessmentPage({
  onBack,
  onComplete,
  onGoLanding,
  onGoTopics,
  onGoProfile,
  onGoProgress,
}: AssessmentPageProps) {
  const { getSelfAssessment, getLockedSelfAssessmentTopics, saveSelfAssessment } = useAuth();
  const [ratings, setRatings] = useState<Record<string, SkillLevel>>({});
  // Chu de da lam du 5 bai khac nhau: nang luc tinh tu bai that -> khong cho tu danh gia lai
  const [lockedTopics, setLockedTopics] = useState<Set<string>>(new Set());
  const isLocked = (topic: string) => lockedTopics.has(topic.trim().toLowerCase());

  useEffect(() => {
    let cancelled = false;
    getLockedSelfAssessmentTopics()
      .then((topics) => {
        if (!cancelled) setLockedTopics(new Set(topics.map((t) => t.trim().toLowerCase())));
      })
      .catch(() => {
        // Khong tai duoc -> khong khoa o UI; backend van giu nguyen chu de da khoa khi luu
      });
    return () => {
      cancelled = true;
    };
  }, [getLockedSelfAssessmentTopics]);
  const [step, setStep] = useState(0); // paginate topics 4 at a time
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Danh gia lai: hien san lua chon cu (neu co)
  useEffect(() => {
    let cancelled = false;
    getSelfAssessment()
      .then((scores) => {
        if (cancelled || scores.length === 0) return;
        setRatings((prev) => {
          const next = { ...prev };
          scores.forEach((s) => {
            const topic = TOPICS.find((t) => t.toLowerCase() === s.topic.trim().toLowerCase());
            if (topic && !next[topic]) next[topic] = s.level;
          });
          return next;
        });
      })
      .catch(() => {
        // Chua co / khong tai duoc -> bat dau trong
      });
    return () => {
      cancelled = true;
    };
  }, [getSelfAssessment]);

  const TOPICS_PER_PAGE = 4;
  const totalPages = Math.ceil(TOPICS.length / TOPICS_PER_PAGE);
  const pageTopics = TOPICS.slice(step * TOPICS_PER_PAGE, (step + 1) * TOPICS_PER_PAGE);
  const isLastPage = step === totalPages - 1;
  // Chu de da khoa khong bat buoc phai chon
  const allCurrentRated = pageTopics.every((t) => ratings[t] || isLocked(t));
  const allRated = TOPICS.every((t) => ratings[t] || isLocked(t));

  const handleSelect = (topic: string, level: SkillLevel) => {
    if (isLocked(topic)) return;
    setRatings((prev) => ({ ...prev, [topic]: level }));
    setSaveError(null);
  };

  const handleConfirm = async () => {
    if (!allRated || saving) return;
    // Chu de da khoa: giu muc cu (neu co) de trang ket qua van hien du; backend cung khong cho sua
    const scores: TopicScore[] = TOPICS.filter((t) => ratings[t]).map((t) => ({
      topic: t,
      level: ratings[t],
    }));
    setSaving(true);
    setSaveError(null);
    try {
      // Moi chu de deu da khoa va chua tung tu danh gia -> khong co gi de luu
      if (scores.length > 0) await saveSelfAssessment(scores);
      onComplete(scores);
    } catch (e) {
      setSaveError(e instanceof Error && e.message ? e.message : 'Không lưu được đánh giá. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-shell">
      <Header
        onGoLanding={onGoLanding}
        onGoTopics={onGoTopics}
        onGoProfile={onGoProfile}
        onGoProgress={onGoProgress}
      />

      <main className="assessment-main" style={{ width: '100%', maxWidth: '880px', margin: '0 auto' }}>
        {/* Top nav: Quay lại */}
        <div className="assessment-top-nav" style={{ width: '100%', marginBottom: '16px', display: 'flex', alignItems: 'center' }}>
          <button className="auth-back" style={{ position: 'static' }} onClick={onBack}>
            <ArrowLeft size={18} /> Quay lại
          </button>
        </div>

        {/* Header Intro OUTSIDE the card */}
        <div className="assessment-header-hero" style={{ textAlign: 'center', marginBottom: '28px', width: '100%' }}>
          <h1 className="page-title" style={{ justifyContent: 'center' }}>
            Đánh giá năng lực của bạn
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: '0 auto', maxWidth: '600px', lineHeight: 1.55 }}>
            Chọn mức bạn <strong style={{ color: 'var(--text)' }}>thực sự tự tin</strong> với từng chủ đề — hệ thống sẽ điều chỉnh độ khó bài tập cho phù hợp.
          </p>
        </div>

        {/* Card for Topics Grid & Actions */}
        <div className="assessment-card">
          <div className="assessment-body">
            {/* Topic grid */}
            <div className="self-rate-grid">
              {pageTopics.map((topic) => {
                const locked = isLocked(topic);
                return (
                <div className="self-rate-row" key={topic} style={locked ? { opacity: 0.7 } : undefined}>
                  <span className="self-rate-topic">
                    {topic}
                    {locked && (
                      <span
                        title="Bạn đã làm đủ 5 bài trong chủ đề này — năng lực được tính từ kết quả bài làm thực tế."
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '4px', marginLeft: '8px',
                          fontSize: '11.5px', fontWeight: 600, color: 'var(--warning)',
                        }}
                      >
                        <Lock size={12} /> Đã tính từ bài làm
                      </span>
                    )}
                  </span>
                  <div className="self-rate-levels">
                    {LEVELS.map((level) => (
                      <button
                        key={level}
                        disabled={locked}
                        className={`rate-pill ${ratings[topic] === level ? 'is-active' : ''}`}
                        style={
                          {
                            // --pill-color cho CSS .rate-pill.is-active (color-mix); gia tri inline la fallback
                            '--pill-color': LEVEL_COLORS[level],
                            ...(ratings[topic] === level
                              ? {
                                  borderColor: LEVEL_COLORS[level],
                                  color: LEVEL_COLORS[level],
                                  background: `${LEVEL_COLORS[level]}33`,
                                }
                              : {}),
                            ...(locked ? { cursor: 'not-allowed' } : {}),
                          } as CSSProperties
                        }
                        onClick={() => handleSelect(topic, level)}
                      >
                        {ratings[topic] === level ? (
                          <CheckCircle2 size={14} />
                        ) : (
                          <Circle size={14} />
                        )}
                        {LEVEL_LABELS[level]}
                      </button>
                    ))}
                  </div>
                </div>
                );
              })}
            </div>

            {lockedTopics.size > 0 && (
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: '4px 0 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Lock size={12} /> Chủ đề đã làm đủ 5 bài được tính năng lực từ kết quả bài làm thực tế nên không thể tự đánh giá lại.
              </p>
            )}

            {/* Pagination dots (MOVED BELOW TOPIC GRID) */}
            <div className="assessment-page-indicator" style={{ marginTop: '8px', marginBottom: '4px' }}>
              {Array.from({ length: totalPages }).map((_, i) => (
                <span
                  key={i}
                  className={`page-dot ${i === step ? 'is-active' : i < step ? 'is-done' : ''}`}
                />
              ))}
            </div>

            {/* Footer actions */}
            <div className="assessment-footer">
              <p className="assessment-hint" style={saveError ? { color: 'var(--danger)' } : undefined}>
                {saveError ? saveError : isLastPage
                  ? allRated
                    ? 'Bạn đã đánh giá đủ tất cả chủ đề!'
                    : 'Hãy đánh giá đủ tất cả chủ đề để xác nhận.'
                  : allCurrentRated
                    ? 'Tốt! Tiếp tục sang nhóm chủ đề tiếp theo.'
                    : 'Đánh giá đủ các chủ đề trên để tiếp tục.'}
              </p>
              <div className="assessment-footer-actions">
                {step > 0 && (
                  <button className="assessment-ghost" onClick={() => setStep((s) => s - 1)}>
                    <ChevronLeft size={16} /> Trước
                  </button>
                )}
                {isLastPage ? (
                  <button
                    className="assessment-primary"
                    disabled={!allRated || saving}
                    onClick={handleConfirm}
                  >
                    <ClipboardCheck size={16} /> {saving ? 'Đang lưu...' : <>Xác nhận &amp; xem kết quả</>}{' '}
                    <ChevronRight size={16} />
                  </button>
                ) : (
                  <button
                    className="assessment-primary"
                    disabled={!allCurrentRated}
                    onClick={() => setStep((s) => s + 1)}
                  >
                    Tiếp theo <ChevronRight size={16} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
