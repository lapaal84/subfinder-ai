# Oberoende slutverifiering av SubFinder AI 0.7.6

**Beslut för [PR #12](https://github.com/lapaal84/subfinder-ai/pull/12)** — ytterligare korrigering behövs före praktiska prov med privata konton eller kontoutdrag. Avgränsade enhetsprov med syntetiska data kan genomföras. Behåll utkastet. Ingen publicering eller sammanslagning rekommenderas.

Samtliga tre tidigare höga reproduktioner passerar i sina ursprungliga former. Kopieringsskyddet har en kvarstående lucka vid egen redigering. Jag bedömer just den kvarstående risken som medelhög eftersom den kräver manuell inmatning och kopiering. Ingen automatisk överföring eller motsvarande exponering i automatiskt genererade utkast observerades. Inga nya kritiska eller höga fynd påvisades i de genomförda proven. Detta är ingen garanti för alla indata.

## Leverans och avgränsning

- Verifierad GitHub-bas för både PR och gren före uppdatering var `af5ee594c46d8a8edc114ebd778f99787843ac6d`. Två commits tillkom. Kod `c53ac08` och dokumentation `9697e01c6d9c0d219a441c1b66ca28b7870d3b4e`. Alla radnummer nedan gäller detta slutträd. 35 filer ändrades.
- Git-paketets SHA-256 är `63b5b52d007bb0ef8e4fc89d29690c36927f33230d9f75a63b8e80e1498e688d`. ZIP-filens är `07c0c89c692597cddbe36eaebc3e8be16d686424731685cffb3ce62c56108403`.
- Godkända kontroller med git bundle verify, fetch.fsckObjects, git fsck --strict, linjär uppdatering, ZIP-CRC, unika sökvägar och bytejämförelse av samtliga 92 filer. Samma Git-objekt för [CODEX-REVIEW.md](CODEX-REVIEW.md) före och efter, `72f4c17516a5a7c5349d0b685889127afa0ceadd`. Överensstämmelsen styrker innehållet, inte författarens identitet.
- Övriga underlag var [korrigeringarna](KORRIGERING-0.7.6.md), [överlämningen](CLAUDE-HANDOVER.md), [hotmodellen](HOTMODELL.md) och [säkerhetsgranskningen](SAKERHET-0.7.6.md). Källkod, Git-historik, projektminne och tidigare rapport har bevarats. Bara denna rapport tillkommer i granskningscommitten.

## Tidigare fynd

Sju verifierat åtgärdade och fem delvis åtgärdade. Bedömningen omfattar även alternativa reproduktioner. Delvis betyder här att originalprovet passerar men en relaterad risk kvarstår.

| Fynd | Bedömning | Oberoende kontroll och kod |
|---|---|---|
| H1 | Delvis åtgärdat | Prefix och andra siffergrupperingar stoppades i fält och automatiskt utkast. Kopiering av egen text brister i fall A. email.js 635–640, 1659–1664, 1836–1849, 2084–2089. |
| H2 | Verifierat åtgärdat | Blockering, saknad modul och trasigt bankfilter provade. Dessutom injicerades ett faktiskt startundantag i en tillfällig email.js med uppdaterad SRI så att felet verkligen kördes. I båda motorerna registrerades undantaget och bankresultatet saknade testkortet i gruppering 4-8-4. index.html 389, 440–448, 702, 855. |
| H3 | Verifierat åtgärdat | Nätfel under lokal tokenutgång gav unknown. Simulerat 403, 502 och oläsbart svar gav unknown, läsbart 204 gav confirmed. Även utgången behörighet och invalid_token ingick i sviten. mail-worker.js 840–857. Verklig Google-återkallelse är inte provad. |
| M1 | Delvis åtgärdat | Mappetiketter med verifieringskod, lösenord och syntetiskt kontonummer maskerades. Säkerhetsbrev avvisades. Manuellt redigerad kopiering använder svagare kontroll, se A. shield.js 95–117, 124–131. |
| M2 | Delvis åtgärdat | Det tidigare fallet med olika ordernummer ger två kort. Kontospecifika utkast filtreras fortfarande på konto. Identitetskollisioner och ordningsberoende belopp kvarstår i B och E. email.js 1706–1781, 1836–1849. |
| M3 | Delvis åtgärdat | Med 88 000 tecken före förnyelsen upptäcktes sluttexten och limited var 1 även vid andra sökningen. En separat lagrad textdel kan däremot ge falskt komplett resultat, se C. mail-worker.js 308–332, 412–445, 903–910. |
| M4 | Verifierat åtgärdat | Tidigare bortvald A lästes i fulltext efter nytt domänstöd från B. I en separat körning avbröts A:s omläsning. Resume gav två unika träffar, B hämtades bara en gång i fulltext. mail-worker.js 458–478, 481–501, 528–544. |
| M5 | Delvis åtgärdat | Den ursprungliga sidfoten ”Skaffa ett kreditkort idag” ändrade inte längre resultatet. Två andra erbjudanden gav Kredit, se D. mail-worker.js 998–1002, 1057–1065. |
| M6 | Verifierat åtgärdat | Dekrypterade den syntetiska bankposten efter sessionsval, explicit sparande, ny tillfällig ändring, seriedelning och låsning. Endast uttryckligt sparat namn och status följde med. Ingen kontokoppling. email.js 851–858, 1288–1301, 2092–2094. |
| M7 | Verifierat åtgärdat | Tomt, manipulerat och ofullständigt offlinepaket underkändes. Även byte av filnamn med oförändrat antal underkändes. Utan belägg för CSP blev utfallet okänt. Format och autentiserad dekryptering särredovisas. email.js 1540–1566, 1590–1597. |
| L1 | Verifierat åtgärdat | Separata motorloggar anger uteblivna prov. Rullande minut provas för lätta, tunga och blandade anrop samt listor. tests/engines.py 1–11, tests/test_correction.cjs 219–246, tests/test_security_center.py 143–149. |
| L2 | Verifierat åtgärdat | Kontrollerade git ls-files och projektkontrollens spärr i tests/test_project.py, sista åtta raderna. Inga byggrester i leveransen. De två historiska filerna i 4cdeb5d är kvar i gammal historik enligt avgränsningen. |

## Kvarstående och nya reproduktioner

För B–E används arbetaren och gränssnittets rena funktioner via Node vm med samma värdar som tests/test_email_hunter.cjs. Grundkvittot har ämnet Kvitto, syntetisk avsändare info@spotify.com, samma aktuella tid och texten ”Ditt abonnemang har förnyats. Debiterat 129 kr per månad.” Använd reviewMessage och sedan reconcile med tom banklista och dagens dagnummer. Alla konton är simulerade.

### A · Medel · H1 och M1 kvarstår vid manuell kopiering

**email.js 635–641, 923–925, 2084–2089 och shield.js 95–117.** I bankkortets redigerbara utkast, skriv ”Referens ” följt av ett syntetiskt testkort med fyra fyrsiffriga grupper. Använd först vanliga blanksteg och sedan hårda blanksteg U+00A0. Upprepa med ”Verifieringskod:” och sex testsiffror respektive ”Lösenord: EXEMPEL”. Ersätt clipboard.writeText med ett lokalt testminne och tryck Kopiera efter varje ändring.

Båda motorerna maskerade vanliga blanksteg. De tre senare texterna kopierades oförändrade. safeText använder strict utan samma normalisering och ordkontroll som describe. Känsliga uppgifter som användaren klistrat in kan därför följa med till urklipp. Normalisera före kopiering, stoppa uttryckliga hemligheter och erbjud en maskerad förhandsvisning. Bevara legitima kundfält och texter om lösenordsåterställning. Testa båda utkaststyperna.

### B · Medel · M2 kvarstår vid identitetskollision

**email.js 1706–1720, 1753–1781.** Lägg till ”Avtalsnummer: ABCDE” i kontot A och ”Prenumerationsnummer: ABCDE” i B. Då blir två olika typer av identitet en grupp. Upprepa med samma avtalsnummer men olika uttryckligt registrerade adresser under example.invalid. Även då fås en grupp. Kontroll med olika avtalsnummer ABCDE och FGHIJ ger två grupper.

Gruppnyckeln tappar identifierartypen och kan gå förbi konfliktkontrollen. Ett gemensamt kort och en manuell status kan då omfatta två avtal. Bevara typ, tjänst och konfliktinformation i gruppnyckeln. Visa osäkra kopplingar separat. Ingen överföring av det andra kontots kundfält till ett utkast visades i provet.

### C · Medel · M3 kvarstår för textdel utan lokalt innehåll

**mail-worker.js 308–311, 325–327, 438–445, 903–910 och email.js 605.** Simulera ett Gmail-svar med en enda text/plain-del, tomt filnamn, ingen disposition för bilaga, body.size 300000, body.attachmentId ”synthetic”, ingen body.data och kort snippet ”Rapport”. Kör Grundlig två gånger.

Första utfallet blev done, count 1, limited 0, skipped 0. Nästa körning återanvände resultatet. En saknad brevtext kan därmed presenteras som fullständigt granskad. Skilj på bifogad fil och ej tillgänglig meddelandetext. Markera begränsad analys när bara ett utdrag finns. Hämta inte bilagor automatiskt.

### D · Medel · M5 kvarstår för alternativa reklamfraser

**mail-worker.js 998–1002, 1057–1065.** Lägg till en separat rad ”Upptäck våra kreditkort idag” eller ”Din förmån: kreditkort utan avgift” i grundkvittot. Båda ger Kredit i stället för Abonnemang. Därmed kan ett verkligt avtal försvinna från översikten. Kräv sakligt stöd för att kreditordet gäller just den aktuella debiteringen. Behåll kontrollfall för verkliga krediter och avbetalningar.

### E · Medel · Nytt fynd om ordningsberoende totalsummor

**email.js 1009–1034, 1150–1151, 2006–2023.** Två separata avtal med olika avtalsnummer och samma pris räknas korrekt till 3 096 kr per år. Två okända identiteter ger två kort och 1 548 kr tills det andra bekräftas. Detta är appens dokumenterade försiktighetsregel.

Lägg nu in tre konton med varsitt grundkvitto. A saknar referens, B har avtalsnummer ABCDE och C har FGHIJ. Kör reconcile på nya kopior av samma poster i två ordningar och summera result.annual i ören.

| Ordning | Utfall | Minst styrkt |
|---|---:|---:|
| A, B, C | 1 548 kr/år | 3 096 kr/år |
| B, C, A | 3 096 kr/år | 3 096 kr/år |

Den första gruppen blir jämförelsepunkt för alla andra. Om den saknar identitet kan båda säkra avtalen få nollbelopp. Räkna först alla distinkta styrkta avtal och bedöm därefter poster med okänd identitet. Testa alla permutationer och upprepa efter manuell bekräftelse, döljning och återställning.

### F · Medel · Nytt fynd om avbruten flik i vänteläge

**email.js 262–285, 391–395, 413, 1239 och mail-queue.js 17, 41.** Låt A slutföra en simulerad sökning och behåll fliken öppen. Öppna B, starta sökning under spärrminuten och avbryt innan första meddelandet. Stäng A. Läs navigator.locks.query() i B efter cirka två sekunder.

B visade avbruten och ofullständig men hade ändå tagit det exklusiva låset i båda motorerna. En väntande begäran dras inte tillbaka. När den får låset sätts lastUse till aktuell tid även om ingen sökning återstår. En tredje flik kan därför behöva vänta en extra minut per avbruten köplats. Avbryt väntande låsbegäran när sista sökningen stoppas, kontrollera reading vid tilldelning och låt återstående kvotpaus baseras på verklig användning.

## Flik- och kvotkontroller

- Två öppna flikar, pågående sökning i A, väntande sökning i B och stängning av A fungerade i båda motorerna. B var inte klar efter 1,5 sekunder och blev klar inom testets 75 sekunder. Detta mäter inte en exakt nedre gräns på 60 sekunder.
- Ny flik efter avslutad sökning och avbrott medan den väntade gav F. Utan Web Locks syntes uppmaningen att bara använda en flik. En aktiv sökning gick att avbryta. Varningen kan inte garantera en gemensam gräns.
- Båda motorerna återhämtade sig efter simulerat HTTP 429 med Retry-After. I separat kombinationsprov följdes 429 av 401 under sökning. Fel konto avvisades, rätt konto återupptog och slutförde två mejl.
- Känd begränsning i email.js 262–285 är att BroadcastChannel saknar historik. När alla tidigare flikar är stängda kan en helt ny flik inte veta tidigare förbrukning. Samordningen är lokal till samma ursprung och appväg. Något faktiskt överskridande hos Google har inte mätts. Ingen verklig token användes.

## Testprotokoll

Linux med Node 24.22.3, Chromium 156.0.8078.79 och Playwright WebKit 26.5. Enbart syntetiska data, lokala testservrar och simulerade Google-svar. Körningarna gjordes på Git-trädet efter bytejämförelsen.

| Prov | Resultat |
|---|---|
| Varje fil i tests/*.cjs körd separat med node | **215 godkända, 0 underkända, 0 överhoppade** |
| python tests/test_project.py | Godkänd. Projektminne, lokala länkar, versioner, skriptintegritet, filterkopior, byggrester och offlinepaket. |
| test_correction_browser.py och test_security_center.py | Godkända i båda motorerna. Bland annat modulfel, kopiering, flikbyte, filgränser, manipulerad cache, återkallelse, minne och nätspärr. |
| test_app.py och test_upgrade.py | Godkända inom respektive motors urval. Appbredder 320, 390 och 820. Startfel vid 390 och 820. |
| test_mail.py normalt och med POLICY_TEST=1 | Godkända i båda. Simulerad OAuth, konto- och sökhantering, sessionsbunden Gmail, separat bankminne, nekad åtkomst och äldre kopia. |
| test_mail.py med SMART_TEST=1 | Godkänd i båda i isolerat laboratorieläge. Låsning, sparande, säkerhetskopia, radering, 1 000 till 50 000 syntetiska poster samt stängd flik med 6 000 återanvända och 50 nya. Detta aktiverar inte beständig Gmail-lagring i leveransen. |
| Extra WebKit-prov | Alla elva äldre Git-versioner från 0.6.1 till tidigare 0.7.6 accepterade korrekt byte till 0.7.6-r2 och avvisade paket med gammal email.js. Separat omladdning lyckades efter avstängning av lokal HTTP-server med aktiv service worker. |

Standardinstallationen saknade ett WebKit-bibliotek. Alla sju körningar upprepades med fungerande lokal WebKit. För extra uppgraderingsprov användes en tillfällig variant av test_upgrade.py som körde Chromium-grenen i WebKit med nätet på. Offlineöppning provades separat. En första variant tog även bort ett popupklick av misstag. Slutlig omkörning med klicket bevarat godkändes. WebKit gav inte CSP-händelser i arbetaren. Testet observerade nekad lokal begäran och inga nätanrop till nekade mål. Säkerhetscentret visade korrekt att orsaken inte kunde verifieras. Chromium gav CSP-händelser.

Egna prov A–F kompletterar de godkända sviterna. De kördes i tillfälliga testvärdar och ingår inte i siffran 215. För in fallen i regressionssviten inför nästa leverans. Ingen fysisk iPhone eller iPad, verklig OAuth, Google-kvot eller faktisk Gmail-innehållshantering har verifierats. Inga betalda anrop eller nya integrationer har införts.

## Nästa kontrollpunkt

Prioritera kopieringsskydd, identitetskonflikter och stabila summor. Rätta därefter ofullständig textanalys, blandade reklamkvitton och väntande fliklås. Kör om A–F och ordinarie sviter före beslut om privata enhetsprov. Behåll tidigare säkerhetsgränser och PR som utkast.
