# Aktywność — ustalenia i wymagania

Status: kierunek interfejsu zaakceptowany przez użytkownika. Osobny kalendarz i działające przypomnienia są priorytetowym warunkiem odbioru. Aplikacja produkcyjna nie została zmieniona.

Zapis rozmowy: 12 grudnia 2026. Projekt służy wyłącznie właścicielowi aplikacji. Plany powstają w zewnętrznym LLM i są importowane zwykle nie częściej niż raz w miesiącu; rozmowa z agentem wewnątrz aplikacji nie jest częścią uzgodnionego zakresu. Przy doprecyzowywaniu wymagań zadajemy jedno pytanie na raz. Daty, wyniki, przepisy i godziny suplementów w makiecie są demonstracyjne.

## Cel i granice

Osobisty moduł realizacji importowanego planu ruchu oraz jadłospisu. Główne urządzenie to iPhone; komputer służy okazjonalnie do podglądu. Ekran wejściowy zawiera dwa kafelki: Budżet i Aktywność. Budżet zachowuje działanie, dane, wygląd i istniejące odnośniki. Aktywność ma osobny stan, kopie i style.

## Ustalony zakres

### Harmonogram i ekran Dzisiaj

- Agent zewnętrzny generuje harmonogram z datami, godzinami, czasem trwania i celami kroków. Użytkownik importuje JSON.
- Plan ma etapy: siłownia 1× + rozciąganie 1× + spacer 2×; następnie siłownia 1× + dom 1× + rozciąganie 1× + spacer 2×; następnie siłownia 2× + rozciąganie 1× + spacer 2×. Daty przejść określa plik, aplikacja ich nie zgaduje.
- Maksymalnie jedna główna aktywność dziennie. Dni bez aktywności są dniami odpoczynku. Suplementy nie zajmują tego limitu.
- Dzisiaj pokazuje datę, etap, aktywność z godziną, wejście do treningu, kroki wobec celu, posiłki na dziś i jutro oraz stałe godziny kreatyny i białka.
- Zamiana dni jest wzajemna: czwartkowa siłownia przechodzi na piątek, a piątkowy spacer na czwartek. Podgląd obu dni przed zapisem. Nie przesuwamy automatycznie kolejnych dni.
- Choroba: wybrany dzień lub zakres dni ma pominięte aktywności, bez zaległości i bez przesuwania dalszego planu. Oryginalny plan pozostaje w historii.
- Zwykłe opuszczenie aktywności nie przesuwa harmonogramu.

### Siłownia

- Import osobnego planu ćwiczeń na miesiąc lub trzy miesiące; harmonogram odwołuje się do konkretnego treningu.
- Dostępna historia wcześniejszych sesji, w tym podgląd całego poprzedniego treningu na siłowni. Porównanie pojedynczego ćwiczenia korzysta z jego ostatniego wykonania, nawet jeśli wystąpiło w innym zestawie.
- Ćwiczenie pokazuje nazwę, zaplanowane serie/powtórzenia/ciężar, ostatni wynik tego samego ćwiczenia i instrukcję.
- Jeden wspólny zapis dla całego ćwiczenia, np. 3 serie × 12 powtórzeń × 15 kg. Brak rozpisywania poszczególnych serii. Ciężar hantli dotyczy jednej sztuki; oznaczenie przy polu.
- Użytkownik wpisuje wynik i jedną ocenę trudności. Gdy nie wykonał założeń, zapisuje ocenę 1; aplikacja nie dopisuje fikcyjnych wyników poszczególnych serii.
- Skala: 1 — nie dałem rady; 2 — ciężko; 3 — w sam raz; 4 — łatwo; 5 — bardzo łatwo.
- Ocena 1 daje sugestię obniżenia ciężaru, oceny 2–3 utrzymują wynik, ocena 4 daje sugestię dodania jednej serii, a ocena 5 daje sugestię zwiększenia ciężaru.
- Sugestia opiera się na ostatnim wyniku tego samego ćwiczenia z poprzedniego tygodnia (poniedziałek–niedziela), także z innego zestawu. Bez wyniku w poprzednim tygodniu aplikacja nie tworzy nowej sugestii.
- Skoki i limity z planu mają pierwszeństwo. Bez skoku ciężaru aplikacja proponuje kierunek zmiany i pozwala wpisać faktycznie wybrany ciężar. Po osiągnięciu limitu aplikacja pokazuje informację.
- Sugestie liczbowe mają akcje Zastosuj / Zostaw. Zastosowanie ustawia cel ćwiczenia. Pole ciężaru jest dostępne także wtedy, gdy plan pozostawia jego dobór użytkownikowi.
- Puste pola ćwiczeń siłowych pokazują ostatni wynik z poprzedniego tygodnia jako podpowiedź.
- Po ćwiczeniach siłowych można zapisać czas cardio w minutach i dystans w kilometrach. Zapis cardio jest opcjonalny i dostępny także po zakończeniu treningu.
- Cardio pokazuje ostatni zapis czasu i dystansu z poprzedniego tygodnia, bez sugestii progresji.
- Zakończ trening zamyka sesję także z pominiętymi ćwiczeniami. Pominięte ćwiczenia nie otrzymują oceny 1.
- Opcjonalny obrazek i film YouTube per ćwiczenie. Film w modalu, bez automatycznego odtwarzania; zawsze dostępny link Otwórz w YouTube, także gdy osadzanie blokuje autor filmu.
- Zapis treningu odporny na chwilowy brak internetu: lokalny zapis roboczy i jawny stan oczekiwania na synchronizację. To rozszerzenie obecnej aplikacji, która nie ma jeszcze trybu offline.

### Pozostały ruch

- Dom: plan ćwiczeń i wspólny wynik ćwiczenia, bez oceny i bez sugestii progresji. Ćwiczenia bez obciążenia nie wymagają pola ciężaru.
- Rozciąganie: jedna aktywność z linkiem YouTube i przyciskiem Wykonane. Link z importu można zmienić w aplikacji.
- Spacer: użytkownik wpisuje dystans w kilometrach i oznacza wykonanie. Nie wpisuje kroków spaceru.
- Kroki: osobno łączna suma dzienna ze Zdrowia Apple, synchronizowana przez Skrót na iPhonie. Cel dzienny pochodzi z importu i może rosnąć między etapami. Dystansu spaceru nie zamieniamy na kroki ani nie sumujemy z danymi Zdrowia.

### Dieta i zakupy

- Jadłospis dla jednej osoby. Dzisiaj prezentuje dziś i jutro, a zakładka Dieta pozwala przeglądać inne daty.
- Posiłek na liście: nazwa i rodzaj posiłku. Kliknięcie otwiera przepis: składniki z ilościami i przygotowanie.
- Dieta pokazuje szacunkowe kcal z importu przy posiłkach oraz ich sumę dla wybranego dnia. Gdy wartości dotyczą tylko części posiłków, podpis sumy wskazuje ich liczbę.
- Na dole dnia dowolna notatka żywieniowa. Nie zastępuje planu i nie przelicza zakupów.
- Lista zakupów od niedzieli do soboty. Sumowanie powtarzających się składników i odhaczanie kupionych lub posiadanych produktów.
- Składniki mają stabilny identyfikator i jednostkę. Łączymy tylko zgodne jednostki; bez zgadywania przelicznika sztuka/gram, surowe/ugotowane. Przepis określa ilości dla jednej osoby lub jawny przelicznik porcji.

### Pomiary i analiza

- Ręczny zapis daty, wagi w kg i procentu tkanki tłuszczowej; pomiar może zawierać tylko jedną z tych wartości.
- Osobne wykresy obu miar, historia i zmiana względem poprzedniego oraz pierwszego pomiaru danej miary.
- Zakresy: miesiąc, 3 miesiące, cała historia. Brakujące pomiary nie są zerami.
- Dane do analizy: plany oraz wykonanie ruchu, oceny, kroki, dystanse spacerów, dni choroby, jadłospisy, notatki i pomiary. Dieta jest planem z notatkami, a nie pełnym rejestrem spożycia.

### Apple i przypomnienia

- Osobny kalendarz Aktywność, przepływ aplikacja → Apple. Edycja harmonogramu w aplikacji.
- Preferowany kanał: prywatny kanał iCalendar do subskrypcji. Apple odświeża subskrypcję według własnego mechanizmu; przycisk nie gwarantuje natychmiastowej aktualizacji na telefonie.
- Aktywności: przypomnienie 15 minut przed. Kreatyna i białko: codziennie o osobnych stałych godzinach ustawianych przez użytkownika; proponowane przypomnienie w chwili wydarzenia. Aplikacja nie ustala dawek ani zaleceń suplementacji.
- Brak własnych powiadomień webowych. Jednorazowe włączenie alertów kalendarza na iPhonie.
- Kroki: Skrót odczytuje dane Zdrowia i wysyła dzienne sumy do osobnego punktu API. Przycisk otwiera Skrót; stan aplikacji zmienia się dopiero po otrzymaniu danych, a nie po samym otwarciu Skrótu.
- Próba na urządzeniu jest warunkiem ukończenia integracji: zgodność kroków ze Zdrowiem, unikanie podwójnego liczenia źródeł, odbiór danych, alert 15 minut przed, stałe alerty suplementów, aktualizacja po zamianie dni, brak duplikatów.

#### Priorytetowy warunek odbioru kalendarza

Użytkownik zaakceptował kierunek wizualny i podkreślił, że przypomnienia oraz osobny kalendarz mają działać poprawnie. Sama poprawność pliku iCalendar ani obecność wydarzenia w podglądzie aplikacji nie wystarczają do odbioru.

- Wszystkie wydarzenia modułu znajdują się w osobnym kalendarzu o nazwie Aktywność. Integracja nie dopisuje wydarzeń do domyślnego kalendarza osobistego i nie modyfikuje innych kalendarzy.
- Przy konfiguracji użytkownik otrzymuje instrukcję włączenia alertów tego kalendarza i powiadomień Kalendarza na iPhonie. Stan Połączono nie oznacza automatycznie Potwierdzono przypomnienia.
- Najpierw wykonujemy próbę integracji kalendarza na iPhonie, zanim oprzemy na niej pozostałe funkcje. Konkretnego kanału integracji nie uznajemy za ostateczny, dopóki nie przejdzie tej próby.
- Sprawdzamy rzeczywiste powiadomienie o testowej aktywności 15 minut przed terminem oraz oddzielnie przypomnienia kreatyny i białka. Sprawdzamy też działanie po zamknięciu aplikacji webowej.
- Dwukrotna synchronizacja nie tworzy duplikatów wydarzeń ani alarmów. Stabilny identyfikator wydarzenia jest zachowany przy zmianie daty i godziny.
- Po zamianie dni sprawdzamy nowe godziny i przypomnienia obu aktywności oraz brak starych alarmów po odświeżeniu kalendarza. Po oznaczeniu choroby sprawdzamy brak przypomnienia o pominiętym ruchu.
- Godziny odnoszą się do Europe/Warsaw; sprawdzamy zdarzenia po obu stronach zmiany czasu letniego i zimowego oraz granice dnia. Import nie może przesunąć godziny przez przypadkową konwersję UTC.
- W przypadku subskrypcji aplikacja pokazuje, że plan został udostępniony do pobrania przez Apple, zamiast deklarować potwierdzony zapis na iPhonie. Odświeżanie po stronie Apple może być opóźnione; informacja ta jest widoczna po zmianie planu.
- Jeśli test wykaże, że subskrypcja nie spełnia wymagań dotyczących aktualizacji i alarmów, wybieramy inny kanał zapisu do osobnego kalendarza i ponawiamy test. Nie uznajemy ograniczenia za rozwiązanego samym przyciskiem Synchronizuj.

## Kontrakt współpracy z LLM

- Wersjonowane pliki JSON: harmonogram, plany treningowe, jadłospis; opcjonalny pakiet zawierający wszystkie trzy.
- Osobny eksport analysis z wyborem zakresu dat (miesiąc / 3 miesiące / cała historia / własny zakres) i planami obowiązującymi w tym okresie. Dla ostatniego wyniku ćwiczenia można dołączyć jawnie oznaczony kontekst sprzed wybranego okresu.
- Wspólna koperta: schemaVersion, kind, id, exportedAt/generatedAt, timezone (Europe/Warsaw), zakres dat, dane. Stabilne identyfikatory ćwiczeń, treningów, przepisów, składników i wpisów harmonogramu; jawne jednostki.
- Import nie wykonuje kodu i nie interpretuje instrukcji jako poleceń. Walidacja schematu, unikalności identyfikatorów, referencji, dat, limitu jednej aktywności, wartości liczbowych i obsługiwanych linków.
- Przed zapisem: podgląd zakresu, liczby wpisów, zmian i konfliktów. Błędy z nazwą pola i opisem; nic nie zapisujemy częściowo.
- Import aktualizuje tylko przyszły plan. Historia oraz rozpoczęte i zakończone sesje pozostają zachowane; ich wersje planów są archiwizowane.
- Ponowny import tego samego pakietu nie dubluje danych. Tożsamość ćwiczenia zachowana między kolejnymi planami pozwala analizować postęp.
- Eksport rozróżnia zaplanowane cele, deklarowany wspólny wynik, ocenę i status wykonania; nie przedstawia 3 × 12 jako dowodu ukończenia każdej serii przy ocenie 1.
- Eksport jest tylko odczytem i nie usuwa danych. Historia nie zależy od obecności najnowszego planu.
- Przy implementacji dostarczamy JSON Schema, poprawne przykłady, dokumentację jednostek/statusów i gotowe prompty: generowanie planu, analiza okresu i generowanie kolejnego planu.

## Kierunek interfejsu

Szczegóły: design-system/aktywnosc/MASTER.md. Wygląd sportowy, ciemny; mocny pomarańczowy akcent. Makieta jest propozycją nawigacji i wyglądu, nie gotową integracją.

- Start: dwa duże kafelki; wejście do budżetu prowadzi do obecnego interfejsu.
- iPhone: dolne menu Dzisiaj / Plan / Treningi / Dieta / Postępy. Ustawienia pod ikoną w nagłówku.
- Dzisiaj: wyróżniona jedna aktywność, kroki, posiłki dziś/jutro i suplementy.
- Plan: tydzień lub miesiąc; wybór dnia, zamiana, zmiana godziny, choroba.
- Treningi: bieżący plan, historia i sugestie. Wejście do sesji z Dzisiaj.
- Dieta: dziś/jutro, wybór daty, przepisy, notatka i lista zakupów.
- Postępy: pomiary i historia; dalej podsumowanie ruchu.
- Ustawienia: import/eksport, Apple, stałe godziny suplementów, powrót do wyboru modułu.
- Komputer: boczna nawigacja i większe kolumny, bez rozciągania pól treningu na całą szerokość.

## Proponowane szczegóły do oceny razem z makietą

Poniższe szczegóły są projektowymi domyślnymi rozwiązaniami zaproponowanymi przez agenta, a nie osobno omówionymi decyzjami użytkownika. Nie zmieniają ustalonych reguł powyżej. Parametry progresji dla konkretnych ćwiczeń, daty etapów, godziny aktywności i godziny suplementów będą pochodzić z planów lub ustawień; nie przyjmujemy danych demonstracyjnych jako rzeczywistych.

- Nazwy i liczba zakładek to decyzja projektowa powierzona agentowi.
- Zapis roboczy pól automatycznie; jawny status Zapisano lokalnie / Oczekuje na synchronizację / Zapisano. Konflikt zapisu wymaga rozstrzygnięcia zamiast cichego nadpisania.
- Synchronizacja kroków odświeża też niedawne dni, aktualizuje dzienną sumę zamiast ją dodawać. Pokazujemy źródło i godzinę ostatniej synchronizacji.
- Zamiana przenosi aktywności z ich planem ćwiczeń i czasem trwania; godzinę docelową pokazujemy i pozwalamy zmienić przed zatwierdzeniem. Dzienne cele kroków pozostają przy dacie, chyba że podgląd zmiany wyraźnie wskazuje inaczej.
- Dni choroby wyłączają przypomnienia o ruchu; stałe przypomnienia o suplementach pozostają do ręcznej zmiany. Zmiany w Apple mogą dotrzeć z opóźnieniem.
- Suplementów nie odhaczamy w aplikacji, ponieważ wymaganiem są przypomnienia kalendarza.

## Ochrona budżetu i warunki ukończenia

- Obecny stack: React 19, TypeScript, Vite, CSS, Lucide, Cloudflare Worker i D1; lokalnie SQLite. Zachowujemy istniejący mechanizm logowania jednej osoby.
- Osobne tabele, API, rewizje, walidacja i kopie Aktywności. Kopia Aktywności nie przywraca ani nie nadpisuje finansów. Zachowanie starych linków ?view=.
- Style nazwane i ograniczone do nowego modułu. Buforowanie offline nie przechwytuje finansowych zapisów ani nie zapisuje w cache odpowiedzi budżetu.
- Testy: reguły ocen i sugestii, historia planów, zamiana dni, choroba, agregacja zakupów, walidacja/import i brak duplikatów, uprawnienia, konflikt/offline oraz izolacja danych budżetu.
- Weryfikacja UI na małym i dużym iPhonie oraz komputerze, klawiaturą i z większym tekstem; bez poziomego przewijania. Dotychczasowe testy budżetu, typecheck i build pozostają wymagane.
- Integracje Apple wymagają rzeczywistej próby na iPhonie; makieta i dokumentacja jej nie zastępują.

## Zweryfikowane źródła integracji

- Apple: subskrypcje i alerty kalendarza: https://support.apple.com/en-ie/guide/iphone/iph3d1110d4/ios
- Apple: kalendarze subskrybowane w iCloud: https://support.apple.com/en-ca/102301
- Apple: Find Health Samples w Skrótach: https://support.apple.com/guide/shortcuts/intro-to-find-and-filter-actions-apd3c845e881/ios
- Apple: żądania API ze Skrótów: https://support.apple.com/guide/shortcuts/request-your-first-api-apd58d46713f/ios
