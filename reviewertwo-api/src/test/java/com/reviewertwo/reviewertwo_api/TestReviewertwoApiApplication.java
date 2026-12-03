package com.reviewertwo.reviewertwo_api;

import org.springframework.boot.SpringApplication;

public class TestReviewertwoApiApplication {

	public static void main(String[] args) {
		SpringApplication.from(ReviewertwoApiApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
