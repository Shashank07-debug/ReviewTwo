package com.reviewertwo.reviewertwo_api.service;

import com.reviewertwo.reviewertwo_api.dto.response.WeaknessDto;
import com.reviewertwo.reviewertwo_api.enums.ReviewerType;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
public class WeaknessValidator {

    private static final Logger log = LoggerFactory.getLogger(WeaknessValidator.class);
    private static final Set<String> SEVERITIES = Set.of("high", "medium", "low");

    /** Drops weaknesses without a valid sectionRef or an unverifiable quote; ids are assigned by the server. */
    public List<WeaknessDto> validate(ReviewerType type, List<ReviewSchemas.RawWeakness> raw,
                                      RubricPrompts.PromptInput input) {
        if (raw == null) {
            log.info("{} reviewer: model returned no weaknesses list", type);
            return List.of();
        }
        Map<String, String> canonical = new HashMap<>();
        for (String r : input.allowedRefs()) canonical.put(r.toLowerCase(Locale.ROOT), r);

        List<WeaknessDto> out = new ArrayList<>();
        int dropped = 0;
        for (ReviewSchemas.RawWeakness w : raw) {
            if (w == null || w.point() == null || w.point().isBlank()) { dropped++; continue; }
            String ref = resolve(w.sectionRef(), canonical, input.headingToRef());
            if (ref == null) {
                dropped++;
                log.info("{} reviewer: dropped weakness, cited sectionRef='{}'", type, w.sectionRef());
                continue;
            }
            String severity = w.severity() == null ? "" : w.severity().strip().toLowerCase(Locale.ROOT);
            if (!SEVERITIES.contains(severity)) severity = "medium";
            String quote = w.evidenceQuote() == null ? "" : w.evidenceQuote().strip();
            if (quote.length() > 200) quote = quote.substring(0, 200);

            // verbatim check: a quote in another section moves the weakness there; a quote found nowhere drops it
            String nq = RubricPrompts.norm(quote);
            if (nq.length() >= 12 && !input.normTextByRef().getOrDefault(ref, "").contains(nq)) {
                String elsewhere = null;
                for (Map.Entry<String, String> e : input.normTextByRef().entrySet()) {
                    if (e.getValue().contains(nq)) { elsewhere = e.getKey(); break; }
                }
                if (elsewhere == null) {
                    dropped++;
                    log.info("{} reviewer: dropped weakness, quote not found in paper: '{}'", type, quote);
                    continue;
                }
                log.info("{} reviewer: moved weakness {} -> {} (quote found there)", type, ref, elsewhere);
                ref = elsewhere;
            }

            String id = "w-" + type.name().toLowerCase(Locale.ROOT) + "-" + (out.size() + 1);
            out.add(new WeaknessDto(id, w.point().strip(), severity, ref, quote));
        }
        if (dropped > 0) {
            log.info("{} reviewer: dropped {} weaknesses (invalid sectionRef or unverifiable quote)", type, dropped);
        }
        return out;
    }

    /** Maps what the model cited to a real stored ref, or null if nothing matches. */
    private String resolve(String cited, Map<String, String> canonical, Map<String, String> headingToRef) {
        if (cited == null) return null;
        String s = cited.strip().replaceFirst("(?i)^(section|sec\\.?|ref)\\s*[:=]?\\s*", "")
                .replace("\u00A7", "").strip();
        s = s.replaceAll("^[\"'\\[(]+|[\"'\\])]+$", "").strip();
        if (s.isEmpty()) return null;

        String hit = canonical.get(RubricPrompts.baseRef(s).toLowerCase(Locale.ROOT));
        if (hit != null) return hit;

        String token = s.split("[\\s:,(]+")[0].replaceAll("\\.$", "");   // "3.2: Method" -> "3.2"
        hit = canonical.get(token.toLowerCase(Locale.ROOT));
        if (hit != null) return hit;

        hit = headingToRef.get(s.toLowerCase(Locale.ROOT));               // heading name instead of number
        if (hit != null) return hit;

        int colon = s.indexOf(':');
        if (colon >= 0) {
            hit = headingToRef.get(s.substring(colon + 1).strip().toLowerCase(Locale.ROOT));
            if (hit != null) return hit;
        }
        return null;
    }
}