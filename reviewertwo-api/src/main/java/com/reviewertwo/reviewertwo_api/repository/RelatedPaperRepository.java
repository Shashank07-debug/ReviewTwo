package com.reviewertwo.reviewertwo_api.repository;

import com.reviewertwo.reviewertwo_api.entity.RelatedPaperEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface RelatedPaperRepository extends JpaRepository<RelatedPaperEntity, UUID> {

    List<RelatedPaperEntity> findByJobIdOrderBySeq(UUID jobId);

    long countByJobId(UUID jobId);

    @Modifying
    @Transactional
    @Query("delete from RelatedPaperEntity r where r.jobId = :jobId")
    void deleteByJobId(@Param("jobId") UUID jobId);
}