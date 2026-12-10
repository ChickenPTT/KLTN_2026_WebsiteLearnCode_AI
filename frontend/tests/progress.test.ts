import assert from 'node:assert/strict';
import test from 'node:test';
import type { BackendHistoryItem } from '@/lib/api';
import { topicSkills } from '@/lib/progress';

function submission(problemId: number, level: string, passed: boolean, passedCount: number): BackendHistoryItem {
  return {
    id: problemId,
    problemId,
    problemTitle: `Problem ${problemId}`,
    topic: 'Array',
    level,
    passed,
    submittedAt: `2026-01-${String(problemId).padStart(2, '0')}T00:00:00`,
    languageId: 54,
    passedCount,
    totalCount: 10,
    maxTime: null,
    maxMemory: null,
    aiSeverity: null,
  };
}

test('five distinct submissions stop self-assessment from influencing the topic band', () => {
  const history = [
    submission(1, 'Level1', true, 5),
    submission(2, 'Level1', true, 5),
    submission(3, 'Level5', false, 0),
    submission(4, 'Level5', false, 0),
    submission(5, 'Level5', false, 0),
  ];

  const [skill] = topicSkills(history, [], {
    storedBands: { Array: 0 },
    selfAssessment: [{ topic: 'Array', level: 'expert' }],
  });

  assert.equal(skill.officialProblemCount, 2);
  assert.equal(skill.score, 50);
  assert.equal(skill.label, 'Trung bình');
  assert.equal(skill.bandStatus, 'evaluating');
});

test('self-assessment remains a fading prior before five distinct submissions', () => {
  const history = [
    submission(1, 'Level1', true, 5),
    submission(2, 'Level1', true, 5),
    submission(3, 'Level5', false, 0),
    submission(4, 'Level5', false, 0),
  ];

  const [skill] = topicSkills(history, [], {
    storedBands: { Array: 0 },
    selfAssessment: [{ topic: 'Array', level: 'expert' }],
  });

  assert.equal(skill.score, 57);
});