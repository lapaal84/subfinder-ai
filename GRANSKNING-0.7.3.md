# Granskning av SubFinder AI 0.7.3 · Payment Hunter

Utvecklingsgren [codex/payment-hunter-0.7.3](https://github.com/lapaal84/subfinder-ai/tree/codex/payment-hunter-0.7.3), bas c5f75cc på main (0.7.2). Avsedd för granskning. Inget godkännande av publicering ingår.

## Utgångsläge

Det [anonymiserade iPad-provet](TESTRESULTAT.md) av 0.7.2 visade ett korrekt gemensamt kort och 13 separata serier. Det går inte att avgöra hur många av dessa som var abonnemang. Inga privata transaktioner användes för att ställa in reglerna.

## Vad ändras jämfört med 0.7.2?

1. **Bank Hunter.** Den gemensamma översikten visar även omatchade serier med datum, antal, senaste belopp, nästa förväntade datum, period, skäl och lokal historik. Den tidigare bankvyn ligger kvar som jämförelse. Hushåll, försäkringar, boende, energi och finansiering får egna markeringar. En stabil serie från en känd tjänst eller med tydlig avtalstext kan vara sannolik utan mejl. Enbart rytm räcker högst för granskning.
2. **Payment Hunter.** Särskiljer förmedlare, märkt säljare, domän, textledtråd och märkta referenser. Avtalsidentifierare kan skilja serier även om säljartexten är densamma. VTSup behandlas som Verotel. Förkortningar är ledtrådar. Okända förmedlare kräver uttrycklig märkning. Samma förmedlare eller samma belopp ger ingen säker automatisk koppling.
3. **Djupsökning.** Anslut Gmail. Välj 30, 90, 365, 730 eller 1 826 dagar eller all tillgänglig historik. Välj Identifiera abonnemang på ett kort eller Undersök alla okända betalningar. Aktuella serier kommer först i målurvalet. Ett samordnat sökuttryck per konto kompletteras med sidbläddring. Gmail får fasta svenska och engelska termer samt i lämpliga fall förvalda förmedlarnamn. En sådan sökning kan avslöja intresse för en viss förmedlare för Google. Belopp, banktext, egna namn, bankdatum och referenser stannar i webbläsaren.
4. **Sökstatus.** Samma kö, paus vid kvotfel, stopp och fortsättning. Alla etiketter utom utkast, inklusive skräp och papperskorg. En pågående sökning behöver slutföras eller återupptas före ett nytt djupjobb. Redan analyserade Gmail-ID:n återanvänder strukturerade sammanfattningar inom samma kontoarbetare. Djupsökning lägger till resultat. Ny ordinarie sökning ersätter som tidigare kontots träffar. Räknaren avser senaste körningen inklusive återbruk. Komplett avser vald fråga och period.
5. **Apple och valutastöd.** Märkta produkter och förmedlade kvitton jämförs med bankserier. Flera produkter eller familjedelning i ett kvitto leder till manuell kontroll. En gemensam bankdebitering delas aldrig på gissade delbelopp. USD, EUR och GBP kan läsas ur banktext eller en särskild originalbeloppskolumn vid bokfört SEK-belopp. Originalpriset kan jämföras utan påhittad kurs. Prognosen utgår från bokförda kronor.
6. **Tid och kostnader.** Utdragets sista giltiga datum jämförs med förväntat intervall. Försening, möjligt upphörande och historik innebär ingen bekräftad uppsägning. Äldre utdrag sänker tillförlitligheten. Belagda perioder summeras per valuta. Möjliga, okända, fasta och historiska belopp visas separat när perioden är tillförlitlig. Besparing är en övre uppskattning. Bankens jämförelse ska aldrig läggas ovanpå den gemensamma summan.
7. **Manuell granskning.** Namn, kontoval, klassificering, dold status och uppdelning gäller i minnet. Välj en delmängd av raderna för att dela en serie. Perioden prövas på nytt för varje del. Återställ bankserie på en del återför båda delarna till ursprungsserien. En möjlig dubblett föreslås för jämförelse. Ingen automatisk sammanslagning görs. Vid ny bankanalys försvinner ändringarna.
8. **Uppsägningscentral.** Genvägar till korten. För okänd tjänst visas identifieringshjälp. För ett tillräckligt aktuellt och regelbundet bankabonnemang krävs i bankutkastet både ett eget tjänstenamn och uttrycklig bekräftelse. Kontot som användaren valt är en ledtråd och förs inte automatiskt in som avtalets adress. Befintliga mejlutkast använder kontospecifikt underlag. Användaren granskar, redigerar och kopierar själv. Kontrollera skriftligt slutdatum och nästa utdrag. Att stoppa en betalning kan lämna avtalet i kraft.

## Officiella mål kontrollerade 2026-12-13

Endast publika HTTPS-sidor utan autentisering eller inmatning. Ingen inloggad funktion provades.

| Förmedlare | Publikt utfall och vägledning |
|---|---|
| CCBill | [Consumer Support](https://support.ccbill.com/) och [Consumers](https://ccbill.com/consumers) svarade 200 med konsumenthjälp och Manage Order. Ingen provsökning med kortdata. |
| Verotel / VTSup | [Verotel](https://www.verotel.com/) och [Verotel Billing Support](https://www.vtsup.com/en/) svarade 200. |
| Epoch | [Startsidan](https://epoch.com/) och /billing_support/ gav 403. Endast startsida, ingen verifierad direktfunktion. |
| Segpay | cs.segpay.com och [startsidan](https://segpay.com/) gav 403. Den tidigare direktlänken har ersatts med förmedlarens startsida. Sidinnehållet kunde inte kontrolleras. |
| Apple | [Uppsägningsguide](https://support.apple.com/sv-se/118428) och [köphistorik](https://support.apple.com/sv-se/118212) svarade 200. Konto-URL på apps.apple.com gav 403. Använd guiderna eller Inställningar → ditt namn → Abonnemang. |
| Google | [Guide](https://support.google.com/googleplay/answer/7018481?hl=sv) svarade 200. [Prenumerationer](https://play.google.com/store/account/subscriptions) ledde till Googles inloggning. |
| PayPal | [Officiell guide](https://www.paypal.com/us/cshelp/article/what-is-an-automatic-payment-and-how-do-i-update-or-cancel-one-help240) svarade 200 och länkar till [automatiska betalningar](https://www.paypal.com/myaccount/autopay/). Direktanrop gav 403. |

Övriga äldre guider är inte omverifierade i denna omgång. Ingen verifierad direktuppsägning påstås.

### API-bedömning

[Apple App Store Server API](https://developer.apple.com/documentation/appstoreserverapi), [Google Android Publisher](https://developers.google.com/android-publisher/api-ref/rest), [CCBill Doc](https://ccbill.com/doc/) och [Verotel Integration](https://www.verotel.com/en/integration.html) avser utvecklar- eller handelsintegration. Ingen dokumenterad gratis åtkomst till privatkundens samlade historik kunde bekräftas. PayPals Transaction Search-dokumentation, Segpays utvecklarsida och Epochs sajt gav 403. Slutsatsen är begränsad till kontrollerat underlag. Ingen ny API-integration, behörighet eller kostnad har införts.

## Säkerhet och testning

Gmail-ID, OAuth-kod och kö jämfördes mot c5f75cc med versionsnumret normaliserat. Inga ändrade behörigheter. Huvudsidan har fortsatt connect-src 'none'. SRI, CSP-hashar, versionsdiagnostik och de åtta filerna i offlinepaketet kontrollerades. E-postlänkar blir inte klickbara. Banktext maskeras vid känsliga mönster och mejl med kortnummerliknande text eller hemliga fält förkastas. Filtrering kan missa ovanliga format och även utesluta legitima långa referenser. Mata aldrig in hemligheter i namn eller utkast. Ingen beständig lagring av sökresultat har införts.

[Full testlogg, miljöer och åtgärder](TESTRESULTAT.md). Alla 88 befintliga och 41 nya Node-tester godkändes. De 45 efterfrågade scenarierna är fördelade på flera sviter, vissa i samma test. Chromium 156 och WebKit 26.5 klarade bank- och e-postsviterna samt startfel på mobil- och surfplattebredder. Chromium avvisade avsiktligt blandade filer, installerade rätt version och startade offline från sex tidigare versioner. Kör varje tests/*.cjs med Node, sedan python tests/test_project.py och Playwright-skripten test_app.py, test_mail.py och test_upgrade.py i tests/. Vid ändring av appen kör python tools/seal.py före testerna.

## Begränsningar och kontroll före godkännande

- Testad med syntetiska data och simulerade webbläsarkonton. Verifiera Gmail, mobil Safari, hemskärmsläge och portalsidor separat på fysisk enhet. Den senaste fysiska rapporten gäller 0.7.2.
- Djupsökning kan missa registreringar som saknar förmedlarens namn eller sökorden. För en okänd förmedlare används bredare kvitto- och avtalsord. Det kan bli många API-anrop vid all historik. Vanlig grundlig sökning finns kvar. Vid ny autentisering kan lokala sammanfattningar behöva läsas in igen.
- Otydliga beskrivningar, flera identiska debiteringar, blandade Apple-köp och förändringar i underlag kan ge osäker gruppering. Jämför belopp, referenser, konto och datum innan du delar eller bekräftar. Delning stöder två delar per ursprungsserie. Dubblettförslag är vägledning, ingen destruktiv sammanslagning.
- Ett utdrag kan ha luckor som inte syns. Senaste raden är en täckningsindikator. Historisk takt är ingen aktuell besparing. Ingen valutakurs hämtas. Klassificering, matchning och prognos är uppskattningar.
- Kontrollera att underlaget och gemensam summa i det tidigare fungerande kontrollfallet är kvar efter djupsökning och efter avbrott. Bekräfta att fel konto, kampanjpriser, krediter och historik hålls utanför. Se [kända problem](KANDA-PROBLEM.md).
