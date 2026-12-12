package com.testModule.TestModule.Service;

import com.testModule.TestModule.Model.Problem;
import com.testModule.TestModule.Model.TestCase;
import com.testModule.TestModule.Model.TestCaseEntity;
import com.testModule.TestModule.Model.TestCaseResult;
import com.testModule.TestModule.Model.VerifyResult;
import com.testModule.TestModule.dto.ProblemWriteRequest;
import com.testModule.TestModule.Repository.HistorySubmitRepository;
import com.testModule.TestModule.Repository.ContestAttemptProblemRepository;
import com.testModule.TestModule.Repository.ProblemRepository;
import com.testModule.TestModule.Repository.SeasonProblemRepository;
import com.testModule.TestModule.Service.IF.IProblemService;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;


@Service
public class ProblemService implements IProblemService {
    private final ProblemRepository problemRepository;
    private final HistorySubmitRepository historySubmitRepository;
    private final JudgeService judgeService;
    private final SeasonProblemRepository seasonProblemRepository;
    private final ContestAttemptProblemRepository attemptProblemRepository;

    public ProblemService(ProblemRepository problemRepository,
                          HistorySubmitRepository historySubmitRepository,
                          JudgeService judgeService,
                          SeasonProblemRepository seasonProblemRepository,
                          ContestAttemptProblemRepository attemptProblemRepository) {
        this.problemRepository = problemRepository;
        this.historySubmitRepository = historySubmitRepository;
        this.judgeService = judgeService;
        this.seasonProblemRepository = seasonProblemRepository;
        this.attemptProblemRepository = attemptProblemRepository;
    }

    @Override
    public List<Problem> getDraftProblem() {
        return problemRepository.findPracticeByStatus(Problem.Status.DRAFT, Problem.Purpose.CONTEST);
    }

    @Override
    public List<Problem> getPublishedProblems() {
        return problemRepository.findPracticeByStatus(Problem.Status.PUBLISHED, Problem.Purpose.CONTEST);
    }

    @Override
    public List<Problem> getAllProblems() {
        // Bai thi dau duoc quan ly o tab Dau hang, khong hien o trang quan ly de luyen tap
        return problemRepository.findAllPractice(Problem.Purpose.CONTEST);
    }

    @Override
    public Problem getProblemById(Long id) {
        return problemRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy bài tập id: " + id));

    }

    @Override
    @Transactional
    public Problem createManualProblem(ProblemWriteRequest request) {
        if (request == null || request.statement() == null || request.statement().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Đề bài không được để trống.");
        }
        Problem problem = new Problem();
        if (request.title() != null && !request.title().isBlank()) {
            problem.setTitle(request.title().trim());
        }
        problem.setStatement(request.statement().trim());
        problem.setTopic(request.topic());
        problem.setLevel(request.level());
        problem.setLanguageId(request.languageId() != null ? request.languageId() : 62);
        problem.setReferenceSolution(request.referenceSolution());
        // Bai them tay luon la DRAFT, cho admin/giao vien duyet roi moi publish
        problem.setStatus(Problem.Status.DRAFT);
        problem.setSourceType(Problem.SourceType.MANUAL);
        problem.setPurpose(Problem.Purpose.PRACTICE);

        List<TestCaseEntity> testCases = (request.testCases() == null ? List.<ProblemWriteRequest.TestCaseInput>of() : request.testCases())
                .stream()
                .filter(tc -> tc != null && tc.input() != null && !tc.input().isBlank()
                        && tc.expectedOutput() != null && !tc.expectedOutput().isBlank())
                .map(tc -> new TestCaseEntity(null, tc.input(), tc.expectedOutput(), problem))
                .collect(Collectors.toList());
        if (testCases.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần ít nhất 1 test case (input + expected output).");
        }
        problem.setTestCases(testCases);
        return problemRepository.save(problem);
    }

    @Override
    @Transactional
    public Problem updateProblem(Long id, ProblemWriteRequest request) {
        Problem problem = getProblemById(id);
        if (problem.isContest()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Bài thi đấu được quản lý ở tab Đấu hạng, không sửa ở đây.");
        }
        if (request == null || request.statement() == null || request.statement().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Đề bài không được để trống.");
        }
        if (request.title() == null || request.title().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên bài tập không được để trống.");
        }

        List<ProblemWriteRequest.TestCaseInput> requestTestCases;
        if (request.testCases() == null) {
            requestTestCases = List.of();
        } else {
            requestTestCases = request.testCases();
        }

        List<TestCaseEntity> newTestCases = new ArrayList<>();
        for (ProblemWriteRequest.TestCaseInput testCaseInput : requestTestCases) {
            if (testCaseInput == null) {
                continue;
            }
            boolean hasInput = testCaseInput.input() != null && !testCaseInput.input().isBlank();
            boolean hasExpectedOutput = testCaseInput.expectedOutput() != null && !testCaseInput.expectedOutput().isBlank();
            if (hasInput && hasExpectedOutput) {
                TestCaseEntity testCase = new TestCaseEntity(
                        null,
                        testCaseInput.input(),
                        testCaseInput.expectedOutput(),
                        problem
                );
                newTestCases.add(testCase);
            }
        }
        if (newTestCases.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần ít nhất 1 test case (input + expected output).");
        }

        problem.setTitle(request.title().trim());
        problem.setStatement(request.statement().trim());
        if (request.topic() != null && !request.topic().isBlank()) {
            problem.setTopic(request.topic());
        }
        if (request.level() != null && !request.level().isBlank()) {
            problem.setLevel(request.level());
        }
        if (request.languageId() != null) {
            problem.setLanguageId(request.languageId());
        }

        String referenceSolution = request.referenceSolution();
        if (referenceSolution != null && referenceSolution.isBlank()) {
            referenceSolution = null;
        }
        problem.setReferenceSolution(referenceSolution);

        if (problem.getTestCases() == null) {
            problem.setTestCases(new ArrayList<>());
        }
        problem.getTestCases().clear();
        problem.getTestCases().addAll(newTestCases);
        return problemRepository.save(problem);
    }

    @Override
    public VerifyResult verifyProblem(Long id) {
        Problem problem = getProblemById(id);
        if (problem.getReferenceSolution() == null || problem.getReferenceSolution().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bài này chưa có lời giải mẫu nên chưa thể chạy kiểm thử.");
        }
        if (problem.getTestCases() == null || problem.getTestCases().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bài này chưa có test case nào để kiểm thử.");
        }
        List<TestCase> testCases = problem.getTestCases().stream()
                .map(tc -> new TestCase(tc.getInput(), tc.getExpectedOutput()))
                .collect(Collectors.toList());
        List<TestCaseResult> results = judgeService.runAllTestCases(
                problem.getReferenceSolution(),
                problem.getLanguageId(),
                testCases);

        Boolean allPass = results.stream().allMatch(TestCaseResult::isPassed);
        return new VerifyResult(allPass, results);

    }

    @Override
    public Problem publishProblem(Long id) {
        Problem problem = getProblemById(id);
        problem.setStatus(Problem.Status.PUBLISHED);
        return problemRepository.save(problem);    }

    @Override
    public Problem unpublishProblem(Long id) {
        Problem problem = getProblemById(id);
        problem.setStatus(Problem.Status.DRAFT);
        return problemRepository.save(problem);
    }

    @Override
    @Transactional
    public void deleteProblem(Long id) {
        Problem problem = getProblemById(id);
        if (seasonProblemRepository.existsByProblem_Id(id) || attemptProblemRepository.existsByProblem_Id(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Bài này đang thuộc một mùa giải thi đấu, không thể xóa.");
        }
        // Xoa lich su nop bai truoc, neu khong khoa ngoai attempts.problem_id chan viec xoa
        historySubmitRepository.deleteByProblemId(problem.getId());
        problemRepository.delete(problem);
    }
}
