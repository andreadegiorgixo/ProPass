package com.pro.pass.config;

import java.io.IOException;
import java.time.Duration;

import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.web.method.HandlerTypePredicate;
import org.springframework.web.servlet.config.annotation.PathMatchConfigurer;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

// Un solo servizio per tutto: le API sotto /api, il frontend compilato (classpath:/static) sul resto.
@Configuration
public class WebConfig implements WebMvcConfigurer {

    public static final String API = "/api";
    private static final String STATICI = "classpath:/static/";

    @Override
    public void configurePathMatch(PathMatchConfigurer configurer) {
        configurer.addPathPrefix(API, HandlerTypePredicate.forBasePackage("com.pro.pass.controller"));
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // I file di Angular hanno l'impronta nel nome: se cambiano, cambia il nome.
        CacheControl perSempre = CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable();
        registry.addResourceHandler("/*.js", "/*.css").addResourceLocations(STATICI).setCacheControl(perSempre);
        registry.addResourceHandler("/media/**").addResourceLocations(STATICI + "media/").setCacheControl(perSempre);

        registry.addResourceHandler("/**")
                .addResourceLocations(STATICI)
                .setCacheControl(CacheControl.noCache())
                .resourceChain(false)
                .addResolver(new PaginaUnica());
    }

    // Gli indirizzi delle pagine (/vault, /privacy...) non sono file: si risponde con index.html e
    // ci pensa il router di Angular. Un file che manca (con l'estensione) e le API restano 404.
    private static final class PaginaUnica extends PathResourceResolver {

        @Override
        protected Resource getResource(String percorso, Resource cartella) throws IOException {
            Resource file = super.getResource(percorso, cartella);
            if (file != null || percorso.startsWith("api/") || percorso.equals("api") || percorso.contains(".")) {
                return file;
            }
            return super.getResource("index.html", cartella);
        }
    }
}
