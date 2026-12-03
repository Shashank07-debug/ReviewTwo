package com.reviewertwo.reviewertwo_api.service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

@Component
public class SectionDetector {

    public record DetectedSection(String ref, String heading, int pageStart, String text) {}

    private record Heading(String ref, String heading, String rest) {}

    private record Line(int page, String text) {}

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
    // "4 Title" or "4. Title" but not "4.1 Title"
    private static final Pattern SINGLE_LEVEL = Pattern.compile("^(\\d{1,6})[.)]?\\s+\\S.*");
    private static final Pattern LIST_ITEM = Pattern.compile("^\\d{1,3}[.)]\\s+\\S.*");

    public List<DetectedSection> detect(List<String> pages) {
        List<Line> lines = new ArrayList<>();
        for (int p = 0; p < pages.size(); p++) {
            for (String l : pages.get(p).split("\\R")) lines.add(new Line(p + 1, l.strip()));
        }

        List<DetectedSection> raw = new ArrayList<>();
        String ref = null, heading = null;
        int page = 1;
        int lastTop = 0;
        StringBuilder body = new StringBuilder();

        for (int i = 0; i < lines.size(); i++) {
            Line ln = lines.get(i);
            String s = ln.text();
            if (s.isEmpty()) {
                if (ref != null) body.append('\n');
                continue;
            }
            Heading h = matchHeading(s);
            if (h != null && !acceptable(s, lines, i, lastTop)) h = null;

            if (h != null) {
                if (ref != null) raw.add(new DetectedSection(ref, heading, page, body.toString().strip()));
                ref = null;
                if (isReferences(h.heading())) break;
                ref = h.ref();
                heading = h.heading();
                page = ln.page();
                lastTop = Math.max(lastTop, leadingInt(h.ref()));
                body = new StringBuilder(h.rest());
                if (!h.rest().isEmpty()) body.append('\n');
            } else if (ref != null) {
                body.append(s).append('\n');
            }
        }
        if (ref != null) raw.add(new DetectedSection(ref, heading, page, body.toString().strip()));

        raw.removeIf(d -> d.text().isBlank());
        if (raw.isEmpty()) { // fallback: whole paper as one body section
            String all = String.join("\n", pages).strip();
            raw.add(new DetectedSection("Body", "Body", 1, all));
        }

        // repeated refs (e.g. three "5.1" headings) become 5.1, 5.1~2, 5.1~3
        Map<String, Integer> seen = new HashMap<>();
        List<DetectedSection> out = new ArrayList<>();
        for (DetectedSection d : raw) {
            int n = seen.merge(d.ref(), 1, Integer::sum);
            DetectedSection u = n == 1 ? d
                    : new DetectedSection(d.ref() + "~" + n, d.heading(), d.pageStart(), d.text());
            out.addAll(splitLong(u));
        }
        return out;
    }

    /** Rejects single-level numbered lines that are list items or out of sequence. */
    private boolean acceptable(String line, List<Line> lines, int i, int lastTop) {
        Matcher m = SINGLE_LEVEL.matcher(line);
        if (!m.matches()) return true; // dotted numbers and unnumbered headings
        int n = Integer.parseInt(m.group(1));
        if (n < lastTop || n > lastTop + 3) return false;
        return !neighbourIsListItem(lines, i, -1) && !neighbourIsListItem(lines, i, 1);
    }

    private boolean neighbourIsListItem(List<Line> lines, int i, int dir) {
        for (int j = i + dir; j >= 0 && j < lines.size(); j += dir) {
            String t = lines.get(j).text();
            if (t.isEmpty()) continue;
            return LIST_ITEM.matcher(t).matches();
        }
        return false;
    }

    private int leadingInt(String ref) {
        int e = 0;
        while (e < ref.length() && Character.isDigit(ref.charAt(e))) e++;
        if (e == 0 || e > 6) return 0;
        return Integer.parseInt(ref.substring(0, e));
    }

    private Heading matchHeading(String line) {
        if (line.length() > 80) return null;

        Matcher m = ABSTRACT_INLINE.matcher(line);
        if (m.matches()) return new Heading("Abstract", "Abstract", m.group(1));

        m = KEYWORD_HEADING.matcher(line);
        if (m.matches()) {
            String num = m.group(1);
            // unnumbered keyword lines must look like a heading, not the tail of a wrapped sentence
            boolean standalone = Character.isUpperCase(line.charAt(0)) && !line.endsWith(".");
            if (num != null || standalone) {
                String kw = titleCase(m.group(2));
                String ref = (num != null && Character.isDigit(num.charAt(0))) ? num : kw;
                return new Heading(ref, kw, "");
            }
        }

        m = NUMBERED_TITLE.matcher(line);
        if (m.matches()) {
            String title = m.group(2).strip();
            boolean fewWords = title.split("\\s+").length <= 9;
            char last = title.charAt(title.length() - 1);
            boolean okEnd = Character.isLetter(last) || last == ')'; // "API Contract (freeze this first)"
            if (fewWords && okEnd) return new Heading(m.group(1), title, "");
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