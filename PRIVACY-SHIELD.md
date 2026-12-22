# Privacy Shield 0.7.6

Lokalt filter i [shield.js](shield.js). `tools/seal.py` kopierar det till e-postarbetaren och gränssnittet. Ett test kontrollerar att kopiorna är identiska. Inga nätanrop.

| Uppgift | Behandling |
|---|---|
| Lösenord eller engångskod med värde, eller sådant ord i ämnesraden | Hela mejlet utesluts ur analysen |
| Enbart omnämnande av lösenord, kod, CVC, BankID eller adressetikett | Meningen tas bort, resten analyseras |
| Kortnummer och andra nummer med 13–19 siffror | Meningen tas bort i mejl, värdet maskeras i bankrader |
| IBAN | Maskeras efter kontrollräkning |
| Personnummer och samordningsnummer | Maskeras vid giltigt datum och kontrollsiffra |
| Svenska mobilnummer | Maskeras |
| Kontonummer | Maskeras bara när det står en etikett som "Kontonummer" före |
| Kända format för API-nycklar, OAuth-token och JWT | Maskeras |

Belopp, datum, organisationsnummer, order- och kundnummer bevaras, eftersom de behövs för uppsägning och matchning.

## Gränser

Filtret kan missa andra format, till exempel kontonummer utan etikett, utländska telefonnummer, fria adresser och koder utan förklarande ord. Det är ett komplement. Huvudskydden är att fri mejltext aldrig lämnar arbetaren, att bara namngivna fält kan visas, att nätmålen är spärrade och att [memory.js](memory.js) bara godtar bankfält.

Tester i tests/test_shield.cjs använder officiella testnummer.
