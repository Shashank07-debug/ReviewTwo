package com.reviewertwo.reviewertwo_api.service;

import com.reviewertwo.reviewertwo_api.dto.request.LoginRequest;
import com.reviewertwo.reviewertwo_api.dto.request.SignupRequest;
import com.reviewertwo.reviewertwo_api.dto.response.AuthResponse;
import com.reviewertwo.reviewertwo_api.dto.response.UserProfileResponse;
import com.reviewertwo.reviewertwo_api.entity.UserEntity;
import com.reviewertwo.reviewertwo_api.enums.AuthProvider;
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

    public AuthService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse signup(SignupRequest request) {
        String email = normalize(request.email());
        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
        }
        UserEntity user = userRepository.save(
                UserEntity.local(request.name().trim(), email, passwordEncoder.encode(request.password())));
        return toResponse(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        UserEntity user = userRepository.findByEmail(normalize(request.email()))
                .orElseThrow(AuthService::invalidCredentials);
        if (user.getPasswordHash() == null
                || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw invalidCredentials();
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

    private static ResponseStatusException invalidCredentials() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
    }
}
