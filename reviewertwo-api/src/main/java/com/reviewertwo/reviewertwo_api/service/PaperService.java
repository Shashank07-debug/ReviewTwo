package com.reviewertwo.reviewertwo_api.service;

import com.reviewertwo.reviewertwo_api.dto.response.PaperSummaryResponse;
import com.reviewertwo.reviewertwo_api.dto.response.PaperUploadResponse;
import com.reviewertwo.reviewertwo_api.dto.response.PassageResponse;
import com.reviewertwo.reviewertwo_api.dto.response.SectionResponse;
import com.reviewertwo.reviewertwo_api.entity.*;
import com.reviewertwo.reviewertwo_api.enums.VersionStatus;
import com.reviewertwo.reviewertwo_api.repository.*;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PaperService {

    private static final long MAX_BYTES = 20L * 1024 * 1024;
    private static final int MIN_TEXT_CHARS = 500;
    private static final byte[] PDF_MAGIC = "%PDF-".getBytes(StandardCharsets.US_ASCII);

    private final PaperRepository papers;
    private final PaperVersionRepository versions;
    private final PaperPageRepository pageRepo;
    private final PaperSectionRepository sectionRepo;
    private final FileStore fileStore;
    private final PdfTextExtractor extractor;
    private final SectionDetector detector;
    private final ReviewJobRepository jobRepo;
    private final ReviewRepository reviewRepo;
    private final MetaReviewRepository metaRepo;
    private final ClaimRepository claimRepo;
    private final RelatedPaperRepository relatedRepo;



    public PaperService(PaperRepository papers, PaperVersionRepository versions,
                        PaperPageRepository pageRepo, PaperSectionRepository sectionRepo,
                        FileStore fileStore, PdfTextExtractor extractor, SectionDetector detector, ReviewJobRepository jobRepo, ReviewRepository reviewRepo, MetaReviewRepository metaRepo, ClaimRepository claimRepo, RelatedPaperRepository relatedRepo) {
        this.papers = papers;
        this.versions = versions;
        this.pageRepo = pageRepo;
        this.sectionRepo = sectionRepo;
        this.fileStore = fileStore;
        this.extractor = extractor;
        this.detector = detector;
        this.jobRepo = jobRepo;
        this.reviewRepo = reviewRepo;
        this.metaRepo = metaRepo;
        this.claimRepo = claimRepo;
        this.relatedRepo = relatedRepo;
    }

    @Transactional
    public PaperUploadResponse uploadPdf(UUID userId, String title, MultipartFile file) {
        String cleanTitle = cleanTitle(title);
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File is required");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "File exceeds 20 MB");
        }
        byte[] bytes = readBytes(file);
        if (!hasPdfMagic(bytes)) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "File is not a PDF");
        }
        List<String> pages = extractor.extractPages(bytes); // 422 if unreadable, too long

        PaperEntity paper = papers.save(PaperEntity.create(userId, cleanTitle));
        String key = userId + "/" + paper.getId() + "/v1.pdf";
        PaperVersionEntity version = versions.save(
                PaperVersionEntity.create(paper.getId(), 1, sha256(bytes), key, "PDF"));
        fileStore.save(key, bytes);
        return ingest(paper, version, pages);
    }

    @Transactional
    public PaperUploadResponse addText(UUID userId, UUID paperId, String text) {
        PaperEntity paper = ownedPaper(userId, paperId);
        int next = versions.findTopByPaperIdOrderByVersionNoDesc(paperId)
                .map(v -> v.getVersionNo() + 1).orElse(1);
        PaperVersionEntity version = versions.save(PaperVersionEntity.create(
                paperId, next, sha256(text.getBytes(StandardCharsets.UTF_8)), null, "TEXT"));
        return ingest(paper, version, List.of(text));
    }

    private PaperUploadResponse ingest(PaperEntity paper, PaperVersionEntity version, List<String> pages) {
        int chars = pages.stream().mapToInt(String::length).sum();
        if (chars < MIN_TEXT_CHARS) {
            version.markFailed("NO_TEXT",
                    "No extractable text. Paste the text with POST /api/v1/papers/" + paper.getId() + "/text");
            versions.save(version);
            return response(paper, version, 0);
        }

        // idempotent: replace any previous parse of this version
        pageRepo.deleteByVersionId(version.getId());
        sectionRepo.deleteByVersionId(version.getId());

        List<PaperPageEntity> pageRows = new ArrayList<>();
        for (int i = 0; i < pages.size(); i++) {
            pageRows.add(PaperPageEntity.of(version.getId(), i + 1, pages.get(i)));
        }
        pageRepo.saveAll(pageRows);

        List<SectionDetector.DetectedSection> detected = detector.detect(pages);
        List<PaperSectionEntity> sectionRows = new ArrayList<>();
        for (int i = 0; i < detected.size(); i++) {
            SectionDetector.DetectedSection d = detected.get(i);
            sectionRows.add(PaperSectionEntity.of(
                    version.getId(), i + 1, d.ref(), d.heading(), d.pageStart(), d.text()));
        }
        sectionRepo.saveAll(sectionRows);

        version.markReady(pages.size());
        versions.save(version);
        return response(paper, version, sectionRows.size());
    }

    @Transactional(readOnly = true)
    public List<PaperSummaryResponse> list(UUID userId) {
        List<PaperSummaryResponse> out = new ArrayList<>();
        for (PaperEntity p : papers.findByUserIdOrderByCreatedAtDesc(userId)) {
            PaperVersionEntity v = versions.findTopByPaperIdOrderByVersionNoDesc(p.getId()).orElse(null);
            out.add(new PaperSummaryResponse(
                    p.getId(), p.getTitle(),
                    v == null ? null : v.getVersionNo(),
                    v == null ? null : v.getId(),
                    v == null ? null : v.getStatus().name(),
                    p.getCreatedAt()));
        }
        return out;
    }

    @Transactional(readOnly = true)
    public List<SectionResponse> sections(UUID userId, UUID versionId) {
        requireVersion(userId, versionId);
        return sectionRepo.findByVersionIdOrderByOrd(versionId).stream()
                .map(s -> new SectionResponse(s.getOrd(), s.getRef(), s.getHeading(),
                        s.getPageStart(), s.getText().length()))
                .toList();
    }

    @Transactional(readOnly = true)
    public PassageResponse passage(UUID userId, UUID versionId, String ref) {
        requireVersion(userId, versionId);
        PaperSectionEntity s = sectionRepo.findFirstByVersionIdAndRef(versionId, ref)
                .or(() -> sectionRepo.findFirstByVersionIdAndRef(versionId, ref + "#1")) // split sections
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Section not found"));
        return new PassageResponse(s.getRef(), s.getHeading(), s.getPageStart(), s.getText());
    }

    @Transactional
    public void delete(UUID userId, UUID paperId) {
        PaperEntity paper = ownedPaper(userId, paperId);
        for (PaperVersionEntity v : versions.findByPaperId(paperId)) {
            for (ReviewJobEntity job : jobRepo.findByVersionId(v.getId())) {
                metaRepo.deleteById(job.getId());   // no-op if the job has no meta-review
                reviewRepo.deleteByJobId(job.getId());
                relatedRepo.deleteByJobId(job.getId());
                claimRepo.deleteByJobId(job.getId());
                jobRepo.delete(job);
            }
            pageRepo.deleteByVersionId(v.getId());
            sectionRepo.deleteByVersionId(v.getId());
            if (v.getStorageKey() != null) fileStore.delete(v.getStorageKey());
            versions.delete(v);
        }
        papers.delete(paper);
    }

    // ---- helpers ----

    private PaperEntity ownedPaper(UUID userId, UUID paperId) {
        return papers.findByIdAndUserId(paperId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Paper not found"));
    }

    private PaperVersionEntity requireVersion(UUID userId, UUID versionId) {
        PaperVersionEntity v = versions.findById(versionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Version not found"));
        ownedPaper(userId, v.getPaperId()); // foreign resources look like 404
        return v;
    }

    private PaperUploadResponse response(PaperEntity paper, PaperVersionEntity v, int sections) {
        return new PaperUploadResponse(paper.getId(), v.getId(), v.getStatus().name(), sections,
                v.getErrorCode(), v.getErrorMessage());
    }

    private String cleanTitle(String title) {
        String t = title == null ? "" : title.strip();
        if (t.isEmpty() || t.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Title must be 1 to 200 characters");
        }
        return t;
    }

    private byte[] readBytes(MultipartFile file) {
        try {
            return file.getBytes();
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read the upload");
        }
    }

    private boolean hasPdfMagic(byte[] b) {
        if (b.length < PDF_MAGIC.length) return false;
        for (int i = 0; i < PDF_MAGIC.length; i++) {
            if (b[i] != PDF_MAGIC[i]) return false;
        }
        return true;
    }

    private String sha256(byte[] data) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}