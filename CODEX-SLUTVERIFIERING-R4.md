# SubFinder AI 0.7.6-r4 · Riktad oberoende slutverifiering

**Beslut för [PR #12](https://github.com/lapaal84/subfinder-ai/pull/12)** — godkänn syntetiska enhetsprov. Behåll utkastet. A, C och D är verifierat åtgärdade inom granskad omfattning. E är delvis åtgärdat. En bekräftad bankserie kan fortfarande dubbelräknas vid prisändring. Det är det enda återstående fynd som här motiverar en kodändring före publicering.

## Praktiska beslut

| Situation | Beslut |
|---|---|
| Fysisk iPad och iPhone med syntetiska uppgifter | **Ja** efter godkännande av separat testinstallation. Följ [guiden](ENHETSTEST-R4-GUIDE.md). Upprepa även prisändringsfallet nedan. |
| Kontrollerade prov med privata kontoutdrag | **Ja, villkorat** efter godkänt syntetiskt bankprov på samma enhet. Använd en separat betrodd installation av granskad appkod, börja med bankimport utan Gmail eller sparande och jämför mot utdraget. |
| Kontrollerade prov med privata Gmail-konton | **Ja, villkorat** efter godkända syntetiska enhetsprov och kontroll av inloggning, kontobyte och återkallelse med testkonto på betrodd, redan godkänd OAuth-adress för denna kod. Börja med kort sökperiod och ett konto. Avvakta om sådan installation saknas. Inga privata data i enhetstestpaketet. |
| Publicering efter godkända praktiska tester | **Nej för oförändrad R4.** Rätta och omtesta E. Därefter krävs godkända praktiska tester och separat publiceringsbeslut. |

## Leveranskontroll

Granskad bas `ffa25650e4b61863b60109a3b09dde4f0d1fb4dd`, kod `812883c`, leverans `ceaa71dd346a1f6c585806258ddf0c7656521ed2`. Radnummer gäller leveransen. Git-paketet godkändes med git bundle verify, fetch.fsckObjects, git fsck --strict och linjär uppdatering. Jämförelse med basen visar att [första granskningen](CODEX-REVIEW.md), [slutgranskningen](CODEX-SLUTGRANSKNING-0.7.6.md) och [R3](CODEX-SLUTVERIFIERING-R3.md) är oförändrade. Båda fristående Markdown-bilagorna motsvarar respektive Git-fil.

| Underlag | SHA-256 |
|---|---|
| Git-paket | `5f3aa352da6604806610f4c689ffe97bbfcd3d5eeefc3a81b25bf656ead9fdd6` |
| Källkodens ZIP | `5c8e7eefafc4ad7a4107132c4879232c82317e18445f711f8649411a8c5b9365` |
| Enhetstestets ZIP | `8820c23918a94428d2ccb02dc7c395ce636844e6f6ce502e8988849406718de3` |

ZIP-kontroller av CRC, sökvägar och dubbletter passerade. Källkodens 102 filer motsvarar Git-trädet byte för byte. I en separat kopia gav tools/seal.py identiska index.html, email.js, mail-worker.js, oauth.html och sw.js. Båda testpaketets appvarianter kontrollerades mot respektive nio offlinehashar och skriptens SRI. Detta styrker innehållsöverensstämmelse, inte författarens identitet.

## Riktade resultat

### A · Kopieringsskydd · Verifierat åtgärdat med dokumenterade undantag

shield.js 147–205 och utkastens gemensamma kontroll i email.js. De tidigare svenska och engelska värdena med vanligt inledningsord, skiljetecken och siffror stoppades. Detsamma gällde en fråga med tillagd siffra, en webbadress följd av extra text, Unicode-siffror och verifieringskoder. Kundnummer, ordernummer och hjälptexter passerade. Båda utkasttyperna provades med knapp, tangentkommandon, delmarkering, klipp ut och inklistring. R3-provet kontrollerade även dragstart.

**Begränsning i appen.** Ett exakt undantaget ord som ”glömt”, en komplett fråga som ”Kan jag få hjälp?” och en syntaktiskt giltig adress som https://example.invalid/help passerar efter lösenordsetiketten. Detta är ett avsiktligt filterval. Appen kan inte avgöra om användaren egentligen menade ett lösenord. En webbadress kan i sig vara känslig. Tillåten kopiering är ingen garanti för säkerhet. Skriv aldrig in riktiga hemligheter eller återställningslänkar. Ingen ny automatisk överföring observerades.

**Begränsning i systemet.** Dela, Live Text, skärmbilder och andra iOS-funktioner kan hantera markeringen utanför appens händelser. Ett blockerat försök raderar inte tidigare urklipp. Detta kräver fysisk kontroll enligt guiden.

### C · Innehållsstatus · Verifierat åtgärdat

mail-worker.js 389–443, 554–555. Det tidigare fallet med storlek 20 och 18 avkodade byte markeras begränsat även andra gången. Egen UTF-8-text med åäö och emoji gav fulltext vid korrekt bytestorlek och avkortad vid 1, 2 eller 7 saknade byte. Saknad HTML, blandad multipart/related, kapslade otillgängliga delar och text/calendar utan utdrag gav begränsad analys. Ett komplett läsbart alternativ räckte i multipart/alternative. Inga separata bilagor behövde läsas. Gmails verkliga storleksuppgifter har inte provats mot ett privat konto.

### D · Bonus, reklam och verkliga betalningar · Verifierat åtgärdat

mail-worker.js 1121–1162. Ett syntetiskt kvitto på 145 kr/månad behöll priset med bonuspoäng, bonus i kronor, reklam för kreditkort samt erbjudanden om delbetalning av nästa köp på svenska och engelska. Svenska genomförda lånebetalningar och engelska kreditgränser med valuta klassades som kredit. Delbetalning 3 av 12 och ”Installment 3 of 10 charged 45 SEK” gav avbetalning. De tidigare falska träffarna från R3 reproducerades inte. Språkregler kan fortfarande ge osäkra resultat när reklam och debitering saknar tydliga gränser.

### E · Kostnadssamordning · Delvis åtgärdat

Det ursprungliga felet är rättat. Fyra mejlkonton med tre styrkta avtal på 145 kr/månad ger 5 220 kr/år. Bekräfta på fjärde mejlkortet ger 6 960 kr/år även vid banköverlappning. Avslut och återställning fungerar i båda importordningarna. Det mindre R3-fallet går från 3 480 till 5 220 kr/år med och utan bank.

**E4 · Funktionellt fel, medel.** email.js 981–999, 1252, 2138–2153 och 2228–2247. Reproducerat i både Chromium och WebKit direkt mot uppladdat paket.

1. Öppna mejlsimuleringen. Anslut enbart konto-a och välj Grundlig. Kvittot gäller 145 kr/månad med syntetisk avtalsreferens AVT-1001.
2. Skapa fem CSV-rader med rubriken Datum;Text;Belopp, dagens datum och fyra tidigare datum med 30 dagars mellanrum. Använd SPOTIFY AVT-1001 på alla rader. Sätt tidigare belopp till −145 kr och senaste till −155 kr. Facit är en prisändring på samma avtal.
3. Importera. Översikten visar först 155 kr/månad och 1 860 kr/år.
4. På bankkortet välj Klassificera eller dela upp, Bekräfta abonnemang och samma konto som kvittot. Spara för sessionen.
5. Resultatet blir **300 kr/månad och 3 600 kr/år**. Överskattningen är 1 740 kr/år. Kortet säger samtidigt att bankserien inte räknas en gång till. Även banktext utan avtalsnumret gav samma utfall.

Prisavvikelsen stoppar säker automatisk koppling. Funktionen separate betraktar därefter en manuellt bekräftad bankserie med ett annat pris som ett eget avtal, även när konto och referens pekar på samma abonnemang. Att bekräfta ett abonnemang är inte ett uttryckligt val att räkna två avtal.

**Rekommendation till Claude.** Låt samstämmig avtalsreferens, konto och tidigare pris väga tyngre än prisskillnaden. Räkna senaste bankbeloppet en gång vid säker koppling. Vid osäkerhet bör endast ett uttryckligt val av separat avtal medföra addition. Låt förklaringen följa den faktiska summan. Omtesta samma pris, prishöjning, prissänkning och två verkligt separata avtal i båda ordningarna.

**Risk för underskattning.** Två styrkta mejlavtal på 145 kr och bankserier på 145 respektive 99 kr gav 290 kr/månad. Om 99 kr gäller en tredje tjänst är den korrekta summan 389 kr. Manuell bekräftelse höjde då summan till 389 kr. Försiktighetsregeln är förståelig när identiteten saknas. Påståendet i [korrigeringsrapporten](KORRIGERING-4-0.7.6.md) att dubbelräkning aldrig kan inträffa håller däremot inte för E4.

## Testinstallation och testguide

- Paketet innehåller 30 filer. Alla tolv filer i app/ motsvarar Git exakt. En reproduktion från tools/testkit.py matchade 28 filer byte för byte. XLSX och bank-ZIP hade olika komprimerade storlekar. Samtliga fem inre XLSX-filer och CSV-filen i bank-ZIP var byteidentiska efter uppackning.
- Alla 223 bankrader reproducerades från fasta syntetiska regler. Två dubbletter lämnar 197 utgifter och 24 övriga belopp. Samma nio serier i CSV, XLSX och ZIP. Årsbeloppen 1 428 + 499 + 2 028 + 948 + 1 308 + 708 ger 6 919 kr, avrundat 576,58 kr/månad. Guidens manuella steg gav 7 987, 4 891 och 6 211 kr med återställning till 6 919 kr. Mejlprovet med reklam gav 7 836 kr/år. Den dynamiska filen skapar fem syntetiska betalningar.
- I mejl/ finns lokalt sdk.js, syntetiskt klient-ID, fasta testkonton och simulerad fetch i arbetaren. Testerna kördes även direkt mot den uppladdade ZIP-filen med externa anrop blockerade och övervakade. Inga externa anrop observerades i dessa flöden. Kontoväljaren hade inga inmatningsfält och begärde inget verkligt Google-samtycke. Ingen privat Gmail-lagring aktiverades.
- **Använd bara mejl/ för Gmail-provet.** app/ är oförändrad produktionslik kod med verklig inloggningsfunktion. Knappen + Gmail där kan kontakta Google. Att testadressen saknas i Googles konfiguration är ingen säker nätspärr. Att simuleringen inte kontaktade Google innebär inte att hela paketet är nätisolerat.
- app/ och mejl/ har separata cache- och databasnamn men delar ursprung på samma värd. De utgör ingen säkerhetsgräns mot varandra. Den publicerade appens lagring måste skiljas genom annan värd. Använd aldrig en extra sökväg under lapaal84.github.io för detta prov.

**Förslag efter godkännande** — en egen Cloudflare Pages-adress på gratisnivån, exempelvis `https://subfinder-r4-lab.pages.dev/` om namnet är ledigt. [Direktuppladdning](https://developers.cloudflare.com/pages/get-started/direct-upload/) stöder uppladdning av en mapp med statiska filer. [Gratisnivåns gränser](https://developers.cloudflare.com/pages/platform/limits/) räcker för paketet. Använd den uppackade mappens innehåll med startsidan i roten, utan extra skript eller analysverktyg. Förutsätt att innehållet är offentligt. Kontrollera efter godkännande värdnamn, HTTPS, CSP/SRI och offlineöppning på båda enheterna. Namnet har inte reserverats och ingenting har publicerats. Isolering av en framtida HTTPS-installation är därför ett villkor, inte ett utfört driftprov.

## Testprotokoll

Linux, Node 24.22.3, Chromium 156 och Playwright WebKit 26.5. Syntetiska uppgifter, lokal HTTP-server på loopback och simulerad OAuth. Ingen fysisk enhet, verklig Google-åtkomst eller betaltjänst användes.

| Kontroll | Utfall |
|---|---|
| Varje tests/*.cjs körd separat | 295 godkända, 0 underkända, 0 överhoppade. Tidigare 261 oförändrade. |
| tests/test_round4.cjs även på temporär kopia av ffa2565 | R3 gav 15 godkända och 19 underkända. R4 gav 34 godkända. |
| python tests/test_project.py | Godkänd inklusive projektlänkar, version, filterkopior, skriptintegritet och offlinepaket. |
| tests/test_round4_browser.py | Chromium godkänd. WebKit klarade alla kontroller fram till rad 117 där Playwrights set_offline följt av reload gav internt WebKit-fel. |
| Kompletterande offlineprov | Hela R4-provet godkänt i WebKit med servern avstängd i stället för set_offline. Även det levererade paketet öppnade offline i båda motorerna och visade 419 kr/mån i demo. |
| test_security_center, test_correction_browser, test_round3_browser, test_mail normalt och POLICY_TEST=1 | Alla fem körningar godkända i båda motorerna. Bland annat tidigare modulfel, kopieringshändelser, kontoisolering, kvotpaus, tre flikar, krypterat bankminne och Gmail-spärr. WebKit saknade CSP-händelser i arbetaren, vilket redovisas separat av testet. |
| test_upgrade | Chromium godkänd. I WebKit kördes en tillfällig variant med samma 13 historiska cachebyten, skadade paket och startfelstester. Offlineöppning provades separat. |

De egna kompletterande fallen, inklusive E4, ingår inte i de 295 Node-testerna. Ingen ny fullständig säkerhetsrevision har gjorts. Inga nya kritiska eller höga säkerhetsfynd påvisades inom uppdraget. Privata prov förutsätter en betrodd installation skild från det offentliga testpaketet.

Ingen programkod ändrad i granskningen. [Färdplanen](ROADMAP.md) behåller flera PayPal-konton från första versionen. Archive Hunter och PayPal Hunter ligger utanför denna leverans.
