package com.pro.pass;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;
import org.springframework.scheduling.annotation.EnableScheduling;

// L'accesso è gestito a mano: senza questa esclusione Spring creerebbe un utente di prova e ne
// scriverebbe la password nei log.
@SpringBootApplication (exclude = UserDetailsServiceAutoConfiguration.class)
@EnableScheduling
@ConfigurationPropertiesScan
public class PassApplication {

	public static void main(String[] args) {
		SpringApplication.run(PassApplication.class, args);
	}

}
