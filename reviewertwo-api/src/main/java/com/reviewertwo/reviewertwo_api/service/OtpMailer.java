package com.reviewertwo.reviewertwo_api.service;

import com.reviewertwo.reviewertwo_api.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
public class OtpMailer {

    private static final Logger log = LoggerFactory.getLogger(OtpMailer.class);

    private final ObjectProvider<JavaMailSender> mailSender;
    private final String from;

    public OtpMailer(ObjectProvider<JavaMailSender> mailSender,
                     @Value("${app.otp.from:${spring.mail.username:}}") String from) {
        this.mailSender = mailSender;
        this.from = from;
    }

    public void send(String to, String code, int validMinutes) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null) {
            log.warn("Mail is not configured. OTP for {} is {}", to, code);
            return;
        }
        SimpleMailMessage msg = new SimpleMailMessage();
        if (!from.isBlank()) msg.setFrom(from);
        msg.setTo(to);
        msg.setSubject("Your ReviewerTwo verification code");
        msg.setText("Your ReviewerTwo verification code is " + code + ".\n\n"
                + "It is valid for " + validMinutes + " minutes. "
                + "If you did not request it, you can ignore this email.");
        try {
            sender.send(msg);
        } catch (MailException e) {
            log.error("Could not send OTP email to {}", to, e);
            throw new ApiException(HttpStatus.BAD_GATEWAY, "EMAIL_FAILED",
                    "Could not send the verification code. Please try again.");
        }
    }
}