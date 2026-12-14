package com.testModule.TestModule.Service;


import com.testModule.TestModule.Model.*;
import com.testModule.TestModule.Repository.ProblemRepository;
import com.testModule.TestModule.Repository.TemplateRepository;
import com.testModule.TestModule.Service.IF.IProblemGenerator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@Service
public class ProblemGeneratorService implements IProblemGenerator {

    private static final String TITLE_MARKER = "TIÊU ĐỀ:";
    private static final String STATEMENT_MARKER = "ĐỀ BÀI:";
    private static final String CONSTRAINTS_HEADING = "Ràng buộc";
    private static final String CONSTRAINTS_SEPARATOR = "\n\nRàng buộc:\n";
    private static final int MAX_TITLE_LENGTH = 120;
    private static final int EXAMPLE_MAX_SIZE = 8;
    private static final Logger log = LoggerFactory.getLogger(ProblemGeneratorService.class);

    private record LevelProfile(int rank, String label, int testCaseCount, String writingGuide, Set<String> aliases) {
    }

    private static final LevelProfile BEGINNER_PROFILE = new LevelProfile(
            1,
            "Mới bắt đầu",
            3,
            "Dùng ngữ cảnh đời thường thật đơn giản, câu ngắn và dễ hiểu. "
                    + "Giải thích rõ đầu vào gồm những gì và cần in ra gì. "
                    + "Có thể thêm một câu gợi ý hướng làm.",
            Set.of("beginner", "easy", "dễ", "de", "mới-bắt-đầu", "moi-bat-dau", "level-1", "1"));

    private static final LevelProfile BASIC_PROFILE = new LevelProfile(
            2,
            "Cơ bản",
            4,
            "Dùng ngữ cảnh quen thuộc, mô tả rõ ràng từng yêu cầu. "
                    + "Không gợi ý cách giải.",
            Set.of("basic", "medium-easy", "medium-dễ", "medium-de", "cơ-bản", "co-ban", "level-2", "2"));

    private static final LevelProfile INTERMEDIATE_PROFILE = new LevelProfile(
            3,
            "Trung bình",
            5,
            "Dùng ngữ cảnh thực tế, người giải phải tự rút ra yêu cầu từ câu chuyện. "
                    + "Không gợi ý cách giải.",
            Set.of("intermediate", "medium", "trung-bình", "trung-binh", "level-3", "3"));

    private static final LevelProfile ADVANCED_PROFILE = new LevelProfile(
            4,
            "Khá",
            6,
            "Dùng ngữ cảnh thực tế có nhiều chi tiết, yêu cầu được nêu gọn và chính xác. "
                    + "Không gợi ý thuật toán. Nhắc người giải chú ý các trường hợp đặc biệt.",
            Set.of("advanced", "medium-hard", "medium-khó", "medium-kho", "khá", "kha", "level-4", "4"));

    private static final LevelProfile EXPERT_PROFILE = new LevelProfile(
            5,
            "Nâng cao",
            7,
            "Viết theo văn phong đề thi lập trình: ngắn gọn, chặt chẽ, không gợi ý. "
                    + "Người giải phải tự chọn thuật toán phù hợp và tự xử lý các trường hợp biên.",
            Set.of("expert", "hard", "khó", "kho", "nâng-cao", "nang-cao", "level-5", "5"));

    private static final List<LevelProfile> LEVEL_PROFILES = List.of(
            BEGINNER_PROFILE,
            BASIC_PROFILE,
            INTERMEDIATE_PROFILE,
            ADVANCED_PROFILE,
            EXPERT_PROFILE);

    private final TemplateRepository templateRepository;
    private final ProblemRepository problemRepository;
    private final JudgeService judgeService;
    private final GeminiService geminiService;
    private final Random random = new Random();


    public ProblemGeneratorService(TemplateRepository templateRepository,
                                   ProblemRepository problemRepository,
                                   JudgeService judgeService,
                                   GeminiService geminiService) {
        this.templateRepository = templateRepository;
        this.problemRepository = problemRepository;
        this.judgeService = judgeService;
        this.geminiService = geminiService;
    }

//    function sinh ra biến thể của 1 template
    @Override
    public Problem generateVariant(Long templateId, boolean useAiParaphrase) {
        Template template = templateRepository.findById(templateId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy template_id: " + templateId));


        // Do thoi gian tung buoc -> ghi log "[SINH DE] ..." de biet cham o dau
        long tStart = System.nanoTime();
        List<Long> judgeMs = new ArrayList<>();
        LevelProfile levelProfile = resolveLevelProfile(template.getLevel());

        // Bước 1: random input + chạy reference solution để lấy output chuẩn
        List<TestCaseEntity> testCases = new ArrayList<>();
        for (String input : buildTestInputs(template, levelProfile.testCaseCount())) {
            long tJudge = System.nanoTime();
            Map<String, Object> result = judgeService.runCode(
                    template.getReferenceSolutionCode(), template.getLanguageId(), input);
            judgeMs.add(msSince(tJudge));

            String expectedOutput = "";
            if (result.get("stdout_decoded") != null) {
                expectedOutput = ((String) result.get("stdout_decoded")).trim();
            } else {
                // Reference solution mà chạy lỗi thì dừng ngay, không lưu variant hỏng
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lời giải mẫu của template chạy lỗi với input: " + input
                        + " | chi tiết: " + result.get("message"));
            }

            TestCaseEntity tc = new TestCaseEntity();
            tc.setInput(input);
            tc.setExpectedOutput(expectedOutput);
            testCases.add(tc);
        }

        // Bước 2: paraphrase đề bài (tùy chọn)
        Set<String> usedTitles = findUsedTitles(templateId);
        String statementBody = template.getStatementPattern();
        String finalTitle = null;
        long aiMs = 0;
        if (useAiParaphrase) {
            long tAi = System.nanoTime();
            String prompt = buildParaphrasePrompt(template, levelProfile);
            String aiResponse = geminiService.askGemini(prompt);
            aiMs = msSince(tAi);

            ParaphraseResult paraphrase = parseParaphrase(aiResponse);
            if (!paraphrase.statement().isBlank()) {
                statementBody = paraphrase.statement();
            }
            if (isAcceptableTitle(paraphrase.title(), usedTitles)) {
                finalTitle = paraphrase.title();
            }
        }
        if (finalTitle == null) {
            finalTitle = buildFallbackTitle(template.getName(), usedTitles);
        }
        String finalStatement = attachConstraints(statementBody, buildConstraintLines(template));

        // Bước 3: lưu thành Problem mới, status = DRAFT
        Problem problem = new Problem();
        problem.setTitle(finalTitle);
        problem.setStatement(finalStatement);
        problem.setLanguageId(template.getLanguageId());
        problem.setTopic(template.getTopic().getName());
        problem.setLevel(template.getLevel());
        problem.setStatus(Problem.Status.DRAFT);
        problem.setSourceType(Problem.SourceType.AI_GENERATED);
        problem.setTemplate(template);
        problem.setReferenceSolution(template.getReferenceSolutionCode());

        // Gắn từng test case về đúng problem này (bắt buộc vì quan hệ 2 chiều)
        for (TestCaseEntity tc : testCases) {
            tc.setProblem(problem);
        }
        problem.setTestCases(testCases);

        long tDb = System.nanoTime();
        Problem saved = problemRepository.save(problem); // cascade lưu luôn cả test case
        long dbMs = msSince(tDb);

        long judgeTotal = judgeMs.stream().mapToLong(Long::longValue).sum();
        log.info("[SINH DE] template={} | cap do={} | tong={} ms | Judge0 {} lan={} ms {} | AI viet lai={} | luu DB={} ms",
                templateId, levelProfile.label(), msSince(tStart), judgeMs.size(), judgeTotal, judgeMs,
                useAiParaphrase ? aiMs + " ms" : "khong dung", dbMs);
        return saved;
    }

    private static LevelProfile resolveLevelProfile(String level) {
        if (level == null) {
            return INTERMEDIATE_PROFILE;
        }
        String normalizedLevel = level.trim().toLowerCase(Locale.ROOT).replaceAll("[_\\s]+", "-");
        for (LevelProfile levelProfile : LEVEL_PROFILES) {
            if (levelProfile.aliases().contains(normalizedLevel)) {
                return levelProfile;
            }
        }
        return INTERMEDIATE_PROFILE;
    }

    private static String buildParaphrasePrompt(Template template, LevelProfile levelProfile) {
        StringBuilder promptBuilder = new StringBuilder();
        promptBuilder.append("Bạn là giáo viên dạy lập trình. Hãy viết lại đề bài lập trình dưới đây bằng một ngữ cảnh mới.\n\n");
        promptBuilder.append("Thông tin bài:\n");
        promptBuilder.append("- Chủ đề: ").append(template.getTopic().getName()).append("\n");
        promptBuilder.append("- Cấp độ: ").append(levelProfile.label())
                .append(" (mức ").append(levelProfile.rank()).append(" trên thang 5 mức)\n");
        promptBuilder.append("- Dữ liệu vào: ").append(describeInputFormat(template)).append("\n\n");
        promptBuilder.append("Văn phong theo cấp độ: ").append(levelProfile.writingGuide()).append("\n\n");
        promptBuilder.append("Quy tắc bắt buộc:\n");
        promptBuilder.append("- Giữ nguyên yêu cầu bài toán, định dạng dữ liệu vào và kết quả in ra, vì lời giải mẫu đã cố định.\n");
        promptBuilder.append("- Không thêm yêu cầu mới, không bỏ bớt yêu cầu cũ, không đổi cách tính kết quả.\n");
        promptBuilder.append("- Không viết phần Ràng buộc và phần Ví dụ, hệ thống sẽ tự thêm hai phần này.\n");
        promptBuilder.append("- Đặt một tiêu đề ngắn, tối đa 10 từ, hợp với ngữ cảnh mới.\n\n");
        promptBuilder.append("Trả về ĐÚNG định dạng sau, không thêm lời dẫn:\n");
        promptBuilder.append(TITLE_MARKER).append(" <tiêu đề>\n");
        promptBuilder.append(STATEMENT_MARKER).append("\n");
        promptBuilder.append("<đề bài đã viết lại>\n\n");
        promptBuilder.append("Đề bài gốc:\n");
        promptBuilder.append(template.getStatementPattern());
        return promptBuilder.toString();
    }

    private static String describeInputFormat(Template template) {
        Template.GeneratorType generatorType = template.getGeneratorType();
        if (generatorType == Template.GeneratorType.TWO_INTEGERS) {
            return "một dòng gồm hai số nguyên a và b cách nhau bởi dấu cách";
        }
        if (generatorType == Template.GeneratorType.INTEGER_ARRAY) {
            return "dòng đầu là số nguyên n, dòng thứ hai gồm n số nguyên cách nhau bởi dấu cách";
        }
        if (generatorType == Template.GeneratorType.STRING_BASIC) {
            return "một dòng là một chuỗi chỉ gồm chữ cái thường";
        }
        return "theo đề bài gốc";
    }

    private static List<String> buildConstraintLines(Template template) {
        List<String> constraintLines = new ArrayList<>();
        Template.GeneratorType generatorType = template.getGeneratorType();
        if (generatorType == Template.GeneratorType.TWO_INTEGERS) {
            constraintLines.add("- " + template.getMinValue() + " ≤ a, b ≤ " + template.getMaxValue());
        } else if (generatorType == Template.GeneratorType.INTEGER_ARRAY) {
            constraintLines.add("- " + template.getMinN() + " ≤ n ≤ " + template.getMaxN());
            constraintLines.add("- Mỗi phần tử của mảng là số nguyên từ " + template.getMinValue()
                    + " đến " + template.getMaxValue());
        } else if (generatorType == Template.GeneratorType.STRING_BASIC) {
            constraintLines.add("- Độ dài chuỗi từ " + template.getMinN() + " đến " + template.getMaxN() + " ký tự");
            constraintLines.add("- Chuỗi chỉ gồm các chữ cái thường từ a đến z");
        }
        return constraintLines;
    }

    private static String attachConstraints(String statement, List<String> constraintLines) {
        String statementWithoutConstraints = removeConstraintsSection(statement);
        if (constraintLines.isEmpty()) {
            return statementWithoutConstraints;
        }
        return statementWithoutConstraints + CONSTRAINTS_SEPARATOR + String.join("\n", constraintLines);
    }

    private static String removeConstraintsSection(String statement) {
        if (statement == null) {
            return "";
        }
        String[] lines = statement.split("\n");
        StringBuilder keptBuilder = new StringBuilder();
        for (String line : lines) {
            if (startsWithIgnoreCase(removeMarkdown(line), CONSTRAINTS_HEADING)) {
                break;
            }
            keptBuilder.append(line).append("\n");
        }
        return keptBuilder.toString().trim();
    }

    private List<String> buildTestInputs(Template template, int testCaseCount) {
        if (template.getGeneratorType() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mẫu đề chưa chọn kiểu sinh dữ liệu");
        }
        List<String> inputs = new ArrayList<>();
        inputs.add(generateExampleInput(template));
        inputs.add(generateBoundaryInput(template, false));
        inputs.add(generateBoundaryInput(template, true));
        while (inputs.size() < testCaseCount) {
            inputs.add(generateInput(template));
        }
        return inputs;
    }

    private String generateExampleInput(Template template) {
        if (template.getGeneratorType() == Template.GeneratorType.TWO_INTEGERS) {
            return generateInput(template);
        }
        int exampleMaximumSize = Math.min(template.getMaxN(), Math.max(template.getMinN(), EXAMPLE_MAX_SIZE));
        int exampleSize = randomInRange(template.getMinN(), exampleMaximumSize);
        return generateSizedInput(template, exampleSize);
    }

    private String generateBoundaryInput(Template template, boolean useLargest) {
        if (template.getGeneratorType() == Template.GeneratorType.TWO_INTEGERS) {
            int boundaryValue;
            if (useLargest) {
                boundaryValue = template.getMaxValue();
            } else {
                boundaryValue = template.getMinValue();
            }
            return boundaryValue + " " + boundaryValue;
        }
        int boundarySize;
        if (useLargest) {
            boundarySize = template.getMaxN();
        } else {
            boundarySize = template.getMinN();
        }
        return generateSizedInput(template, boundarySize);
    }

    private record ParaphraseResult(String title, String statement) {
    }

    private Set<String> findUsedTitles(Long templateId) {
        Set<String> usedTitles = new HashSet<>();
        for (Problem existingProblem : problemRepository.findByTemplate_Id(templateId)) {
            usedTitles.add(existingProblem.getDisplayTitle().toLowerCase());
        }
        return usedTitles;
    }

    private ParaphraseResult parseParaphrase(String aiResponse) {
        if (aiResponse == null) {
            return new ParaphraseResult(null, "");
        }

        String[] lines = aiResponse.trim().split("\n");
        String title = null;
        int titleLineIndex = -1;
        int statementLineIndex = -1;

        for (int index = 0; index < lines.length; index++) {
            String cleanedLine = removeMarkdown(lines[index]);
            if (titleLineIndex == -1 && startsWithIgnoreCase(cleanedLine, TITLE_MARKER)) {
                String titleText = cleanedLine.substring(TITLE_MARKER.length());
                title = titleText.replaceAll("^[\\s\"'“”]+|[\\s\"'“”]+$", "");
                titleLineIndex = index;
            } else if (statementLineIndex == -1 && startsWithIgnoreCase(cleanedLine, STATEMENT_MARKER)) {
                statementLineIndex = index;
            }
        }

        int statementStartIndex;
        if (statementLineIndex != -1) {
            statementStartIndex = statementLineIndex + 1;
        } else if (titleLineIndex != -1) {
            statementStartIndex = titleLineIndex + 1;
        } else {
            statementStartIndex = 0;
        }

        StringBuilder statementBuilder = new StringBuilder();
        for (int index = statementStartIndex; index < lines.length; index++) {
            if (index == titleLineIndex) {
                continue;
            }
            statementBuilder.append(lines[index]).append("\n");
        }

        return new ParaphraseResult(title, statementBuilder.toString().trim());
    }

    private static String removeMarkdown(String line) {
        return line.replaceAll("[*#`]", "").trim();
    }

    private static boolean startsWithIgnoreCase(String text, String prefix) {
        if (text.length() < prefix.length()) {
            return false;
        }
        return text.substring(0, prefix.length()).equalsIgnoreCase(prefix);
    }

    private static boolean isAcceptableTitle(String title, Set<String> usedTitles) {
        if (title == null) {
            return false;
        }
        if (title.isEmpty() || title.length() > MAX_TITLE_LENGTH) {
            return false;
        }
        return !usedTitles.contains(title.toLowerCase());
    }

    private static String buildFallbackTitle(String templateName, Set<String> usedTitles) {
        int variantNumber = usedTitles.size() + 1;
        String title = templateName + " - Biến thể " + variantNumber;
        while (usedTitles.contains(title.toLowerCase())) {
            variantNumber = variantNumber + 1;
            title = templateName + " - Biến thể " + variantNumber;
        }
        return title;
    }

    private static long msSince(long startNanos) {
        return (System.nanoTime() - startNanos) / 1_000_000;
    }

    // Random input dựa vào generatorType của template
    public String generateInput(Template template) {
        if (template.getGeneratorType() == Template.GeneratorType.TWO_INTEGERS) {
            int firstValue = randomInRange(template.getMinValue(), template.getMaxValue());
            int secondValue = randomInRange(template.getMinValue(), template.getMaxValue());
            return firstValue + " " + secondValue;
        }
        int size = randomInRange(template.getMinN(), template.getMaxN());
        return generateSizedInput(template, size);
    }

    private String generateSizedInput(Template template, int size) {
        switch (template.getGeneratorType()) {
            case INTEGER_ARRAY -> {
                StringBuilder arrayBuilder = new StringBuilder();
                for (int index = 0; index < size; index++) {
                    if (index > 0) {
                        arrayBuilder.append(" ");
                    }
                    arrayBuilder.append(randomInRange(template.getMinValue(), template.getMaxValue()));
                }
                return size + "\n" + arrayBuilder;
            }
            case STRING_BASIC -> {
                StringBuilder stringBuilder = new StringBuilder();
                for (int index = 0; index < size; index++) {
                    stringBuilder.append((char) ('a' + random.nextInt(26)));
                }
                return stringBuilder.toString();
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "generatorType chưa được hỗ trợ: " + template.getGeneratorType());
        }
    }

    private int randomInRange(int min, int max) {
        return min + random.nextInt(max - min + 1);
    }
}
