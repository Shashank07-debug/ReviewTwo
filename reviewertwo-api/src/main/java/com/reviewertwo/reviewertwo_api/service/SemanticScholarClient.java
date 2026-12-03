package com.reviewertwo.reviewertwo_api.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.json.JsonMapper;

@Component
public class SemanticScholarClient {

    private static final Logger log = LoggerFactory.getLogger(SemanticScholarClient.class);
    private static final String FIELDS = "paperId,title,year,venue,url,citationCount,abstract";
    private static final int MAX_ATTEMPTS = 3;
    private static final int FAILURE_THRESHOLD = 3;
    private static final long OPEN_MILLIS = 60_000;

    public static class UnavailableException extends RuntimeException {
        public UnavailableException(String message, Throwable cause) { super(message, cause); }
    }

    public record Candidate(String paperId, String title, Integer year, String venue, String url,
                            Integer citationCount, String abstractText) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record RawPaper(String paperId, String title, Integer year, String venue, String url,
                           Integer citationCount, @JsonProperty("abstract") String abstractText) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record SearchResult(List<RawPaper> data) {}

    private final RestClient rest;
    private final JsonMapper mapper;
    private int consecutiveFailures = 0;
    private long openUntil = 0;

    public SemanticScholarClient(JsonMapper mapper,
                                 @Value("${app.semantic-scholar.base-url:https://api.semanticscholar.org/graph/v1}") String baseUrl,
                                 @Value("${app.semantic-scholar.api-key:}") String apiKey) {
        this.mapper = mapper;
        HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(10));
        RestClient.Builder builder = RestClient.builder().baseUrl(baseUrl).requestFactory(factory);
        if (apiKey != null && !apiKey.isBlank()) builder.defaultHeader("x-api-key", apiKey.strip());
        this.rest = builder.build();
    }

    public List<Candidate> search(String query) {
        if (isOpen()) throw new UnavailableException("Semantic Scholar circuit is open", null);
        RuntimeException last = null;
        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            try {
                String body = rest.get()
                        .uri(u -> u.path("/paper/search")
                                .queryParam("query", "{q}")
                                .queryParam("limit", 8)
                                .queryParam("fields", FIELDS)
                                .build(query))
                        .retrieve()
                        .body(String.class);
                List<Candidate> out = parse(body);
                onSuccess();
                return out;
            } catch (RestClientResponseException e) {
                last = e;
                int status = e.getStatusCode().value();
                if (status != 429 && status < 500) break;
            } catch (RuntimeException e) {
                last = e;
            }
            backoff(attempt * 1500L);
        }
        onFailure();
        log.warn("Semantic Scholar search failed for '{}': {}", query, last == null ? "" : last.getMessage());
        throw new UnavailableException("Semantic Scholar unavailable", last);
    }

    private List<Candidate> parse(String body) {
        List<Candidate> out = new ArrayList<>();
        if (body == null || body.isBlank()) return out;
        SearchResult result = mapper.readValue(body, SearchResult.class);
        if (result.data() == null) return out;
        for (RawPaper p : result.data()) {
            if (p == null) continue;
            out.add(new Candidate(p.paperId(), p.title(), p.year(), p.venue(), p.url(),
                    p.citationCount(), p.abstractText()));
        }
        return out;
    }

    private synchronized boolean isOpen() { return System.currentTimeMillis() < openUntil; }

    private synchronized void onSuccess() { consecutiveFailures = 0; }

    private synchronized void onFailure() {
        if (++consecutiveFailures >= FAILURE_THRESHOLD) {
            openUntil = System.currentTimeMillis() + OPEN_MILLIS;
            consecutiveFailures = 0;
            log.warn("Semantic Scholar circuit opened for {} s", OPEN_MILLIS / 1000);
        }
    }

    private void backoff(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

}