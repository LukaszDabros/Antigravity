<?php
/**
 * Mikołajki Klasowe — Lekki backend PHP (7.4+ / 8.x) dla hostingu typu 7m.pl
 * Obsługuje obie wersje:
 *   - mode=numbered (index.html — wersja z numerami)
 *   - mode=named    (imienna.html — wersja z listą imienną)
 *
 * Przechowuje stan w plikach PHP w katalogu data/ (zabezpieczonych nagłówkiem 403),
 * chroni akcje organizatora (reset, podgląd kopert) hasłem (password_hash / password_verify)
 * oraz używa blokad plików (flock), aby uniknąć podwójnego wylosowania tej samej pozycji.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('X-Content-Type-Options: nosniff');

const DATA_DIR = __DIR__ . '/data';
const FILE_GUARD = "<?php http_response_code(403); exit; ?>\n";
const MAX_BODY_BYTES = 131072; // 128 KB

function respond(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function get_mode(): string
{
    $mode = $_GET['mode'] ?? '';
    if ($mode !== 'numbered' && $mode !== 'named') {
        respond(400, ['ok' => false, 'error' => 'Nieprawidłowy tryb (mode).']);
    }
    return $mode;
}

function get_action(): string
{
    $action = $_GET['action'] ?? 'state';
    if (!is_string($action) || !preg_match('/^[a-z_]+$/', $action)) {
        respond(400, ['ok' => false, 'error' => 'Nieprawidłowa akcja.']);
    }
    return $action;
}

function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }
    if (strlen($raw) > MAX_BODY_BYTES) {
        respond(413, ['ok' => false, 'error' => 'Dane są zbyt duże.']);
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        respond(400, ['ok' => false, 'error' => 'Nieprawidłowy format JSON.']);
    }
    return $decoded;
}

function safe_strlen(string $str): int
{
    return function_exists('mb_strlen') ? mb_strlen($str, 'UTF-8') : strlen($str);
}

function ensure_data_dir(): void
{
    if (!is_dir(DATA_DIR)) {
        if (!@mkdir(DATA_DIR, 0755, true) && !is_dir(DATA_DIR)) {
            respond(500, [
                'ok' => false,
                'error' => 'Nie można utworzyć katalogu data/ na serwerze. Utwórz go ręcznie przez FTP i nadaj uprawnienia 755 lub 775.'
            ]);
        }
    }
    if (!is_writable(DATA_DIR)) {
        respond(500, [
            'ok' => false,
            'error' => 'Katalog data/ na serwerze nie ma uprawnień do zapisu. Ustaw CHMOD 755 lub 775 dla folderu data/.'
        ]);
    }
}

function state_file_path(string $mode): string
{
    return DATA_DIR . '/' . $mode . '_state.php';
}

function lock_file_path(string $mode): string
{
    return DATA_DIR . '/' . $mode . '.lock';
}

/**
 * Executes $callback under an exclusive file lock for the given mode.
 */
function with_state_lock(string $mode, callable $callback): void
{
    ensure_data_dir();
    $lockFp = @fopen(lock_file_path($mode), 'c+');
    if (!$lockFp) {
        respond(500, ['ok' => false, 'error' => 'Nie można otworzyć pliku blokady w katalogu data/.']);
    }

    if (!flock($lockFp, LOCK_EX)) {
        fclose($lockFp);
        respond(500, ['ok' => false, 'error' => 'Nie można zablokować stanu losowania. Spróbuj ponownie.']);
    }

    try {
        $callback();
    } finally {
        flock($lockFp, LOCK_UN);
        fclose($lockFp);
    }
}

function load_state(string $mode): ?array
{
    $path = state_file_path($mode);
    if (!is_file($path)) {
        return null;
    }
    $raw = @file_get_contents($path);
    if ($raw === false || $raw === '') {
        return null;
    }
    if (strpos($raw, FILE_GUARD) === 0) {
        $raw = substr($raw, strlen(FILE_GUARD));
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : null;
}

function save_state(string $mode, array $state): void
{
    $path = state_file_path($mode);
    $tmpPath = $path . '.tmp.' . bin2hex(random_bytes(4));
    $encoded = json_encode($state, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($encoded === false) {
        respond(500, ['ok' => false, 'error' => 'Błąd serializacji danych.']);
    }
    $content = FILE_GUARD . $encoded;
    if (@file_put_contents($tmpPath, $content, LOCK_EX) === false) {
        @unlink($tmpPath);
        respond(500, ['ok' => false, 'error' => 'Nie udało się zapisać pliku stanu w katalogu data/.']);
    }
    if (!@rename($tmpPath, $path)) {
        // Fallback for filesystems where rename over existing file fails
        if (@file_put_contents($path, $content, LOCK_EX) === false) {
            @unlink($tmpPath);
            respond(500, ['ok' => false, 'error' => 'Nie udało się nadpisać pliku stanu na serwerze.']);
        }
        @unlink($tmpPath);
    }
}

function delete_state(string $mode): void
{
    $path = state_file_path($mode);
    if (is_file($path)) {
        @unlink($path);
    }
}

function verify_admin_password(array $state, string $password): bool
{
    $hash = $state['passwordHash'] ?? '';
    if (!is_string($hash) || $hash === '' || $password === '') {
        usleep(250000);
        return false;
    }
    if (!password_verify($password, $hash)) {
        usleep(250000);
        return false;
    }
    return true;
}

/**
 * Strips all secret codes and password hashes before returning public state.
 */
function build_public_state(string $mode, ?array $state): array
{
    if ($state === null) {
        return ['active' => false];
    }

    if ($mode === 'numbered') {
        $boyQueue = $state['boyQueue'] ?? [];
        $girlQueue = $state['girlQueue'] ?? [];
        $remBoys = 0;
        foreach ($boyQueue as $item) {
            if (empty($item['claimed'])) {
                $remBoys++;
            }
        }
        $remGirls = 0;
        foreach ($girlQueue as $item) {
            if (empty($item['claimed'])) {
                $remGirls++;
            }
        }

        return [
            'active' => true,
            'createdAt' => $state['createdAt'] ?? '',
            'boysCount' => (int)($state['boysCount'] ?? count($boyQueue)),
            'girlsCount' => (int)($state['girlsCount'] ?? count($girlQueue)),
            'pairingMode' => $state['pairingMode'] ?? 'all',
            'numberingMode' => $state['numberingMode'] ?? 'grouped',
            'roster' => $state['roster'] ?? [],
            'remainingBoys' => $remBoys,
            'remainingGirls' => $remGirls
        ];
    }

    // Named mode: expose only id, name, gender, claimed — NEVER codes!
    $publicEntries = [];
    foreach (($state['entries'] ?? []) as $entry) {
        $publicEntries[] = [
            'id' => (string)($entry['id'] ?? ''),
            'name' => (string)($entry['name'] ?? ''),
            'gender' => ($entry['gender'] ?? 'boy') === 'girl' ? 'girl' : 'boy',
            'claimed' => !empty($entry['claimed'])
        ];
    }

    return [
        'active' => true,
        'createdAt' => $state['createdAt'] ?? '',
        'boysCount' => (int)($state['boysCount'] ?? 0),
        'girlsCount' => (int)($state['girlsCount'] ?? 0),
        'pairingMode' => $state['pairingMode'] ?? 'all',
        'entries' => $publicEntries
    ];
}

// =========================================================================
// REQUEST ROUTER
// =========================================================================

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$mode = get_mode();
$action = get_action();

// 1. HEALTH / PUBLIC STATE
if ($action === 'state') {
    if ($method !== 'GET') {
        respond(405, ['ok' => false, 'error' => 'Wymagana metoda GET.']);
    }
    ensure_data_dir();
    $state = load_state($mode);
    respond(200, [
        'ok' => true,
        'serverStorage' => true,
        'state' => build_public_state($mode, $state)
    ]);
}

// All mutating / privileged actions require POST
if ($method !== 'POST') {
    respond(405, ['ok' => false, 'error' => 'Wymagana metoda POST.']);
}

$body = read_json_body();

// 2. CREATE NEW DRAW (only when no active draw exists)
if ($action === 'create') {
    $password = (string)($body['adminPassword'] ?? '');
    if (safe_strlen($password) < 4) {
        respond(400, ['ok' => false, 'error' => 'Hasło organizatora musi mieć co najmniej 4 znaki.']);
    }
    if (safe_strlen($password) > 128) {
        respond(400, ['ok' => false, 'error' => 'Hasło organizatora jest zbyt długie.']);
    }

    $incoming = $body['draw'] ?? null;
    if (!is_array($incoming)) {
        respond(400, ['ok' => false, 'error' => 'Brak danych losowania.']);
    }

    with_state_lock($mode, function () use ($mode, $password, $incoming): void {
        if (load_state($mode) !== null) {
            respond(409, [
                'ok' => false,
                'error' => 'Na serwerze jest już aktywne losowanie. Najpierw wyczyść je hasłem organizatora.'
            ]);
        }

        $passwordHash = password_hash($password, PASSWORD_DEFAULT);

        if ($mode === 'numbered') {
            $boyQueue = $incoming['boyQueue'] ?? null;
            $girlQueue = $incoming['girlQueue'] ?? null;
            $roster = $incoming['roster'] ?? null;

            if (!is_array($boyQueue) || !is_array($girlQueue) || !is_array($roster)) {
                respond(400, ['ok' => false, 'error' => 'Niekompletne dane losowania numerowego.']);
            }
            $total = count($boyQueue) + count($girlQueue);
            if ($total < 2 || $total > 63) {
                respond(400, ['ok' => false, 'error' => 'Liczba uczestników musi wynosić od 2 do 63.']);
            }

            $cleanBoys = [];
            foreach ($boyQueue as $item) {
                $code = (string)($item['code'] ?? '');
                if ($code === '') {
                    respond(400, ['ok' => false, 'error' => 'Nieprawidłowy kod losu.']);
                }
                $cleanBoys[] = ['code' => $code, 'claimed' => false, 'handedOut' => false];
            }

            $cleanGirls = [];
            foreach ($girlQueue as $item) {
                $code = (string)($item['code'] ?? '');
                if ($code === '') {
                    respond(400, ['ok' => false, 'error' => 'Nieprawidłowy kod losu.']);
                }
                $cleanGirls[] = ['code' => $code, 'claimed' => false, 'handedOut' => false];
            }

            $cleanRoster = [];
            foreach ($roster as $r) {
                $cleanRoster[] = [
                    'num' => (int)($r['num'] ?? 0),
                    'gender' => ($r['gender'] ?? 'boy') === 'girl' ? 'girl' : 'boy'
                ];
            }

            $state = [
                'version' => 1,
                'createdAt' => gmdate('c'),
                'passwordHash' => $passwordHash,
                'boysCount' => count($cleanBoys),
                'girlsCount' => count($cleanGirls),
                'pairingMode' => ($incoming['pairingMode'] ?? 'all') === 'same-gender' ? 'same-gender' : 'all',
                'numberingMode' => ($incoming['numberingMode'] ?? 'grouped') === 'shuffled' ? 'shuffled' : 'grouped',
                'roster' => $cleanRoster,
                'boyQueue' => $cleanBoys,
                'girlQueue' => $cleanGirls
            ];
        } else {
            $entries = $incoming['entries'] ?? null;
            if (!is_array($entries) || count($entries) < 2 || count($entries) > 100) {
                respond(400, ['ok' => false, 'error' => 'Lista musi zawierać od 2 do 100 uczestników.']);
            }

            $cleanEntries = [];
            $boysCount = 0;
            $girlsCount = 0;
            foreach ($entries as $entry) {
                $id = (string)($entry['id'] ?? '');
                $name = trim((string)($entry['name'] ?? ''));
                $gender = ($entry['gender'] ?? 'boy') === 'girl' ? 'girl' : 'boy';
                $code = (string)($entry['code'] ?? '');

                if ($id === '' || $name === '' || $code === '') {
                    respond(400, ['ok' => false, 'error' => 'Nieprawidłowy wpis uczestnika.']);
                }

                if ($gender === 'boy') {
                    $boysCount++;
                } else {
                    $girlsCount++;
                }

                $cleanEntries[] = [
                    'id' => $id,
                    'name' => $name,
                    'gender' => $gender,
                    'code' => $code,
                    'claimed' => false,
                    'handedOut' => false
                ];
            }

            $state = [
                'version' => 1,
                'createdAt' => gmdate('c'),
                'passwordHash' => $passwordHash,
                'boysCount' => $boysCount,
                'girlsCount' => $girlsCount,
                'pairingMode' => ($incoming['pairingMode'] ?? 'all') === 'same-gender' ? 'same-gender' : 'all',
                'entries' => $cleanEntries
            ];
        }

        save_state($mode, $state);
        respond(200, [
            'ok' => true,
            'state' => build_public_state($mode, $state)
        ]);
    });
}

// 3. CLAIM A SINGLE TICKET ATOMICALLY
if ($action === 'claim') {
    with_state_lock($mode, function () use ($mode, $body): void {
        $state = load_state($mode);
        if ($state === null) {
            respond(404, ['ok' => false, 'error' => 'Brak aktywnego losowania na serwerze.']);
        }

        if ($mode === 'numbered') {
            $gender = ($body['gender'] ?? '') === 'girl' ? 'girl' : (($body['gender'] ?? '') === 'boy' ? 'boy' : '');
            if ($gender === '') {
                respond(400, ['ok' => false, 'error' => 'Wybierz płeć (boy lub girl).']);
            }

            $queueKey = $gender === 'boy' ? 'boyQueue' : 'girlQueue';
            $claimedCode = null;

            foreach ($state[$queueKey] as &$item) {
                if (empty($item['claimed'])) {
                    $item['claimed'] = true;
                    $claimedCode = $item['code'];
                    break;
                }
            }
            unset($item);

            if ($claimedCode === null) {
                respond(409, ['ok' => false, 'error' => 'Wszystkie losy dla tej płci zostały już odebrane.']);
            }

            save_state($mode, $state);
            respond(200, [
                'ok' => true,
                'code' => $claimedCode,
                'state' => build_public_state($mode, $state)
            ]);
        } else {
            $entryId = (string)($body['id'] ?? '');
            if ($entryId === '') {
                respond(400, ['ok' => false, 'error' => 'Brak identyfikatora uczestnika.']);
            }

            $claimedCode = null;
            $found = false;

            foreach ($state['entries'] as &$entry) {
                if ((string)($entry['id'] ?? '') === $entryId) {
                    $found = true;
                    if (!empty($entry['claimed'])) {
                        respond(409, ['ok' => false, 'error' => 'Ten los został już wcześniej odebrany.']);
                    }
                    $entry['claimed'] = true;
                    $claimedCode = $entry['code'];
                    break;
                }
            }
            unset($entry);

            if (!$found || $claimedCode === null) {
                respond(404, ['ok' => false, 'error' => 'Nie znaleziono wskazanej osoby na liście.']);
            }

            save_state($mode, $state);
            respond(200, [
                'ok' => true,
                'code' => $claimedCode,
                'state' => build_public_state($mode, $state)
            ]);
        }
    });
}

// 4. ADMIN: UNLOCK ENVELOPES / PRINT DATA
if ($action === 'envelopes') {
    $password = (string)($body['adminPassword'] ?? '');
    with_state_lock($mode, function () use ($mode, $password): void {
        $state = load_state($mode);
        if ($state === null) {
            respond(404, ['ok' => false, 'error' => 'Brak aktywnego losowania.']);
        }
        if (!verify_admin_password($state, $password)) {
            respond(403, ['ok' => false, 'error' => 'Nieprawidłowe hasło organizatora.']);
        }

        if ($mode === 'numbered') {
            respond(200, [
                'ok' => true,
                'boyQueue' => $state['boyQueue'],
                'girlQueue' => $state['girlQueue']
            ]);
        } else {
            respond(200, [
                'ok' => true,
                'entries' => $state['entries']
            ]);
        }
    });
}

// 5. ADMIN: TOGGLE HANDED-OUT CHECKBOX ON ENVELOPE
if ($action === 'toggle_handed') {
    $password = (string)($body['adminPassword'] ?? '');
    with_state_lock($mode, function () use ($mode, $password, $body): void {
        $state = load_state($mode);
        if ($state === null) {
            respond(404, ['ok' => false, 'error' => 'Brak aktywnego losowania.']);
        }
        if (!verify_admin_password($state, $password)) {
            respond(403, ['ok' => false, 'error' => 'Nieprawidłowe hasło organizatora.']);
        }

        $handedOut = !empty($body['handedOut']);

        if ($mode === 'numbered') {
            $gender = ($body['gender'] ?? '') === 'girl' ? 'girl' : 'boy';
            $index = isset($body['index']) ? (int)$body['index'] : -1;
            $queueKey = $gender === 'boy' ? 'boyQueue' : 'girlQueue';
            if (!isset($state[$queueKey][$index])) {
                respond(404, ['ok' => false, 'error' => 'Nie znaleziono koperty.']);
            }
            $state[$queueKey][$index]['handedOut'] = $handedOut;
        } else {
            $entryId = (string)($body['id'] ?? '');
            $updated = false;
            foreach ($state['entries'] as &$entry) {
                if ((string)($entry['id'] ?? '') === $entryId) {
                    $entry['handedOut'] = $handedOut;
                    $updated = true;
                    break;
                }
            }
            unset($entry);
            if (!$updated) {
                respond(404, ['ok' => false, 'error' => 'Nie znaleziono osoby.']);
            }
        }

        save_state($mode, $state);
        respond(200, ['ok' => true]);
    });
}

// 6. ADMIN: PASSWORD-PROTECTED RESET / CLEAR SERVER STATE
if ($action === 'reset') {
    $password = (string)($body['adminPassword'] ?? '');
    with_state_lock($mode, function () use ($mode, $password): void {
        $state = load_state($mode);
        if ($state === null) {
            respond(200, ['ok' => true, 'state' => ['active' => false]]);
        }
        if (!verify_admin_password($state, $password)) {
            respond(403, ['ok' => false, 'error' => 'Nieprawidłowe hasło organizatora. Losowanie nie zostało wyczyszczone.']);
        }

        $previousNames = null;
        if ($mode === 'named') {
            $boys = [];
            $girls = [];
            foreach (($state['entries'] ?? []) as $entry) {
                if (($entry['gender'] ?? 'boy') === 'girl') {
                    $girls[] = (string)$entry['name'];
                } else {
                    $boys[] = (string)$entry['name'];
                }
            }
            $previousNames = ['boys' => $boys, 'girls' => $girls];
        }

        delete_state($mode);
        respond(200, [
            'ok' => true,
            'previousNames' => $previousNames,
            'state' => ['active' => false]
        ]);
    });
}

respond(404, ['ok' => false, 'error' => 'Nieznana akcja API.']);
