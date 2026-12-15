package com.testModule.TestModule.Controller;

import com.testModule.TestModule.Model.Problem;
import com.testModule.TestModule.Model.Role;
import com.testModule.TestModule.Model.TestCase;
import com.testModule.TestModule.Model.TestCaseEntity;
import com.testModule.TestModule.Model.TestCaseResult;
import com.testModule.TestModule.Security.AuthUserDetails;
import com.testModule.TestModule.Service.HistoryService;
import com.testModule.TestModule.Service.JudgeService;
import com.testModule.TestModule.Service.ProblemService;
import com.testModule.TestModule.Service.SubmissionJobService;
import com.testModule.TestModule.dto.ProblemView;
import com.testModule.TestModule.dto.SubmissionJobView;
import com.testModule.TestModule.dto.SubmitRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;

@RestController
@RequestMapping("/api")
public class JudgeController {
    // Judge0 language_id duoc phep: 50 C, 54 C++, 62 Java, 71 Python
    private static final Set<Integer> ALLOWED_LANGUAGES = Set.of(50, 54, 62, 71);
    private static final int MAX_SOURCE_LENGTH = 50_000;

    private final HistoryService historyService;
    private final JudgeService judgeService;
    private final ProblemService problemService;
    private final SubmissionJobService submissionJobService;

    public JudgeController(HistoryService historyService,
                           JudgeService judgeService,
                           ProblemService problemService,
                           SubmissionJobService submissionJobService) {
        this.historyService = historyService;
        this.judgeService = judgeService;
        this.problemService = problemService;
        this.submissionJobService = submissionJobService;
    }

//    Chay thu: chi chay test case mau (vi du), khong luu lich su, khong goi AI
    @PostMapping("/run")
    public Map<String, Object> runSample(@RequestBody SubmitRequest body, @AuthenticationPrincipal AuthUserDetails user) {
        Problem problem = loadProblem(body, user);
        List<TestCaseResult> testResults = judge(body, problem, problem.getTestCases().stream().limit(ProblemView.SAMPLE_COUNT));
        return Map.of("passed", allPassed(testResults), "testResults", testResults);
    }

//    Test voi ko AI
    @PostMapping("/submit")
    public List<TestCaseResult> submitCode(@RequestBody SubmitRequest body, @AuthenticationPrincipal AuthUserDetails user) {
        Problem problem = loadProblem(body, user);
        List<TestCaseResult> testResults = judge(body, problem, problem.getTestCases().stream());
        historyService.saveHistory(user.getUser().getId(), problem, body.sourceCode(), languageOf(body, problem), testResults, null);
        return testResults;
    }

//    Cham toan bo test case + AI phan tich (FE dung endpoint nay cho nut "Nop bai")
    @PostMapping("/analyze")
    public Map<String, Object> analyzeSubmission(@RequestBody SubmitRequest body, @AuthenticationPrincipal AuthUserDetails user) {
        Problem problem = loadProblem(body, user);
        int languageId = resolveLanguage(body, problem);
        List<TestCase> testCases = toTestCases(problem.getTestCases().stream());
        return submissionJobService.analyze(
                user.getUser().getId(),
                problem,
                body.sourceCode(),
                languageId,
                testCases,
                finishedCount -> {
                },
                judgedResponse -> {
                });
    }

    @PostMapping("/analyze/jobs")
    public Map<String, Object> startAnalyzeJob(@RequestBody SubmitRequest body, @AuthenticationPrincipal AuthUserDetails user) {
        Problem problem = loadProblem(body, user);
        int languageId = resolveLanguage(body, problem);
        List<TestCase> testCases = toTestCases(problem.getTestCases().stream());
        Long studentId = user.getUser().getId();
        Long previousHistoryId = historyService.findLatestHistoryId(studentId, problem.getId());

        SubmissionJobService.SubmissionJob job = submissionJobService.startJob(
                studentId,
                problem,
                body.sourceCode(),
                languageId,
                testCases);

        Map<String, Object> response = new HashMap<>();
        response.put("jobId", job.getId());
        response.put("totalTests", job.getTotalTests());
        response.put("previousHistoryId", previousHistoryId);
        return response;
    }

    @GetMapping("/analyze/jobs/{jobId}")
    public SubmissionJobView getAnalyzeJob(@PathVariable String jobId, @AuthenticationPrincipal AuthUserDetails user) {
        SubmissionJobService.SubmissionJob job = submissionJobService
                .findJob(jobId, user.getUser().getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lượt chấm này."));
        return SubmissionJobView.from(job);
    }

    private Problem loadProblem(SubmitRequest body, AuthUserDetails user) {
        if (body == null || body.problemId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu problem_id.");
        }
        if (body.sourceCode() == null || body.sourceCode().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chưa có code để chấm.");
        }
        if (body.sourceCode().length() > MAX_SOURCE_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Code quá dài.");
        }
        Problem problem = problemService.getProblemById(body.problemId());
        // Sinh vien chi duoc lam bai da xuat ban; giang vien/admin duoc chay thu ca de nhap
        boolean staff = user.getUser().getRole() != Role.STUDENT;
        // Bai thi dau chi cham qua /api/contest (co tinh gio, gioi han luot)
        if ((problem.getStatus() != Problem.Status.PUBLISHED || problem.isContest()) && !staff) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy bài tập id: " + body.problemId());
        }
        if (problem.getTestCases() == null || problem.getTestCases().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bài tập chưa có test case.");
        }
        return problem;
    }

    private static int languageOf(SubmitRequest body, Problem problem) {
        return body.languageId() != null ? body.languageId() : problem.getLanguageId();
    }

    private List<TestCaseResult> judge(SubmitRequest body, Problem problem, Stream<TestCaseEntity> testCaseStream) {
        int languageId = resolveLanguage(body, problem);
        List<TestCase> testCases = toTestCases(testCaseStream);
        return judgeService.runAllTestCases(body.sourceCode(), languageId, testCases);
    }

    private static int resolveLanguage(SubmitRequest body, Problem problem) {
        int languageId = languageOf(body, problem);
        if (!ALLOWED_LANGUAGES.contains(languageId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ngôn ngữ không được hỗ trợ.");
        }
        return languageId;
    }

    private static List<TestCase> toTestCases(Stream<TestCaseEntity> testCaseStream) {
        return testCaseStream
                .map(testCaseEntity -> new TestCase(testCaseEntity.getInput(), testCaseEntity.getExpectedOutput()))
                .toList();
    }

    private static boolean allPassed(List<TestCaseResult> results) {
        return results.stream().allMatch(TestCaseResult::isPassed);
    }
}
