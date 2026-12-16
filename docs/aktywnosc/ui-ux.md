# Aktywność — projekt UI/UX

Aktualny wygląd Home i Aktywności oraz dopracowane interakcje Planu, Treningów, Diety i Postępów zapisano w [zatwierdzonym projekcie aplikacji](../plan-ui-ux.md) i [interaktywnym prototypie](../prototyp-ui.html). Gdy wygląd lub przebieg interakcji różni się między makietami, obowiązuje zatwierdzony projekt aplikacji.

Kierunek zaakceptowany 12 grudnia 2026. Podstawa: UI/UX Pro Max. Główna platforma: iPhone, dodatkowo podgląd na komputerze. System kolorów i typografii: [MASTER.md](../../design-system/aktywnosc/MASTER.md). Funkcje i reguły: [wymagania.md](wymagania.md).

## Wejście i nawigacja

Ekran wejściowy ma dwa duże kafelki: Budżet i Aktywność. Budżet otwiera istniejący interfejs bez zmian. Aktywność otwiera Dzisiaj.

Na telefonie dolny pasek ma pięć pozycji: Dzisiaj, Plan, Treningi, Dieta, Postępy. Każda zawiera ikonę Lucide i podpis. Aktywna pozycja wyróżnia się kolorem oraz stanem zaznaczenia. Ustawienia są dostępne z nagłówka; zawierają również powrót do wyboru modułu. Systemowe Wstecz i bezpośrednie odnośniki do ekranów mają działać przewidywalnie.

Na komputerze te same sekcje przechodzą do bocznej nawigacji. Treść ma ograniczoną szerokość i maksymalnie dwie główne kolumny. Formularze nie rozciągają się na cały ekran.

## Dzisiaj

Kolejność treści:

1. Data, etap planu i skrócony pasek tygodnia.
2. Wyróżniona aktywność dnia: typ, nazwa planu, godzina i czas trwania. Jedna główna akcja, np. Otwórz trening. Dodatkowo Zamień dzień i Choroba.
3. Kroki z całego dnia: liczba, cel, postęp, źródło i ostatnia synchronizacja. Obok przycisk Synchronizuj kroki.
4. Jedzenie z przełączeniem Dzisiaj / Jutro. Posiłki otwierają przepisy.
5. Stałe godziny kreatyny i białka oraz informacja, że przypomnienia pochodzą z Kalendarza Apple.

W dni spacerowe główna akcja prowadzi do wpisania kilometrów i oznaczenia wykonania. W dni rozciągania do filmu i Wykonane. Dzień odpoczynku nie pokazuje fikcyjnego treningu. W dni choroby pokazujemy status pominięcia i możliwość cofnięcia oznaczenia, bez komunikatów o zaległościach.

## Plan

Tydzień lub miesiąc z oznaczeniem jednej głównej aktywności na dzień, godziną oraz tekstowym statusem. Szczegóły dnia pozwalają otworzyć plan, zmienić godzinę, zamienić dni lub oznaczyć chorobę.

Zamiana: wybór dnia docelowego, podgląd obu aktywności po zamianie, możliwość sprawdzenia godzin, zatwierdzenie. Bez przeciągania jako jedynej metody obsługi. Zmiana ma zachować identyfikatory wydarzeń potrzebne do aktualizacji kalendarza.

Choroba: wybór pojedynczej daty lub zakresu, opis konsekwencji, zatwierdzenie. Kolejne dni pozostają na swoich miejscach. Dodatkowe szczegóły godzin i celów kroków są opisane w wymaganiach jako domyślne propozycje projektowe.

## Treningi

Widok sekcji pokazuje bieżący plan, wcześniejsze sesje i sugestie. Wejście z Dzisiaj prowadzi bezpośrednio do właściwego treningu. Dostępny podgląd poprzedniej sesji.

Ćwiczenie zawiera nazwę, opcjonalny obrazek, przycisk instrukcji, cel i ostatni wynik. Formularz ma trzy pola: serie, powtórzenia i ciężar z jednoznaczną jednostką; dla hantli kg jednej sztuki. Zapis dotyczy całego ćwiczenia, bez osobnych wierszy serii.

Na siłowni pięć dużych przycisków oceny 1–5. Po wyborze wyświetlamy pełny opis; 1 oznacza Nie dałem rady, 5 Bardzo łatwo. Pod formularzem sugestia z uzasadnieniem i działaniami Zastosuj / Zostaw. Reguły zmian pochodzą z wymagań i parametrów planu. W treningu domowym ocen i sugestii nie ma.

Wyniki zapisują się roboczo. Zakończ trening jest oddzielną akcją; nie wymaga wykonania każdego ćwiczenia. Podsumowanie rozróżnia zapisane wyniki i pominięcia.

## Instrukcja ćwiczenia i rozciąganie

Obrazek z opisem alternatywnym oraz opcjonalny film wskazany przez plan. Film otwierany w modalu dopiero na żądanie, bez autoplay. Dostępny Otwórz w YouTube jako alternatywa, zwłaszcza gdy autor nie pozwala osadzić filmu. Przy zamknięciu odtwarzanie ustaje. Brak filmu nie blokuje zapisywania treningu.

Rozciąganie nie ma listy wyników ani oceny. Pokazuje nazwę aktywności, film i jeden przycisk Wykonane. Link można zmienić w aplikacji.

## Dieta i lista zakupów

Dieta ma wybór daty, wygodne przejście dziś/jutro i listę nazw posiłków. Kliknięcie otwiera modal przepisu: składniki z ilościami, liczba porcji dla jednej osoby i instrukcja. Gdy przepis zawiera szacunkową wartość kcal, widok pokazuje ją przy posiłku. Nad listą pojawia się suma dla dnia lub podpis wskazujący liczbę posiłków ujętych w sumie.

Pod posiłkami pole swobodnej notatki dla wybranego dnia. Komunikat pomocniczy wyjaśnia, że notatka nie zmienia jadłospisu ani zakupów. Zmiana dnia nie może utracić wpisanej treści.

Lista zakupów jest domyślnie zwinięta. Nagłówek „Lista zakupów” z przyciskiem „Pokaż” lub „Ukryj” przełącza widoczność. Rozwinięta lista ma jawny zakres niedziela–sobota i wybór kolejnego tygodnia. Sumuje zgodne ilości tych samych składników. Każda pozycja ma nazwę, ilość, jednostkę i checkbox kupione / mam w domu. Checkboxy zakupów są niezależne od jadłospisu i jego realizacji.

## Postępy

Główna akcja Dodaj pomiar otwiera datę, wagę w kg i tkankę tłuszczową w %. Dopuszczalny częściowy pomiar. Pola akceptują polski przecinek dziesiętny.

Osobne wykresy wagi i tłuszczu, zakres miesiąc / 3 miesiące / cała historia, czytelne jednostki i daty. Zmiana wagi w kg, zmiana procentu tłuszczu w punktach procentowych. Pokazujemy różnicę względem pierwszego oraz poprzedniego pomiaru, a poniżej historię. Brak pomiaru nie oznacza zera. Dane demonstracyjne makiety nie są docelowymi pomiarami.

## Ustawienia i praca z LLM

Import: wybór rodzaju pliku lub całego pakietu, walidacja, podgląd zakresu i zmian, zatwierdzenie. Błędy wskazują konkretne pole; odrzucony import niczego nie zmienia. Podgląd wyraźnie informuje, że historia pozostaje zachowana.

Eksport: wybór zakresu i pobranie danych wraz z planami obowiązującymi w tym okresie. Obok opis formatu i gotowe prompty dla zewnętrznego LLM, do przygotowania w implementacji.

Połączenia Apple: osobno Kalendarz Aktywność i Kroki ze Zdrowia przez Skrót. Ustawienia kreatyny i białka zawierają stałe godziny codzienne. Godziny 08:00 i 20:00 w makiecie są tylko przykładem.

## Stany i komunikaty

- Lokalny zapis roboczy, oczekiwanie na synchronizację, synchronizacja, zapis na serwerze i błąd to różne stany.
- Otwarcie Skrótu nie oznacza jeszcze odebrania kroków. Przy błędzie zachowujemy ostatni wynik i jego datę, a nie podstawiamy zera.
- Udostępnienie kalendarza nie oznacza potwierdzonego odświeżenia na iPhonie. Przy zamianie terminów pokazujemy możliwe opóźnienie Apple.
- Osobny kalendarz i działające powiadomienia wymagają próby na urządzeniu; dokładne kryteria są w wymaganiach.
- Brak planu prowadzi do importu; zakończony okres informuje o potrzebie nowego planu. Nie generujemy automatycznie ćwiczeń, posiłków ani celów.
- Przy ładowaniu i zapisie przycisk ma informację o trwającej operacji. Po błędzie formularz zachowuje treść i pozwala ponowić próbę.
- Konflikty i importy nie nadpisują po cichu zapisanych wyników. Zmiany w Aktywności nie dotykają finansów.

## Dostępność i ergonomia

Ciemny sportowy interfejs, pomarańczowy akcent, tekst 16px, wyraźne etykiety, minimum 44 × 44px dla przycisków dotykowych. Ważne informacje mają tekst, nie sam kolor. Zachowujemy safe areas, powiększanie tekstu, klawiaturę, focus i reduced motion. Dolny pasek nie zasłania formularzy. Modale obsługują Escape, zamknięcie przyciskiem, focus wewnątrz oraz powrót do elementu otwierającego.

## Zakres zapisanej makiety

[Makieta](makieta.html) pokazuje kierunek wizualny i przykładowe interakcje. Część przyszłych funkcji jest przedstawiona komunikatem lub uproszczeniem zamiast gotową integracją. Brak zapisu, połączeń Apple, rzeczywistego filmu i pełnego trybu offline jest ograniczeniem makiety, a nie usunięciem tych funkcji z wymagań. Wdrożenie powinno korzystać z dokumentacji wszystkich ekranów, nie tylko odtwarzać widoczne dane demonstracyjne.
