package com.reviewertwo.reviewertwo_api.exception;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ProblemDetail> api(ApiException e) {
        return build(e.getStatus(), e.getCode(), e.getMessage());
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ProblemDetail> responseStatus(ResponseStatusException e) {
        HttpStatus status = HttpStatus.valueOf(e.getStatusCode().value());
        String detail = e.getReason() != null ? e.getReason() : status.getReasonPhrase();
        return build(status, defaultCode(status), detail);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ProblemDetail> tooLarge(MaxUploadSizeExceededException e) {
        return build(HttpStatus.CONTENT_TOO_LARGE, "FILE_TOO_LARGE", "File exceeds 20 MB");
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ProblemDetail> validation(MethodArgumentNotValidException e) {
        FieldError fe = e.getBindingResult().getFieldError();
        String detail = fe == null ? "Invalid request" : fe.getField() + ": " + fe.getDefaultMessage();
        return build(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", detail);
    }

    private ResponseEntity<ProblemDetail> build(HttpStatus status, String code, String detail) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(status, detail);
        pd.setProperty("code", code);
        return ResponseEntity.status(status).body(pd);
    }

    private String defaultCode(HttpStatus s) {
        return switch (s.value()) {
            case 400 -> "VALIDATION_FAILED";
            case 401 -> "UNAUTHENTICATED";
            case 404 -> "NOT_FOUND";
            case 409 -> "INVALID_STATE";
            case 413 -> "FILE_TOO_LARGE";
            case 415 -> "NOT_A_PDF";
            case 422 -> "UNPROCESSABLE";
            case 429 -> "RATE_LIMITED";
            default -> "ERROR";
        };
    }
}