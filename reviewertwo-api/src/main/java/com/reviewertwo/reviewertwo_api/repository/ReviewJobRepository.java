package com.reviewertwo.reviewertwo_api.repository;

import com.reviewertwo.reviewertwo_api.entity.ReviewJobEntity;
import com.reviewertwo.reviewertwo_api.enums.JobStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.reviewertwo.reviewertwo_api.enums.RelatedStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface ReviewJobRepository extends JpaRepository<ReviewJobEntity, UUID> {

    Optional<ReviewJobEntity> findByIdAndUserId(UUID id, UUID userId);

    long countByUserIdAndCreatedAtAfter(UUID userId, Instant after);

    /** Intermediate state change (REVIEWING -> META); does not set finishedAt. */
    @Modifying
    @Transactional
    @Query("update ReviewJobEntity j set j.status = :to where j.id = :id and j.status = :from")
    int advance(@Param("id") UUID id, @Param("from") JobStatus from, @Param("to") JobStatus to);

    /** Final state change (META -> COMPLETED); sets finishedAt. */
    @Modifying
    @Transactional
    @Query("update ReviewJobEntity j set j.status = :to, j.finishedAt = :now where j.id = :id and j.status = :from")
    int transition(@Param("id") UUID id, @Param("from") JobStatus from,
                   @Param("to") JobStatus to, @Param("now") Instant now);

    List<ReviewJobEntity> findByVersionId(UUID versionId);

    @Modifying
    @Transactional
    @Query("update ReviewJobEntity j set j.relatedStatus = :to where j.id = :id")
    int setRelatedStatus(@Param("id") UUID id, @Param("to") RelatedStatus to);

    @Query("select j.relatedStatus from ReviewJobEntity j where j.id = :id")
    RelatedStatus relatedStatusOf(@Param("id") UUID id);
}