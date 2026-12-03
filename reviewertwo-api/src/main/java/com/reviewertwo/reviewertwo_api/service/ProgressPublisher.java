package com.reviewertwo.reviewertwo_api.service;

import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import tools.jackson.databind.json.JsonMapper;

@Component
public class ProgressPublisher {

    private static final Logger log = LoggerFactory.getLogger(ProgressPublisher.class);
    private static final long EMITTER_TIMEOUT_MS = 30 * 60 * 1000L;
    private static final int MAX_HISTORY = 100;

    private record Stored(long id, String event, String data) {}

    private static final class Channel {
        long seq = 0;
        boolean terminal = false;
        final List<Stored> history = new ArrayList<>();
        final Set<SseEmitter> emitters = ConcurrentHashMap.newKeySet();
    }

    private final Map<UUID, Channel> channels = new ConcurrentHashMap<>();
    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread t = new Thread(r, "sse-heartbeat");
        t.setDaemon(true);
        return t;
    });
    private final JsonMapper mapper;

    public ProgressPublisher(JsonMapper mapper) {
        this.mapper = mapper;
        scheduler.scheduleAtFixedRate(this::heartbeat, 15, 15, TimeUnit.SECONDS);
    }

    // ---- events used by the services ----

    public void reviewerStarted(UUID jobId, String reviewer) {
        Map<String, Object> p = payload(jobId);
        p.put("reviewer", reviewer);
        publish(jobId, "reviewer_started", p);
    }

    public void reviewerDone(UUID jobId, String reviewer, Integer score, String status) {
        Map<String, Object> p = payload(jobId);
        p.put("reviewer", reviewer);
        p.put("score", score);
        p.put("status", status);
        publish(jobId, "reviewer_done", p);
    }

    public void metaDone(UUID jobId, String verdict) {
        Map<String, Object> p = payload(jobId);
        p.put("verdict", verdict);
        publish(jobId, "meta_done", p);
    }

    public void relatedDone(UUID jobId, int count, String status) {
        Map<String, Object> p = payload(jobId);
        p.put("count", count);
        p.put("status", status);
        publish(jobId, "related_done", p);
    }

    // ---- subscribe side ----

    public SseEmitter subscribe(UUID jobId, long lastEventId) {
        Channel ch = channels.computeIfAbsent(jobId, k -> new Channel());
        SseEmitter em = new SseEmitter(EMITTER_TIMEOUT_MS);
        Runnable remove = () -> ch.emitters.remove(em);
        em.onCompletion(remove);
        em.onTimeout(remove);
        em.onError(t -> remove.run());
        synchronized (ch) { // replay and register atomically so no event is missed
            for (Stored s : ch.history) {
                if (s.id() > lastEventId) send(ch, em, s);
            }
            ch.emitters.add(em);
        }
        return em;
    }

    public boolean hasTerminal(UUID jobId) {
        Channel ch = channels.get(jobId);
        if (ch == null) return false;
        synchronized (ch) { return ch.terminal; }
    }

    // ---- internals ----

    private Map<String, Object> payload(UUID jobId) {
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("jobId", jobId.toString());
        return p;
    }

    /** Never throws: progress reporting must not break a review. */
    private void publish(UUID jobId, String event, Map<String, Object> payload) {
        try {
            String data = mapper.writeValueAsString(payload);
            Channel ch = channels.computeIfAbsent(jobId, k -> new Channel());
            boolean terminalEvent = event.equals("meta_done") || event.equals("failed");
            synchronized (ch) {
                Stored s = new Stored(++ch.seq, event, data);
                ch.history.add(s);
                if (ch.history.size() > MAX_HISTORY) ch.history.remove(0);
                if (terminalEvent) ch.terminal = true;
                for (SseEmitter em : ch.emitters) send(ch, em, s);
            }
            if (terminalEvent) scheduler.schedule(() -> close(jobId), 10, TimeUnit.MINUTES);
        } catch (RuntimeException e) {
            log.warn("Could not publish {} for job {}", event, jobId, e);
        }
    }

    private void send(Channel ch, SseEmitter em, Stored s) {
        try {
            em.send(SseEmitter.event().id(String.valueOf(s.id())).name(s.event()).data(s.data()));
        } catch (IOException | IllegalStateException e) {
            ch.emitters.remove(em);
        }
    }

    private void heartbeat() {
        try {
            for (Channel ch : channels.values()) {
                for (SseEmitter em : ch.emitters) {
                    try {
                        em.send(SseEmitter.event().name("heartbeat").data("{}"));
                    } catch (IOException | IllegalStateException e) {
                        ch.emitters.remove(em);
                    }
                }
            }
        } catch (RuntimeException e) {
            log.warn("Heartbeat failed", e);
        }
    }

    private void close(UUID jobId) {
        Channel ch = channels.remove(jobId);
        if (ch == null) return;
        for (SseEmitter em : ch.emitters) {
            try { em.complete(); } catch (RuntimeException ignored) { }
        }
    }

    @PreDestroy
    void shutdown() {
        scheduler.shutdownNow();
    }
}