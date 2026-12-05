# BMA Servicebuch als Server auf einem NAS oder Linux-Rechner. Bauen: docker build -t bma-servicebuch .
FROM python:3.12-slim
WORKDIR /app
# openssl erzeugt das Zertifikat für https (Geräte); Chromium ohne Fenster wandelt Protokolle für den Mail-Versand in PDF; Ghostscript verkleinert Pläne (PDF). Sonst braucht der Server nur Python.
RUN apt-get update && apt-get install -y --no-install-recommends chromium fonts-dejavu-core ghostscript openssl && rm -rf /var/lib/apt/lists/*
COPY server.py geraet.py ./
COPY lib ./lib
COPY web ./web
# Einstellungen für den Betrieb im Container: Daten im Volume /daten, Chromium als PDF-Wandler
RUN printf '{"adresse": "0.0.0.0", "port": 8080, "daten": "/daten", "pdf_browser": "/usr/bin/chromium"}\n' > einstellungen.json
ENV PYTHONUNBUFFERED=1 TZ=Europe/Berlin
VOLUME /daten
EXPOSE 8080 8443
CMD ["python", "server.py"]
