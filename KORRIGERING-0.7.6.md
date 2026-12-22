# Korrigering efter Codex-granskning · 0.7.6

Granskad commit: af5ee594c46d8a8edc114ebd778f99787843ac6d. Korrigeringscommit: c53ac08. Senare commits ändrar bara dokument. [Codex rapport](CODEX-REVIEW.md) är oförändrad.

Alla tolv fynd är åtgärdade i kod eller testverktyg. **De är inte godkända förrän Codex har verifierat dem.** Endast syntetiska data har använts.

"Före" avser samma testfil mot af5ee59, "efter" mot c53ac08. Testfilen är tests/test_correction.cjs om inget annat anges. Webbläsarprov i tests/test_correction_browser.py och tests/test_security_center.py kördes i Chromium 159, delar även i WebKitGTK 2.52.6.

## Höga fynd

### H1 · Känsliga nummer i uppsägningsutkast

- **Grundorsak:** Filtret letade efter bestämda grupperingar och krävde vissa tecken före numret.
- **Korrigering:** Varje identifierare granskas på sina siffror, utan hänsyn till prefix, bokstäver och avgränsare. Osäkra värden kasseras helt. Kontrollen finns i fyra led: fältuttag i arbetaren, slutstädning av resultatet, mottagning i huvudfliken och utkastets text. Text kontrolleras dessutom vid kopiering, även när användaren själv har skrivit den.
- **Ändrade filer:** shield.js, mail-worker.js, email.js
- **Regressionstest:** fyra tester med prefixet H1, däribland 4 000 slumpade grupperingar. Kopieringsprov i webbläsare.
- **Före / efter:** 3 underkända / godkänt
- **Kvarstående risk:** Cirka 1 procent av slumpmässiga tiosiffriga nummer liknar personnummer och kasseras. Fältet blir då tomt i utkastet. Nummer med 13 eller fler siffror kasseras alltid.
### H2 · Bankskydd vid modulfel

- **Grundorsak:** Bankimporten hämtade maskeringen från e-postmodulen och använde råtext när den saknades.
- **Korrigering:** Bankdelen har en egen inbyggd kopia av filtret. Den självtestas före varje import. Vid fel stoppas analysen och inget från filen visas. Filnamn och kolumnrubriker maskeras också. Bankminnet har en egen spärr mot långa sifferföljder.
- **Ändrade filer:** index.html, shield.js, tools/seal.py, memory.js
- **Regressionstest:** H2-testet och webbläsarprov med blockerad, saknad, skadad och kraschande modul samt skadat filter
- **Före / efter:** underkänt / godkänt i Chromium. Saknad, skadad och kraschande modul även i WebKitGTK
- **Kvarstående risk:** Provet med skadat filter är bara kört i Chromium.
### H3 · Falsk bekräftelse av återkallelse

- **Grundorsak:** Svaret från återkallelsetjänsten ignorerades och en lokalt utgången tid tolkades som bekräftelse.
- **Korrigering:** Bara ett läsbart framgångssvar från Googles återkallelsetjänst ger bekräftelse. Övriga utfall är utgången, ogiltig token eller okänd status, med länk till Googles sida för anslutna appar. Lokal frånkoppling säger uttryckligen att behörigheten hos Google finns kvar. Lokala uppgifter rensas alltid.
- **Ändrade filer:** mail-worker.js, email.js
- **Regressionstest:** två H3-tester med samtidig tokenutgång, nätfel, 400, 503 och oläsbart svar
- **Före / efter:** 2 underkända / godkänt
- **Kvarstående risk:** Om Google inte låter webbläsaren läsa svaret blir status alltid okänd i verkligheten. Det är korrekt men mindre bekvämt. Bör provas på enhet.

## Medelhöga fynd

### M1 · Ofullständig filtrering

- **Grundorsak:** Mappnamn och banktext gick genom ett svagare filter med färre ord och etiketter.
- **Korrigering:** Samma filter för mejl, mappnamn, tjänstenamn, domäner, banktext, filnamn och utkast. Fler svenska varianter av koder, lösenord och kontoetiketter.
- **Ändrade filer:** shield.js, mail-worker.js, email.js, index.html
- **Regressionstest:** två M1-tester
- **Före / efter:** 2 underkända / godkänt
- **Kvarstående risk:** Koder utan förklarande ord kan inte kännas igen.
### M2 · Svagt underlag förenade konton

- **Grundorsak:** Belopp och tid räckte för att låna ett avtal, och kort utan identitet slogs alltid ihop.
- **Korrigering:** Två brevlådor kopplas bara av ett gemensamt avtals-, prenumerations-, transaktions-, order- eller fakturanummer på minst fem tecken, eller av samma avtalsidentitet. Motstridiga nummer stoppar kopplingen. Osäkra kopior visas som separata kort med förklaring och räknas inte två gånger förrän användaren bekräftar dem. Egna val gäller bara det egna kortet.
- **Ändrade filer:** email.js
- **Regressionstest:** tre M2-tester
- **Före / efter:** 2 underkända / godkänt
- **Kvarstående risk:** Två verkliga avtal med samma pris i olika konton räknas som ett tills användaren väljer Bekräfta. Summan kan då vara för låg, vilket står på kortet.
### M3 · Avkortade mejl

- **Grundorsak:** Storleksgränserna kapade texten utan att det märktes.
- **Korrigering:** Alla gränser märker mejlet som begränsat analyserat. Början och slutet analyseras, eftersom kvittouppgifter ofta ligger sist. Ett negativt resultat sparas aldrig som fullständigt. Kontoraden anger antalet i stället för "Komplett", och berörda kort har en varning.
- **Ändrade filer:** mail-worker.js, email.js
- **Regressionstest:** tre M3-tester
- **Före / efter:** 3 underkända / godkänt
- **Kvarstående risk:** Uppgifter mitt i mycket långa mejl kan fortfarande missas, men det syns.
### M4 · Missad domänkunskap

- **Grundorsak:** Bortval sparades utan att kunna omprövas.
- **Korrigering:** Bortval sparas med domän. De omprövas när domänen får en verklig träff, både i samma körning och i senare sökningar. Domänkunskap hämtas även från återanvända träffar i sessionen.
- **Ändrade filer:** mail-worker.js
- **Regressionstest:** två M4-tester
- **Före / efter:** 2 underkända / godkänt
- **Kvarstående risk:** Omläsning kostar kvot för de berörda mejlen.
### M5 · Reklam dolde förnyelser

- **Grundorsak:** Kreditord någonstans i mejlet gick före den personliga betalningen.
- **Korrigering:** När mejlet har en egen betalning eller avtalsbekräftelse bedöms övriga kategorier bara på meningar som inte är erbjudanden. Kostnaden hämtas inte från kredit- eller erbjudandemeningar.
- **Ändrade filer:** mail-worker.js
- **Regressionstest:** två M5-tester med nio sidfötter samt verklig kredit och avbetalning
- **Före / efter:** 1 underkänd av 2 / godkänt
- **Kvarstående risk:** Bedömningen är språklig och kan missa ovanliga formuleringar. Ett mejl som både förnyar ett abonnemang och beskriver en verklig kredit klassas fortsatt som kredit.
### M6 · Sessionsval blev bestående

- **Grundorsak:** Samma lista användes för sessionen och bankminnet.
- **Korrigering:** Skilda listor. "Spara för sessionen" når aldrig minnet. "Spara även i bankminnet" är en egen knapp som bara syns när bankminnet är på. Kontokopplingen sparas aldrig. Uppdelade serier stannar också i sessionen.
- **Ändrade filer:** email.js, index.html
- **Regressionstest:** M6-testet och webbläsarprov som läser det dekrypterade minnet
- **Före / efter:** underkänt / godkänt i Chromium
- **Kvarstående risk:** Namn som redan sparats av en tidigare testversion ligger kvar tills serien återställs eller minnet raderas.
### M7 · Falskt grönt i säkerhetscentret

- **Grundorsak:** Alla fel tolkades som spärr och en tom lista som godkänd.
- **Korrigering:** Fyra lägen: Verifierat, Underkänt, Kunde inte verifieras och Inte testat. Nätspärren kräver en CSP-händelse. Offlinepaketet kontrolleras fil för fil mot hashvärden och mot sidans egna SRI-värden. Bankminnets format och dekryptering redovisas var för sig.
- **Ändrade filer:** email.js, mail-worker.js, sw.js, index.html
- **Regressionstest:** M7-testet och webbläsarprov med ändrad, ofullständig och tom cache
- **Före / efter:** underkänt / godkänt
- **Kvarstående risk:** WebKit anger ingen orsak i arbetare. Där visas "Kunde inte verifieras", trots att spärren fungerar i provet.

## Låga fynd

### L1 · Testernas täckning

- **Grundorsak:** Loggen skilde inte mellan motorer och köprovet använde bara lätta anrop.
- **Korrigering:** Motorn väljs med ENGINES. Uteblivna prov skrivs ut som INTE KÖRT. Köprovet körs med lätta, fullständiga och blandade anrop samt listor och mäter högsta förbrukning per rullande minut.
- **Ändrade filer:** tests/engines.py och berörda testfiler
- **Regressionstest:** fyra L1-tester
- **Före / efter:** godkända även före, eftersom kön höll gränsen / godkänt
- **Kvarstående risk:** Playwrights WebKit kunde inte köras här.
### L2 · Byggrester i historiken

- **Grundorsak:** Två kompilerade Python-filer följde med i 4cdeb5d och togs bort i cdd990e. Överlämningen beskrev det ofullständigt.
- **Korrigering:** .gitignore är kvar och tests/test_project.py stoppar byggrester, paket, säkerhetskopior och loggar i Git-trädet. Historiken är inte omskriven.
- **Ändrade filer:** tests/test_project.py
- **Regressionstest:** test_project.py
- **Före / efter:** kontroll saknades / godkänt
- **Kvarstående risk:** Filerna och lokala sökvägar finns kvar i den gamla historiken. Codex fann inga privata uppgifter i dem.

## Gmail-kvot mellan flikar

Codex påpekade att varje flik hade en egen räknare. Två flikar kunde därför tillsammans överskrida 6 000 enheter per minut. Nu får bara en flik i taget läsa mejl. Nästa väntar tills en minut har gått sedan den förra använde kvoten, och visar att den väntar. Provat i Chromium med två flikar där den första stängs.

Kvarstår: en flik som öppnas först efter att en annan har stängts vet inget om dess förbrukning. Olika enheter och webbläsare kan inte samordnas. Då gäller Googles egna kvotsvar och den befintliga väntetiden. Webbläsare utan Web Locks visar en uppmaning att använda en flik.

## Övrigt

- Offlinepaketet har fått cachenamnet 0.7.6-r2, så att den som provat den tidigare 0.7.6 inte får blandade filer. Uppgradering från cdd990e är testad.
- Ett av de 189 äldre testerna är ändrat: det krävde 401 som bekräftelse på återkallelse, vilket H3 underkände.
- Syntetisk testdata i tests/mock-mail.js har fått ett längre ordernummer, eftersom O-44 inte längre räknas som stark referens.
- Den syntetiska mätningen med 1 000 och 6 000 mejl ger samma träffar, anrop och enheter som före korrigeringen.
