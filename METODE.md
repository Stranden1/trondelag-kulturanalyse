# Metode, datakvalitet og begrensninger

Dette dokumentet redegjør for datagrunnlag, valg av tidsperiode, statistiske mål, kvalitetssikring og metodiske forbehold i **Kulturanalyse Trøndelag**.

---

## 1. Avgrensning og populasjon

- **Geografisk enhet:** Alle **38 aktive kommuner i Trøndelag** (kommunenummer `5001`–`5061`), sammenlignet mot fylkessummen **Trøndelag (`EKA50` / `50`)** og **Hele landet (`EAK` / `0`)**.
- **Tidsperiode:** **2020–2025** for KOSTRA-tall og **2020–2026** for befolkningsdata (per 1. januar).
- **Begrunnelse for startår 2020:** Trøndelag gjennomgikk omfattende kommunesammenslåinger 1. januar 2020 (bl.a. nye Steinkjer, Namsos, Orkland, Heim, Nærøysund, Indre Fosen og Ørland). Ved å starte panelet i 2020 unngår vi tidsseriebrudd og sammenligner identiske geografiske enheter gjennom hele perioden.
- **Sentralitetsinndeling:** Hver kommune er koblet mot SSBs offisielle *Standard for sentralitet* (KLASS korrespondanse `131 → 128` per 1.1.2025). Trøndelag spenner fra klasse 2 (Trondheim) til klasse 6 (13 minst sentrale kommuner).

---

## 2. Datakvalitet og automatisert kontroll

Alle rådata lastes ned direkte fra SSBs API i JSON-stat2-format og loggføres med SHA-256-hash og hentetidspunkt i `data/raw/manifest.json`. Følgende kontroller kjøres automatisk i `build_dataset.py` og `tests/test_pipeline.py`:

1. **Fullstendig kommuneliste:** Bekrefter nøyaktig 38 aktive kommuner i Trøndelag (ekskluderer historiske koder som `5004 Steinkjer (2018-2019)`).
2. **Kryssjekk mellom uavhengige befolkningstabeller:** Folketallet i tabell `11342` kryssjekkes mot summen av alle ettårige alderskull (0–105+) og begge kjønn i tabell `07459`. Resultat: **0 avvik** på tvers av 228 kommune-år (38 kommuner × 6 år).
3. **Ingen skjult nullutfylling:** Manglende verdier i SSB (`null`) bevares eksplisitt som `None` / `null` gjennom hele pipelinen og vises som `—` i tabeller.
4. **Faktiske hull i 2025-rapporteringen (`quality_report.json`):**
   - `bibliotek_besok_per_innb`: 36/38 kommuner (mangler **Indre Fosen** og **Åfjord**)
   - `bibliotek_utlaan_per_innb`: 37/38 kommuner (mangler **Inderøy**)
   - `kino_besok_per_forestilling`: 31/38 kommuner (7 kommuner uten innrapportert kinodrift)
   - Øvrige kjerneindikatorer (kulturutgifter, kulturskoledeltakelse, venteliste, kulturskoleøkonomi, bibliotekarrangementer): **38/38**.

---

## 3. Statistiske valg

- **Median fremfor gjennomsnitt i gruppeanalyser:** Kommunestørrelse og kommuneøkonomi i Trøndelag er sterkt skjevfordelt (Trondheim utgjør ca. 44 % av fylkets befolkning; små kraftkommuner som Raarvihke–Røyrvik og Tydal har svært høye utgifter per innbygger). For sammenligning mellom sentralitetsklasser bruker vi derfor **medianen** for å representere en typisk kommune i gruppen.
- **Rangkorrelasjon (Spearman $\rho$) ved siden av Pearson $r$:** Fordi flere variabler har tydelige uteliggere og skjev fordeling (som folketall og kr/innb), rapporterer vi primært **Spearmans rangkorrelasjon ($\rho$)** som er robust mot ekstremverdier, sammen med log-transformert folketall der det er faglig relevant.
- **Ingen kausalitetskrav fra tverrsnittsdata:** Korrelasjoner (f.eks. mellom kulturskoleutgift per barn og deltakelsesandel, $\rho = 0{,}60$) tolkes som strukturelle sammenhenger, ikke isolerte årsak-virkning-bevis.

---

## 4. Sentrale tolkningsforbehold

1. **Smådriftsulemper og kraftinntekter:** Høye netto driftsutgifter til kultur per innbygger i små distriktskommuner skyldes faste driftskostnader fordelt på få innbyggere og ulikt inntektsgrunnlag – ikke automatisk bredere eller bedre kulturtilbud.
2. **Kombinasjonsbibliotek:** Svært høye besøkstall per innbygger (f.eks. Meråker 24,9 og Tydal 21,8) forekommer ofte der folkebiblioteket er samlokalisert med skole eller kulturhus, slik at elevtrafikk inngår i besøkstelleren.
3. **Løpende kroner:** KOSTRA-utgifter 2020–2025 er gjengitt i nominelle (løpende) kroner. En ren realbudsjettanalyse bør deflatere med SSBs kommunale deflator.
4. **Hva KOSTRA ikke fanger opp:** Offentlige driftsutgifter og besøkstall sier lite om frivillig sektor, uformelle møteplasser, profesjonelt kunstliv, sosiale barrierer (økonomi/transport) og opplevd kvalitet.

---

## 5. Anbefalt utvidelse mot årlig statussak og kultur-dashboard (revidert kulturlov)

Revidert kulturlov (1. juli 2025) lovfester plikten til en skriftlig oversikt over **status og utviklingsbehov** på kulturfeltet (§ 4), samtidig som prinsippet om **armlengdes avstand** (§ 2 a) flytter politisk styring fra enkelttildelinger til overordnede mål, strategier og budsjetter. For å gå fra deskriptiv kommunestatistikk til en komplett årlig statusoversikt og beslutningsstøtte for regional kulturpolitikk i Trøndelag bør dette rammeverket kobles mot:
- **Fylkeskommunale virkemiddeldata:** Geografisk og tematisk oversikt over regionale tilskuddsordninger, Den kulturelle skolesekken (DKS), Ung kultur møtes (UKM), Fylkesmusikerne og profesjonelle kulturinstitusjoner.
- **Norsk kulturindeks (Telemarksforsking):** Bredere mål på kunst-, musikk-, scene-, museum- og frivillighetsaktivitet.
- **Ungdata / HUNT:** Ungdoms egenopplevde kulturdeltakelse, trivsel og sosioøkonomiske barrierer for deltakelse.
- **Kvalitativ datainnsamling:** Målrettede intervjuer med kulturskoleledere og kulturansvarlige i både køkommuner (f.eks. Inderøy, Steinkjer, Trondheim) og kommuner med kraftig barnetallsfall (f.eks. Holtålen, Høylandet) for å forstå *årsakene* bak tallene.
