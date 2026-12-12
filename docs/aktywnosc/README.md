# Aktywność — dokumentacja projektu

Zapisano 12 grudnia 2026. Ten katalog zawiera ustalenia z rozmowy i zaakceptowany kierunek interfejsu nowego modułu. Zachowujemy istniejące dane Budżetu, jego widoki i wcześniejsze linki.

## Dokumenty

- [Ustalenia i wymagania](wymagania.md) — funkcje, reguły treningów, dieta, zakupy, kroki, pomiary, współpraca z LLM, integracje i warunki ukończenia.
- [Projekt UI/UX](ui-ux.md) — układ ekranów, nawigacja, formularze, modale i stany aplikacji.
- [System wizualny](../../design-system/aktywnosc/MASTER.md) — kolory, typografia, odstępy, dostępność i styl sportowy.
- [Interaktywna makieta](makieta.html) — zapis projektu do otwarcia w przeglądarce; dane demonstracyjne.
- [Źródło makiety](makieta-source.html) — edytowalny fragment użyty do przygotowania makiety.
- [Słownik pojęć](../../CONTEXT.md) — jednoznaczne nazwy używane w module.

## Status i priorytety

Użytkownik zaakceptował sportowy wygląd: ciemne powierzchnie, pomarańczowy akcent, duże przyciski i obsługę głównie na iPhonie. Wymagania zawierają ustalenia oraz wyraźnie wydzielone szczegóły projektowe zaproponowane przez agenta.

Priorytet wdrożenia to osobny kalendarz Apple „Aktywność” i rzeczywiste przypomnienia, sprawdzone na iPhonie. Przygotowano kanał iCalendar i oddzielny punkt odbioru kroków. Nie są jeszcze potwierdzone na iPhonie ani wdrożone. Wybór kanału kalendarza zależy od próby aktualizacji wydarzeń i alarmów.

Moduł ma własny interfejs, API, stan i kopię. Makieta pozostaje demonstracją: nie zapisuje danych i nie komunikuje się ze Zdrowiem ani kalendarzem. Daty, pomiary, posiłki, cele i godziny w makiecie nie są rzeczywistym planem użytkownika.

## Jak wrócić do pracy

Przed implementacją przeczytaj wymagania, projekt UI/UX i system wizualny. Zachowaj istniejący budżet oraz jego linki, API i dane. Zacznij od próby kalendarza zgodnie z sekcją „Priorytetowy warunek odbioru kalendarza”. Przy dodatkowych pytaniach pytaj użytkownika pojedynczo.

W katalogu [formaty](formaty/README.md) znajdują się wersjonowane schematy, przykłady i prompty. [Instrukcja Apple](APPLE-KONFIGURACJA.md) opisuje konfigurację i próbę na urządzeniu.

Makieta może wymagać internetu do pobrania fontów i zasobów podglądu. Jej lokalna kopia nie zastępuje przyszłego trybu offline aplikacji.
