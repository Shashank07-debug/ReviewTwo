package com.reviewertwo.reviewertwo_api.repository;

import com.reviewertwo.reviewertwo_api.entity.PaperVersionEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaperVersionRepository extends JpaRepository<PaperVersionEntity, UUID> {
    Optional<PaperVersionEntity> findTopByPaperIdOrderByVersionNoDesc(UUID paperId);
    List<PaperVersionEntity> findByPaperId(UUID paperId);
}