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

    List<ReviewEntity> findByStatusAndStartedAtBefore(ReviewStatus status, Instant cutoff);

    @Query("select r from ReviewEntity r, ReviewJobEntity j "
            + "where r.jobId = j.id and r.status = :status and j.createdAt < :cutoff")
    List<ReviewEntity> findPendingForJobsCreatedBefore(@Param("status") ReviewStatus status,
                                                       @Param("cutoff") Instant cutoff);

    /** Guarded: only expires a review that is still in the expected state. */
    @Modifying
    @Transactional
    @Query("update ReviewEntity r set r.status = :to, r.error = :error, r.finishedAt = :now "
            + "where r.id = :id and r.status = :from")
    int expire(@Param("id") UUID id, @Param("from") ReviewStatus from, @Param("to") ReviewStatus to,
               @Param("error") String error, @Param("now") Instant now);

    @Modifying
    @Query("delete from ReviewEntity r where r.jobId = :jobId")
    void deleteByJobId(@Param("jobId") UUID jobId);
}