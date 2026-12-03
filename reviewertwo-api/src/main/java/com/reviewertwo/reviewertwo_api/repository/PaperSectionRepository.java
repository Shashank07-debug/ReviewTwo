package com.reviewertwo.reviewertwo_api.repository;

import com.reviewertwo.reviewertwo_api.entity.PaperSectionEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PaperSectionRepository extends JpaRepository<PaperSectionEntity, UUID> {
    List<PaperSectionEntity> findByVersionIdOrderByOrd(UUID versionId);
    Optional<PaperSectionEntity> findFirstByVersionIdAndRef(UUID versionId, String ref);

    @Modifying
    @Query("delete from PaperSectionEntity s where s.versionId = :versionId")
    void deleteByVersionId(@Param("versionId") UUID versionId);
}