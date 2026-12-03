package com.reviewertwo.reviewertwo_api.service;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.beans.factory.annotation.Value;
@Component
public class PdfTextExtractor {
    private final int maxPages;
    private final int maxChars;

    public PdfTextExtractor(@Value("${app.ingest.max-pages:100}") int maxPages,
                            @Value("${app.ingest.max-chars:550000}") int maxChars) {
        this.maxPages = maxPages;
        this.maxChars = maxChars;
    }
    private static final org.slf4j.Logger log =
            org.slf4j.LoggerFactory.getLogger(PdfTextExtractor.class);

    public List<String> extractPages(byte[] pdf) {
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            int n = doc.getNumberOfPages();
            log.info("PDF loaded: {} bytes, {} pages", pdf.length, n);
            if (n > maxPages) {
                log.warn("Rejected: {} pages exceeds limit {}", n, maxPages);
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT,
                        "PDF has " + n + " pages, limit is " + maxPages);
            }
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            List<String> pages = new ArrayList<>(n);
            int total = 0;
            for (int i = 1; i <= n; i++) {
                stripper.setStartPage(i);
                stripper.setEndPage(i);
                String text = stripper.getText(doc);
                total += text.length();
                if (total > maxChars) {
                    log.warn("Rejected: {} chars exceeds limit {}", total, maxChars);
                    throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT,
                            "PDF text exceeds " + maxChars + " characters");
                }
                pages.add(text);
            }
            return pages;
        } catch (IOException e) {
            log.warn("PDF read failed", e);
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT,
                    "Could not read the PDF: " + e.getMessage());
        }
    }
}