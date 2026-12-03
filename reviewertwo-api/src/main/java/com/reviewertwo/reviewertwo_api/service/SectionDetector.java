package com.reviewertwo.reviewertwo_api.service;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

@Component
public class SectionDetector {

    public record DetectedSection(String ref, String heading, int pageStart, String text) {}

    private record Heading(String ref, String heading, String rest) {}

    private static final int MAX_SECTION_CHARS = 12_000;

    private static final String KEYWORDS =
            "abstract|introduction|related works?|background|preliminaries|methods?|methodology|approach"
                    + "|experiments?|experimental setup|evaluation|results?|results and discussion|discussion"
                    + "|limitations?|conclusions?|conclusion and future work|references|bibliography";

    private static final Pattern KEYWORD_HEADING = Pattern.compile(
            "^(?:(\\d+(?:\\.\\d+){0,2}|[IVX]+)\\.?\\s+)?(" + KEYWORDS + ")\\s*[:.]?$",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern ABSTRACT_INLINE = Pattern.compile(
            "^abstract\\s*[\u2014\u2013:.\\-]\\s*(.+)$", Pattern.CASE_INSENSITIVE);
    private static final Pattern NUMBERED_TITLE = Pattern.compile(
            "^(\\d+(?:\\.\\d+){0,2})\\.?\\s+([A-Z][^.!?]{2,70})$");

    public List<DetectedSection> detect(List<String> pages) {
        List<DetectedSection> raw = new ArrayList<>();
        String ref = null, heading = null;
        int page = 1;
        StringBuilder body = new StringBuilder();
        boolean stop = false;

        for (int p = 0; p < pages.size() && !stop; p++) {
            for (String line : pages.get(p).split("\\R")) {
                String s = line.strip();
                if (s.isEmpty()) {
                    if (ref != null) body.append('\n');
                    continue;
                }
                Heading h = matchHeading(s);
                if (h != null) {
                    if (ref != null) raw.add(new DetectedSection(ref, heading, page, body.toString().strip()));
                    ref = null;
                    if (isReferences(h.heading())) { stop = true; break; }
                    ref = h.ref();
                    heading = h.heading();
                    page = p + 1;
                    body = new StringBuilder(h.rest());
                    if (!h.rest().isEmpty()) body.append('\n');
                } else if (ref != null) {
                    body.append(s).append('\n');
                }
            }
        }
        if (ref != null) raw.add(new DetectedSection(ref, heading, page, body.toString().strip()));

        raw.removeIf(d -> d.text().isBlank());
        if (raw.isEmpty()) { // fallback: whole paper as one body section
            String all = String.join("\n", pages).strip();
            raw.add(new DetectedSection("Body", "Body", 1, all));
        }

        List<DetectedSection> out = new ArrayList<>();
        for (DetectedSection d : raw) out.addAll(splitLong(d));
        return out;
    }

    private Heading matchHeading(String line) {
        if (line.length() > 80) return null;

        Matcher m = ABSTRACT_INLINE.matcher(line);
        if (m.matches()) return new Heading("Abstract", "Abstract", m.group(1));

        m = KEYWORD_HEADING.matcher(line);
        if (m.matches()) {
            String num = m.group(1);
            String kw = titleCase(m.group(2));
            String ref = (num != null && Character.isDigit(num.charAt(0))) ? num : kw;
            return new Heading(ref, kw, "");
        }

        m = NUMBERED_TITLE.matcher(line);
        if (m.matches()) {
            String title = m.group(2).strip();
            boolean fewWords = title.split("\\s+").length <= 9;
            boolean endsWithLetter = Character.isLetter(title.charAt(title.length() - 1));
            if (fewWords && endsWithLetter) return new Heading(m.group(1), title, "");
        }
        return null;
    }

    private boolean isReferences(String heading) {
        return heading.equalsIgnoreCase("References") || heading.equalsIgnoreCase("Bibliography");
    }

    private String titleCase(String s) {
        StringBuilder sb = new StringBuilder();
        for (String w : s.toLowerCase().split("\\s+")) {
            if (sb.length() > 0) sb.append(' ');
            sb.append(Character.toUpperCase(w.charAt(0))).append(w.substring(1));
        }
        return sb.toString();
    }

    private List<DetectedSection> splitLong(DetectedSection d) {
        if (d.text().length() <= MAX_SECTION_CHARS) return List.of(d);
        List<DetectedSection> parts = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        int n = 1;
        for (String line : d.text().split("\n")) {
            if (cur.length() + line.length() + 1 > MAX_SECTION_CHARS && cur.length() > 0) {
                parts.add(new DetectedSection(d.ref() + "#" + n++, d.heading(), d.pageStart(), cur.toString().strip()));
                cur = new StringBuilder();
            }
            cur.append(line).append('\n');
        }
        if (cur.length() > 0) {
            parts.add(new DetectedSection(d.ref() + "#" + n, d.heading(), d.pageStart(), cur.toString().strip()));
        }
        return parts;
    }
}