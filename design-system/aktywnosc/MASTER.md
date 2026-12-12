# Aktywność — system wizualny

Status: kierunek i makieta przygotowane z UI/UX Pro Max, zaakceptowane przez użytkownika 12 grudnia 2026. Zakres wyłącznie nowego modułu oraz ekranu wyboru modułu. Nie zmieniamy wyglądu budżetu. Szczegóły widoków i zachowania: ../../docs/aktywnosc/ui-ux.md.

## Podstawa i dobór

Sprawdzony stack: React 19 + TypeScript + CSS + Lucide. Wyszukiwanie UI/UX Pro Max `fitness health dashboard --design-system` dopasowało kierunek sportowy, pomarańczowy akcent, ciemne powierzchnie i Barlow Condensed / Barlow. Wzorce marketingowej strony z wyników zostały odrzucone: to narzędzie codzienne, nie landing page. Zasady formularzy pochodzą z wyszukiwania `mobile form input --stack react`; dostępność i interakcje z quick-reference.md i pro-rules.md.

## Charakter

Ciemny, sportowy dziennik. Mocna typografia liczb i tytułów, płaskie powierzchnie, jedno wyraźne działanie na ekran. Bez gamifikacji, kar za chorobę, ozdobnych gradientów i zapętlonych animacji.

## Tokeny

- --activity-bg: #111419
- --activity-surface: #1B2028
- --activity-surface-raised: #252C36
- --activity-text: #F7F8FA
- --activity-muted: #ADB6C4
- --activity-border: #414C5D
- --activity-accent: #FB923C
- --activity-on-accent: #111419
- --activity-success: #86D6A7
- --activity-danger: #FF9B9B
- --activity-radius: 16px; formularze i przyciski 12px
- odstępy 4, 8, 12, 16, 24, 32px

Pomarańczowy służy działaniu i zaznaczeniu. Zieleń wyłącznie potwierdzeniu wykonania. Czerwień tylko błędom; trudność i pominięcie mają też tekst. Kontrast zwykłego tekstu co najmniej 4.5:1; ważnych granic kontrolek i focus co najmniej 3:1. Zawsze sprawdzić faktyczne pary kolorów w implementacji.

## Typografia

Barlow Condensed 600–700 dla krótkich tytułów i głównych liczb; Barlow 400–600 dla tekstu i formularzy. Przy wdrożeniu lokalne pliki fontów lub systemowy fallback, bez blokowania pierwszego renderowania. Tekst i pola wejściowe 16px, pomocniczy 14px, liczby 28–40px, nagłówki 24–32px. Liczby tabelaryczne. Tekst może się powiększać i zawijać, bez ucinania etykiet.

## Kompozycja

Telefon: jedna kolumna, 16–20px marginesów. Jedna wyróżniona karta aktywności. Menu pięciu sekcji na dole, z etykietami i ikonami Lucide. Rezerwa miejsca nad paskiem i env(safe-area-inset-bottom). Na komputerze boczna nawigacja i układ dwóch kolumn dla Dzisiaj, maksymalna szerokość treści 1120px.

## Interakcje

- Pola z widocznymi etykietami i jednostkami; klawiatura numeryczna/dziesiętna. Akceptujemy polski przecinek dziesiętny.
- Cele treningowe i wynik oddzielone; ostatni wynik bezpośrednio nad formularzem.
- Ocena 1–5 w pięciu przyciskach, każdy minimum 44 × 44px, z widocznym opisem wybranej oceny.
- Modal przepisu i instrukcji: zamknięcie przyciskiem, Escape, pułapka focus, powrót focus do przycisku otwierającego. Bez automatycznego filmu; usunięcie odtwarzacza po zamknięciu.
- Wykresy wagi i tłuszczu oddzielnie, podpisane jednostki i daty, historia tekstowa dostępna obok.
- Zapis i synchronizacja mają stany pracy, sukcesu i błędu; brak pozornego sukcesu po uruchomieniu Skrótu.
- Przejścia 120–200ms, wyłącznie opacity/transform, wyłączane przez prefers-reduced-motion. Brak animowanych liczników i dekoracyjnego blur.
- Błędy obok pól, przy wielu błędach podsumowanie z odnośnikami. Zawartość formularza pozostaje po błędzie.

## Zakres makiety

Makieta pokazuje Dzisiaj, Plan, Treningi, Dietę, Postępy i ustawienia na danych demonstracyjnych. Przełączanie zakładek, podgląd przepisu i formularz oceny są lokalnymi interakcjami. Nie wysyła danych, nie odczytuje Zdrowia, nie zapisuje treningów i nie dodaje wydarzeń do Apple. Nie przedstawia rzeczywistych pomiarów użytkownika.

Trwała kopia do otwarcia w przeglądarce: ../../docs/aktywnosc/makieta.html. Edytowalne źródło: ../../docs/aktywnosc/makieta-source.html. Oba pliki należą do dokumentacji, nie do kodu działającego modułu.
