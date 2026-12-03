package com.reviewertwo.reviewertwo_api.service;

final class JsonText {
    private JsonText() {}

    /** Returns the outermost {...} of an LLM reply, ignoring any text or fences around it. */
    static String object(String raw) {
        if (raw == null) throw new IllegalArgumentException("empty response");
        int s = raw.indexOf('{');
        int e = raw.lastIndexOf('}');
        if (s < 0 || e <= s) throw new IllegalArgumentException("no JSON object found");
        return raw.substring(s, e + 1);
    }
}