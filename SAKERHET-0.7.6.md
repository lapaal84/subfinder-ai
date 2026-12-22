# Säkerhetsgranskning 0.7.6

Intern granskning av kod-commit 4cdeb5d. Ingen oberoende revision har gjorts. Se [hotmodellen](HOTMODELL.md).

## Funna brister i 0.7.5 som är åtgärdade

| Nivå | Brist | Åtgärd |
|---|---|---|
| Hög | Ett mejl med många blanksteg låste arbetaren i cirka 16 s, många radbrytningar gav cirka 14 s | Linjär tolkning och fuzztest |
| Hög | Personnummer kunde visas som kundnummer och hamna i uppsägningsutkast | Maskering före fältuttag |
| Medel | Privat mobilnummer kunde tas ut som fältet Telefon | Maskering |
| Medel | Arbetaren saknade webbläsartvingad nätspärr | CSP via service worker |
| Medel | Google-åtkomst kunde inte återkallas från appen | Återkallelse med bekräftelse |
| Medel | Uppgifter låg kvar på obestämd tid efter nekad åtkomst | Rensning efter tio minuter |
| Låg | ZIP-filer med manipulerade namn eller orimlig angiven storlek | Avvisas |
| Låg | Import av bankminne tillät 128 MiB | Sänkt till 16 MiB, tak för antal och fältlängd |

## Kontrollerat utan ändring

- Gmail Client ID, enbart `gmail.readonly`, sidans nätpolicy, inloggningsflikens CSP och kryptoalgoritmerna är oförändrade.
- `allowMail=false` är fast i koden. Äldre och labbmärkta kopior avvisas.
- Fel lösenfras, manipulerad data, samtidiga flikar, avbruten skrivning och lagringsbrist täcks av tidigare tester, som är omkörda.
- Låsning tömmer arbetsvy, bankserier, egna val, utkast och lösenfrasfältet.

## Leveranskedja

Appen har inga externa programbibliotek. Det enda externa skriptet är Google Identity Services i inloggningsfliken. Playwright, Selenium och openpyxl används bara i tester och följer inte med appen. Ingen sårbarhetsdatabas har behövt köras mot appen, eftersom det inte finns några paketberoenden.

## Inte verifierat

- Verklig återkallelse hos Google. Adress och metod följer Googles dokumentation, men svaret är bara simulerat.
- Verklig förlängning med föreslaget konto.
- Safari på fysisk iPad och iPhone.
- Om Googles villkor tillåter permanent lagring. Den är fortsatt avstängd, se [villkorsgranskningen](GOOGLE-POLICY-0.7.5.md).

Inga kända kritiska eller höga brister är öppna i koden. Den delade domänen i hotmodellen bör lösas före 1.0.

## Efter Codex-granskningen

Den oberoende [granskningen](CODEX-REVIEW.md) fann tre höga brister som den interna granskningen ovan missade. Slutsatsen att inga höga brister var öppna var alltså fel. Alla tolv fynd är [korrigerade](KORRIGERING-0.7.6.md) i c53ac08 men inte oberoende verifierade. Publiceringsstoppet gäller.
