# Un solo servizio: il frontend compilato viaggia dentro l'applicazione Spring Boot.

# 1. Frontend
FROM node:24-slim AS frontend
WORKDIR /app
COPY frontend-angular/package.json frontend-angular/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend-angular/ ./
RUN npm run build

# 2. Backend, con le pagine tra le risorse statiche
FROM maven:3.9-eclipse-temurin-21 AS backend
WORKDIR /app
COPY backend-springboot/pass/pom.xml ./
RUN mvn -B -q dependency:go-offline
COPY backend-springboot/pass/src ./src
COPY --from=frontend /app/dist/propass/browser/ ./src/main/resources/static/
# I test hanno bisogno di Docker: girano nella CI, non qui dentro.
RUN mvn -B -q clean package -Dmaven.test.skip=true && cp target/pass-*.jar /app/propass.jar

# 3. Esecuzione: solo Java, senza strumenti di sviluppo e senza privilegi
FROM eclipse-temurin:21-jre
RUN useradd --system --uid 10001 --no-create-home propass
COPY --from=backend /app/propass.jar /app/propass.jar
# Certificati pubblici per verificare il server del database (vedi deploy/certs/README.md).
COPY deploy/certs/ /app/certs/
USER 10001
ENV SPRING_PROFILES_ACTIVE=prod \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70 -XX:+ExitOnOutOfMemoryError"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/propass.jar"]
