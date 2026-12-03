package com.reviewertwo.reviewertwo_api.repository;

import com.reviewertwo.reviewertwo_api.entity.PaperEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaperRepository extends JpaRepository<PaperEntity, UUID> {
    List<PaperEntity> findByUserIdOrderByCreatedAtDesc(UUID userId);
    Optional<PaperEntity> findByIdAndUserId(UUID id, UUID userId);
}