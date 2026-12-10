package com.testModule.TestModule.Repository;

import com.testModule.TestModule.Model.QuizRoundResult;
import com.testModule.TestModule.Model.QuizSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface QuizRoundResultRepository extends JpaRepository<QuizRoundResult, Long> {

    List<QuizRoundResult> findBySessionOrderByRoundNumberAsc(QuizSession session);

    @Modifying
    @Query("delete from QuizRoundResult r where r.session.id in (select s.id from QuizSession s where s.user.id = :userId)")
    int deleteByUserId(@Param("userId") Long userId);
}
