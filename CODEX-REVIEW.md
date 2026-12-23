# Oberoende granskning av SubFinder AI 0.7.6

**Publiceringsstopp.** Tre höga, sju medelhöga och två låga fynd. Inga kritiska fynd identifierade. Behåll [PR 12](https://github.com/lapaal84/subfinder-ai/pull/12) som utkast mot `codex/smart-memory-0.7.5`. H1–H3 måste rättas och omtestas innan publicering. Granskningen ändrar endast denna rapport.

## Leveranskontroll

- Bas 115c80553f60539a82a9e5649774a3afbc17bf8e, kod 4cdeb5d, granskat huvud cdd990e4bd439730d8c5ef58e0c8d68fc42d3636. Radnummer avser detta huvud. Sex commits, 42 ändrade filer, 2 212 tillagda och 201 borttagna rader.
- SHA-256 för Git-paketet `9faf3c6db8f9a5fc1fe3211d1f7f811fe2341e3651ee82e29c34cf9a09522531`. ZIP `86cedba3f8bdc42b17a7b6e118433132dfbfd6443b411b393f5da41eba61ca33`.
- Godkända kontroller med `git bundle verify`, hämtning med `fetch.fsckObjects=true`, `git fsck --strict` och jämförelse med basgrenen. ZIP passerade CRC- och dubblettkontroll. Alla 88 filsökvägar och filinnehåll matchade Git byte för byte. Appfilerna motsvarar kodcommitten. Kontrollen visar överensstämmelse mellan leveranserna. Upphovsmannens identitet är inte kryptografiskt styrkt.
- Underlag utöver diffen var [överlämning](CLAUDE-HANDOVER.md), ursprungligt uppdrag nedan, [säkerhetsgranskning](SAKERHET-0.7.6.md), [hotmodell](HOTMODELL.md) och [leverantörens tester](TESTRESULTAT-0.7.6.md).

## Oberoende körningar

Endast syntetiska data. Linux, Node 24.22.3, Playwright 1.62.0, Chromium 156.0.8078.79 och WebKit 26.5. Kör varje CJS-fil direkt för att räkna enskilda fall.

| Kontroll | Utfall |
|---|---|
| `for f in tests/*.cjs; do node "$f" || exit 1; done` | 189 godkända, 0 underkända i tio filer. 149 tidigare och 40 tillkomna. |
| `python tests/test_project.py` | Godkänd |
| test_app.py, test_upgrade.py | Godkända i båda motorerna inom respektive skripts urval. Appbredder 320, 390 och 820. Startfel och bankanalys vid 390 och 820. Historiska uppgraderingar och skadat paket i Chromium. |
| test_mail.py, även med POLICY_TEST=1 respektive SMART_TEST=1 | Godkända i båda. Simulerad OAuth, konton, Gmail-spärr, bankminne, äldre kopia och separat laboratorieläge med 6 000 återanvända och 50 nya. Laboratorieläget är inte en produktionsfunktion. |
| test_security_center.py | Godkänd i båda med begränsningen L1. |
| Extra WebKit-kontroll | Aktiv service worker för 0.7.6. Stängde den lokala HTTP-servern och laddade om appen. E-postmodulen blev redo. Playwrights eget offlineläge gav internt fel i WebKit. |
| Extra köprov | Upprepade testsimuleringen på rad 119–135 med 900 anrop à 60 samt omväxlande 20/60 i både kö och mätning. Högst två samtidiga i dessa körningar, högst 6 000 enheter per rullande minut. |

WebKit kördes separat efter komplettering av tillfälliga systembibliotek. För skript med hårdkodad motorlista begränsades körningen till WebKit utan ändrade testvillkor. I en separat instrumenterad WebKit-arbetare misslyckades försök mot lokalt manifest, data-URL, Gmail-uppladdning och tokenväg. Profil och återkallelse gick att anropa utan autentiseringsuppgifter. Inga CSP-händelser registrerades i arbetaren. Andra nätfel kan därför inte uteslutas som förklaring till nekade anrop.

[Googles kvottabell](https://developers.google.com/workspace/gmail/api/guides/quotas) anger 6 000 enheter per användare och 1 200 000 per projekt och minut i den nya modellen. Köprovet gäller en kö i en flik. Flera flikar delar inte denna räknare. Projektets verkliga tilldelning, fysisk Safari, verkligt Google-samtycke och faktisk återkallelse har inte verifierats.

Bankminnets kryptering, fel lösenfras, ändrad kopia, filgränser, låsning och sessionsgräns för Gmail täcks av syntetiska kontroller. Inget belägg för automatisk överföring av de känsliga testvärdena hittades. Fynden nedan gäller även lokala visningsytor, manuellt kopierade utkast och felaktiga besked. Godkända befintliga tester täcker inte alla dessa fall.

## Reproduktion och åtgärder

Använd Node-värdarna i tests/test_email_hunter.cjs och tests/test_shield.cjs. Med **grundkvitto** avses reviewMessage med aktuellt datum, ämnet Kvitto, testavsändaren info@spotify.com och texten ”Ditt abonnemang har förnyats. Debiterat 129 kr per månad.” Lägg till angivna fält på ny rad. Använd enbart testnumren i email.js rad 1369.

### H1 · Hög · Skyddade nummer i uppsägningsutkast

**shield.js 30–45, 58–65, mail-worker.js 615–638, 906, email.js 627–631, 1476–1483, 1635–1648.** Maskningen beror på gruppering och tecken före numret. En användare kan oavsiktligt lämna ut hela numret vid kopiering.

**Reproducerat.** Sätt Kundnummer till testkortet grupperat 4-8-4 med bindestreck. Upprepa med testpersonnumret föregånget av DEMO- direkt intill numret. I båda fallen finns värdet i fields, mayDraft tillåter utkast och cancellationText efter draftFields innehåller hela värdet.

**Rätta** genom att kontrollera normaliserade sifferföljder i varje identifierare oberoende av prefix och avgränsare. Kassera hela osäkra fält och kontrollera sluttexten före visning och kopiering.

### H2 · Hög · Bankskydd försvinner vid modulfel

**index.html 553–555, 613, 616, 660, 679 och email.js 1851–1854.** Importen använder råtext när safeDescription saknas. Ett separat fel i e-postmodulen kan exponera kortnummer i bankvyn.

**Reproducerat i WebKit.** Använd ny kontext utan service worker. Avbryt laddningen av email.js. Importera CSV med rubrik `Datum;Text;Belopp`, sju månatliga rader januari–juli 2026, text SPOTIFY följd av testkortets fyra blankstegsseparerade grupper och belopp −99. Hela numret visas i #results. Kontroll med laddad modul maskerar det.

**Rätta** genom att göra maskningen till en obligatorisk del av bankmodulen. Om den saknas ska råtext varken visas eller sparas. Lägg till kontrollen i startfelstesterna.

### H3 · Hög · Falsk bekräftelse av återkallad Google-åtkomst

**mail-worker.js 135, 148, 160–164, 721–740, email.js 206–218.** POST-resultatet ignoreras. Lokal utgångstid kan därefter tolkas som bekräftelse från Google. Användaren kan lämna ett behörighetsmedgivande aktivt i tron att det upphört.

**Reproducerat.** I simulate, sätt giltighet till Date.now()+50 ms. Låt återkallelseanropet vänta 80 ms och kasta TypeError för nätfel. Skicka revoke. Utfallet blir confirmed med noll profilanrop. Även ett ogiltigt åtkomsttoken säger för lite om hela medgivandet.

**Rätta** genom att skilja lokal frånkoppling, ogiltig token och bekräftat svar från återkallelsetjänsten. Kräv läsbart framgångssvar för bekräftelse. Visa annars okänd status och vägledning till Googles anslutningssida. Rensa lokalt i samtliga fall.

### M1 · Medel · Ofullständig filtrering av koder och kontoetiketter

**shield.js 36–53, mail-worker.js 608–613, email.js 533, 1851–1854, index.html 554.** Källmetadata och banktext kan visa känsliga värden.

**Reproducerat.** Grundkvitto med mappnamnet OTP följt av kolon och sex nollor behåller hela etiketten. safeDescription lämnar Verifieringskod följt av kolon och sex nollor samt Konto följt av kolon och ett syntetiskt 4-7-nummer oförändrade. Kontonummer maskeras. Även ”Lösenord är DEMO” passerar mejlurvalet. Detta sista prov visar inte att lösenordet hamnar i utkastet.

**Rätta** med gemensamt skydd även för mappnamn, svenska varianter och kontouppgifter. Testa både returdata och visade värden.

### M2 · Medel · Svagt underlag förenar två kontons avtal

**email.js 1522–1543, 1553–1581, tests/test_email_hunter.cjs 225–234.** En träff kan ärva det andra kontots avtal. Två kostnader kan bli en och manuella val kan få för stor räckvidd.

**Reproducerat.** Kör groupSubscriptions på två grundkvitton vid samma tid i olika brevlådor. Första har Avtalsnummer TEST-A och Ordernummer TEST-ALFA, andra endast Ordernummer TEST-BETA. Resultatet blir en grupp med samma avtalskoppling. Kontospecifikt utkast är en separat kontroll.

**Rätta** genom att kräva gemensam stark identifierare över kontogränsen. Visa osäkra kopior separat när orderreferenser skiljer sig och avtal inte kan styrkas.

### M3 · Medel · Avkortat mejl räknas som färdiganalyserat

**mail-worker.js 228–250, 347–353, 610, 790, 803–804, email.js 467–493.** Ett missat abonnemang återanvänds som negativt resultat utan varning.

**Reproducerat.** Simulera en enda textdel med 80 005 x följda av radbrytning och grundkvittots betalningstext, utan ämne eller förhandsvisning. Kör full två gånger. Båda ger done, count 1, skipped 0, ingen träff och totalt ett innehållsanrop.

**Rätta** genom att behålla storleksgränserna, markera begränsad analys och undvika fullständig negativ cachepost för avkortat innehåll.

### M4 · Medel · Smart sökning missar ny domänkunskap

**mail-worker.js 323–329, 356–382, 434–435, 798.** Tidigare bortval gäller även när senare underlag skulle motivera full läsning.

**Reproducerat.** Första smart-sökningen inventerar A, inga riktade träffar. Använd okänd domän studio.invalid, tomt ämne, förhandsvisning ”Rapport från veckan” och grundkvittots text längre ned. Andra sökningen inventerar B och A med B som riktad träff från samma domän. Endast A:s metadata och B:s fulltext hämtas totalt. A återanvänds som bortvald.

**Rätta** genom att koppla bortval till domän och analysunderlag. Ompröva dem när domänen får stöd och återför även domäner från återanvända positiva träffar.

### M5 · Medel · Reklamfot kan dölja förnyelse

**mail-worker.js 863–865, 921–929.** Kreditord i separat reklam får företräde framför personlig betalningsbekräftelse. Abonnemang och uppsägningshjälp försvinner.

**Reproducerat.** Lägg ”Skaffa ett kreditkort idag” efter grundkvittot. Utfallet blir Kredit och mayDraft nekar utkast. Jämför samma kvitto utan sidfot.

**Rätta** genom att koppla kreditindikatorer till rätt betalningsstycke och testa blandade brev med verklig kredit respektive reklamfot.

### M6 · Medel · Sessionsval kan bli bestående

**email.js 738–744, 1161–1178.** ”Spara för sessionen” lagrar namn och status i den krypterade bankdelen när bankminnet är valt. Kontovalet utelämnas. Användaren får fel besked om lagringstiden.

**Kodkontroll och testfall.** Aktivera bankminne, namnge en syntetisk serie och välj status via sessionsknappen. Inspektera state(s).bank före kryptering. manual innehåller name och kind.

**Rätta** med ett verkligt sessionsval eller ett separat tydligt val för bestående namn och klassificering.

### M7 · Medel · Säkerhetscenter kan ge falskt grönt besked

**email.js 1364–1367, 1379–1395.** Alla fetch-fel godtas som nätspärr. En tom cachelista godtas av filkontrollen. Kontroll av bankformatet visar endast struktur. En användare kan överskatta skyddet.

**Kodkontroll och testfall.** Simulera en aktiv controller, caches.keys som returnerar tom lista och fetch som avvisas av nätfel. Båda delkontrollerna returnerar sant även utan belägg för CSP eller installerade filer.

**Rätta** med resultatet ”kunde inte verifieras” vid tvetydiga fel. Kontrollera förväntad filuppsättning och skilj formatkontroll från autentiserad dekryptering.

### L1 · Låg · Testnamn och logg överdriver täckningen

**tests/test_security_center.py 120–135, tests/test_app.py 40, 49, 198, tests/test_upgrade.py 53, tests/test_email_hunter.cjs 119–135.** WebKit kan rapportera godkänd nätspärr trots Chromium-villkor. Kvottestet nämner fulla svar men matar bara in kostnad 20. Det försvårar regressionsbedömning.

**Reproducerat.** Kör med ENGINES=webkit för säkerhetscentret och jämför slutraden med motorvillkoret. Kontrollera enqueue och units i köprovet. Se de kompletterande körningarna ovan.

**Rätta** med separata utfall per motor, uttrycklig markering av uteblivna prov och parametrisering för lätta, fulla och blandade svar.

### L2 · Låg · Byggrester i historiken

**CODEX-REVIEW.md rad 4 i cdd990e, tests/__pycache__ i 4cdeb5d (binärfiler).** Två kompilerade Python-filer togs bort efter kodcommitten. Uppgiften om enbart dokument och .gitignore var ofullständig. Historiken innehåller lokala sökvägar. Inga privata användaruppgifter påträffades där.

**Reproducerat** med `git ls-tree -r --name-only 4cdeb5d` och `git diff --name-status 4cdeb5d..cdd990e`.

**Rätta** genom att behålla ignoreringen och kontrollera filförteckningen före nästa leverans. Slutträdet är redan rensat. Ingen historik har skrivits om.

---

## Arkiv över ursprungligt granskningsunderlag

Följande text återges från leveransen. Aktuellt utfall och korrigering av leveransbeskrivningen finns ovan.

# Granskningsunderlag för Codex · 0.7.6

- Gren: claude/security-email-hunter-0.7.6
- Kod-commit: 4cdeb5d. Senare commits på grenen ändrar bara dokument och .gitignore.
- Bas: 115c805 (0.7.5, PR #11). Jämför med `git diff 115c805..4cdeb5d`.

## Ändrade appfiler

mail-worker.js, email.js, index.html, memory.js, mail-queue.js, oauth.js, sw.js, tools/seal.py och nya shield.js. oauth.html har bara ny version och hash.

## Granska helst detta

1. `Shield.mail`: kan en verklig kod passera nu när hela mejlet inte alltid kastas? Reglerna är medvetet mindre grova än i 0.7.5.
2. `phishing`: listan är smalare än tidigare. Bedöm om något viktigt försvann.
3. `renew` och `revoke`: kan en åtkomst bytas till fel konto, läcka till huvudfliken eller leva kvar efter återkallelse?
4. `planned`, `lanes` och `screen`: avbrott, dubbletter och risken för falskt "Komplett".
5. `workerPolicy` i sw.js: är sökvägarna rätt, och gäller den i Playwrights WebKit?
6. `detect` i index.html: risk för falska serier vid täta köp.
7. `linkCopies`: kan två verkliga avtal slås ihop?
8. mail-queue.js: högst 6 000 enheter per rullande minut även med fyra samtidiga lätta svar.

## Kända risker och åtgärder

Se [säkerhetsgranskningen](SAKERHET-0.7.6.md) och [hotmodellen](HOTMODELL.md).

## Tester

Kommandon och utfall finns i [testresultaten](TESTRESULTAT-0.7.6.md). Playwrights WebKit är inte kört och bör köras av Codex. Bedöm också testernas kvalitet: Google-svar är simulerade.

## Lämna tillbaka

Ange allvarlighetsgrad, fil, rad, konkret indata och följd. Kritiska och höga brister blockerar publicering. Efter rättning räcker riktade kontroller av berörda delar.
