# Prestanda 0.7.6

Mätt 2026-12-22 på kod-commit 4cdeb5d. Endast syntetiska data. **Tiderna är modellerad kö- och transporttid med virtuell klocka, inte uppmätt Gmail och inte mätta på iPad.**

## Varför sökningen tar tid

[Googles kvottabell](https://developers.google.com/gmail/api/guides/quotas), läst 2026-12-22, anger 6 000 enheter per användare och minut och 1 200 000 per projekt och minut. Ett helt mejl kostar 60 enheter, metadata 20, en lista med upp till 500 ID:n 5, historik 2, profil och etiketter 1. Högst 100 hela mejl per minut och konto ryms alltså. Appen håller sig till cirka 94. 6 000 hela mejl tar därför minst en timme oavsett hur snabb koden är. Äldre versioner av Googles sidor anger fortfarande 15 000. Vilken gräns som gäller för det här projektet är inte verifierat och koden utgår från den lägre.

Enligt samma sida påverkar avgifterna från 1 april 2027 den nivå som kallas Scaled Tier. Standardnivån är kostnadsfri. Ingen fakturering är aktiverad och inga kvoter är ändrade.

## Åtgärden

Läget Balanserad läser först hela innehållet i mejl som Gmails egen textsökning pekar ut. Övriga granskas via ämnesrad, avsändare och förhandstext för en tredjedel av kvoten. Vid minsta tvekan läses hela mejlet. Om fler än två tredjedelar behöver läsas i sin helhet hoppar appen över förkontrollen, eftersom den då kostar mer än den sparar.

Kvotåtgång per mejl är ungefär 60p + 20(1 − p) när p är andelen som sökningen pekar ut. Vinsten beror helt på den egna brevlådan. I testdatan är 15 procent utpekade och ytterligare 8 procent läses efter rubrikkontrollen.

## Resultat, ett konto, kall sökning

| Version | Mejl | Läge | Minuter | Anrop | Enheter | MB | Analys ms | Minnestopp MB |
|---|---:|---|---:|---:|---:|---:|---:|---:|
| 0.7.4 | 1000 | fast | 1.6 | 150 | 8886 | 0.1 | 44 | 2 |
| 0.7.4 | 1000 | full | 10.7 | 1003 | 60011 | 1.3 | 123 | 8 |
| 0.7.5 | 1000 | fast | 1.6 | 150 | 8886 | 0.1 | 54 | 5 |
| 0.7.5 | 1000 | full | 10.7 | 1003 | 60011 | 1.3 | 136 | 8 |
| 0.7.6 | 1000 | fast | 1.6 | 150 | 8886 | 0.1 | 50 | 12 |
| 0.7.6 | 1000 | smart | 5.5 | 1085 | 30796 | 0.6 | 55 | 15 |
| 0.7.6 | 1000 | full | 10.7 | 1003 | 60011 | 1.3 | 116 | 14 |
| 0.7.4 | 6000 | fast | 9.5 | 891 | 53291 | 0.9 | 116 | 13 |
| 0.7.4 | 6000 | full | 64.1 | 6013 | 360061 | 7.9 | 579 | 16 |
| 0.7.5 | 6000 | fast | 9.5 | 891 | 53291 | 0.9 | 138 | 15 |
| 0.7.5 | 6000 | full | 64.1 | 6013 | 360061 | 7.9 | 610 | 16 |
| 0.7.6 | 6000 | fast | 9.5 | 891 | 53291 | 0.9 | 152 | 14 |
| 0.7.6 | 6000 | smart | 33.1 | 6507 | 185111 | 3.4 | 245 | 17 |
| 0.7.6 | 6000 | full | 64.1 | 6013 | 360061 | 7.9 | 781 | 17 |
| 0.7.4 | 15000 | fast | 23.7 | 2226 | 133226 | 2.2 | 281 | 15 |
| 0.7.4 | 15000 | full | 160.3 | 15031 | 900151 | 19.8 | 1360 | 20 |
| 0.7.5 | 15000 | fast | 23.7 | 2226 | 133226 | 2.2 | 303 | 15 |
| 0.7.5 | 15000 | full | 160.3 | 15031 | 900151 | 19.8 | 1413 | 20 |
| 0.7.6 | 15000 | fast | 23.7 | 2226 | 133226 | 2.2 | 345 | 17 |
| 0.7.6 | 15000 | smart | 82.7 | 16266 | 462776 | 8.4 | 434 | 20 |
| 0.7.6 | 15000 | full | 160.3 | 15031 | 900151 | 19.8 | 1734 | 20 |
| 0.7.4 | 50000 | fast | 79.1 | 7416 | 444076 | 7.4 | 753 | 20 |
| 0.7.4 | 50000 | full | 534.2 | 50101 | 3000501 | 65.9 | 4635 | 37 |
| 0.7.5 | 50000 | fast | 79.1 | 7416 | 444076 | 7.4 | 864 | 20 |
| 0.7.5 | 50000 | full | 534.2 | 50101 | 3000501 | 65.9 | 5398 | 37 |
| 0.7.6 | 50000 | fast | 79.1 | 7416 | 444076 | 7.4 | 989 | 22 |
| 0.7.6 | 50000 | smart | 276.0 | 54216 | 1542576 | 28.0 | 1300 | 37 |
| 0.7.6 | 50000 | full | 534.2 | 50101 | 3000501 | 65.9 | 7031 | 36 |

## Träffbild mot facit

| Version | Mejl | Läge | Avtal i facit | Rätt | Missade | Falska | Rätt kostnad och period |
|---|---:|---|---:|---:|---:|---:|---:|
| 0.7.4 | 1000 | fast | 20 | 14 | 6 | 0 | 12 |
| 0.7.4 | 1000 | full | 20 | 16 | 4 | 0 | 14 |
| 0.7.5 | 1000 | fast | 20 | 14 | 6 | 0 | 12 |
| 0.7.5 | 1000 | full | 20 | 16 | 4 | 0 | 14 |
| 0.7.6 | 1000 | fast | 20 | 18 | 2 | 0 | 18 |
| 0.7.6 | 1000 | smart | 20 | 19 | 1 | 0 | 19 |
| 0.7.6 | 1000 | full | 20 | 20 | 0 | 0 | 20 |
| 0.7.4 | 6000 | fast | 120 | 84 | 36 | 0 | 72 |
| 0.7.4 | 6000 | full | 120 | 96 | 24 | 0 | 84 |
| 0.7.5 | 6000 | fast | 120 | 84 | 36 | 0 | 72 |
| 0.7.5 | 6000 | full | 120 | 96 | 24 | 0 | 84 |
| 0.7.6 | 6000 | fast | 120 | 108 | 12 | 0 | 108 |
| 0.7.6 | 6000 | smart | 120 | 120 | 0 | 0 | 120 |
| 0.7.6 | 6000 | full | 120 | 120 | 0 | 0 | 120 |
| 0.7.4 | 15000 | fast | 300 | 210 | 90 | 0 | 180 |
| 0.7.4 | 15000 | full | 300 | 240 | 60 | 0 | 210 |
| 0.7.5 | 15000 | fast | 300 | 210 | 90 | 0 | 180 |
| 0.7.5 | 15000 | full | 300 | 240 | 60 | 0 | 210 |
| 0.7.6 | 15000 | fast | 300 | 270 | 30 | 0 | 270 |
| 0.7.6 | 15000 | smart | 300 | 300 | 0 | 0 | 300 |
| 0.7.6 | 15000 | full | 300 | 300 | 0 | 0 | 300 |
| 0.7.4 | 50000 | fast | 1000 | 700 | 300 | 0 | 600 |
| 0.7.4 | 50000 | full | 1000 | 800 | 200 | 0 | 700 |
| 0.7.5 | 50000 | fast | 1000 | 700 | 300 | 0 | 600 |
| 0.7.5 | 50000 | full | 1000 | 800 | 200 | 0 | 700 |
| 0.7.6 | 50000 | fast | 1000 | 900 | 100 | 0 | 900 |
| 0.7.6 | 50000 | smart | 1000 | 1000 | 0 | 0 | 1000 |
| 0.7.6 | 50000 | full | 1000 | 1000 | 0 | 0 | 1000 |

**Andelarna säger inget om verklig träffsäkerhet.** Fällorna är valda för att visa kända fel och är vanligare här än i en riktig brevlåda. Var tjugonde avtal är medvetet svårt: inga sökbara ord och en intetsägande inledning. Snabb missar alltid det. Balanserad missar det vid 1 000 mejl. Vid större brevlådor hittas det bara för att samma syntetiska avsändare redan har gett en träff. Grundlig läser allt och är fortfarande det säkraste läget.

## Återbruk och avbrott

Upprepad sökning i samma session:

| Mejl | Läge | Sekunder | Anrop | Enheter | Återanvända |
|---:|---|---:|---:|---:|---:|
| 1000 | fast | 0.6 | 2 | 7 | 148 |
| 1000 | smart | 1.2 | 4 | 17 | 1000 |
| 1000 | full | 0.9 | 3 | 12 | 1000 |
| 6000 | fast | 0.9 | 3 | 12 | 888 |
| 6000 | smart | 4.5 | 15 | 72 | 6000 |
| 6000 | full | 4.0 | 13 | 62 | 6000 |
| 15000 | fast | 1.8 | 6 | 27 | 2220 |
| 15000 | smart | 10.8 | 36 | 177 | 15000 |
| 15000 | full | 9.3 | 31 | 152 | 15000 |
| 50000 | fast | 4.8 | 16 | 77 | 7400 |
| 50000 | smart | 34.8 | 116 | 577 | 50000 |
| 50000 | full | 30.3 | 101 | 502 | 50000 |

Avbrott efter 700 anrop i en brevlåda med 6 000 mejl, därefter återupptagning:

| Läge | Minuter totalt | Anrop | Enheter | Rätt | Position |
|---|---:|---:|---:|---:|---|
| fast | 9.6 | 892 | 53411 | 108 | avbrott vid 696, miss sammansatt ord i ämne 6, miss dold djupt i texten 6 |
| smart | 33.2 | 6508 | 185231 | 120 | avbrott vid 684 |
| full | 64.2 | 6014 | 360181 | 120 | avbrott vid 696 |

Avbrottet kostar högst de två anrop som var på väg. Inga mejl dubbelräknas.

## Kör själv

```sh
node --expose-gc tools/bench076.cjs 1000,6000,15000,50000
node --expose-gc tools/bench.cjs WORK
```

Den äldre mätaren ger exakt samma tid, anrop och enheter för Grundlig som i 0.7.5. Svarstiderna antas vara 200–1 300 ms för hela mejl, 120–600 ms för metadata och 300 ms för listor. CPU och minne är mätta i Node 22 på Linux.
