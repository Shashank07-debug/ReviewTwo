package com.reviewertwo.reviewertwo_api.repository;

import com.reviewertwo.reviewertwo_api.entity.PaperPageEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PaperPageRepository extends JpaRepository<PaperPageEntity, UUID> {
    List<PaperPageEntity> findByVersionIdOrderByPageNo(UUID versionId);

    @Modifying
    @Query("delete from PaperPageEntity p where p.versionId = :versionId")
    void deleteByVersionId(@Param("versionId") UUID versionId);
}