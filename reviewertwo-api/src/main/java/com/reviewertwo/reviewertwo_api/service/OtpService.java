package com.reviewertwo.reviewertwo_api.service;

import com.reviewertwo.reviewertwo_api.dto.response.AuthResponse;
import com.reviewertwo.reviewertwo_api.dto.response.OtpSentResponse;
import com.reviewertwo.reviewertwo_api.dto.response.UserProfileResponse;
import com.reviewertwo.reviewertwo_api.entity.OtpCodeEntity;
import com.reviewertwo.reviewertwo_api.entity.UserEntity;
import com.reviewertwo.reviewertwo_api.exception.ApiException;
import com.reviewertwo.reviewertwo_api.repository.OtpCodeRepository;
import com.reviewertwo.reviewertwo_api.repository.UserRepository;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OtpService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final OtpCodeRepository repo;
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final OtpMailer mailer;
    private final JwtService jwtService;

    private final int length;
    private final int ttlMinutes;
    private final int cooldownSeconds;
    private final int maxPerHour;
    private final int maxAttempts;

    public OtpService(OtpCodeRepository repo, UserRepository users, PasswordEncoder encoder,
                      OtpMailer mailer, JwtService jwtService,
                      @Value("${app.otp.length:4}") int length,
                      @Value("${app.otp.ttl-minutes:10}") int ttlMinutes,
                      @Value("${app.otp.cooldown-seconds:60}") int cooldownSeconds,
                      @Value("${app.otp.max-per-hour:5}") int maxPerHour,
                      @Value("${app.otp.max-attempts:5}") int maxAttempts) {
        this.repo = repo;
        this.users = users;
        this.encoder = encoder;
        this.mailer = mailer;
        this.jwtService = jwtService;
        this.length = length;
        this.ttlMinutes = ttlMinutes;
        this.cooldownSeconds = cooldownSeconds;
        this.maxPerHour = maxPerHour;
        this.maxAttempts = maxAttempts;
    }

    /** Sends a code to an existing account's email (signup, resend, or email-code login). */
    public OtpSentResponse request(String rawEmail) {
        String email = normalize(rawEmail);
        Instant now = Instant.now();

        users.findByEmail(email).orElseThrow(() -> new ApiException(
                HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "No account found with this email."));

        repo.deleteCreatedBefore(now.minus(Duration.ofDays(1)));

        repo.findTopByEmailOrderByCreatedAtDesc(email).ifPresent(last -> {
            long remaining = cooldownSeconds - Duration.between(last.getCreatedAt(), now).toSeconds();
            if (remaining > 0) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "OTP_COOLDOWN",
                        "Please wait " + remaining + " seconds before requesting a new code.");
            }
        });
        if (repo.countByEmailAndCreatedAtAfter(email, now.minus(Duration.ofHours(1))) >= maxPerHour) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "OTP_LIMIT",
                    "Too many codes requested. Try again in an hour.");
        }

        repo.invalidateActive(email); // only the newest code is ever valid
        String code = String.format("%0" + length + "d", RANDOM.nextInt((int) Math.pow(10, length)));
        repo.save(OtpCodeEntity.create(email, encoder.encode(code), now.plus(Duration.ofMinutes(ttlMinutes))));
        mailer.send(email, code, ttlMinutes);

        return new OtpSentResponse("Verification code sent to " + email, ttlMinutes * 60, cooldownSeconds);
    }

    // noRollbackFor: the failed-attempt counter must be saved even though we throw
    @Transactional(noRollbackFor = ApiException.class)
    public AuthResponse verify(String rawEmail, String code) {
        String email = normalize(rawEmail);
        Instant now = Instant.now();

        OtpCodeEntity otp = repo.findTopByEmailAndConsumedFalseOrderByCreatedAtDesc(email)
                .filter(o -> o.getExpiresAt().isAfter(now))
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "OTP_EXPIRED",
                        "Code expired or not requested. Request a new one."));

        if (otp.getAttempts() >= maxAttempts) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "OTP_ATTEMPTS",
                    "Too many wrong attempts. Request a new code.");
        }
        if (!encoder.matches(code, otp.getCodeHash())) {
            otp.recordFailure();
            repo.save(otp);
            int left = maxAttempts - otp.getAttempts();
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_OTP",
                    left > 0 ? "Incorrect code. " + left + " attempts left."
                            : "Incorrect code. No attempts left, request a new code.");
        }

        otp.markConsumed();
        repo.save(otp);

        UserEntity user = users.findByEmail(email).orElseThrow(() -> new ApiException(
                HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "No account found with this email."));
        user.markEmailVerified();
        users.save(user);

        JwtService.IssuedToken token = jwtService.issue(user);
        return new AuthResponse(token.value(), token.expiresAt(),
                new UserProfileResponse(user.getId(), user.getName(), user.getEmail(), user.getProvider()));
    }

    private static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}