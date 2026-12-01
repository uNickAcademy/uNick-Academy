## Wspólny formularz i umowa PDF (30.11.2026)

Korekta z 1.12.2026: G4 Podcasts w Kaźmierzu trwa 17:30–18:30. Zgodnie z potwierdzeniem Fundacji czwartkowe Tarnowo jest w ZST: G7 Teenage Talk 15:00–16:00, G8 Podcasts 16:15–17:15. Aktywne zaproszenia poprawiono, a pierwotne snapshoty i PDF-y zachowano bez zmian. Panel umów oznacza dotknięte dokumenty G4 i udostępnia osobną poprawioną wersję (`?version=corrected`), z jawną notą o zmianie godzin. Pobranie korekty nie wysyła maila ani nie potwierdza podpisu. Ponowienie starego zgłoszenia nie wyśle błędnego PDF-u. Nowe powiadomienia i generator używają jednej konfiguracji `contractGroups` zamiast osobnych kopii godzin. Test `foundation-schedule.cjs` sprawdza wszystkie grupy: tylko G2 i G9 trwają dwie godziny.

Adres `/uczestnictwo/potwierdz` udostępnia grupy z aktywnych, wysłanych zaproszeń kampanii. Wybór grupy nie zmienia przydziału: serwer dopasowuje grupę, imię i nazwisko oraz adres e-mail do istniejącego zaproszenia. Prośba o kod przekazuje tylko te cztery pola. Dopiero potwierdzenie kodu przesyła komplet danych.

Formularz prowadzi kolejno przez dane opiekuna, dane dziecka i adres zamieszkania. Ulica i numer domu/lokalu mają osobne pola, a gmina jest wybierana z czterech gmin projektu. Brak nazwy ulicy jest dozwolony; numer i miejscowość pozostają wymagane. Adres jest składany do dotychczasowego pola umowy, więc starsze otwarte formularze i zapisane dane zachowują zgodność. Obowiązkowe potwierdzenia są oznaczone gwiazdką i natywnym atrybutem `required`.

Pełny adres zamieszkania uczestnika jest wymagany w formularzu i umieszczany w umowie PDF. Nowe pakiety mają logo Fundacji w lewym dolnym rogu i logo LGD w prawym dolnym rogu stron tworzonych przez generator; oryginalne załączniki zachowują własny układ. Dawniejsze zapisy bez adresu pozostają czytelne i nie są przepisywane.

Kod jest ważny 15 minut, można go ponowić po 5 minutach, a pięć błędnych prób blokuje sprawdzenie. Baza zapisuje atomowo odpowiedź „tak”, dane do panelu i niezmienny PDF. Ponowienie nie tworzy kolejnej umowy. Resend wysyła zapisany pakiet z kluczem idempotencji; błąd wysyłki pozwala ponowić tym samym kodem. Rodzina drukuje, podpisuje i przynosi oryginał na pierwsze zajęcia. Pakiet zawiera umowę, informacje o danych, uzupełniony formularz LGD i informację Województwa. Indywidualne linki zachowują dotychczasowe działanie.

Wymagana migracja tego wydania: `20261130180000_foundation_public_confirmation.sql`. Tabela kodów i RPC są dostępne wyłącznie dla `service_role`. Generator wymaga ustawień `foundation_contract_settings` z `ready=true` i kompletem przygotowanych informacji projektowych; domyślne `ready=false` zabezpiecza niekonfigurowane środowiska. Wymagane zmienne serwera: `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, publiczny URL i klucz Supabase. Pliki generatora są ujęte w śladzie funkcji Vercel.

Kontrola regresji żądania kodu: `node tests/foundation-public-confirmation.cjs`. Pozostałe kontrole: testy potwierdzeń, umów/PDF i bazy, TypeScript, lint, build oraz próba przeglądarka → kod e-mail → panel → otrzymany PDF. Dalsze kanały potwierdzenia powinny korzystać z tych samych walidatorów i atomowego zapisu, zachowując historię dokumentu.

---

## Zmiana odpowiedzi o terminie (21.11.2026)

Przycisk „Zmień odpowiedź dotyczącą terminu” działa również po wcześniejszym potwierdzeniu lub zapisaniu danych. Odpowiedź „Nie, termin mi nie odpowiada — proszę o kontakt” zapisuje opcjonalną wiadomość i wyświetla potwierdzenie bez żądania danych. W panelu potwierdzeń widać aktualną odpowiedź, wiadomość rodzica i liczbę próśb o kontakt. Wysłane linki działają dalej; zmiana formularza nie wysyła kolejnych maili.

Aktualny stan jest w `foundation_contract_responses`, a kolejne odpowiedzi w oddzielnej historii tylko do dopisywania. RPC blokuje zaproszenie i sprawdza jego ważność; powtórzenie identycznego żądania nie powiela historii. Zapis danych sprawdza aktualną odpowiedź, więc po zmianie na „nie” nie zapisuje nowego formularza. Poprzednio zapisane dane pozostają zachowane. Migracja: `20261121064120_foundation_schedule_response_changes.sql`.

# Aktualny etap — potwierdzenia i dane (21.11.2026)

Rodzic potwierdza termin i uzupełnia dane uczestnika oraz rodzica/opiekuna. Pełny adres zastępuje pole miejscowości. Formularz nie zbiera zgód ani akceptacji umowy, nie zapisuje ich domyślnie i nie generuje PDF. Jedyna informacja pod przyciskiem: „Na podstawie tych danych zostanie sporządzona umowa.” Pełna informacja o danych jest dostępna pod oddzielnym linkiem w stopce. Pełnoletni uczestnik podaje własny kontakt. Poprawki nazwiska lub wieku zapisują się do wyjaśnienia, bez automatycznego odrzucania wcześniej przydzielonej osoby.

Dane trafiają do `foundation_participant_details`, oddzielnie od historycznych umów. Nie zapisujemy daty urodzenia po wyliczeniu wieku, PESEL-u ani fikcyjnych zgód. Ponowienie zapisu jest idempotentne; administrator pobiera dane do umów w CSV.

Panel `/admin/fundacja/potwierdzenia` zawiera kampanię `preliminary-2026-11-21-v1` przygotowaną z aktualnych list grup. Dedupikacja następuje po uczestniku i zgłoszeniu, a nie po adresie rodzica; rodzeństwo otrzymuje odrębne linki. Nadawca jest wymuszony po stronie serwera: `uNick Academy Foundation <hello@unick-academy.pl>`. Wysyłka korzysta z istniejącej konfiguracji Resend, rejestruje ID przyjętej wiadomości, atomowo oznacza rozpoczęcie i nie ponawia samoczynnie wyniku niepewnego. Sekrety linków nie trafiają do rejestru wysyłki. Nowe zaproszenie zastępuje wcześniejszy test dla Bena, zachowując historię.

Nowa migracja: `20261120231307_foundation_participant_details_and_mailings.sql`. Sprawdzenia: `node tests/foundation-confirmation.cjs`, test bazy poniżej, TypeScript, lint i produkcyjny build. Komponent formularza nie wyświetla komunikatu o brakującym numerze grantu. Właściwy etap umów pozostaje do późniejszego uruchomienia; opis poniżej dokumentuje wcześniejszą wersję.

---

# Potwierdzenia i umowy — Kreatorzy Przyszłości

Panel: `/admin/fundacja/umowy`; formularz rodzica: `/uczestnictwo#token=…`.

Administrator wybiera istniejące zgłoszenie i aktualny przydział z arkusza. Dziewięć grup sezonu grudzień 2026–kwiecień 2027 ma osobny katalog; źródłowe deklaracje i pierwotne preferencje pozostają zachowane. Początek wsparcia zależy od dnia grupy: 1, 2 lub 3 grudnia. API sprawdza imię i nazwisko, daty i grupy; baza pilnuje limitu 12 aktywnych przydziałów, również przy równoczesnych żądaniach.

Rodzic potwierdza miejsce i termin albo zgłasza potrzebę kontaktu. Dopiero odpowiedź „tak” otwiera dane i umowę. Dorosły uczestnik podpisuje samodzielnie. Wiek liczony jest na pierwsze wsparcie; data urodzenia nie trafia do zapisu umowy. PDF zawiera umowę, informacje Fundacji, pełną klauzulę LGD po jej skonfigurowaniu, uzupełniony oryginalny formularz LGD nr 7 i informację Województwa. Potrzeb dostępności w formularzu LGD nie zaznaczamy za rodzica.

Po otrzymaniu ostatecznych dokumentów rodzic podpisuje je, wysyła skan na skonfigurowany adres i dostarcza oryginał na pierwsze zajęcia. Administrator osobno potwierdza skan i oryginał. Kliknięcie potwierdzeń ani pobranie PDF nie oznacza odebrania podpisanych dokumentów. Ochrona małoletnich, upoważnienia do odbioru i ewentualne dobrowolne zgody publikacyjne są osobnymi procesami.

## Uzupełnienie danych projektu

Przed ostatecznymi umowami należy wpisać numer z podpisanej umowy grantowej, właściwy okres archiwizacji, pełną informację LGD i rzeczywiste informacje o dostawcach/przekazywaniu danych. Nie zastępuj numeru grantu numerem projektu parasolowego ani numerem zadania. Regulamin publiczny zawiera alternatywne sposoby liczenia archiwizacji; wybór wymaga podpisanej umowy.

Administrator może jawnie wybrać **wersję do sprawdzenia** mimo brakujących danych. Rodzic i każda strona PDF otrzymują oznaczenie „do uzupełnienia”; brak numeru ma etykietę „DO UZUPEŁNIENIA”. Ostateczne dokumenty nadal wymagają kompletnej konfiguracji. Dotyczy to również zaproszenia testowego dla rodzica Bena Rudd — nie udajemy kompletu informacji LGD. Po uzupełnieniu danych należy wycofać wcześniejszy link i utworzyć nową wersję; historia odpowiedzi i dokumentów pozostaje.

## Bezpieczeństwo i historia

- Oddzielne tabele zaproszeń, odpowiedzi, umów i konfiguracji. Bez zmian w źródłowych deklaracjach.
- 256-bitowy sekret jest tylko we fragmencie indywidualnego linku; w bazie przechowywany jest SHA-256. Link wygasa po 30 dniach i może zostać wycofany.
- RLS: administrator odczytuje dane, rodzic korzysta wyłącznie z serwerowych tras z sekretem. Klucz uprzywilejowany pozostaje na serwerze. Trasy i PDF mają `no-store` i `no-referrer`.
- Odpowiedź na termin jest niezmienna. Korekta tworzy nowe zaproszenie. Dane, dokładna wersja dokumentów, PDF i jego hash są zapisywane raz; ponowienie pobiera te same bajty.
- Brak PESEL-u, dokładnego adresu, diagnoz i wymuszonych zgód promocyjnych. CSV kontaktowy zabezpiecza przed formułami i wybiera najnowszą wersję na zgłoszenie.
- Interfejs przygotowuje wiadomość do skopiowania; sam nie wysyła kampanii. Wysyłka wymaga osobnej dyspozycji.

## Źródła i wydanie

Materiały LGD: https://dolinasamy.pl/nabor-nr-20906adsgrantyefs.html — pakiet startowy, załącznik 7, umowa grantowa (ochrona danych w §20, archiwizacja §6). Kalendarz: https://www.gov.pl/web/cea/kalendarz-roku-szkolnego. Oryginały szablonów PDF przechowujemy w `assets/foundation-contract`; oryginalne DOCX są w pakiecie materiałów projektu. W regionalnej informacji uzupełniono numer projektu parasolowego i LGD jako jego beneficjenta. Nie są to numery indywidualnego grantu Fundacji.

Zastosować wyłącznie migracje `foundation_participant_contracts` oraz `foundation_confirmation_responses` z tego wydania. Nie uruchamiać automatycznie innych zaległych migracji repozytorium. Pliki PDF/fonty są jawnie dodane do śladu funkcji Vercel.

Sprawdzenia: `node tests/foundation-contracts.cjs`, `node tests/foundation-contract-database.mjs` (PGlite w `PGLITE_MODULE`), TypeScript, lint zmienionych tras i komponentów, produkcyjny build oraz wizualny przegląd PDF. PGlite weryfikuje RLS, blokadę bez potwierdzenia terminu, niezmienność odpowiedzi, powtórzenia, odwołanie/wygaśnięcie, oddzielenie skanu od oryginału i limit 12 miejsc.
