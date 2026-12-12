package com.testModule.TestModule.Service.IF;

import com.testModule.TestModule.Model.Problem;
import com.testModule.TestModule.Model.VerifyResult;
import com.testModule.TestModule.dto.ProblemWriteRequest;

import java.util.List;

public interface IProblemService {
    public List<Problem> getDraftProblem();
    public List<Problem> getPublishedProblems();
    public List<Problem> getAllProblems();
    public Problem getProblemById(Long id);
    public Problem createManualProblem(ProblemWriteRequest request);
    public Problem updateProblem(Long id, ProblemWriteRequest request);
    public VerifyResult verifyProblem(Long id);
    public Problem publishProblem(Long id);
    public Problem unpublishProblem(Long id);
    public void deleteProblem(Long id);


}
