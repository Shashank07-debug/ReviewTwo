package com.reviewertwo.reviewertwo_api.controller;

import com.reviewertwo.reviewertwo_api.dto.request.PasteTextRequest;
import com.reviewertwo.reviewertwo_api.dto.response.PaperSummaryResponse;
import com.reviewertwo.reviewertwo_api.dto.response.PaperUploadResponse;
import com.reviewertwo.reviewertwo_api.dto.response.PassageResponse;
import com.reviewertwo.reviewertwo_api.dto.response.SectionResponse;
import com.reviewertwo.reviewertwo_api.enums.VersionStatus;
import com.reviewertwo.reviewertwo_api.service.PaperService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1")
public class PaperController {

    private final PaperService paperService;

    public PaperController(PaperService paperService) {
        this.paperService = paperService;
    }

    @PostMapping(value = "/papers", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<PaperUploadResponse> upload(@AuthenticationPrincipal Jwt jwt,
                                                      @RequestParam("title") String title,
                                                      @RequestParam("file") MultipartFile file) {
        return respond(paperService.uploadPdf(userId(jwt), title, file));
    }

    @PostMapping("/papers/{paperId}/text")
    public ResponseEntity<PaperUploadResponse> pasteText(@AuthenticationPrincipal Jwt jwt,
                                                         @PathVariable UUID paperId,
                                                         @Valid @RequestBody PasteTextRequest request) {
        return respond(paperService.addText(userId(jwt), paperId, request.text()));
    }

    @GetMapping("/papers")
    public List<PaperSummaryResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return paperService.list(userId(jwt));
    }

    @GetMapping("/versions/{versionId}/sections")
    public List<SectionResponse> sections(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID versionId) {
        return paperService.sections(userId(jwt), versionId);
    }

    @GetMapping("/passage")
    public PassageResponse passage(@AuthenticationPrincipal Jwt jwt,
                                   @RequestParam UUID versionId, @RequestParam String ref) {
        return paperService.passage(userId(jwt), versionId, ref);
    }

    @DeleteMapping("/papers/{paperId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID paperId) {
        paperService.delete(userId(jwt), paperId);
    }

    private ResponseEntity<PaperUploadResponse> respond(PaperUploadResponse r) {
        // NO_TEXT keeps the paper so the client can use the paste-text fallback
        HttpStatus status = VersionStatus.FAILED.name().equals(r.status())
                ? HttpStatus.UNPROCESSABLE_CONTENT : HttpStatus.CREATED;
        return ResponseEntity.status(status).body(r);
    }

    private UUID userId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject()); // JwtService puts the user UUID in "sub"
    }
}