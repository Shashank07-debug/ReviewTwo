package com.reviewertwo.reviewertwo_api.repository;

import com.reviewertwo.reviewertwo_api.entity.ClaimEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface ClaimRepository extends JpaRepository<ClaimEntity, UUID> {

    List<ClaimEntity> findByJobIdOrderByOrd(UUID jobId);

    @Modifying
    @Transactional
    @Query("delete from ClaimEntity c where c.jobId = :jobId")
    void deleteByJobId(@Param("jobId") UUID jobId);
}