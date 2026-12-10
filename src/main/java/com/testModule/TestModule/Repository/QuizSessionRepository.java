package com.testModule.TestModule.Repository;

import com.testModule.TestModule.Model.QuizSession;
import com.testModule.TestModule.Model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface QuizSessionRepository extends JpaRepository<QuizSession, Long> {

    List<QuizSession> findByUserOrderByCreatedAtDesc(User user);

    @Modifying
    @Query("delete from QuizSession s where s.user.id = :userId")
    int deleteByUserId(@Param("userId") Long userId);
}
