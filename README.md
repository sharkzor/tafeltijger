# Tafel Tijger

Een Nederlandstalige oefensite voor kinderen die de tafels van 1 tot en met 10 leren. De tijger helpt bij de stap van groepjes tellen naar zelf het antwoord weten. Er is geen registratie en geen tijdslimiet.

## Op de Ubuntu-server starten

Voer vanuit deze projectmap uit met Docker Engine en de Compose-plug-in:

```sh
docker compose up -d --build
```

Open `http://<server-ip>:8126`. De reverse proxy en TLS regel je zelf; gebruik bij voorkeur vanaf het begin dezelfde publieke URL voor het oefenen. Na een update bouw je opnieuw met hetzelfde commando. Stoppen kan met `docker compose down`.

## Waar blijft de voortgang?

De oefengegevens staan in `localStorage` van de browser, niet in de container. Een containerupdate wist de voortgang dus niet. Gebruik op hetzelfde apparaat hetzelfde browserprofiel en hetzelfde webadres: `http://server:8126` en `https://tafels.example.nl` hebben bijvoorbeeld aparte opslag. Wie samen één browserprofiel gebruikt, deelt de voortgang. Er is geen synchronisatie of serverback-up; bij het wissen van sitegegevens of het sluiten van een privévenster kan de voortgang verloren gaan.

## Waarom zo oefenen?

Een som als **6 × 4** kun je eerst *zien* als zes groepjes van vier, dan *uitrekenen* via vijf groepjes plus één, en later *onthouden* zonder het plaatje. Daarom onderscheidt de app oefenen met hulp van zelfstandig antwoorden en komen eerder geoefende sommen terug. Lees de [didactische onderbouwing met bronnen](specs/001-tafel-tijger/research.md) en de [Spec Kit-specificatie](specs/001-tafel-tijger/spec.md).
