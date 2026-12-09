# Uitvoeringsplan

Gebruik de [specificatie](spec.md) voor de kindreis en [het onderzoek](research.md) voor de inhoud. Sluit aan bij de Spec Kit-featuremappen van Typgeit, niet bij diens gebruikers- of servermodel.

1. **Oefenen:** bouw een Nederlandstalige statische site met een eigen tijger, een aanbevolen route en vrije tafelkeuze. Houd de som leesbaar op telefoon en toetsenbord. Scheid het bepalen van oefenfeiten van de presentatie.
2. **Voortgang:** bewaar een klein, geversioneerd record per geoefende som in `localStorage`. Daarvoor is geen identificerend cookie nodig dat met elk HTTP-verzoek wordt meegestuurd. Valideer de gegevens; houd bij een lees- of schrijffout de oefenbeurt bruikbaar. Geen server-API of SQLite.
3. **Distributie:** serveer uitsluitend de statische applicatiebestanden uit een Docker-image. Publiceer op poort 8126; hostnaam, certificaten en proxy blijven buiten het project.
4. **Acceptatie:** controleer de kindreis van eerste bezoek tot terugkeer, zelfstandige antwoorden versus hulp, prioritering van herhaling, en werken zonder opslag. Controleer daarnaast de Compose-configuratie en waar mogelijk de HTTP-respons uit het image.
