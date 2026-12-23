# SubFinder AI 0.7.6-r3 · Riktad oberoende slutverifiering

**Behåll [PR #12](https://github.com/lapaal84/subfinder-ai/pull/12) som utkast.** B och F är verifierat åtgärdade. A, C, D och E är delvis åtgärdade. Samtliga sex ursprungliga reproduktioner passerar. Fyra alternativa fall återstår. Detta är en riktad kontroll av A–F.

## Beslut

| Situation | Beslut och villkor |
|---|---|
| Fysisk iPad och iPhone med syntetiska uppgifter | **Ja.** Prova först urklipp, klipp ut, appbyte, fyra flikar, offlineöppning och kostnader med kända facit. Använd simulerad mejltransport eller särskilt testkonto. |
| Kontrollerat privat Gmail-prov | **Avvakta.** Rätta A och verifiera urklippsskyddet på fysisk enhet innan privata brev och kunduppgifter används. Prova först kontobyte och återkallelse med testkonto. |
| Kontrollerat privat bankprov | **Ja, avgränsat efter godkänt syntetiskt importprov på samma enhet.** Använd granskad kod på betrodd, isolerad testadress. Prova lokal import utan Gmail, beständigt minne, export eller utkast. Jämför manuellt med utdraget. Vid kombinerad analys gäller även A och E. |
| Publicering efter praktiska tester | **Nej i nuvarande skick.** Rätta och omtesta avvikelserna nedan före nytt beslut. Godkända enhetsprov ger inte i sig publiceringstillstånd. |

## Leverans

Bas `d9d46956294de1aa8d5bc39cf6bb4e395ec4d14e`. Korrigeringarna ligger i `828c8c6` och `7c1f553`. Leverans `89ce7cce156e50c1c41b17b4c72a55d013548777` ändrar därefter enbart dokument. Radnummer nedan gäller leveransen.

- Git-paketet klarade git bundle verify, hämtning med fetch.fsckObjects, git fsck --strict och linjär uppdatering. SHA-256 är `0226fc80ad4e94ff65e4e78b3b3320e2ac287857ef395109c113cc365a69c27f`.
- ZIP klarade CRC och kontroll av dubbletter. Samma sökvägar och byte för alla 96 filer. SHA-256 är `72ede847c314dd44b6a68929f7dd3c4508664845cadb3031bf9a50c7fa3ebab8`.
- [Första rapporten](CODEX-REVIEW.md) och [förra slutgranskningen](CODEX-SLUTGRANSKNING-0.7.6.md) är oförändrade. Även [korrigeringsrapporten](KORRIGERING-3-0.7.6.md) och [överlämningen](CLAUDE-HANDOVER.md) har granskats. Kontrollen visar att leveranserna överensstämmer. Den styrker inte författarens identitet.
- Endast denna rapport tillkommer i granskningscommitten. [Kravet på flera PayPal-konton från första versionen](ROADMAP.md) finns kvar. Ingen ny funktion, OAuth-behörighet eller beständig Gmail-lagring har införts i granskningen.

## A · Delvis åtgärdat · Integritetsbrist, medel

**shield.js 148–158, 169–180 och email.js 735–756.** Hårda och smala hårda blanksteg, andra siffersystem, verifieringskoder, vanliga lösenordsfält och känsliga nummer stoppades i proven. Legitima kund-, order-, avtals- och medlemsnummer passerade. Båda utkasttyperna provades med knapp och händelser för copy, cut och dragstart. Egna Playwright-prov använde även Control+A, Control+C och Control+X i bankutkastet med registrering av defaultPrevented och en lokal ersättare för clipboard.writeText.

**Kvarstår.** Skriv etiketten ”Lösenord:” följd av blanksteg och en syntetisk sträng bestående av ordet ”Nu”, utropstecken och fyra siffror. Prova knappen och tangentkommandona. Båda motorerna tillät kopiering och klipp ut. Kontrollvärdet med ordet ”Testord” följt av siffror stoppades. Samma avvikelse finns i checkText för engelska ”Password:” och ”Lost” följt av utropstecken och siffror.

Undantaget för beskrivande ord godtar ett ord före skiljetecken även när ytterligare tecken ingår i värdet. Manuellt infogad känslig text kan nå urklipp utan varning. Ingen automatisk överföring eller exponering från automatiskt skapade utkast observerades. Begränsa undantagen till fullständiga, ofarliga formuleringar. Testa även normal hjälptext om glömda lösenord och riktig kopiering på iOS med syntetiska värden.

## B · Verifierat åtgärdat · Avtalsidentitet

**email.js 1818–1932.** Samma värde KOP-42 som avtalsnummer respektive prenumerationsnummer gav två kort. Tre konton med samma avtalsnummer, två motstridiga registrerade adresser under example.invalid och en okänd adress gav tre separata grupper i alla sex ordningar. Ett tredje konto som förband två olika avtalsnummer via en gemensam orderreferens åt ena hållet och transaktionsreferens åt andra hållet gav också tre grupper i alla ordningar. Tidigare kontospecifika utkastprov passerade. Oklara identiteter behöver fortfarande manuell granskning.

## C · Delvis åtgärdat · Funktionellt gränsfall, låg

**mail-worker.js 359–411, 502–505, 521–522.** Saknad HTML via attachmentId, otillgänglig del i multipart/related, ofullständiga kapslade alternativ, stor storleksavvikelse och ett långt avkortat brev redovisades som begränsade även vid andra sökningen. Ett tillgängligt fullständigt textalternativ till saknad HTML fungerade. Inga separata bilagor behövde hämtas.

**Kvarstår.** Simulera ett text/plain-svar med body.size 20, body.data som base64url av 18 ASCII-tecken och tom snippet. Kör Grundlig två gånger. Båda ger done, count 1, limited 0 och skipped 0. Andra gången är reused 1. Rad 401 tillåter två saknade byte även efter avkodning. Behandla verifierbart kortare innehåll som begränsat eller dokumentera och belägg varför storleken kan avvika. Denna avvikelse är simulerad. Frekvens hos Gmail är okänd.

**Avgränsning.** En separat text/calendar-del utan förhandsvisning klassades som tom. Parsern läser text/plain och text/html. Visa gärna skillnaden mellan tomt och format som inte stöds. Utöka inte bilageåtkomsten automatiskt.

## D · Delvis åtgärdat · Klassificeringsfel, medel

**mail-worker.js 1084–1101, 1157–1165, 1229.** Använd ämnet Kvitto och texten ”Ditt abonnemang har förnyats. Debiterat 145 kr per månad.” Kreditkortsreklam på svenska och engelska lämnade den verkliga avgiften orörd. Även ordinarie pris 230 kr före debiteringen gav 145 kr. Egna prov med svensk lånebetalning, engelskt lånekvitto och verkligt skuldbelopp klassades som kredit.

**Kvarstår.** Lägg till en separat rad efter kvittot. ”Your balance: 12 reward points.” gav Kredit. ”Dela upp nästa köp! Delbetalning 80 kr per månad.” gav Avbetalning. Abonnemangsavgiften försvann i båda fallen. Kräv skuld- eller valutastöd för generellt balance och koppla erbjudanden till den mening som anger att de avser framtida köp. Behåll regressioner för verkliga delbetalningar och krediter.

## E · Delvis åtgärdat · Funktionellt summeringsfel, medel

**email.js 1123–1140, 1267, 1938–1966, 2180–2208.** Det tidigare fallet ger 3 096 kr oberoende av ordning. Ett nytt prov använde fyra konton, tre olika avtalsnummer och en okänd identitet hos samma tjänst, samtliga 145 kr/mån. Samtliga 24 ordningar gav samma utfall inom varje kombination av val och bankunderlag.

| Användarval | Utan bank, kr/år | Med en överlappande bankserie, kr/år |
|---|---:|---:|
| Ursprungligt | 5 220 | 5 220 |
| Dölj ett styrkt avtal | 3 480 | 3 480 |
| Markera ett styrkt avtal som avslutat | 3 480 | 3 480 |
| Bekräfta det fjärde som eget | 6 960 | 5 220 |

**Kvarstår.** Minimalt fall med två styrkta avtal och ett utan referens. Samma pris 145 kr/mån och olika brevlådor. Utan bank ger Bekräfta på tredje kortet 5 220 kr/år. Lägg i stället först till en möjlig gemensam bankserie med fem betalningar à 145 kr med 30 dagars mellanrum. I både Chromium och WebKit visades ”Status vald av dig” efter bekräftelse men årssumman förblev 3 480 kr. Skillnaden är 1 740 kr/år. Den omatchade identiteten utesluts från known innan settleCosts får tillämpa valet. Varning om dubbelräkning finns, men det går inte att räkna in det egna avtalet på samma sätt som utan bank.

Låt ett uttryckligen bekräftat separat avtal delta i avstämningen och räkna bankserien högst en gång. Om Bekräfta enbart avser status ska detta framgå och användaren kunna ange att avtalet är separat. Testa båda importordningarna samt återställning.

## F · Verifierat åtgärdat · Fliklås och kvot

**email.js 312–363 och mail-queue.js 7–36, 56–58, 92–101.** Ordinarie trefliksprov passerade. Eget prov i båda motorerna startade fyra flikar med en aktiv och tre väntande sökningar. En väntande flik stängdes. En annan avbröts tre gånger med två återupptagningar. Efter varje avbrott återstod ett lås och en väntande. När den aktiva fliken stängdes slutförde den sista sökningen och inga lås eller köplatser återstod.

Separat simulering med 95 tidigare anrop à 60 enheter från annan flik och 900 nya anrop med upprepade vikter 1, 5, 20, 60, 60 gav högst 5 846 enheter i rullande minut. Dessutom passerade prov med full kvot, överlämning, frånkoppling och ny flik. Ingen ny kvotöverträdelse observerades i dessa scenarier.

**Tekniska begränsningar.** Öppna flikar behöver samma ursprung, appväg och fungerande samordning. Förbrukningen kan inte återskapas när alla flikar stängts. Olika profiler och enheter samordnas inte. En simulerad kö garanterar inte verklig Google-kvot.

## Tester och avgränsning

- Linux, Node 24.22.3. Varje tests/*.cjs kördes separat på det bytejämförda trädet. **261 godkända, 0 underkända, 0 överhoppade.** Det tidigare uppgivna Node 22-resultatet har därmed stöd från en annan version. I en separat temporär kopia av d9d4695 med endast tests/test_round3.cjs tillagd föll 33 av 46 nya prov och 13 passerade.
- Projektkontrollen med python tests/test_project.py godkändes. Omkörning av tools/seal.py i tillfällig kopia gav identiska index.html, email.js, mail-worker.js, sw.js och oauth.html.
- Chromium 156 och Playwright WebKit 26.5 klarade test_round3_browser, test_correction_browser, test_security_center, test_app, test_upgrade samt test_mail normalt, med POLICY_TEST=1 och med SMART_TEST=1. De egna avvikelseproven ovan ligger utanför dessa sviter.
- Säkerhetsproven omfattade även modulfel, tidigare återkallelsefall, kontoisolering, krypterat bankminne, skadade filer och Gmail-spärr. WebKit rapporterade inte arbetarens CSP-händelser. Testet observerade nekad begäran och inga nätanrop till nekade mål. Laboratorieprovet med 6 000 återanvända och 50 nya meddelanden kördes endast i en isolerad testkopia.
- Chromium körde tolv uppgraderingar inklusive r2. I en tillfällig variant kördes samma tolv cachebyten och avvisning av skadade paket i WebKit med nätet på. WebKit öppnade även r3 separat efter avstängning av lokal server med aktiv service worker. Detta är inte ett fysiskt hemskärmsprov.
- Endast syntetiska data och simulerad OAuth/Gmail. Inga betalda anrop. Inga fysiska enheter, verklig Google-återkallelse eller systemdelning i iOS testades. Ingen ny fullständig säkerhetsrevision. Inga kritiska eller höga fynd påvisades inom avgränsningen.

**Nästa steg för Claude.** Lägg till de fyra reproduktionerna som regressioner och prioritera A och E. Förbättra på sikt testtäckningen för verkliga tangentkommandon och kombinationer av bankunderlag och manuella val. Bevara spärren mot beständig Gmail-lagring.
