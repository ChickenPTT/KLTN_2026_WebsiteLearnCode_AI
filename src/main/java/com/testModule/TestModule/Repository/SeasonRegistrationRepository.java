package com.testModule.TestModule.Repository;

import com.testModule.TestModule.Model.SeasonRegistration;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface SeasonRegistrationRepository extends JpaRepository<SeasonRegistration, Long> {

    boolean existsByUserIdAndSeasonId(Long userId, Long seasonId);

    Optional<SeasonRegistration> findByUserIdAndSeasonId(Long userId, Long seasonId);

    long countBySeasonId(Long seasonId);

    @Modifying
    @Query("delete from SeasonRegistration r where r.user.id = :userId")
    int deleteByUserId(@Param("userId") Long userId);
}
