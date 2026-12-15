package com.testModule.TestModule.Service;

import com.testModule.TestModule.Model.AiFeedback;
import com.testModule.TestModule.Model.Problem;
import com.testModule.TestModule.Model.TestCase;
import com.testModule.TestModule.Model.TestCaseResult;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Consumer;
import java.util.function.IntConsumer;

@Service
public class SubmissionJobService {

    public enum JobStatus {
        RUNNING,
        JUDGED,
        DONE,
        ERROR
    }

    public static class SubmissionJob {
        private final String id;
        private final Long studentId;
        private final Long problemId;
        private final int totalTests;
        private final Instant createdAt;
        private final AtomicInteger completedTests = new AtomicInteger(0);
        private volatile JobStatus status = JobStatus.RUNNING;
        private volatile Map<String, Object> result;
        private volatile String errorMessage;

        private SubmissionJob(String id, Long studentId, Long problemId, int totalTests) {
            this.id = id;
            this.studentId = studentId;
            this.problemId = problemId;
            this.totalTests = totalTests;
            this.createdAt = Instant.now();
        }

        public String getId() {
            return id;
        }

        public Long getStudentId() {
            return studentId;
        }

        public Long getProblemId() {
            return problemId;
        }

        public int getTotalTests() {
            return totalTests;
        }

        public Instant getCreatedAt() {
            return createdAt;
        }

        public int getCompletedTests() {
            return completedTests.get();
        }

        public JobStatus getStatus() {
            return status;
        }

        public Map<String, Object> getResult() {
            return result;
        }

        public String getErrorMessage() {
            return errorMessage;
        }
    }

    private static final int WORKER_COUNT = 4;
    private static final Duration JOB_RETENTION = Duration.ofHours(1);
    private static final Logger log = LoggerFactory.getLogger(SubmissionJobService.class);

    private final JudgeService judgeService;
    private final GeminiService geminiService;
    private final HistoryService historyService;
    private final ExecutorService executorService = Executors.newFixedThreadPool(WORKER_COUNT);
    private final Map<String, SubmissionJob> jobs = new ConcurrentHashMap<>();

    public SubmissionJobService(JudgeService judgeService, GeminiService geminiService, HistoryService historyService) {
        this.judgeService = judgeService;
        this.geminiService = geminiService;
        this.historyService = historyService;
    }

    public SubmissionJob startJob(Long studentId,
                                  Problem problem,
                                  String sourceCode,
                                  int languageId,
                                  List<TestCase> testCases) {
        removeExpiredJobs();
        SubmissionJob job = new SubmissionJob(
                UUID.randomUUID().toString(),
                studentId,
                problem.getId(),
                testCases.size());
        jobs.put(job.getId(), job);
        executorService.submit(() -> runJob(job, problem, sourceCode, languageId, testCases));
        return job;
    }

    public Optional<SubmissionJob> findJob(String jobId, Long studentId) {
        SubmissionJob job = jobs.get(jobId);
        if (job == null) {
            return Optional.empty();
        }
        if (!job.getStudentId().equals(studentId)) {
            return Optional.empty();
        }
        return Optional.of(job);
    }

    public Map<String, Object> analyze(Long studentId,
                                       Problem problem,
                                       String sourceCode,
                                       int languageId,
                                       List<TestCase> testCases,
                                       IntConsumer onTestFinished,
                                       Consumer<Map<String, Object>> onTestsJudged) {
        List<TestCaseResult> testResults = judgeService.runAllTestCases(
                sourceCode,
                languageId,
                testCases,
                onTestFinished);
        boolean allPassed = testResults.stream().allMatch(TestCaseResult::isPassed);

        Map<String, Object> judgedResponse = new HashMap<>();
        judgedResponse.put("passed", allPassed);
        judgedResponse.put("testResults", testResults);
        judgedResponse.put("aiFeedback", null);
        judgedResponse.put("aiPending", true);
        onTestsJudged.accept(judgedResponse);

        Map<String, Object> response = new HashMap<>();
        response.put("passed", allPassed);
        response.put("testResults", testResults);
        AiFeedback aiFeedback = null;
        try {
            aiFeedback = geminiService.analyzeCode(problem.getStatement(), sourceCode, testResults);
            response.put("aiFeedback", aiFeedback);
        } catch (RuntimeException exception) {
            log.warn("[AI] Không phân tích được bài nộp: {}", exception.getMessage());
            response.put("aiFeedback", null);
            response.put("aiError", "AI tạm thời không phân tích được bài này. Kết quả chấm vẫn hợp lệ.");
        }
        historyService.saveHistory(studentId, problem, sourceCode, languageId, testResults, aiFeedback);
        return response;
    }

    private void runJob(SubmissionJob job,
                        Problem problem,
                        String sourceCode,
                        int languageId,
                        List<TestCase> testCases) {
        try {
            Map<String, Object> response = analyze(
                    job.getStudentId(),
                    problem,
                    sourceCode,
                    languageId,
                    testCases,
                    finishedCount -> job.completedTests.accumulateAndGet(finishedCount, Math::max),
                    judgedResponse -> {
                        job.result = judgedResponse;
                        job.status = JobStatus.JUDGED;
                    });
            job.result = response;
            job.status = JobStatus.DONE;
        } catch (RuntimeException exception) {
            log.error("[CHAM BAI] Lượt chấm {} bị lỗi: {}", job.getId(), exception.getMessage());
            job.errorMessage = "Không chấm được bài nộp này. Bạn vui lòng nộp lại.";
            job.status = JobStatus.ERROR;
        }
    }

    private void removeExpiredJobs() {
        Instant expiredBefore = Instant.now().minus(JOB_RETENTION);
        jobs.values().removeIf(job -> (job.getStatus() == JobStatus.DONE || job.getStatus() == JobStatus.ERROR)
                && job.getCreatedAt().isBefore(expiredBefore));
    }

    @PreDestroy
    public void shutdown() {
        executorService.shutdown();
    }
}
