package com.reviewertwo.reviewertwo_api.security;

import com.reviewertwo.reviewertwo_api.dto.response.AuthResponse;
import com.reviewertwo.reviewertwo_api.enums.AuthProvider;
import com.reviewertwo.reviewertwo_api.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

@Component
public class OAuth2LoginSuccessHandler implements AuthenticationSuccessHandler {

    private final AuthService authService;
    private final String frontendUrl;

    public OAuth2LoginSuccessHandler(AuthService authService,
                                     @Value("${app.frontend-url}") String frontendUrl) {
        this.authService = authService;
        this.frontendUrl = frontendUrl;
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request,
                                        HttpServletResponse response,
                                        Authentication authentication) throws IOException {
        OAuth2AuthenticationToken token = (OAuth2AuthenticationToken) authentication;
        OAuth2User principal = token.getPrincipal();

        Boolean emailVerified = principal.getAttribute("email_verified");
        String email = principal.getAttribute("email");
        String name = principal.getAttribute("name");
        if (email == null || !Boolean.TRUE.equals(emailVerified)) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN, "Verified email required");
            return;
        }

        AuthProvider provider = AuthProvider.valueOf(
                token.getAuthorizedClientRegistrationId().toUpperCase(Locale.ROOT));
        AuthResponse auth = authService.loginWithOAuth(provider, principal.getName(), email, name);

        response.sendRedirect(frontendUrl + "/oauth2/callback#token="
                + URLEncoder.encode(auth.token(), StandardCharsets.UTF_8));
    }
}
