package com.reviewertwo.reviewertwo_api.repository;

import com.reviewertwo.reviewertwo_api.entity.ReviewEntity;
import com.reviewertwo.reviewertwo_api.enums.ReviewStatus;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface ReviewRepository extends JpaRepository<ReviewEntity, UUID> {

    List<ReviewEntity> findByJobIdOrderByReviewerType(UUID jobId);

    boolean existsByJobIdAndStatusIn(UUID jobId, Collection<ReviewStatus> statuses);

    /** Guarded update: only one consumer can move PENDING to RUNNING. */
    @Modifying
    @Transactional
    @Query("update ReviewEntity r set r.status = :to, r.startedAt = :now where r.id = :id and r.status = :from")
    int claim(@Param("id") UUID id, @Param("from") ReviewStatus from,
              @Param("to") ReviewStatus to, @Param("now") Instant now);
}