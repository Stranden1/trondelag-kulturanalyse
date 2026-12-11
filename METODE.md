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

1. **Bredt kulturbegrep, smådriftsulemper og kraftinntekter:** KOSTRAs «kultursektoren» (`KOSdriftinnb0000`) omfatter normalt også idrett og kommunale idretts- og kulturbygg – ikke bare allmenn kultur (`KOSdriftallmenni0000`). Høye netto driftsutgifter per innbygger i små distriktskommuner skyldes dessuten faste driftskostnader fordelt på få innbyggere og ulikt inntektsgrunnlag – ikke automatisk bredere eller bedre kulturtilbud.
2. **Definisjonsforbehold for både bibliotek og kulturskole:** Svært høye bibliotekbesøk per innbygger (f.eks. Meråker 24,9 og Tydal 21,8) forekommer ofte ved kombinasjonsbibliotek (skole + folkebibliotek). Tilsvarende bør svært høye kulturskoleandeler (f.eks. Holtålen 53,2 %) kontrolleres for gruppetilbud i skoletid/SFO eller interkommunale ordninger, og 0,0 % venteliste må sjekkes for om det betyr «ingen kø» eller «ingen venteliste ført».
3. **Pandemiår og pris- og lønnsvekst:** Startåret **2020 er et pandemiår for alle tidsserier**, ikke bare bibliotekbesøk. KOSTRA-utgifter 2020–2025 er gjengitt i løpende kroner og må justeres for pris- og lønnsvekst (SSBs kommunale deflator) ved en ren realbudsjettanalyse.
4. **Hva KOSTRA ikke fanger opp:** Offentlige driftsutgifter og besøkstall sier lite om **sørsamisk kultur**, frivillig sektor, uformelle møteplasser, profesjonelt kunstliv, sosiale barrierer (økonomi/transport), opplevd kvalitet og framtidige **befolkningsframskrivinger**.

---

## 5. Anbefalt utvidelse mot årlig statussak og kultur-dashboard (revidert kulturlov)

Revidert kulturlov (1. juli 2025) forankrer formålet om *«eit ope og opplyst offentleg ordskifte»* (§ 1), avgrenser politisk instruksjonsmyndighet ved avgjørelser som i hovedsak bygger på kunst- eller kulturfaglig skjønn (§ 2 a), og lovfester plikten til en skriftlig oversikt over **status og utviklingsbehov** knyttet til planarbeidet etter plan- og bygningsloven kap. 8 og 11 (§ 4). I Trøndelag har fylkestinget i tillegg vedtatt en årlig statussak for Hovedutvalg for kultur (FT-sak 142/25), og retningslinjene for *Regionalt kulturfond Trøndelag* (13.6.2025) krever politisk behandlet § 4-oversikt fra søkerkommuner. For å gå fra deskriptiv kommunestatistikk til en komplett statusoversikt og beslutningsstøtte bør dette rammeverket kobles mot:
- **Felles § 4-faktaark til kommunene:** Standardiserte kommunefaktaark fra 38-kommunersmodellen (pluss nøkkeltall for andel kommuner med politisk behandlet § 4-oversikt).
- **Fylkeskommunale virkemiddeldata:** Geografisk og tematisk oversikt over regionale tilskuddsordninger, profesjonelle kulturinstitusjoner, Fylkesmusikerne, DKS, UKM, fylkesbiblioteket og sørsamisk kultur.
- **Norsk kulturindeks, Ungdata og befolkningsframskrivinger:** Bredere mål på kunst-, musikk-, scene-, museum- og frivillighetsaktivitet, ungdoms opplevde barrierer samt SSBs framskrivinger for barn 6–15 år.
- **Kvalitativ datainnsamling:** Målrettede samtaler med kulturskoleledere og kulturansvarlige i både kommuner med lav deltakelse, høy kø (på tvers av sentralitetsklasser) og kraftig barnetallsfall for å forstå *årsakene* bak tallene.
