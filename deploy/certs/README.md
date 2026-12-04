# Certificati

Serve solo se il fornitore del database usa una **propria** autorità di certificazione.
Scarica il suo certificato (`ca.pem`) e creane un archivio per Java:

```bash
keytool -importcert -noprompt -alias database -file ca.pem \
  -keystore deploy/certs/db-truststore.p12 -storetype PKCS12 -storepass changeit
```

Poi aggiungi a `DB_URL`:
`&trustCertificateKeyStoreUrl=file:/app/certs/db-truststore.p12&trustCertificateKeyStoreType=PKCS12&trustCertificateKeyStorePassword=changeit`

L'archivio contiene solo un certificato pubblico: `changeit` non protegge nessun segreto.
