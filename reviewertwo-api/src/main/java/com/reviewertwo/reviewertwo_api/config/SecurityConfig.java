package com.reviewertwo.reviewertwo_api.config;

import com.reviewertwo.reviewertwo_api.security.OAuth2LoginSuccessHandler;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,
                                            OAuth2LoginSuccessHandler successHandler,
                                            @Value("${app.frontend-url}") String frontendUrl) throws Exception {
        http.cors(Customizer.withDefaults())
                .csrf(csrf -> csrf.disable())
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers(
                                "/api/v1/auth/signup",
                                "/api/v1/auth/login",
                                "/oauth2/**",
                                "/login/oauth2/**",
                                "/actuator/health/**",
                                "/api/v1/evaluation").permitAll()
                        .anyRequest().authenticated())
                .oauth2Login(oauth -> oauth
                        .successHandler(successHandler)
                        .failureHandler(oauthFailureHandler(frontendUrl)))
                .oauth2ResourceServer(rs -> rs.jwt(Customizer.withDefaults()))
                .exceptionHandling(ex -> ex.defaultAuthenticationEntryPointFor(
                        new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED),
                        request -> request.getRequestURI().startsWith("/api/")));
        return http.build();
    }

    /**
     * Sends failed or cancelled Google logins back to the frontend as /login?error=<code>.
     * Only the OAuth error code is forwarded (e.g. access_denied), never messages or tokens.
     */
    private AuthenticationFailureHandler oauthFailureHandler(String frontendUrl) {
        return (request, response, exception) -> {
            String code = (exception instanceof OAuth2AuthenticationException oae)
                    ? oae.getError().getErrorCode()
                    : "authentication_failed";
            String target = UriComponentsBuilder.fromUriString(stripTrailingSlash(frontendUrl))
                    .path("/login")
                    .queryParam("error", code)
                    .build()
                    .encode()
                    .toUriString();
            response.sendRedirect(target);
        };
    }

    /**
     * Allowed origins = app.frontend-url plus an optional comma-separated
     * app.cors.extra-origins (env var APP_CORS_EXTRA_ORIGINS).
     * Bearer-token auth is used, so credentials (cookies) are not allowed cross-origin.
     */
    @Bean
    CorsConfigurationSource corsConfigurationSource(
            @Value("${app.frontend-url}") String frontendUrl,
            @Value("${app.cors.extra-origins:}") String extraOrigins) {

        Set<String> origins = new LinkedHashSet<>();
        origins.add(stripTrailingSlash(frontendUrl));
        Arrays.stream(extraOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(SecurityConfig::stripTrailingSlash)
                .forEach(origins::add);

        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.copyOf(origins));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of(
                HttpHeaders.AUTHORIZATION,
                HttpHeaders.CONTENT_TYPE,
                HttpHeaders.ACCEPT,
                "Last-Event-ID"));
        config.setAllowCredentials(false);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        return source;
    }

    private static String stripTrailingSlash(String url) {
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }
}