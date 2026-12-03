package com.reviewertwo.reviewertwo_api.dto.response;

import java.util.List;

public record TopFixDto(int rank, String fix, String impact, List<String> sources) {}