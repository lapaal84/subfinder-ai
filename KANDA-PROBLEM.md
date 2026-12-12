# Kända problem

| Prioritet och läge | Observation och orsak | Åtgärd, kvarstående risk och test |
|---|---|---|
| P1 · öppet 0.7 | Klarna visades med obestyrkt månadspris och tolv gånger detta i besparing. Många källor i Kampanjer. Reklam, kredit eller avbetalning är hypoteser. Original ej granskat. Koden kan kombinera första belopp med period från annan träff | 0.7.1 ska kräva sammanhängande abonnemangsbevis. Kontrollera på iPad efter godkännande |
| P1 · tidigare | Kvotstopp vid samtidig Gmail-läsning. Exakt leverantörsgräns ej fastställd | 0.6.2 gemensam kö och återupptagning. tests/test_queue.cjs. Externa gränser kvarstår |
| P1 · tidigare 0.6.2 | Inaktiv Gmail-knapp. Saknad kö och fel skriptintegritet reproducerade i simulering, fysisk orsak okänd | 0.6.3 startdiagnostik och atomiskt paket. tests/test_upgrade.py |
| P2 · tidigare | Sammanblandning av flera avtal och saknat antal källkonton i utvecklingskod | 0.7 grupper och återställd visning. tests/test_analysis.cjs och tests/test_mail.py. Otydliga ID:n ger fortsatt osäkerhet |
| P2 · öppet | HTML-varianter, språk och externa länkmål kan ändras | Begränsade fält, förvalda mål, lokala utkast. tests/test_security.cjs. Kontrollera mottagare manuellt |

## Uppföljning 0.7.1

- P1, åtgärdad kodväg i granskningsgrenen. Föregående bedömning kunde använda pris från ett mejl och period från ett annat. Den kombinationen är borttagen. Även fristående kampanjpris i ett blandat mejl kräver betalningssignal. Fall 11–22 och 40 i [precisionstesterna](tests/test_precision.cjs). Det rapporterade fysiska problemet är öppet tills det verifierats på enheten.
- P2, kvarstår. Flera avtal utan identifierare kan sammanfalla. Samma tjänst med olika stavning kan förekomma flera gånger. Delade referenser och samma belopp ger ingen säker identitet. Fall 23, 24 och 33–35. Full samordning planeras till 0.8.
- P2, kvarstår. Försiktig filtrering kan missa riktiga avtal, särskilt vid blandad kreditinformation, villkorsspråk eller säkerhetstext. Granska filtrerade träffar. Okända språk och valutaväxling stöds inte generellt. [Webbläsartestet](tests/test_mail.py) skyddar återställning och redigering.
- P2, kvarstår. Enhetsurklipp, fysisk Safari, hemskärmsappens OAuth-återgång och externa sidors aktuella funktion behöver kontrolleras per utgåva.
