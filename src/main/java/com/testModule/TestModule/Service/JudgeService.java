package com.testModule.TestModule.Service;

import com.testModule.TestModule.Model.TestCase;
import com.testModule.TestModule.Model.TestCaseResult;
import jakarta.annotation.PreDestroy;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.IntConsumer;

@Service
public class JudgeService {

    private static final int JUDGE_THREAD_COUNT = 8;
    private static final int PARALLEL_TESTS_PER_SUBMISSION = 4;
    private static final int MAX_RATE_LIMIT_RETRIES = 3;
    private static final long FIRST_RETRY_DELAY_MS = 1000;
    private static final int COMPILATION_ERROR_STATUS_ID = 6;
    private static final String COMPILATION_ERROR_DESCRIPTION = "Compilation Error";

    @Value("${judge0.api.url}")
    private String apiUrl;

    @Value("${judge0.api.key}")
    private String apiKey;

    @Value("${judge0.api.host}")
    private String apiHost;

    private final RestTemplate restTemplate = new RestTemplate();
    private final ExecutorService judgeExecutor = Executors.newFixedThreadPool(JUDGE_THREAD_COUNT);

    // Gửi code lên Judge0, chờ kết quả, trả về response dạng Map
    public Map<String, Object> runCode(String sourceCode, int languageId, String stdin) {

        String encodedSource = Base64.getEncoder().encodeToString(sourceCode.getBytes());
        String encodedStdin = Base64.getEncoder().encodeToString(stdin.getBytes());
        // Chuẩn bị headers
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-RapidAPI-Key", apiKey);
        headers.set("X-RapidAPI-Host", apiHost);
        // Chuẩn bị body
        Map<String, Object> body = Map.of(
                "source_code", encodedSource,
                "language_id", languageId,
                "stdin", encodedStdin
        );
        HttpEntity<Map<String, Object>> request = new HttpEntity<>(body, headers);
        String url = apiUrl + "/submissions?base64_encoded=true&wait=true";
        // Gọi API, nhận kết quả dạng Map (JSON tự parse)
        ResponseEntity<Map> response = postWithRetry(url, request);
        Map<String, Object> result = response.getBody();
        // Decode stdout nếu có, để trả về text dễ đọc thay vì base64
        if (result != null && result.get("stdout") != null) {
            String decodedStdout = new String(Base64.getDecoder().decode((String) result.get("stdout")));
            result.put("stdout_decoded", decodedStdout);
        }
        return result;
    }

    public List<TestCaseResult> runAllTestCases(String sourceCode, int languageId, List<TestCase> testCases) {
        return runAllTestCases(sourceCode, languageId, testCases, finishedCount -> {
        });
    }

    public List<TestCaseResult> runAllTestCases(String sourceCode,
                                                int languageId,
                                                List<TestCase> testCases,
                                                IntConsumer onTestFinished) {
        if (testCases.isEmpty()) {
            return new ArrayList<>();
        }

        TestCaseResult[] results = new TestCaseResult[testCases.size()];
        AtomicInteger finishedCount = new AtomicInteger(0);

        Map<String, Object> firstResponse = runCode(sourceCode, languageId, testCases.get(0).getInput());
        results[0] = toTestCaseResult(testCases.get(0), firstResponse);
        onTestFinished.accept(finishedCount.incrementAndGet());

        if (isCompilationError(firstResponse)) {
            for (int index = 1; index < testCases.size(); index++) {
                results[index] = copyCompilationError(testCases.get(index), results[0]);
                onTestFinished.accept(finishedCount.incrementAndGet());
            }
            return new ArrayList<>(Arrays.asList(results));
        }

        Semaphore parallelLimit = new Semaphore(PARALLEL_TESTS_PER_SUBMISSION);
        List<CompletableFuture<Void>> futures = new ArrayList<>();
        for (int index = 1; index < testCases.size(); index++) {
            int testIndex = index;
            TestCase testCase = testCases.get(index);
            parallelLimit.acquireUninterruptibly();
            CompletableFuture<Void> future = CompletableFuture.runAsync(() -> {
                try {
                    Map<String, Object> response = runCode(sourceCode, languageId, testCase.getInput());
                    results[testIndex] = toTestCaseResult(testCase, response);
                    onTestFinished.accept(finishedCount.incrementAndGet());
                } finally {
                    parallelLimit.release();
                }
            }, judgeExecutor);
            futures.add(future);
        }

        try {
            CompletableFuture.allOf(futures.toArray(new CompletableFuture[0])).join();
        } catch (CompletionException exception) {
            if (exception.getCause() instanceof RuntimeException runtimeException) {
                throw runtimeException;
            }
            throw exception;
        }
        return new ArrayList<>(Arrays.asList(results));
    }

    private ResponseEntity<Map> postWithRetry(String url, HttpEntity<Map<String, Object>> request) {
        long retryDelayMs = FIRST_RETRY_DELAY_MS;
        int attempt = 0;
        while (true) {
            try {
                return restTemplate.postForEntity(url, request, Map.class);
            } catch (HttpClientErrorException.TooManyRequests exception) {
                attempt = attempt + 1;
                if (attempt > MAX_RATE_LIMIT_RETRIES) {
                    throw exception;
                }
                sleepQuietly(retryDelayMs);
                retryDelayMs = retryDelayMs * 2;
            }
        }
    }

    private static void sleepQuietly(long delayMs) {
        try {
            Thread.sleep(delayMs);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        }
    }

    private static TestCaseResult toTestCaseResult(TestCase testCase, Map<String, Object> response) {
        String actualOutput = "";
        if (response.get("stdout_decoded") != null) {
            actualOutput = ((String) response.get("stdout_decoded")).trim();
        }

        String expected = testCase.getExpectedOutput().trim();
        boolean passed = actualOutput.equals(expected);

        // Lấy status description từ Judge0 (vd "Accepted", "Runtime Error"...)
        Map<String, Object> statusMap = (Map<String, Object>) response.get("status");
        String statusDescription = "Unknown";
        if (statusMap != null) {
            statusDescription = (String) statusMap.get("description");
        }

        String time = (String) response.get("time");
        Integer memory = (Integer) response.get("memory");

        TestCaseResult testCaseResult = new TestCaseResult(
                testCase.getInput(),
                expected,
                actualOutput,
                passed,
                statusDescription,
                time,
                memory);
        String errorOutput = decode(response.get("compile_output"));
        if (errorOutput == null) {
            errorOutput = decode(response.get("stderr"));
        }
        testCaseResult.setErrorOutput(errorOutput);
        return testCaseResult;
    }

    private static boolean isCompilationError(Map<String, Object> response) {
        Object statusObject = response.get("status");
        if (!(statusObject instanceof Map<?, ?> statusMap)) {
            return false;
        }
        Object statusId = statusMap.get("id");
        if (statusId instanceof Number statusNumber) {
            return statusNumber.intValue() == COMPILATION_ERROR_STATUS_ID;
        }
        return false;
    }

    private static TestCaseResult copyCompilationError(TestCase testCase, TestCaseResult firstResult) {
        TestCaseResult testCaseResult = new TestCaseResult(
                testCase.getInput(),
                testCase.getExpectedOutput().trim(),
                "",
                false,
                COMPILATION_ERROR_DESCRIPTION,
                null,
                null);
        testCaseResult.setErrorOutput(firstResult.getErrorOutput());
        return testCaseResult;
    }

    // Judge0 tra cac truong output dang base64 (co the kem xuong dong)
    private static String decode(Object base64) {
        if (!(base64 instanceof String s) || s.isBlank()) {
            return null;
        }
        String text = new String(Base64.getMimeDecoder().decode(s), StandardCharsets.UTF_8).trim();
        return text.isEmpty() ? null : text;
    }

    @PreDestroy
    public void shutdown() {
        judgeExecutor.shutdown();
    }

}
