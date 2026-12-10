package com.testModule.TestModule.Repository;

import com.testModule.TestModule.Model.QuizWrongTerm;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface QuizWrongTermRepository extends JpaRepository<QuizWrongTerm, Long> {

    @Modifying
    @Query("delete from QuizWrongTerm t where t.roundResult.id in (select r.id from QuizRoundResult r join r.session s where s.user.id = :userId)")
    int deleteByUserId(@Param("userId") Long userId);
}
