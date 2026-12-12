# SubFinder AI 0.6 – Email Hunter

Bas är main vid 1a9eae2 (0.5). Separat granskningsgren är codex/email-hunter-0.6. Ingen driftsättning ingår.

**Riktiga Gmail- och Microsoft-anslutningar är inte verifierade.** Alla testkonton och mejl är syntetiska. Klient-ID:n lämnas tomma i Git. Se [OAUTH.md](OAUTH.md) för registrering, säkerhetskrav, kostnader och testinstallation. Bankdelen fungerar utan dessa inställningar.

## Vad som har ändrats

- Email Hunter har egna kontorader, sökknappar och status per konto. Flera konton från samma leverantör kan anslutas. Samma adress hos samma leverantör ersätter sin gamla session. Inget fast kontotak i gränssnittet. Webbläsarens minne, workers, leverantörernas kvoter och samtyckesregler begränsar användningen.
- Användaren väljer senaste 30, 90 eller 365 dagar eller all tillgänglig historik. Varje sökning ersätter det kontots föregående träffar. Avbruten sökning kan visa delresultat. Koppla från, Rensa e-post, Rensa allt eller lämna sidan för att rensa. Ny bankimport ersätter tidigare utdrag och matchar om befintliga mejlträffar.
- Gmail använder messages.list med includeSpamTrash=true utan etikettfilter, datumvillkor vid begränsad period och messages.get med format=full. Etiketter visas med meddelandet. Arkiv härleds när inkorg, skräppost, papperskorg och skickat saknas. Microsoft Graph traverserar mappträdet på djupet inklusive undermappar. junkemail, deleteditems, sentitems och drafts slås upp uttryckligen även när de har lokala namn. Utkast undantas. Graph använder den vanliga brevlådan, inte en separat Online Archive.
- Båda adaptrarna följer sidindelning, håller en sekventiell kö per konto och avbryter vid upprepad sidlänk. Tillfälliga fel och kvotfel får högst fyra nya försök med växande väntetid, slumpmässig förskjutning och Retry-After. Väntetid över två minuter rapporteras som kvotstopp. Avbryt stoppar väntan och API-anrop. Utgången åtkomst kräver ny inloggning.
- Gmail och Microsoft är de enda aktiverbara adaptrarna. Framtida stöd för iCloud och Yahoo kräver eget godkänt läsflöde och tester.

## Hur en träff bedöms

Regler för svenska och engelska läser ämne och text lokalt. Träfftyper är bekräftelser, kvitton, fakturor, provperioder, förnyelser, avslut och prisändringar. Kända varumärken, avsändardomän, förmedlare och vissa uttryckliga säljarfält ger ledtrådar. Samma tjänst eller domän visas i ett gemensamt kort med källkonton, mappar, datum och skäl. Lika händelser och källor samlas. Det gör att två äkta abonnemang på samma tjänst kan behöva särskiljas manuellt.

En bankmatchning kräver samma belopp i öre, högst fyra dagars skillnad och namn, domänord eller förmedlare som passar. Flera möjliga bankrader ger ingen säker koppling. Även en enstaka relevant debitering kan ge stöd. Inga e-postbelopp läggs till i bankens totalsumma och inga manuella bankval ändras. Appen kombinerar inte flera historiska bankfiler permanent.

- **Aktivt** kräver en tillräckligt ny bekräftelse, förnyelse eller återkommande betalningssignal med entydig bankmatchning inom de senaste 370 dagarna. Det är en uppskattning, inte ett intyg om aktivt avtal.
- **Avslutat** kräver att senaste användbara statushändelse anger avslut och har domänstöd eller bankmatchning. Ett bekräftat avslut kan ha ett senare slutdatum.
- **Möjligt** används annars. Skräppost, papperskorg, skickat, misstänkta texter och vissa domänavvikelser märks som osäkra och får inte ensamma styrka en bankkoppling eller status.

Reglerna autentiserar inte avsändare. Förfalskade brev kan missas eller ge falska träffar. Ett brev kan innehålla flera produkter, valutor, belopp, offerter eller citerade äldre brev. Analysen använder en begränsad mängd text, första igenkända SEK-belopp och prioriterade händelser. Stora MIME-delar, andra teckenkodningar och information som bara finns i bilagor kan missas. Raderade objekt som leverantören inte längre tillhandahåller kan inte återskapas.

## Integritet och säkerhet

Banken körs på huvudsidan med connect-src 'none'. Ingen bankrad skickas till worker, OAuth eller externa API:er. Avgörande nätverkskontroll i den separat laddade workern är en fast adresskontroll före fetch. Se även rekommenderad extra HTTP-policy i OAUTH.md. API-förfrågningar använder no-store, credentials omit, no-referrer och förbjuder omdirigeringar. Inga lösenord, klienthemligheter, uppdateringstoken, privata testuppgifter eller spårning behövs.

Google Identity Services används bara i separat anslutningsflik. Microsoft använder PKCE och behörigheterna Mail.Read och User.Read. Åtkomsttoken och resultat finns i minnet. Mejlinnehåll används inte som HTML, skript, URL eller formulär. Workern hämtar inte bilagor separat, öppnar inga länkar och renderar inga bilder. API-svar kan innehålla inbäddade MIME-data. Ämne och brödtext skickas inte vidare till huvudsidan. Tjänst, domän, datum, belopp och källor finns i minnet under analysen.

PWA-cachen 0.6.0 innehåller sju statiska resurser, inklusive email.js och mail-worker.js. Inga autentiseringssidor, API-svar eller bankfiler ingår. Lokala integritetshashar och innehållssäkerhetspolicyn är uppdaterade. Offline kan bankdelen användas efter installation. E-post kräver nätverk. Ingen garanti om radering av operativsystemets minne, leverantörens sessioner eller webbläsarens egna data.

## Testprotokoll

Playwright på Linux, Chromium 156.0.8078.79 och WebKit 26.5. E-posttestet ersätter leverantörernas autentisering och API-transport i en temporär testkopia. Ingen produktionsväxel för testinloggning. Webbläsartesterna blockerar oväntade externa anrop. Inga riktiga token, bankutdrag eller konton används.

| Kontroll | Resultat |
|---|---|
| Bankregression vid 320, 390 och 820 CSS-pixlar | 6 körningar, 42/42 importfall i sju syntetiska CSV-, XLSX- och ZIP-varianter |
| Tidigare analys, manuella val, besparingar, säkerhetshashar och tomma klient-ID:n | Godkänt i båda motorerna |
| Offline, cacheinnehåll och byte från simulerad 0.5-cache | Godkänt i Chromium vid tre bredder |
| Simulerade OAuth-flöden, två Gmail-konton och Microsoft samtidigt | Godkänt i Chromium och WebKit vid 390 pixlar |
| Gmail-etiketter, skräppost, papperskorg, arkiv, kampanjer, skickat, Graph-undermappar och sidindelning | Godkänt med syntetiska svar |
| Svensk och engelsk text, falska kvitton, bild och bilaga, dubbletter, PayPal med Spotify, upprepad bankimport | Godkänt. En gemensam Spotify-träff, oförändrade banksummor |
| 30 dagar och all historik, avbrott, 401, 429 med omförsök och lång Retry-After, frånkoppling och rensning | Godkänt med simulerade svar |
| Fem avgränsade Node-tester | Godkänt för adresskontroll, pagineringscykel, MIME, falsk förmedlare och säljarfält hos Stripe |

## Reproduktion

Kör från projektroten med Python 3, Node 22 eller senare och Playwright. Testverktygen krävs inte för appen.

```sh
python -m pip install playwright openpyxl XlsxWriter
python -m playwright install chromium webkit
python tests/test_app.py
python tests/test_mail.py
node tests/test_security.cjs
```

Variabeln CHROMIUM kan peka på systemets Chromium. I denna miljö användes tillfälliga bibliotek för WebKit och överhoppad automatisk värdkontroll.

## Före produktionsgodkännande

1. Kontrollera OAuth-registrering, tillåten användning, integritetsinformation och verifiering. Prova separata, godkända testkonton med påhittade brev. Kontrollera scopes, nekat samtycke, organisationspolicy, tokenutgång, återkallelse, API-kvoter, stora brevlådor och verkliga mappformat. Testa utan att logga hemligheter.
2. Verifiera popup, BroadcastChannel, webbläsarens integritetsskydd och installerad PWA på fysisk iPhone och iPad. Testa återgång till appen, sidbyte, avbrott och uppgradering. Kontrollera anonymiserade Handelsbanken-filer och manuellt granskade positiva och negativa träffar.
3. Granska värdens HTTP-rubriker och nätverkstrafik. Kör en oberoende säkerhetsgranskning före extern utrullning. Enbart simulerade anrop bevisar varken faktisk leverantörskompatibilitet eller träffsäkerhet i verklig e-post.
