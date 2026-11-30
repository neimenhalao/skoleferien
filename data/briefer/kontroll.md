# Brief: uavhengig kontrollesing av skoleruter (Skoleferien.no)

En annen agent har allerede hentet ut skoleruter for kommunene i gruppen din. Du skal **lese kildene på nytt, uavhengig**, og hente ut datoene selv. Resultatet ditt sammenlignes maskinelt med det første uttrekket. Avvik blir sjekket av et menneske/en tredje leser.

## Viktig om uavhengighet
- **Ikke åpne noe under `data/uttrekk/`** eller andre filer i prosjektmappen. Du har bare fått kildelenkene, ikke datoene, med vilje.
- Ikke åpne andre agenters skript eller filer i scratchpad-mappen (utenom briefene og oppdragsfila di).

## Les også
Definisjonene og utdataformatet i den første briefen gjelder fullt ut: `<scratchpad>\\BRIEF-skolerute.md` (seksjonene «Grenser», «Definisjoner» og «Utdata»). Sett `"rolle": "kontroll"`.

## Oppdraget
Oppdragsfila (JSON) har:
- `ruter`: id, navn, skoleår og kildelenker for hver rute det første uttrekket fant. **Bruk nøyaktig samme `id`** i utdataene dine. Les kildene og fyll inn alle feltene (status, statusdato, skolestart, siste_skoledag, ferier, andre_fridager, planleggingsdager_sfo/_barnehage, skoledager, merknad). Hvis en kilde er død eller motsier en annen, skriv det i `merknad`. Hvis du ikke kan bekrefte en dato fra kilden, sett `null`.
- `kommuner`: for hver kommune og skoleår en `rute_påstand` (hvilken rute det første uttrekket mener gjelder) og en kildelenke. **Kontroller påstanden**: åpne kilden og avgjør selv om ruta faktisk gjelder kommunens grunnskole, og hvilken status den har. Skriv din egen `rute` (samme id hvis du er enig, `null` hvis du ikke finner belegg) og `status` i kommuneoppføringen, og legg til feltet `"påstand_bekreftet": true | false`.
- Der påstanden er `null` (ikke funnet): gjør **ett kort, nytt søk** (kommunens nettside, Lovdatas register over lokale forskrifter `https://lovdata.no/register/lokaleForskrifter?municipality=<navn>`). Finner du en sikker kilde, lag en ny rute med id `<kommune-slug>-<skoleår>-k` og registrer den.

## Tips
- Lovdatas søkeside blokkerer automatiske kall (405), men enkeltdokumenter og registeret over lokale forskrifter fungerer.
- Noen kommunesider bygges med JavaScript; prøv WebFetch først, ellers PowerShell `Invoke-WebRequest`, ellers innebygd nettleser (Claude_Browser) bare for å lese.
- Mange forskrifter har trykkfeil (feil ukedag, feil måned). Bruk antall skoledager per måned for å avgjøre, og skriv i `merknad` hva du gjorde.
- Maks ca. 10 nettsøk. Du trenger få, siden lenkene er gitt.

## Robusthet
- Et tidligere kontrollforsøk ble avbrutt. Nedlastingsmappa di kan allerede inneholde filer fra det forsøket (bare kildedokumenter, ingen datoer fra uttrekket). Du kan bruke dem.
- **Skriv utdatafila etter hver 3–5 ruter** (overskriv hele fila med alt du har så langt), så ingenting går tapt hvis du blir avbrutt. Sett `"ferdig": false` til du er helt ferdig, og `"ferdig": true` til slutt.

## Rapport
Kort: antall ruter lest, antall påstander bekreftet/avvist, kilder som var døde, og hva du var usikker på.
