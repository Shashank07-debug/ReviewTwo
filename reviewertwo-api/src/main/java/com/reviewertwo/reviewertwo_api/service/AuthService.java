package com.reviewertwo.reviewertwo_api.service;

import com.reviewertwo.reviewertwo_api.dto.request.LoginRequest;
import com.reviewertwo.reviewertwo_api.dto.request.SignupRequest;
import com.reviewertwo.reviewertwo_api.dto.response.AuthResponse;
import com.reviewertwo.reviewertwo_api.dto.response.OtpSentResponse;
import com.reviewertwo.reviewertwo_api.dto.response.UserProfileResponse;
import com.reviewertwo.reviewertwo_api.entity.UserEntity;
import com.reviewertwo.reviewertwo_api.enums.AuthProvider;
import com.reviewertwo.reviewertwo_api.exception.ApiException;
import com.reviewertwo.reviewertwo_api.repository.UserRepository;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final OtpService otpService;

    public AuthService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService,
                       OtpService otpService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.otpService = otpService;
    }

    /** Creates an unverified account and emails a code. No token until the code is verified. */
    @Transactional
    public OtpSentResponse signup(SignupRequest request) {
        String email = normalize(request.email());
        String name = request.name().trim();
        String hash = passwordEncoder.encode(request.password());

        UserEntity existing = userRepository.findByEmail(email).orElse(null);
        if (existing != null) {
            if (existing.isEmailVerified() || existing.getProvider() != AuthProvider.LOCAL) {
                throw new ApiException(HttpStatus.CONFLICT, "EMAIL_TAKEN",
                        "An account with this email already exists. Sign in instead.");
            }
            existing.resetUnverifiedLocal(name, hash); // abandoned signup, let them retry
        } else {
            userRepository.save(UserEntity.local(name, email, hash));
        }
        return otpService.request(email); // if the email fails, the whole signup rolls back
    }

    public AuthResponse login(LoginRequest request) {
        UserEntity user = userRepository.findByEmail(normalize(request.email()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND",
                        "No account found with this email."));
        if (user.getPasswordHash() == null) {
            throw new ApiException(HttpStatus.CONFLICT, "USE_GOOGLE_LOGIN",
                    "This account uses Google sign-in. Use Continue with Google.");
        }
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "WRONG_PASSWORD", "Incorrect password.");
        }
        if (!user.isEmailVerified()) {
            try {
                otpService.request(user.getEmail());
            } catch (ApiException e) {
                if (!e.getCode().startsWith("OTP_")) throw e; // cooldown/limit: a code was already sent
            }
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED",
                    "Please verify your email. We sent you a code.");
        }
        return toResponse(user);
    }

    @Transactional
    public AuthResponse loginWithOAuth(AuthProvider provider, String providerId, String email, String name) {
        String normalized = normalize(email);
        String displayName = (name == null || name.isBlank()) ? normalized : name.trim();
        UserEntity user = userRepository.findByEmail(normalized)
                .orElseGet(() -> userRepository.save(
                        UserEntity.oauth(displayName, normalized, provider, providerId)));
        if (!user.isEmailVerified()) {
            // Google proved ownership of this email, so drop any password set by an unverified signup
            user.claimByVerifiedProvider(provider, providerId);
        }
        return toResponse(user);
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(UUID userId) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        return toProfile(user);
    }

    private AuthResponse toResponse(UserEntity user) {
        JwtService.IssuedToken token = jwtService.issue(user);
        return new AuthResponse(token.value(), token.expiresAt(), toProfile(user));
    }

    private UserProfileResponse toProfile(UserEntity user) {
        return new UserProfileResponse(user.getId(), user.getName(), user.getEmail(), user.getProvider());
    }

    private static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}