// ClaimDto.java
package com.reviewertwo.reviewertwo_api.dto.response;

import java.util.List;

public record ClaimDto(String id, String text, String sectionRef, String judgement,
                       String justification, List<String> citedPapers) {}