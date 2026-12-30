# BMA Servicebuch als Server im Container. Starten: docker compose up -d --build   (Anleitung: docker/LIESMICH.md)
# Grundabbild mit Prüfsumme (python:3.12-slim, Stand 30.12.2026); neue Stände schlägt Dependabot vor (.github/dependabot.yml)
FROM python:3.12-slim@sha256:df5f432ededef71dda688441d1e57f631b2427541ac6cce5cf65da41745d3f76
# openssl erzeugt das Zertifikat für https, Chromium wandelt Protokolle für den Mail-Versand in PDF, Ghostscript verkleinert und liest Pläne
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium fonts-dejavu-core ghostscript openssl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY server.py geraet.py einstellungen.json ./
COPY lib ./lib
COPY web ./web
COPY docker/start.py docker/aktualisieren.py ./docker/
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 TZ=Europe/Berlin
# Datenbank, Dateien, Sicherungen, Zertifikat und einstellungen.json
VOLUME /daten
EXPOSE 8080 8443
# Strg+C statt SIGTERM: Python beendet den Server dann geordnet
STOPSIGNAL SIGINT
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s CMD ["python", "/app/docker/start.py", "gesund"]
ENTRYPOINT ["python", "/app/docker/start.py"]
CMD ["server"]
