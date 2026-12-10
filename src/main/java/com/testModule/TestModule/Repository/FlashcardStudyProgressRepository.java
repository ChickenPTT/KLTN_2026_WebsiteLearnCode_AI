package com.testModule.TestModule.Repository;

import com.testModule.TestModule.Model.FlashcardStudyProgress;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface FlashcardStudyProgressRepository extends JpaRepository<FlashcardStudyProgress, Long> {

    Optional<FlashcardStudyProgress> findByUserIdAndDeckId(Long userId, Long deckId);

    List<FlashcardStudyProgress> findByUserIdOrderByCompletedAtDesc(Long userId);

    @Modifying
    @Query("delete from FlashcardStudyProgress p where p.userId = :userId")
    int deleteByUserId(@Param("userId") Long userId);
}
