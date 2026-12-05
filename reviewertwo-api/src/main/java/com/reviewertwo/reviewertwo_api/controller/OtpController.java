package com.reviewertwo.reviewertwo_api.controller;

import com.reviewertwo.reviewertwo_api.dto.request.OtpRequest;
import com.reviewertwo.reviewertwo_api.dto.request.OtpVerifyRequest;
import com.reviewertwo.reviewertwo_api.dto.response.AuthResponse;
import com.reviewertwo.reviewertwo_api.dto.response.OtpSentResponse;
import com.reviewertwo.reviewertwo_api.service.OtpService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth/otp")
public class OtpController {

    private final OtpService otpService;

    public OtpController(OtpService otpService) {
        this.otpService = otpService;
    }

    @PostMapping("/request")
    public ResponseEntity<OtpSentResponse> request(@Valid @RequestBody OtpRequest body) {
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(otpService.request(body.email()));
    }

    @PostMapping("/verify")
    public AuthResponse verify(@Valid @RequestBody OtpVerifyRequest body) {
        return otpService.verify(body.email(), body.code());
    }
}