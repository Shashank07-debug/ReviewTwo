package com.reviewertwo.reviewertwo_api.repository;

import com.reviewertwo.reviewertwo_api.entity.MetaReviewEntity;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MetaReviewRepository extends JpaRepository<MetaReviewEntity, UUID> {}