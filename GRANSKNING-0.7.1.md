# Granskning av SubFinder AI 0.7.1

Utgångspunkt är 0.7 på main (8e6f5d2). Ändringarna är avsedda för granskning före publicering. [Snabbstart för nästa session](OVERLAMNING.md) och [projektminne](PROJEKTMEMORY.md) hör till samma ändring.

## Viktigaste skillnaden mot 0.7

En användare observerade ett missvisande pris och årsbelopp hos en betalningsförmedlare på iPad. I 0.7 kunde ett löst belopp kombineras med en period från en annan träff. Det är ett verifierat kodproblem. Vi vet inte vilka mejl som orsakade användarens resultat. Den nya logiken har provats med syntetiska exempel utan att läsa privata mejl eller använda de verkliga beloppen i reglerna.

1. Reklam och villkor bedöms i delar av meddelandet. Gmail Kampanjer är en ledtråd. Ett riktigt betalningsbesked kan finnas där. Betalning och reklam i samma meddelande kräver särskilt tydligt stöd för att priset ska användas.
2. Avslut, förnyelser, provperioder, möjliga, sannolika och aktiva abonnemang skiljs från reklam, vanliga fakturor, enstaka köp, krediter, avbetalningar och okända betalningar. Träffar som inte uppfyller kraven finns i granskningsvyn om de har någon relevant signal. Helt orelaterade mejl och identifierade säkerhetsmeddelanden utelämnas.
3. Märkt säljare, produkt, avtal och tjänst kan identifiera mottagaren bakom en förmedlare. Oidentifierad mottagare hamnar för sig. En matchande referens inom samma konto kan ge en säljarledtråd. Den får inte höja kostnaden.
4. Appen använder bara belopp med tillräckligt stöd. För årskalkyl krävs en period knuten till samma pris i samma mejl. Vecka, månad, kvartal och år motsvarar 52, 12, 4 och 1 betalning. Belopp lagras i hundradelar. SEK, EUR, USD, GBP, NOK och DKK summeras var för sig. Enbart kr tolkas som SEK. Utan tillräckligt stöd visas ”Okänd kostnad – otillräckligt underlag.”
5. Källan till priset och eventuell bankmatchning visas. Matchning kräver SEK, samma belopp, högst fyra dagars förskjutning och stöd av namn, referens eller förmedlare med abonnemangssignal. Lika starka alternativ eller en bankrad som flera identifierade avtal gör anspråk på ger ingen bekräftelse. Ett närliggande återkommande intervall med måttlig prisändring kan förstärka förklaringen. Ingen automatisk valutaväxling eller sammanläggning med bankens totalsumma.
6. Årssumman omfattar aktiva och sannolika med tillräcklig kostnad. Sparpotential är ett övre tak för ett helt år. Känd bindningstid eller uppsägningsavgift stoppar sparbeloppet. Osäkra, framtida och avslutade kostnader hålls utanför. Kontrollera alltid verkliga villkor.
7. Kontouppgifter läses ur etiketter i text och enkla HTML-tabeller. Mottagaradressen blir aldrig automatiskt användarnamn. För varje fält visas källa. Motstridiga uppgifter utelämnas i redigerbara utkast. Dessa ber om avslut, stopp för återkommande debiteringar, skriftlig bekräftelse och slutdatum. Kopiering är ett eget val. Enhetens urklipp kan finnas kvar efter rensning.
8. Översikten visar lästa mejl, konton, kategorier och kostnader före filter, exklusive dolda kort. Filter och sortering kan avgränsa granskningen. Kort visar upp till fem källor i första källvyn. Övriga källor kan öppnas. Filtrerade kategorier visas i omgångar om 25. Manuella markeringar och utkast är tillfälliga. Återställning av en filtrerad träff till möjlig skapar inga automatiska kostnader eller utkast.

## Säkerhetskontroller

- Gmail-klientens meta-element, OAuth-koden och API-kön jämfördes med 0.7. Klient-ID och behörigheter är oförändrade. I OAuth-skript och kö har bara version ändrats. Ingen utbyggnad av andra e-postleverantörer.
- Ingen ny extern tjänst eller spårning. Konton, träffar, bankunderlag och utkast hanteras i minnet. Ingen automatisk sändning eller avslut. Appen efterfrågar inga lösenord och hoppar över igenkända säkerhetsmejl. Bilagor och externa bilder öppnas inte.
- Förvalda länkar kontrolleras mot fasta mål och visar värdnamn. Direktlänk, tjänst och förmedlare märks separat. Bland tilläggen finns TIDAL, Deezer, Proton och Segpay. Inga klickbara mål kommer från mejl. Kontrollen avser kodens domän- och sökvägsregler. Ägarskap, levande länkmål och omdirigeringar har inte verifierats hos alla företag.
- Version 0.7.1 i app, kö, worker, OAuth, diagnostik och service worker. CSP, SRI och de åtta statiska offlinefilerna kontrolleras. Inga meddelanden eller kontouppgifter ingår i offlinepaketet.

## Begränsningar och verifiering

Detta är regelbaserad analys. Otydliga ämnesrader, namnbyten, citat, språk, HTML-tabeller och flera priser kan ge osäkra eller missade träffar. Uppgifter utan avtalsidentifierare kan fortfarande hamna tillsammans eller på flera kort. Ett bankfynd via förmedlare är en indikation, inte ett identitetsbevis. Enbart faktura eller prishöjning räcker inte för en säker kostnad. Om ett svenskt förnyelsedatum saknar år antas nästa förekomst från meddelandets datum. Kontrollera mot avtalet. Full bankavstämning är planerad till 0.8.

Fysisk iPad och iPhone med 0.7.1 återstår. Efter godkänd publicering, kontrollera diagnostik och inloggning i Safari och hemskärmsappen. Upprepa snabb sökning med två konton i 30 och 365 dagar. Jämför verkliga bekräftelser, okända förmedlare, reklam och krediter. Kontrollera att inget obestyrkt belopp når årssumman, att relevanta kvitton i Kampanjer finns kvar och att kopiering fungerar. Rapportera endast aggregerade resultat.

## Testutfall 2026-12-12

Samtliga 69 Node-tester godkändes. De omfattar 43 nya fall, 14 tidigare analysfall, 7 kötester och 5 säkerhetstester. Playwright med syntetiska konton och bankfiler godkändes i Chromium 156 och WebKit 26.5 på Linux. Uppgradering från 0.6.1, 0.6.2, 0.6.3 och 0.7 godkändes i Chromium, inklusive felaktig fil och offlineomstart. Statisk kontroll av minnesdokument, version och hashvärden godkändes. Se [fullständig testlogg, kommandon och fysiska referenser](TESTRESULTAT.md) och [kända problem](KANDA-PROBLEM.md). Inget verkligt konto användes i dessa körningar.
