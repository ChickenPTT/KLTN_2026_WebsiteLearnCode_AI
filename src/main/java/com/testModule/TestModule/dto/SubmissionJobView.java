package com.testModule.TestModule.dto;

import com.testModule.TestModule.Service.SubmissionJobService;

import java.util.Map;

public record SubmissionJobView(
        String jobId,
        Long problemId,
        String status,
        int completedTests,
        int totalTests,
        Map<String, Object> result,
        String errorMessage
) {
    public static SubmissionJobView from(SubmissionJobService.SubmissionJob job) {
        return new SubmissionJobView(
                job.getId(),
                job.getProblemId(),
                job.getStatus().name(),
                job.getCompletedTests(),
                job.getTotalTests(),
                job.getResult(),
                job.getErrorMessage());
    }
}
