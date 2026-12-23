# Korrigeringsomgång 3 · 0.7.6

Underlag: [Codex slutgranskning](CODEX-SLUTGRANSKNING-0.7.6.md) på d9d46956294de1aa8d5bc39cf6bb4e395ec4d14e. Korrigeringscommit: **7c1f553**. Senare commits ändrar bara dokument. Tidigare granskningsrapporter är oförändrade.

Alla sex fynd A–F är åtgärdade i kod. **De är inte oberoende verifierade.** Endast syntetiska data har använts. "Före" avser tests/test_round3.cjs mot d9d4695.

## A · Kopieringsskydd

- **Grundorsak:** Kopieringen använde en svagare kontroll än mappnamn och mejl. Hårda blanksteg, andra siffertecken och ord som "Lösenord" hanterades inte. Markera och kopiera direkt i rutan kontrollerades inte alls.
- **Korrigering:** En gemensam slutkontroll, `Shield.check`, för all text som visas i utkast eller kopieras. Den skriver om alla Unicode-siffror, blanksteg, bindestreck och osynliga tecken, och granskar siffror även över radbrytningar. Lösenord, koder, CVC, PIN och nycklar tas bort som värden, medan meningar om glömt lösenord består. Hittas något kopieras ingenting. I stället visas en maskerad förhandsvisning som användaren kan godta. Båda utkasttyperna skapas av samma funktion. Den omfattar knappen, kortkommandon, klipp ut och dra och släpp.
- **Ändrade filer:** shield.js, email.js, index.html
- **Tester:** fem tester med 17 skrivsätt för kortnummer, 31 hemligheter och 18 legitima texter. Webbläsarprov av båda utkasttyperna i Chromium, mejlutkastet även i WebKitGTK
- **Före / efter:** 5 av 5 underkända / godkända
- **Kvarstående begränsningar:** En hemlighet utan förklarande ord, till exempel bara "hund123", kan inte kännas igen. Operativsystemets egna delningsfunktioner och skärmbilder styrs inte av appen.

## B · Avtalsidentitet

- **Grundorsak:** Gruppnyckeln innehöll bara värdet, inte typen, och adresskonflikter prövades inte när numret var lika.
- **Korrigering:** Identiteten består av tjänst, typ, värde och konto. Brevlådor slås bara ihop av samma typ och värde, eller av samma betalningsreferens utan konflikt. Olika registrerade adresser eller nummer av samma typ håller korten isär. Kan en tredje brevlåda höra till flera av dem hålls även den isär och märks. Adressbyte i samma brevlåda räknas fortfarande som samma avtal. Resultatet och nycklarna är oberoende av ordningen.
- **Ändrade filer:** email.js
- **Tester:** fem tester, alla typkombinationer och permutationer
- **Före / efter:** 5 av 5 underkända / godkända
- **Kvarstående begränsningar:** Ett avtal som visas med olika nummer i två brevlådor kan inte kännas igen som samma.

## C · Innehållsstatus

- **Grundorsak:** Ett attachment-ID tolkades alltid som en bilaga. Gmail använder det även för långa meddelandetexter.
- **Korrigering:** Bara filnamn eller uttrycklig bilagemarkering räknas som bilaga. Varje mejl får en status: fulltext, avkortad, förhandsvisning, otillgänglig eller tom. Alla utom fulltext och tom räknas som begränsad analys, visas i kontoraden och återanvänds aldrig som fullständigt negativa. Vid flera alternativ räcker det att ett är fullständigt läst. Inget hämtas separat. Microsofts snabbläge, som bara läser förhandsvisningar, märks också.
- **Ändrade filer:** mail-worker.js, email.js
- **Tester:** femton tester, varje fall körs två gånger
- **Före / efter:** 9 av 15 underkända / godkända
- **Kvarstående begränsningar:** Texter som Gmail lagrar separat läses inte. Användaren ser antalet och kan öppna originalet.

## D · Reklam och kredit

- **Grundorsak:** Reklam kändes igen på sin formulering, så varje ny fras krävde ett nytt undantag.
- **Korrigering:** Bevisbördan är omvänd. Har mejlet en egen abonnemangsbetalning krävs en mening där krediten själv är debiterad, eller där användarens egen skuld eller kreditgräns anges med belopp. Motsvarande gäller delbetalning och engångsköp. Kreditkort som betalsätt räknas inte. Priset hämtas från meningen som beskriver debiteringen, så belopp i reklam varken ändrar eller upphäver det.
- **Ändrade filer:** mail-worker.js
- **Tester:** fyra tester med 32 reklamfraser på svenska och engelska, före, efter och i samma stycke som betalningen, samt tio verkliga krediter, delbetalningar och engångsköp
- **Före / efter:** 2 av 4 underkända / godkända
- **Kvarstående begränsningar:** Bedömningen är språklig. Ett brev som både förnyar ett abonnemang och anger användarens skuld klassas fortsatt som kredit.

## E · Kostnadssumma

- **Grundorsak:** Första kortet i listan blev jämförelsepunkt för de övriga, även när det saknade identitet. En oklar bankserie kunde dessutom nolla flera styrkta avtal.
- **Korrigering:** Styrkta avtal räknas först. Därefter bedöms kort med oklar identitet, i en ordning som inte beror på analysen. De räknas inte om ett styrkt avtal med samma tjänst och belopp finns, annars räknas ett av dem. Egna val går före: ett bekräftat kort räknas, ett dolt räknas inte och tränger inte undan andra, och ett avslutat avtal återuppstår inte via en osäker kopia. Finns fler styrkta avtal än bankserier räknas avtalen. Osäkra belopp visas på en egen rad.
- **Ändrade filer:** email.js
- **Tester:** tretton tester, samtliga permutationer, bekräftelse, döljning, återställning och bankserier. Codex fall ger 3 096 kr per år i alla sex ordningar
- **Före / efter:** 8 av 13 underkända / godkända
- **Kvarstående begränsningar:** Två verkliga avtal utan nummer i olika konton räknas som ett tills användaren bekräftar. Beloppet syns då som osäkert. Olika pris behandlas som olika avtal.

## F · Fliklås och kvot

- **Grundorsak:** En väntande begäran drogs aldrig tillbaka. Pausen var alltid en minut, oavsett verklig förbrukning.
- **Korrigering:** Begäran avbryts när sista sökningen stoppas. När låset tilldelas kontrolleras att en sökning fortfarande pågår. Låset lämnas direkt när arbetet är klart. Varje beviljat anrop rapporteras till andra flikar med tid och kvotvikt, aldrig konto. Kön räknar ut exakt när nästa anrop ryms inom 6 000 enheter per rullande minut. En ny flik frågar öppna flikar om den senaste minuten.
- **Ändrade filer:** mail-queue.js, email.js
- **Tester:** fyra köprov samt webbläsarprov med tre flikar, upprepade avbrott, stängning och kvotpaus i Chromium
- **Före / efter:** 4 av 4 underkända / godkända
- **Kvarstående begränsningar:** Olika webbläsare, profiler och enheter kan inte samordnas. Har alla flikar stängts är historiken borta. Flikar med olika Gmail-konton delar av försiktighet samma gräns. I de fallen gäller Googles egna kvotsvar och väntetider. Webbläsare utan Web Locks visar en uppmaning att använda en flik.

## Samlat testresultat

| Prov | Resultat |
|---|---|
| Node | 261 av 261. De 215 tidigare är oförändrade, 46 är nya. 33 av de 46 faller mot d9d4695, övriga skyddar beteende som redan höll |
| test_app, test_mail med POLICY_TEST och SMART_TEST, test_security_center, test_correction_browser, test_round3_browser | Godkända i Chromium 159 |
| test_upgrade, tolv äldre byggen inklusive d9d4695 | Godkänt i Chromium 159 |
| test_webkitgtk | Godkänt i WebKitGTK 2.52.6 |
| Playwrights WebKit | **Inte kört.** Motorn är blockerad i Claudes miljö. Codex bör köra sviterna |
| Fysisk enhet, verklig Gmail | **Inte provat** |

Två webbläsarprov från förra omgången är ändrade. Kopiering av känslig text ska nu stoppas i stället för att maskeras tyst, och en flik ska inte vänta en minut när kvot finns kvar.

Den syntetiska mätningen med 1 000 och 6 000 mejl ger samma träffar, anrop och kvotåtgång som tidigare. Offlinepaketet heter 0.7.6-r3.
