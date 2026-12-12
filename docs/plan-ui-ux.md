# Zatwierdzony wygląd aplikacji

**Zatwierdzono 12 grudnia 2026.** [Interaktywny prototyp](prototyp-ui.html) jest wzorcem wyglądu i pokazanych interakcji. Ten dokument opisuje ustalenia wdrożeniowe, także dla funkcji, których prototyp jeszcze nie pokazuje.

Otwórz prototyp w przeglądarce i wybierz iPhone’a, iPada lub MacBooka na górnym pasku. Aktywność i Smart Home korzystają z przykładowych danych, a kafelek Budżetu otwiera działającą aplikację.

Projekt dla obecnej aplikacji React + TypeScript + CSS z Lucide, instalowanej jako PWA. Projekt ciemnego interfejsu obejmuje Home, Aktywność i Smart Home na iPhonie, iPadzie i MacBooku. Kafelek Budżetu otwiera jego obecną implementację.

| Moduł | Główne urządzenie | Pozostałe urządzenia |
| --- | --- | --- |
| Budżet | iPad do rozliczeń, planowania i przeglądania finansów | MacBook do pełnej obsługi z klawiaturą i gładzikiem. iPhone przede wszystkim do szybkiego podglądu okresu, salda i otwartych pozycji. |
| Aktywność | iPhone do korzystania z planu, zapisu ćwiczeń w trakcie treningu i sprawdzania kroków | iPad i MacBook do wygodnego przeglądania planu, historii i postępów. |
| Smart Home | iPhone do szybkiego sterowania i sprawdzania urządzeń | Na szerszym ekranie mieści się więcej pokoi i szczegółów urządzenia. |

## 1. Home jako ekran startowy

Dziś adres `/` otwiera prosty wybór między Budżetem i Aktywnością. Nowy **Home** pokazuje, dokąd wejść i co tam czeka. Duży tytuł „Home”, przycisk ustawień u góry i siatka kafelków zaraz pod nagłówkiem. Jeden kafelek to jeden odnośnik, z ikoną, nazwą, jedną krótką informacją i strzałką. Szczegóły oraz akcje są dostępne po wejściu do modułu.

| Kafelek | Informacja na Home | Po dotknięciu |
| --- | --- | --- |
| **Aktywność · pomarańczowy** | Najbliższa aktywność dnia i godzina, np. „Siłownia · 18:30”. Przy braku aktywności czytelny stan, np. „Dzień odpoczynku” | Dzisiaj |
| **Budżet · zielony** | Odnośnik do obecnej aplikacji | Obecny ekran Start Budżetu |
| **Smart Home · niebieski** | Liczba włączonych świateł przy aktualnych danych. Przed integracją tekst „W przygotowaniu” | Pokoje i ulubione urządzenia. Przed integracją kafelek informacyjny bez akcji |

Na typowym iPhonie Aktywność zajmuje pełną szerokość pierwszego rzędu, a Budżet i Smart Home po połowie drugiego. Na bardzo wąskim ekranie lub przy dużym tekście układ przechodzi w jedną kolumnę. Na iPadzie w pionie proponowany układ daje Budżetowi szerszy kafelek u góry i po pół rzędu pozostałym modułom. Przy większej dostępnej szerokości na iPadzie lub MacBooku trzy moduły mieszczą się w jednym rzędzie. Układ reaguje na szerokość okna, a kolejność odczytu i focusu odpowiada widocznemu układowi. Przyszłe moduły trafiają do kolejnych rzędów. Home korzysta ze wspólnej listy modułów z nazwą, ikoną, akcentem, adresem i statusem dostępności.

Home wyświetla zawartość niezależnie dla każdego modułu. Ładowanie rezerwuje miejsce w kafelku. Przy błędzie pozostaje odnośnik do gotowego modułu i komunikat „Podgląd niedostępny”. Dane sprzed utraty połączenia mają oznaczenie i czas aktualizacji. Liczba `0` oznacza rzeczywisty wynik.

## 2. Nawigacja

- **iPhone.** W Aktywności i Smart Home na każdym głównym ekranie modułu nagłówek zawiera podpisany odnośnik „Home”. Podstrony szczegółów korzystają z „Wstecz” z nazwą nadrzędnej sekcji, a Home pozostaje dostępny z nagłówka modułu. Dolny pasek służy wyłącznie do głównych sekcji bieżącego modułu. Ustawienia znajdują się w nagłówku lub w odpowiednim menu sekcji.
- **iPad.** Aktywność i Smart Home korzystają z nawigacji bocznej, gdy pozwala na to szerokość. Zmiana orientacji i rozmiaru okna zachowuje ekran oraz treść formularza.
- **MacBook.** W projektowanych ekranach jeden boczny panel zawiera Home, moduły i sekcje aktywnego modułu. Widoczny focus, obsługa menu i formularzy klawiaturą oraz wygodne tabele do pracy gładzikiem. Główna treść do ok. 1120 px, formularze i odczyt dłuższego tekstu do ok. 560–640 px.
- **Adresy i historia.** Wejście z ikony PWA prowadzi na `/`. Linki zachowują `?module=…`, `view`, `period` i `activityView`, w tym zapisane wcześniej `?view=…` i `?period=…`. Zmiana sekcji zapisuje adres. Przeładowanie odtwarza ekran i okres. Powrót przeglądarką odtwarza poprzedni ekran, a tam, gdzie to możliwe, także pozycję przewijania. Jawny powrót z bezpośredniego linku prowadzi do logicznego ekranu nadrzędnego. Wejście z Home otwiera ekran domyślny modułu.

## 3. Budżet

Obowiązuje implementacja Budżetu 1:1 według kodu z rewizji `6db8f8a`, w tym wygląd, ekran Start, Mój budżet z jego podzakładkami, Dom, Patryk, ustawienia, tabele, formularze i reguły okresów. Na każde urządzenie obowiązuje dotychczasowy układ responsywny. Kafelek Home jest odnośnikiem do obecnego wejścia `?module=budget`. W prototypie otwiera właściwą aplikację w osobnej karcie.

## 4. Aktywność

Zachowujemy pięć sekcji oraz reguły z [projektu Aktywności](aktywnosc/ui-ux.md). Dla wyglądu i interakcji opisanych poniżej obowiązuje najnowszy prototyp. Wspólne powierzchnie, nagłówek, pasek nawigacji i formularze ujednolicają wygląd, a pomarańczowy akcent identyfikuje moduł.

Na iPhonie Dzisiaj i aktywny trening mają jedną kolumnę oraz główną akcję w zasięgu kciuka. W trakcie treningu cel i poprzedni wynik są tuż nad polami. Klawiatura numeryczna zostawia widoczne aktywne pole, które zapisuje się po opuszczeniu. Na iPadzie i MacBooku szeroki układ pozwala zestawić plan lub historię z wybranymi szczegółami.

| Ekran | Hierarchia i działania |
| --- | --- |
| Dzisiaj | Plan dnia i główna akcja dopasowana do aktywności. Poniżej kroki z celem i datą synchronizacji, posiłki oraz przypomnienia. Dzień odpoczynku lub choroby ma własny czytelny stan. |
| Plan | Tydzień z datami, godzinami i statusami oraz podsumowaniem zaplanowanych i ukończonych aktywności. Szczegóły dnia pokazują czas trwania i cel kroków. Z tego miejsca można otworzyć trening, zmienić godzinę, zamienić terminy lub oznaczyć chorobę. Miesiąc pozostaje w zakresie docelowym. |
| Treningi | Jedno ćwiczenie w wierszu. Kolumny to nazwa, serie, powtórzenia, ciężar i trudność 1–5. Przy nazwie jest przycisk informacji, który otwiera technikę ćwiczenia w oknie z filmem YouTube. Na iPhonie nazwa jest nad czterema podpisanymi polami w tym samym wierszu ćwiczenia. Każde pole zapisuje się automatycznie po opuszczeniu. Przycisk ukończenia zmienia status sesji, a zapis wyników odbywa się niezależnie. Pod wierszem ćwiczenia na siłowni pojawia się sugestia zmiany ciężaru lub powtórzeń zgodna z regułami Aktywności. Widać poprzedni i proponowany cel, uzasadnienie oraz akcje „Zastosuj” i „Zostaw”. Przyjęty cel dotyczy kolejnego treningu. Liczba serii pochodzi z planu. |
| Dieta | Dzisiaj / Jutro oraz wybór daty. Przepis otwiera się z listy posiłków. Na górze jest mała tabela „Produkt / Ilość”, a pod separatorem numerowane kroki przygotowania. Notatka jest przypisana do dnia, a lista zakupów pokazuje zakres tygodnia i stan pozycji. |
| Postępy | „Dodaj pomiar” pozwala podać datę, masę ciała w kg i procent tłuszczu. Wyniki trafiają do historii i aktualizują dwa osobne wykresy. |
| Ustawienia | Import z podglądem, kopia, eksport oraz osobne sekcje dla kroków ze Zdrowia i Kalendarza. Rozróżnienie między uruchomieniem Skrótu, odebraniem danych i błędem. |

## 5. Smart Home

Projekt przyszłego modułu. W przejrzanym kodzie działają Budżet i Aktywność. Funkcje urządzeń włączamy po potwierdzeniu ich obsługi przez konkretną integrację.

Na iPhonie ulubione urządzenia są na początku modułu, a przełącznik ma stałe miejsce w wierszu i działa bez otwierania szczegółów. Odczyt i sterowanie oczyszczaczem mieszczą się w pierwszej części jego ekranu. Na iPadzie i MacBooku pokoje wykorzystują widok obok szczegółów, jeśli okno jest wystarczająco szerokie.

| Ekran | Pierwsza wersja |
| --- | --- |
| Pokoje | Ulubione urządzenia i lista pokoi. Karta pokazuje nazwę, stan, czas odczytu przy starszych danych oraz osobny podpisany przełącznik. Nazwa otwiera szczegóły. |
| Światło | Włącz/wyłącz, jasność i kolor według możliwości żarówki z Action. Regulacja ma czytelne wartości i obsługę klawiaturą. Polecenie regulacji wysyłane po zatwierdzeniu zmiany. |
| Oczyszczacz | Dla Xiaomi i Philipsa UI pokazuje dostępne odczyty i tryby. PM2,5 z jednostką `µg/m³`, tryb i prędkość pojawiają się po potwierdzeniu dostępności na danym modelu. |
| Ustawienia urządzeń | Dodaj połączenie, test połączenia, przypisanie do pokoju i opcja ponowienia. Pusty moduł prowadzi do pierwszej działającej konfiguracji. |

Sterowanie pokazuje kolejno „Wysyłanie”, potwierdzony stan lub błąd z ponowieniem. Gdy źródło potwierdza przyjęcie polecenia, a aktualny stan jest jeszcze nieznany, ekran pokazuje „Oczekiwanie na odczyt”. Brak łączności ma widoczny stan i czas ostatniego odczytu. Automatyzacje, w tym zmiana prędkości oczyszczacza na podstawie PM2,5, są kolejnym etapem po potwierdzeniu odczytu i sterowania. Dochodzą wtedy widok reguły, warunki uruchomienia, ręczne wyłączenie oraz historia wykonań.

## 6. Wspólny system wizualny

Kierunek z UI/UX Pro Max to ciemne powierzchnie OLED i modułowa siatka Home. Inspiracja Apple wynika z systemowej typografii, wyraźnej hierarchii, oszczędnej nawigacji i delikatnej głębi. Karty mają kryjące powierzchnie. Opcjonalna półprzezroczystość występuje na pasku nawigacji i tylko z pełnym ciemnym tłem awaryjnym. Aktywność ma większe karty akcji, a Smart Home kompaktowe sterowanie.

| Element | Wartość |
| --- | --- |
| Tło / karta / panel | `#101114` / `#1B1D22` / `#252831` |
| Tekst / tekst pomocniczy | `#F5F5F7` / `#B0B5C0` |
| Linia dekoracyjna / granica kontrolki | `#343841` / `#6D7484` |
| Akcenty modułów | kafelek Budżetu zielony `#72D69B`, Aktywność pomarańczowy `#FB923C`, Smart Home niebieski `#78B5FF` |
| Home i focus | Neutralny Home oraz wspólna, jasna obwódka focus `#DDE3EE` dla wszystkich modułów. |
| Stany | Sukces `#86D6A7`, ostrzeżenie `#FFCD76`, błąd `#FF9B9B`. Wypełnione akcje na akcentach mają ciemny tekst `#101114`. |
| Typografia | `-apple-system, BlinkMacSystemFont, system-ui, sans-serif`. Tytuł 32 px na telefonie, sekcja 22 px, tekst i pola 16 px, etykiety pomocnicze 14 px. Kwoty i pomiary używają cyfr tabelarycznych. |
| Geometria | Margines 16–20 px na telefonie, odstępy 4/8/12/16/24/32 px, promień 24 px na kafelkach Home, 16 px na kartach i 12 px na polach. |
| Interakcje | Jeden zestaw ikon Lucide, podpisy nawigacji, minimum 44 × 44 px dla celów dotykowych. Widoczna reakcja na dotknięcie, stan focus i przejścia 120–200 ms z obsługą ograniczenia animacji. |

Kolor modułu pojawia się na ikonie jego kafelka na Home, aktywnej sekcji nawigacji, głównej akcji i wybranych wskaźnikach. Powierzchnie pozostają grafitowe. Kolor Budżetu w tym systemie dotyczy jego kafelka na Home. W Smart Home stan urządzenia ma podpis „Włączone” lub „Wyłączone” oraz widoczne położenie przełącznika. Wykresy korzystają też z opisów, wartości i jednostek.

Wspólne komponenty to kafelek modułu, nagłówek ekranu, nawigacja, przycisk, wiersz z wartością, kontrolka wyboru okresu, formularze, okno dialogowe i stany ładowania, błędu i braku danych. Zwykły tekst ma kontrast minimum 4,5:1, a znaczące granice kontrolek i focus minimum 3:1. Nagłówki, listy i nawigacja pozostają czytelne przy powiększeniu. Na iPhonie uwzględniamy wcięcia ekranu, klawiaturę i systemowy pasek gestów. Modale obsługują Escape, utrzymują focus wewnątrz i zwracają go do kontrolki otwierającej.

## 7. Kolejność wdrożenia i odbiór

| Etap | Zakres | Kryterium odbioru |
| --- | --- | --- |
| 1. Prototyp zatwierdzony | Home na trzech urządzeniach, odnośnik do obecnego Budżetu, główne widoki Aktywności i przykładowy pokój Smart Home. | Z Home można wejść do każdego modułu. Budżet otwiera się w dotychczasowej wersji. Pola treningu zapisują się niezależnie od ukończenia sesji, a zapis pomiaru uaktualnia wykresy. |
| 2. Widok główny aplikacji | Wspólne komponenty, dark mode, routing, stany kafelków, ciemne tło pierwszego renderowania i manifestu. Ładowanie kodu modułu po wejściu. | Linki z `view`, `period` i `activityView` działają po odświeżeniu. Błąd jednego modułu nie blokuje Home. Sprawdzić również uruchomienie z ikony PWA bez jasnego mignięcia. |
| 3. Wejście do Budżetu | Podłączenie kafelka Home do istniejącego modułu. | Wejście otwiera obecny ekran Start z aktualnym wyglądem, nawigacją i funkcjami. |
| 4. Dopasowanie Aktywności | Wspólna nawigacja, powierzchnie, stany i kontrolki we wszystkich pięciu sekcjach i ustawieniach. | Przejść trening od Dzisiaj do zapisu, zamianę dnia, listę zakupów, dodanie pomiaru i przebieg synchronizacji kroków po błędzie. |
| 5. Smart Home | Pierwsze działające urządzenie od podłączenia po odczyt i sterowanie. Następnie kolejne integracje, pokoje i reguły. | Sprawdzić potwierdzenie polecenia, opóźnienie, utratę łączności, wznowienie oraz odświeżenie stanu na prawdziwym urządzeniu. |

| Urządzenie | Scenariusze odbioru |
| --- | --- |
| iPad | Safari i PWA, pion, poziom i węższe okno. Zmiana okresu, filtrowanie pozycji, edycja i powrót do tej samej części listy. Zmiana orientacji w trakcie edycji zachowuje wpis. |
| iPhone | Safari i PWA, wąski widok 375 px, większy tekst i orientacja pozioma. Szybki podgląd Budżetu, trening z klawiaturą numeryczną i wznowienie zapisu oraz sterowanie urządzeniem i odczyt po utracie łączności. |
| MacBook | Safari w normalnym i zwężonym oknie. Przegląd finansów, porównanie okresów i edycja pozycji przy użyciu klawiatury oraz gładzika. |

Wspólny odbiór wdrożenia obejmuje VoiceOver, focus, powiększenie, kontrast, bezpośrednie linki, Wstecz, stany pustych danych i błąd sieci podczas zapisu.
