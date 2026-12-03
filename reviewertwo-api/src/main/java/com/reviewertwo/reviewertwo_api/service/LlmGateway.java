package com.reviewertwo.reviewertwo_api.service;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.stereotype.Component;

@Component
public class LlmGateway {

    private final ChatClient chatClient;

    public LlmGateway(ChatClient.Builder builder) {
        this.chatClient = builder.build();
    }

    public String complete(String system, String user) {
        return chatClient.prompt()
                .messages(new SystemMessage(system), new UserMessage(user))
                .call()
                .content();
    }
}