package com.reviewertwo.reviewertwo_api.repository;

import com.reviewertwo.reviewertwo_api.entity.OtpCodeEntity;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface OtpCodeRepository extends JpaRepository<OtpCodeEntity, UUID> {

    Optional<OtpCodeEntity> findTopByEmailOrderByCreatedAtDesc(String email);

    Optional<OtpCodeEntity> findTopByEmailAndConsumedFalseOrderByCreatedAtDesc(String email);

    long countByEmailAndCreatedAtAfter(String email, Instant after);

    @Modifying
    @Transactional
    @Query("update OtpCodeEntity o set o.consumed = true where o.email = :email and o.consumed = false")
    int invalidateActive(@Param("email") String email);

    @Modifying
    @Transactional
    @Query("delete from OtpCodeEntity o where o.createdAt < :before")
    int deleteCreatedBefore(@Param("before") Instant before);
}