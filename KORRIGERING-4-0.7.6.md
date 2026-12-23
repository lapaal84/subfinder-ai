# Korrigeringsomgång 4 · 0.7.6-r4

Underlag: [Codex slutverifiering](CODEX-SLUTVERIFIERING-R3.md) på ffa25650e4b61863b60109a3b09dde4f0d1fb4dd. Korrigeringscommit: **812883c**. Senare commits ändrar bara dokument. Codex rapporter är oförändrade.

De fyra kvarstående avvikelserna i A, C, D och E är åtgärdade i kod. **De är inte oberoende verifierade.** Endast syntetiska data har använts. "Före" avser tests/test_round4.cjs mot ffa2565. Där föll 19 av 34 tester. Övriga 15 skyddar beteende som redan var rätt.

## A · Lösenord i kopierad text

- **Grundorsak:** Undantaget för meningar som "Lösenord: glömt" prövade bara värdets första ord. Allt som började med ett vanligt ord och ett skiljetecken släpptes igenom.
- **Korrigering:** Efter en uttrycklig lösenordsetikett är allt känsligt. Undantagen prövas mot hela värdet: ett kort fast påstående ("glömt", "saknas"), en hel fråga utan siffror eller en giltig webbadress. I löpande text ("lösenordet är …") undantas bara beskrivningar av lösenordets tillstånd, och aldrig "ändrat till X". Samma filter används för mappnamn, banktext och mejl.
- **Kopieringsvägar:** Appen skriver till urklipp på ett enda ställe, och den vägen går alltid genom slutkontrollen. Båda utkasttyperna använder samma ruta. Den stoppar även kortkommandon, klipp ut, dra och släpp och kopiering av en del av texten.
- **Ändrade filer:** shield.js med kopior i index.html, email.js och mail-worker.js.
- **Tester:** 3 718 kombinationer av etikett, startord och form, 15 formuleringar i löpande text, tre mejlfall och 23 legitima texter. Webbläsarprovet använder riktiga tangentkommandon och kontrollerar urklippet genom att klistra in. Ett separat slumpprov med 30 000 värden gav inget som passerade. Det hittade under arbetet att skräptext efter "http://" räknades som länk, vilket är rättat.
- **Begränsningar:** Se rubriken Utanför appens kontroll. Ett ovanligt sätt att skriva att lösenordet saknas kan stoppas i onödan. Användaren ser då vad som maskeras. Ett lösenord som exakt är ett av de fasta påståendena ("glömt"), en hel fråga enbart med bokstäver eller en giltig webbadress stoppas inte.

## C · Ofullständig mejlanalys

- **Grundorsak:** Jämförelsen tillät att två byte saknades, för att undvika falska varningar. Någon sådan marginal behövs inte, eftersom storleken avser den avkodade delens byte.
- **Korrigering:** Varje saknad byte ger begränsad analys. Större innehåll än angivet eller utelämnad storlek ger ingen varning. Ett mejl med enbart ett textformat som inte läses, till exempel en kalenderinbjudan, får status "format stöds inte" i stället för "tom" och räknas som begränsat. Storleksgränser och förbudet mot att hämta bilagor är oförändrade.
- **Ändrad fil:** mail-worker.js.
- **Tester:** 21 fall, varav 20 körs två gånger genom hela sökningen: 1, 2, 3 och 10 saknade byte, åäö, emoji, latin-1, radbrytningar, HTML, alternativa och nästlade delar, kalender och bilaga.
- **Begränsning:** Bygger på att Gmails storleksuppgift avser avkodade byte. Det stöds av simulering men är inte prövat mot verklig Gmail. Skulle Gmail avvika syns det som onödiga varningar, inte som missade.

## D · Bonusinformation och erbjudanden

- **Grundorsak:** "Balance" räckte för att räknas som skuld, även utan valuta. "Delbetalning" följt av ett belopp räknades som genomförd betalning utan hänsyn till sammanhanget.
- **Korrigering:** Skuld kräver ett belopp över noll med valuta och ett skuldord. Varje mening bedöms med sin rad och raden före. Meningar om nästa, framtida eller valfria köp är erbjudanden. "Kan debiteras" är ingen debitering. Bredvid abonnemangets egen debitering krävs starkare stöd för delbetalning: genomförd debitering, "2 av 24" eller en uttryckligt egen delbetalning.
- **Ändrad fil:** mail-worker.js.
- **Tester:** 21 texter med bonus och erbjudanden och 13 med verkliga krediter, lån och delbetalningar, alla placerade både före och efter debiteringen.
- **Begränsningar:** Bedömningen är språklig och täcker svenska och engelska. "Delbetalning 80 kr" utan annat stöd bredvid en abonnemangsdebitering behandlas som ett erbjudande. Text utan skiljetecken mellan reklam och kvitto kan ge okänt pris.

## E · Bekräftat avtal och bankserie

- **Grundorsak:** Avstämningen mot en gemensam bankserie räknade bara avtal med eget avtalsnummer. Ett kort som användaren hade bekräftat uteslöts innan valet kunde få effekt.
- **Korrigering:** Styrkta och bekräftade avtal deltar på samma villkor. Avtalen och bankserierna kan gälla samma betalningar, så bara den sida som styrker högst belopp räknas. Banken går före vid lika. En bankserie som användaren själv har bekräftat, och vars pris inget avtal har, räknas separat. Kortet förklarar om beloppet räknas, redan ingår eller är osäkert.
- **Ändrad fil:** email.js.
- **Tester:** 24 ordningar gånger noll, en och två bankserier gånger sex kombinationer av val, Codex minimala fall, olika priser och skydd mot dubbelräkning. I webbläsaren provas båda importordningarna, bekräftelse, avslut och återställning.

| Fyra konton à 145 kr/mån, tre med avtalsnummer | Utan bank | Med en bankserie, före | Med en bankserie, efter |
|---|---:|---:|---:|
| Ursprungligt | 5 220 | 5 220 | 5 220 |
| Det fjärde bekräftat | 6 960 | 5 220 | 6 960 |
| Bekräftat, ett dolt eller avslutat | 5 220 | 3 480 | 5 220 |
| Allt återställt | 5 220 | 5 220 | 5 220 |

- **Begränsning:** När avtal och bankserier har olika priser kan summan bli för låg. Bekräfta då de poster som är egna avtal.
- **Rättelse:** Här stod tidigare att dubbelräkning aldrig kunde inträffa. Det var fel. Codex fynd E4 visade dubbelräkning vid prisändring. Se [omgång 5](KORRIGERING-5-0.7.6.md).

## Utanför appens kontroll

Operativsystemet äger dessa funktioner, och en webbapp kan inte pålitligt stoppa dem:

- Dela, Slå upp, Översätt och Skrivverktyg i iOS markeringsmeny. De läser den markerade texten utan att appen får en kopieringshändelse.
- Skärmbilder, Live Text, Siri och diktering.
- Delat urklipp mellan Apple-enheter, sedan något väl har kopierats.
- Webbläsartillägg och felsökningsverktyg.
- Text som redan låg i urklipp innan kopieringen stoppades. Den ligger kvar.

Därför gäller fortsatt: skriv aldrig lösenord eller koder i ett utkast.

## Tester

| Svit | Resultat på 812883c |
|---|---|
| Node | 295 av 295. De 261 tidigare är oförändrade, 34 är nya |
| Chromium | Samtliga webbläsarsviter, däribland nya tests/test_round4_browser.py, och uppgradering från tretton äldre byggen inklusive r3 |
| WebKitGTK 2.52.6 | Godkänt med riktiga tangentkommandon för A och bankfacit i tre filformat |
| Projektkontroll | Godkänd. Hashar och offlinepaket är förnyade, cachenamn 0.7.6-r4 |
| Syntetisk mätning, 1 000 och 6 000 mejl | Oförändrade träffar och kvotåtgång |
| Playwrights WebKit | **Inte kört.** Motorn kan inte laddas ner i Claudes miljö |
| Fysisk iPad och iPhone, verklig Gmail | **Inte kört** |

## Enhetstestpaket

`python3 tools/testkit.py <tom mapp>` skapar en isolerad testinstallation med appen oförändrad byte för byte, en tydligt märkt mejlsimulering som aldrig når Google och påhittade bankfiler. Följ [testguiden](ENHETSTEST-R4-GUIDE.md).

## Bevarat

Spärren mot permanent Gmail-lagring, krypterat bankminne, kontoisolering, fliklås, kvotgränser, klient-ID och läsbehörighet är oförändrade. Archive Hunter och PayPal Hunter är inte påbörjade. Kravet på flera PayPal-konton från första versionen står kvar i [planen](ROADMAP.md).
