
package com.reviewertwo.reviewertwo_api.config;

import com.reviewertwo.reviewertwo_api.security.OAuth2LoginSuccessHandler;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.Customizer;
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
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            OAuth2LoginSuccessHandler successHandler,
            CorsConfigurationSource corsConfigurationSource,
            @Value("${app.frontend-url}") String frontendUrl
    ) throws Exception {

        http
                // Explicitly connect the CORS configuration to Spring Security.
                .cors(cors ->
                        cors.configurationSource(corsConfigurationSource)
                )

                .csrf(csrf -> csrf.disable())

                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                        .requestMatchers(
                                "/api/v1/auth/signup",
                                "/api/v1/auth/login",
                                "/api/v1/auth/otp/**",
                                "/oauth2/**",
                                "/login/oauth2/**",
                                "/actuator/health/**",
                                "/api/v1/evaluation",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/v3/api-docs/**"
                        ).permitAll()

                        .anyRequest().authenticated()
                )

                // Google OAuth2 login.
                .oauth2Login(oauth -> oauth
                        .successHandler(successHandler)
                        .failureHandler(oauthFailureHandler(frontendUrl))
                )

                // JWT Bearer token authentication.
                .oauth2ResourceServer(rs ->
                        rs.jwt(Customizer.withDefaults())
                )

                // Return HTTP 401 for unauthenticated API requests.
                .exceptionHandling(ex ->
                        ex.defaultAuthenticationEntryPointFor(
                                new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED),
                                request -> request.getRequestURI().startsWith("/api/")
                        )
                );

        return http.build();
    }

    /**
     * Redirect failed or cancelled Google OAuth logins
     * back to the frontend with an error code.
     */
    private AuthenticationFailureHandler oauthFailureHandler(
            String frontendUrl
    ) {

        return (request, response, exception) -> {

            String code =
                    (exception instanceof OAuth2AuthenticationException oae)
                            ? oae.getError().getErrorCode()
                            : "authentication_failed";

            String target = UriComponentsBuilder
                    .fromUriString(stripTrailingSlash(frontendUrl))
                    .path("/login")
                    .queryParam("error", code)
                    .build()
                    .encode()
                    .toUriString();

            response.sendRedirect(target);
        };
    }

    /**
     * Allowed origins:
     * 1. app.frontend-url
     * 2. app.cors.extra-origins (comma-separated)
     *
     * Uses Bearer JWT authentication, so cross-origin
     * credentials are disabled.
     */
    @Bean
    CorsConfigurationSource corsConfigurationSource(
            @Value("${app.frontend-url}") String frontendUrl,
            @Value("${app.cors.extra-origins:}") String extraOrigins
    ) {

        Set<String> origins = new LinkedHashSet<>();

        origins.add(stripTrailingSlash(frontendUrl));

        Arrays.stream(extraOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .map(SecurityConfig::stripTrailingSlash)
                .forEach(origins::add);

        CorsConfiguration config = new CorsConfiguration();

        config.setAllowedOrigins(List.copyOf(origins));

        config.setAllowedMethods(List.of(
                "GET",
                "POST",
                "PUT",
                "PATCH",
                "DELETE",
                "OPTIONS"
        ));

        config.setAllowedHeaders(List.of(
                HttpHeaders.AUTHORIZATION,
                HttpHeaders.CONTENT_TYPE,
                HttpHeaders.ACCEPT,
                "Last-Event-ID"
        ));

        config.setAllowCredentials(false);

        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source =
                new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration("/api/**", config);

        return source;
    }

    private static String stripTrailingSlash(String url) {
        return url.endsWith("/")
                ? url.substring(0, url.length() - 1)
                : url;
    }
}
