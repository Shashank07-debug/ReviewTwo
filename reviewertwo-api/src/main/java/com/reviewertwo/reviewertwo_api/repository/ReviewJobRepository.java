package com.reviewertwo.reviewertwo_api.repository;

import com.reviewertwo.reviewertwo_api.entity.ReviewJobEntity;
import com.reviewertwo.reviewertwo_api.enums.JobStatus;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface ReviewJobRepository extends JpaRepository<ReviewJobEntity, UUID> {

    Optional<ReviewJobEntity> findByIdAndUserId(UUID id, UUID userId);

    long countByUserIdAndCreatedAtAfter(UUID userId, Instant after);

    @Modifying
    @Transactional
    @Query("update ReviewJobEntity j set j.status = :to, j.finishedAt = :now where j.id = :id and j.status = :from")
    int transition(@Param("id") UUID id, @Param("from") JobStatus from,
                   @Param("to") JobStatus to, @Param("now") Instant now);
}