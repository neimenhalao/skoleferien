# Driftshåndbok – Skoleferien

Brukes av COO-ens daglige økt og av team som jobber med Skoleferien. Hold dokumentet oppdatert. Det er hukommelsen mellom øktene.

## Mål og roller
- **Mål:** flest mulig besøkende, gratis tjeneste. Realistisk: 25–50k sidevisninger i snitt det første året og over 100k i toppmånedene (august, januar–februar) fra år 2. Inntekt først fra annonser (se `KOMMERSIALISERING.md`).
- **Målgruppe:** foreldre med barn i grunnskole, SFO og barnehage, besteforeldre, delte familier, hytteeiere, idrettslag og FAU.
- **Eier** betaler domenet og gjør bare innlogging, betaling og DNS. **All vekst er COO-ens og teamets ansvar.** Be aldri eieren poste, dele, sende e-post eller verve brukere.
- Meldinger til kommuner, aviser eller andre i prosjektets navn krever eierens godkjenning. Samle dem og be om ett samlet ja.
- Ikke legg inn kryssfremming av Hyttesameie før COO bestemmer det.

## Systemet
- **Kode:** `Claude code\skoleferien` i eierens OneDrive-mappe, repo `neimenhalao/skoleferien` (offentlig), gren `main`.
- **Nettsted nå:** https://neimenhalao.github.io/skoleferien/ (NOINDEX, robots.txt blokkerer alt). Eget domene: `skoleferien.no` når det er kjøpt.
- **Hosting:** GitHub Pages via Actions (`.github/workflows/deploy.yml`). Ved hver push til `main`: datatestene kjøres først, og feiler en test, publiseres ingenting. Så bygg og publisering. IndexNow kjøres bare når `SITE_DOMAIN` er satt og `NOINDEX` ikke er `1`.
- **Repo-variabler:** `NOINDEX=1` (satt). `SITE_DOMAIN` og `GOATCOUNTER` er ikke satt (GitHub tillater ikke tomme variabler; «ikke satt» betyr github.io-adressen med stien `/skoleferien` og ingen telling). `BASE_PATH` trengs ikke.
- **IndexNow-nøkkel:** `site/e0a9b2150dd1a29709399fbe7e228523.txt`. Bygget finner nye/endrede sider (`indexnow.mjs diff`) før publisering, og sender dem etterpå (`send`). Første gang etter lansering: `SITE_DOMAIN=skoleferien.no node tools/build.mjs && SITE_DOMAIN=skoleferien.no node tools/indexnow.mjs alle` fra PowerShell.
- **Lokal forhåndsvisning:** `npm run build` og `npm run serve` → http://localhost:4370/skoleferien/ (preview-navn «skoleferien» i `Claude code/.claude/launch.json`).
- **Nettverk:** bruk PowerShell for `gh`, `git push` og nedlastinger. Bash-sandkassen når ikke nettet.

### Kodeoversikt
- `data/uttrekk/<gruppe>.json` – første lesing (15 grupper, en per fylke eller landsdel).
- `data/kontroll/<gruppe>.json` – uavhengig andre lesing av de samme kildene.
- `data/avgjorelser.json` – tredje lesing der de to var uenige (dato, kobling kommune→rute, ruter bare én fant).
- `data/avvik.json` – maskinell sammenligning av lesing 1 og 2 (`npm run sammenlign`).
- `data/skoleruter.json` – den publiserte sammenstillingen (`npm run sammenstill`). Bygget leser bare denne.
- `data/briefer/uttrekk.md` og `kontroll.md` – briefene agentene fikk. Gjenbrukes i den årlige datajobben (bytt mappestier).
- `data/kart/kommuner.json` – forenklede kommunegrenser (Kartverket, CC BY 4.0), laget med `tools/hent-grenser.ps1` + `tools/lag-kart.mjs` (mapshaper). Rådataene ligger ikke i repoet.
- `data/kilder/` – kommune- og fylkeslister fra Geonorge.
- `src/lib/kalender.js` – helligdager (beregnet selv), ISO-uker, datoformat. `src/lib/rute.js` – elevfrie dager, skoledager, ferieuker. `src/ics.js` – kalenderfiler.
- `tools/build.mjs` – bygger `dist/`: forside med kart, 357 kommunesider (`/skolerute/<slug>/`), 12 feriesider (`/vinterferie-2027/` osv.), 15 fylkessider, 10 sider for felles ruter, sammenligning, kalender, om, personvern, ICS (`/ics/<slug>.ics` med alle år + én per skoleår), sitemap, robots, 404.
- `site/js/app.js` – søk, kartfaner og verktøytips, nedtelling til neste fri, deling, sammenligning (leser `/data/kommuner.json`).
- `tests/data.test.mjs` – helligdager, ukenummer, at alle datoer er hverdager og innenfor skoleåret, ferier i rimelige uker, påske rundt påskedag, antall skoledager (183–193 og lik kilden, med en liste over forklarte avvik), at alle publiserte ruter er lest minst to ganger, og gyldig ICS.
- `tools/lag-og.mjs` – delingsbildet `site/og.png` (vinterferiekartet). Kjør på nytt når dataene endres mye.

## Datakvalitet (må holdes)
1. **Aldri gjett.** Finnes ingen sikker kilde, står kommunen som «ikke funnet ennå» med lenke til kommunen.
2. **To lesinger per kommune.** Uttrekk først, så en uavhengig lesing som bare får kildelenkene. `npm run sammenlign` sammenligner dag for dag (normalisert til hvilke hverdager elevene har fri). Avvik løses av en tredje lesing (`data/avgjorelser.json`) eller en begrunnet COO-regel øverst i `tools/sammenstill.mjs`, ellers merkes ruta `usikker` og vises med varsel.
3. **Status:** den mest forsiktige av lesingene vinner. Bare `vedtatt`/`kunngjort` vises som endelig. `forslag` og `uklart` vises med varsel, lysere farge i kartet og «(Forslag)» i kalenderen.
4. **SFO- og barnehagedager** vises bare når begge lesingene fant dem (61 ruter hadde ulike lister; dagene bare én fant, står som «utelatt» på siden).
5. Kommuner som følger en regional rute, pekes til den (`rute`), og siden for felles rute lister dem. Kommuner med egne SFO-/barnehagedager har egen rute selv om skoledatoene er like.
6. Ny eller endret rute → `npm run sammenlign`, `npm run sammenstill`, `npm test`, se siden lokalt, commit, push.

### Status for dataene (kontrollert 2026-11-30)
| Skoleår | Vedtatt (herav kunngjort i Lovdata) | Ikke bekreftet | Forslag | Ikke funnet |
|---|---|---|---|---|
| 2026/27 | 341 (162) | 10 | 3 | 3 |
| 2027/28 | 147 (54) | 24 | 20 | 166 |

- Ikke funnet 2026/27: Gjerstad, Osterøy, Båtsfjord. Ikke bekreftet 2026/27: Herøy (M&R), Sykkylven, Træna, Værøy, Skiptvet, Skien, Drangedal, Bergen («veiledende»), Øygarden, Overhalla. Forslag 2026/27: Øksnes, Modalen, Kvænangen.
- **Dobbeltkontrollen:** 350 ruter ble lest to ganger. 256 var helt like i alle felt. Datoene var ulike i 14 ruter: 6 gikk til tredje lesing (Stord, Eidfjord, Fredrikstad og Moss ble avgjort i favør av første lesing, Vik i favør av andre; Hitra 2027/28 er uavklart og merket usikker), og 8 ble avgjort med en begrunnet COO-regel (Bergen ×2, Grimstad-forslaget, Beiarn, Hamarøy, Karasjok, Kautokeino, Hurdal; de tre siste er merket usikre). Status var ulik i 32 ruter og 66 kommune-år (den forsiktigste er brukt). Koblingen kommune→rute var ulik i 25 tilfeller: 15 hadde identiske datoer (Møre og Romsdal), 10 ble avgjort av tredje lesing. 18 ruter fant bare den andre lesingen: 6 ble lest på nytt i tredje runde (Berlevåg, Hamar, Kvitsøy, Vik, Bardu, Bindal), og 12 er kontrollens egne kopier av fylkesruta i Møre og Romsdal med identiske datoer.
- **Kjente feil i kildene** (trykkfeil i forskrifter, feil ukedag, feil måned) er rettet etter antall skoledager per måned og forklart i merknadene. Ønsker oppfølging: Skien og Drangedal (forskrift og nettside uenige om 5./6. januar og uke 7/8), Moss 7. mai, Hitra 4./5. januar 2028, Kautokeino og Karasjok (fargekalendere), Værøy (nettside og Lovdata uenige).

## Lansering på skoleferien.no (når eieren har kjøpt domenet)
Eieren gjør punkt 1–3, Claude gjør resten.
1. **Kjøp** `skoleferien.no` hos Domeneshop (portal.domene.shop).
2. **DNS hos Domeneshop** for `skoleferien.no`: A-oppføringer `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` (valgfritt AAAA `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`) og `www` CNAME `neimenhalao.github.io.`
3. **GoatCounter:** opprett nettstedet `skoleferien` (gir `skoleferien.goatcounter.com`). **Google Search Console:** domeneegenskap `skoleferien.no` – legg inn TXT-oppføringen Google viser, i Domeneshop.
4. Claude (PowerShell): `gh api -X PUT repos/neimenhalao/skoleferien/pages -f cname=skoleferien.no`. Vent til sertifikatet er klart (`gh api repos/neimenhalao/skoleferien/pages` viser `https_certificate.state: approved`), så `gh api -X PUT repos/neimenhalao/skoleferien/pages -F https_enforced=true`.
5. Claude: `gh variable set SITE_DOMAIN --body skoleferien.no -R neimenhalao/skoleferien`, `gh variable set GOATCOUNTER --body skoleferien -R neimenhalao/skoleferien`, `gh variable delete NOINDEX -R neimenhalao/skoleferien`, så `gh workflow run deploy.yml -R neimenhalao/skoleferien`.
6. Claude: sjekk at https://skoleferien.no svarer, at `robots.txt` tillater alt og peker til sitemap, at kanoniske adresser er `https://skoleferien.no/...`, at `https://skoleferien.no/ics/oslo.ics` gir `text/calendar`, og at abonnement fungerer i Google Kalender (test med en kommune). Kjør `indexnow.mjs alle` én gang (se over).
7. Claude: send inn `https://skoleferien.no/sitemap.xml` i Search Console (via eierens innloggede Chrome) og be om indeksering av forsiden, `/vinterferie-2027/`, `/hostferie-2027/` og de 10 største kommunene.
8. Oppdater «Status» her og `PORTEFOLJE.md`. Merk: gamle `webcal://neimenhalao.github.io/...`-abonnementer fra forhåndsvisningen slutter å oppdatere seg (GitHub videresender ikke). Det gjelder bare testabonnementer.

## Daglig økt
Kort runde. Maks 1–2 vekstpunkter per dag; test før publisering.
1. **Les** dette dokumentet (Status og Backlogg) og siste fil i `rapporter/` hvis den finnes.
2. **Helse:** `gh run list -R neimenhalao/skoleferien --limit 3` (siste kjøring grønn). Nettstedet svarer (PowerShell: `Invoke-WebRequest https://neimenhalao.github.io/skoleferien/ -UseBasicParsing`, eller eget domene når det er koblet). Sjekk at én ICS-fil svarer.
3. **Feilmeldinger:** `gh issue list -R neimenhalao/skoleferien`. En meldt datofeil går foran alt annet: les kilden, rett i `data/avgjorelser.json` (eller i uttrekk og kontroll), `npm run sammenstill`, `npm test`, publiser, svar i saken med kilden og lukk den.
4. **Tall** (når GoatCounter og Search Console er koblet): sidevisninger i går, siste 7 dager og hittil i måneden; klikk på kalenderknappene (`ics-*`) og deling (`del/*`, `sms/*`); henvisere, særlig `kalender` (utm_source fra kalenderhendelsene); Search Console: klikk, visninger, posisjon, søkeord på posisjon 11–20. Bare les.
5. **Sesong:** se sesongkalenderen. Ligger en topp mindre enn 8 uker fram, prioriter den.
6. **Vekst:** gjør det øverste uferdige punktet i pakken «Slå skoleplass» (se «Konkurrent: skoleplass.no»), deretter backloggen. Kryss av ferdige punkter i pakken med dato og commit. `npm test`, se siden på mobil i Browser-panelet, commit med «Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>», push.
7. **Logg:** skriv `rapporter/ÅÅÅÅ-MM-DD.md`, oppdater Status og Backlogg, commit og push.
8. **Til COO-rapporten (kl. 16):** én til tre linjer: tall, hva som ble gjort, eventuelt hva eieren må gjøre (bare betaling, innlogging, DNS).

## Årlig datajobb (vår og høst)
Skoleruta for neste skoleår vedtas fra oktober til mai. Vi skal være først med den.
- **Høstrunde (oktober–desember):** hent vedtatte ruter for skoleåret etter neste (f.eks. 2028/29 høsten 2027) der de finnes, og sjekk alle kommuner med status forslag/uklart for inneværende og neste år.
- **Vårrunde (februar–mai), viktigst:** én runde i februar, én i april og én i midten av juni for neste skoleår. Mål: over 300 kommuner med vedtatt rute for neste skoleår før 1. juli.
- **Slik:** kopier `data/briefer/uttrekk.md` og `kontroll.md` til scratchpad, oppdater skoleår, ukenumre og påskedatoer (regn dem ut med `src/lib/kalender.js`). Start én uttrekksagent per gruppe (samme 15 grupper som i `data/uttrekk/`) med lista over kommuner som mangler. Når alle er ferdige: lag oppdragsfiler uten datoer (se `tools/sammenlign.mjs` for formatet) og start kontrollagentene. Kjør `npm run sammenlign`, send avvikene til en tredje lesing, oppdater `data/avgjorelser.json`, `npm run sammenstill`, `npm test`, publiser.
- **Tips fra runden 2026-11-30:** Lovdatas søk blokkerer automatiske kall (405), men registeret `https://lovdata.no/register/lokaleForskrifter?municipality=<navn uten æøå>` og enkeltdokumenter fungerer. Mange kommunesider bygges med JavaScript; innholdet ligger ofte som JSON i HTML-en. Forskrifter har ofte trykkfeil; bruk dagtallene per måned. Fylkeskommunenes ruter gjelder formelt bare videregående; en kommune kobles til dem bare når kommunen selv sier at den følger dem.
- **Kontroll av endringer:** kjør en kort runde i august (før skolestart) og i januar (før vinterferien) som bare sjekker om kildene for inneværende år er endret (ny forskrift, endret PDF).

## Sesongkalender (publiser 6–8 uker før toppen)
| Topp | Når | Det som må være klart | Frist |
|---|---|---|---|
| Juleferie 2026 | desember | finnes (`/juleferie-2026/`) | – |
| Vinterferie 2027 | januar–februar (uke 7/8/9) | kartet finnes; nytt domene rangerer neppe ennå. Bruk tiden til lenker (lokalaviser) | 2027-01-05 |
| Påske 2027 | mars | `/paskeferie-2027/` finnes | – |
| Rutene 2027/28 vedtas | februar–juni | vårrundene i datajobben, «skolerute 2027/2028» på hver kommuneside | 2027-06-30 |
| Skolestart 2027 | august (største topp) | `/skolestart-2027/`, alle 2027/28-ruter, planleggingsdager SFO/barnehage | 2027-07-01 |
| Høstferie 2027 | september (uke 40/41) | `/hostferie-2027/` med kart | 2027-08-15 |
| Vinterferie 2028 | januar–februar | `/vinterferie-2028/` med kart, pressevinkel | 2027-12-15 |

## Kamp om synlighet
Neste mottrekk (øverst = først). Resten av rekkefølgen står i pakken «Slå skoleplass»:
- [x] *(2026-12-14, 0f74863)* **Vinterferie 2027 tykkere** (punkt 6 i pakken). Toppen er i januar, så dette går foran alt annet.
- [x] *(2026-12-14, 0f74863)* **`/skolestart-2027/` og ny `/skolearet-2027-2028/`** (punkt 7; gjensidig lenket, selve skolestartsiden er ellers uendret). «skolestart 2027» har 266 visninger og 0 klikk. Siden vår får bare 114 av dem, på plass 8,6, og kommunesiden for Oslo får 48. skoleplass.no er nr. 3 med en artikkel om hele skoleåret.
- [x] *(2026-12-24, 9f2b1aa)* **Synlig kilde og dato, og spørsmål og svar** på kommunesidene (punkt 3 og 4). **Måles 2027-01-11** (visninger, plass og CTR for `/skolerute/`-sidene i Search Console mot 15.–21.12: 23–79 visninger om dagen, plass 60–77).
- [ ] **Høstferie 2027 og påske 2027 tykkere** (resten av punkt 6).

### 2026-12-23
- **Fallet holder seg:** 23–79 visninger om dagen 15.–21.12 på plass 60–77, mot ca. 4 500 på plass 10 den 13.12. 0 klikk siden 14.12. Indeksert som før, men skjøvet ned. Trolig Googles kjerneoppdatering 2.–18.12 (ikke bevist).
- **Google søkt 23.12:** ikke blant treffene på «vinterferie 2027» eller «skoleferien 2027». Over oss: Bergen kommune, timeanddate, kalendra.no, skoleferier.no og skoleplass.no (nr. 5 på vinterferie). Konkurrentene ble altså ikke rammet på samme måte.
- **Neste:** synlig kilde og dato, og spørsmål og svar på kommunesidene (punkt 3 og 4). Det er det som mest tydelig skiller oss fra dem som ligger over. Bør være ute før vinterferietoppen i januar.

### 2026-12-14
Search Console 28 dager (data til 12.12). Google søkt 14.12 uten personlig tilpasning, fra Bergen. Snittplass siste 7 dager 11,5 (13,4 forrige mandag).
| Søk | Visn. / klikk | Plass (SC) | Plass i Google 14.12 | Over oss |
|---|---|---|---|---|
| skoleruta | 379 / 1 | 7,7 | **4** | Bergen kommune (to treff), Vestland fylke |
| skolerute 26/27 | 367 / 3 | 8,1 | ikke blant de 8 første | Bergen kommune (to treff), Innlandet fylke, skoleplass.no (4), skoleruta.com (6), calendra.no (8) |
| skolestart 2027 | 266 / 0 | 6,9 | ikke blant de 8 første | Bergen kommune, skolefri.no, skoleplass.no (3), Lovdata, Oslo kommune |
- **Hva de gjør bedre:** skoleplass.no har titler som gir svaret («vinterferie uke 9, påske og …») og en egen artikkel om skoleåret 2027–2028.
- **Her slår vi dem:** på «skoleruta» ligger vi rett over skoleplass.no.
- **Google viser fortsatt den gamle tittelen vår** («Skolerute Bergen 2026/2027 og 2027/2028 – ferier og fridager»). De nye titlene fra 10.12 er altså ikke hentet for Bergen ennå. Vent med å vurdere dem til 28.12.
- Ingen ny kartlegging av konkurrent: skoleplass.no er allerede kartlagt 09.12.

## Konkurrent: skoleplass.no (kartlagt 2026-12-09)
Eieren ba om en plan for å slå skoleplass.no på organiske søk. Kartlagt 09.12 (rådata i COO-økten):
- **De er mest en skolesøker:** 4 109 sider, derav 3 151 skolesider og 152 artikler (bokmål og nynorsk). Skolerute har de bare for **59 kommuner**, og hubben deres sier selv «298 områder uten kontrollert skolerute». Vi har alle 357.
- **Ikke kopiert av oss eller fra oss:** annen teknikk (Next.js), annet kart (kommunekart over skoler og trivsel, ikke ferieuker) og nesten ingen felles tekst. Domenet deres er fra 2026-03-18, vårt fra 2026-11-30. Ikke bruk tid på dette.
- **Hvorfor de ligger over oss:** eldre domene, en egen hub på `/skolerute` som alle sider lenker til (vi har **ingen** `/skolerute/`-side), titler som gir svaret («Skolerute Bergen 2026–27: vinterferie uke 9, påske og sommer»), synlig «Kilde: Bergen kommune, kontrollert 12.10.2026» øverst, FAQ på hver side, Organization/WebSite/Article/FAQPage i JSON-LD, og artikler som «Vinterferie 2027: uke 8 eller 9?» og «Skoleåret 2027–2028» som rangerer på side 1 der våre feriesider står på plass 50–65.
- **Google 09.12 (søkt fra Bergen):** «skolerute 26/27» og «juleferie skole 2026»: de rett over oss. «skolerute trondheim 26 27»: de nr. 2, vi nr. 7. «skolerute stavanger 26/27»: vi over dem. Search Console 28 dager: «skolerute» plass 5,5 og 4,3 % CTR, men «skolerute stavanger» og «skolerute trondheim 26 27» har 0 % CTR på plass 7–8.

### Pakke «Slå skoleplass» (vekstøkt torsdag 2026-12-10, så videre i rekkefølge)
1. [x] *(2026-12-10, 4ddcdfa)* **Hub `/skolerute/`:** «Skolerute 2026/2027 og 2027/2028 for alle 357 kommuner». Søkefelt, fylkesvis liste over alle kommuner, lenker til feriesidene. Lenke fra menyen og bunnteksten på alle sider, og i brødsmulene. Ta den med i sitemap.
2. [x] *(2026-12-10, 4ddcdfa; 6 lange navn får «… og påske», forslag-ruter beholder gammel tittel)* **Titler som svarer:** kommunesidene får mønsteret «Skolerute {Kommune} 2026/27: vinterferie uke {N}, påske og sommer» (hold under ca. 65 tegn, faller tilbake til dagens titel hvis uka mangler). Behold «2027/28» i H1/ingress når den finnes. Forsiden: bruk ordet «skolerute» i title og H1.
3. [x] *(2026-12-24, 9f2b1aa)* **Synlig kilde og dato øverst:** «Kilde: {Kommune} kommune, kontrollert {dato}» rett under H1, ikke bare i bunnteksten.
4. [x] *(2026-12-24, 9f2b1aa; 2–6 per side etter hva kommunen har data for)* **Spørsmål og svar på hver kommuneside** (4–5 stykker, laget fra dataene: når er vinterferien, høstferien, siste skoledag før sommeren, første skoledag, planleggingsdager), med FAQPage-JSON-LD. Merk: Google viser sjelden FAQ-utdrag lenger, men teksten hjelper på «Andre spør også» og AI-oversikten.
5. **JSON-LD:** Organization + WebSite på forsiden, Article med `dateModified` på feriesidene, BreadcrumbList som før.
6. [ ] *(vinterferie 2027 ferdig 2026-12-14, 0f74863; høstferie 2027 og påske gjenstår)* **Feriesidene tykkere** (vinterferie 2027 først, så høstferie 2027 og påske): «Hvem har vinterferie i uke 7/8/9?» som egne seksjoner med kommunelister, «Hvem bestemmer ferien?», SFO/AKS i ferien, spørsmål og svar. Mål: over 1 000 ord nyttig tekst. Vinterferie-søk har topp i januar, så dette haster mer enn resten.
7. [ ] *(`/skolearet-2027-2028/` ferdig 2026-12-14, 0f74863; `/planleggingsdager-2026-2027/` gjenstår)* **Ny side `/skolearet-2027-2028/`** (skolestart, høstferie, jul, vinter, påske, sommer for alle kommuner som har vedtatt), og **`/planleggingsdager-2026-2027/`** (vi har ca. 30 visninger/mnd på «planleggingsdager 2026» uten egen side). Erstatter backlogg-punkt 3 delvis.
8. **Senere, vurder:** nynorsk-utgave for Vestland og Møre og Romsdal («skulerute hå 26 27» har visninger), og skolerute for videregående per fylke (de har 17 slike sider). Ikke start uten å se tallene etter punkt 1–7.

Mål effekten **2026-12-28**: plassering og CTR for «skolerute», «skolerute 26/27», «skoleruta», «skolerute {Stavanger, Trondheim, Bergen}», «vinterferie 2027», «hvem har vinterferie uke 8». Kopier aldri tekst eller data fra skoleplass.no.

## Backlogg (vekst, i prioritert rekkefølge)
1. **Widget for idrettslag, FAU, kulturskoler og barnehager** («Neste ferie: uke 8, 22.–26. feb.»), en `<iframe>` eller et lite skript per kommune med lenke tilbake. Den viktigste lenkemotoren.
2. **«Hvilke kommuner har høstferie i uke 40/41» for cuparrangører:** egen liste per uke med kopiering, lenket fra feriesidene.
3. **Planleggingsdager:** egen samleside per kommune der kommunen publiserer dem samlet (SFO og barnehage), og en kontrollrunde for de 61 rutene der lesingene var uenige om SFO-/barnehagedager.
4. **Inneklemte dager og helligdager 2027/2028** (nasjonale sider). Sjekk konkurransen først (mange aktører).
5. **Pressevinkel før vinterferien 2028:** «kommunene med uke 7, 8 og 9» og hvor fylkesoversiktene i andre kilder tar feil. Krever eierens godkjenning før noe sendes.
6. **Nedtelling som PWA** («neste fri» på hjemskjermen) for jevnere besøk.
7. **Følg opp usikre ruter** (se «Datakvalitet»), og kommunene som ikke er funnet. Ny lesing hvert halvår.
8. **Vurder canonical for kommuner som bare følger en regional rute** når Search Console viser om sidene blir sett på som duplikater. Nå har alle kommunesider egen canonical, fordi status, kilde, nabokommuner og SFO-dager er unike per kommune.

## Stoppregel
- Følger COO.md: etter 90 dager live med under 3 000 visninger/mnd **og** ingen stigende trend i Search Console → stopp videre arbeid, la siden stå. Etter 6 måneder under 10 000/mnd → vurder å legge ned eller slå sammen.
- **Egen regel for dette nettstedet:** trafikken er sesongbasert, så vurder etter skolestarten 2027 (august–september), ikke i juni–juli. Hvis august 2027 gir under 5 000 visninger, er hovedtesen (folk søker kommunens rute) svak: stopp nye funksjoner og hold bare dataene oppdatert én gang i året.
- **Datastopp:** klarer vi ikke å holde datoene riktige (mer enn 3 bekreftede datofeil i en sesong som ikke ble fanget av kontrollen), stopp vekstarbeid til kontrollrutinen er forbedret.

## Status
- **2026-11-30: Forhåndsvisning bygget på https://neimenhalao.github.io/skoleferien/ (NOINDEX).** 357 kommuner, 399 sider, 900 ICS-filer, kart over vinterferie og høstferie, sammenligning av opptil fire kommuner, 8 datatester grønne. Data: se «Datakvalitet».
- **Venter på:** eieren kjøper `skoleferien.no`, DNS, GoatCounter og Search Console (se «Lansering»).
- **2026-12-03: Sesongoppdatering.** Kommunesidene viser juleferien 2026 i ingressen og i beskrivelsen til Google. Forsiden har kort over kartet for juleferie 2026, vinterferie 2027 og påske 2027 (listen `sesongkort` i `tools/build.mjs`, bytt ut juleferien etter 4. januar). Rettet påsketeksten («mandag etter palmesøndag», sto «før») og `npm test`, som feilet i Node 24 uten at datatestene var kjørt. Ingen datoer i dataene er endret. Sjekket at vinterferiesiden dekker alle 357 (29 + 291 + 34 + 3 ikke funnet). Siden er ikke sett på mobil: forhåndsvisningen ble avslått. Sett på mobil ved neste økt.
- **Rettelse:** skoleferien.no er live med GoatCounter siden 2026-11-30. Punktet «Venter på» over er utdatert. GoatCounter siste 7 dager: 63 besøk (fra oppdraget, ikke lest selv).
- **2026-12-14: Vinterferie 2027 tykkere og ny side `/skolearet-2027-2028/` (0f74863).** Vinterferiesiden har egne seksjoner for uke 7, 8 og 9, byene, hvem som bestemmer, SFO/AKS og spørsmål og svar, med Article- og FAQPage-JSON-LD. Alle tall lages fra dataene ved bygging. Reglene er sjekket mot opplæringslova §§ 2-2, 4-1, 4-5 og 14-1 (Lovdata) og Udir. Den nye siden viser bare de 147 kommunene med vedtatt 2027/28-rute, og tallene oppdateres av seg selv når dataene endres. Endrer du teksten på disse sidene, oppdater `TEKST_ENDRET` i `tools/build.mjs` (styrer `dateModified`, `lastmod` og IndexNow). Ingen datoer i dataene er endret. Lokal forhåndsvisning ble avslått; begge sidene er sett live i 375 px og på desktop etter publisering.
- **2026-12-24: Kilde, kontrolldato og spørsmål og svar på alle 357 kommunesider (9f2b1aa).** Koden ligger i `src/lib/sporsmal.js`. Svarene regnes ut fra kommunens egne data og er de samme på siden og i FAQPage. Forslag, ikke bekreftet, usikre datoer og ikke funnet står i selve svaret, og en ny test (nr. 9) stopper publiseringen hvis forbeholdet mangler. Datoen er feltet `kontrollert` i dataene (30. november 2026) og endres bare når dataene er kontrollert på nytt. Endrer du malen, oppdater `KOMMUNETEKST_ENDRET` i `tools/build.mjs` (styrer `lastmod` og IndexNow). Når 2026/27 er over, må årstallene i spørsmålene flyttes ett år. Ingen datoer i dataene er endret.
