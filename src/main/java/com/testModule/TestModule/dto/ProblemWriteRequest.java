package com.testModule.TestModule.dto;

import java.util.List;

/** Body cho POST /api/problems — giang vien/admin them bai luyen tap bang tay. */
public record ProblemWriteRequest(
        String title,
        String statement,
        String topic,
        String level,
        Integer languageId,
        String referenceSolution,
        List<TestCaseInput> testCases
) {
    public record TestCaseInput(String input, String expectedOutput) {
    }
}
