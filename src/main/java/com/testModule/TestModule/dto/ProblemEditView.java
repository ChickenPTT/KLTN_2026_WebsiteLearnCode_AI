package com.testModule.TestModule.dto;

import com.testModule.TestModule.Model.Problem;
import com.testModule.TestModule.Model.TestCaseEntity;

import java.util.ArrayList;
import java.util.List;

public record ProblemEditView(
        Long id,
        String title,
        String statement,
        String topic,
        String level,
        int languageId,
        String referenceSolution,
        List<ProblemView.Sample> testCases
) {
    public static ProblemEditView from(Problem problem) {
        List<ProblemView.Sample> testCases = new ArrayList<>();
        if (problem.getTestCases() != null) {
            for (TestCaseEntity testCase : problem.getTestCases()) {
                ProblemView.Sample sample = new ProblemView.Sample(
                        testCase.getInput(),
                        testCase.getExpectedOutput()
                );
                testCases.add(sample);
            }
        }
        return new ProblemEditView(
                problem.getId(),
                problem.getDisplayTitle(),
                problem.getStatement(),
                problem.getTopic(),
                problem.getLevel(),
                problem.getLanguageId(),
                problem.getReferenceSolution(),
                testCases
        );
    }
}
