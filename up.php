<?php
/* Ek baar ka upload darwaza. Notes chadhne ke baad ye file delete ho jaati hai.
   Token is file me nahi hai -- wo public_html ke bahar rehta hai. */
declare(strict_types=1);
header('Content-Type: application/json');

function bye(array $j, int $c = 200): never { http_response_code($c); echo json_encode($j); exit; }

$tokFile = __DIR__ . '/../private/uptoken.php';
if (!is_file($tokFile)) bye(['ok'=>false,'reason'=>'no_token_file'], 503);
$want = trim((string) (require $tokFile));
$got  = (string) ($_GET['t'] ?? '');
if ($want === '' || !hash_equals($want, $got)) bye(['ok'=>false,'reason'=>'bad_token'], 403);

$name = (string) ($_GET['name'] ?? '');
$dir  = (string) ($_GET['dir']  ?? '');
if (!preg_match('/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.zip$/', $name)) bye(['ok'=>false,'reason'=>'bad_name'], 400);
if ($dir !== '' && $dir !== 'subjects')                            bye(['ok'=>false,'reason'=>'bad_dir'], 400);

$base = __DIR__ . '/../private/notes' . ($dir === '' ? '' : '/' . $dir);
if (!is_dir($base)) @mkdir($base, 0755, true);
$part  = $base . '/' . $name . '.part';
$final = $base . '/' . $name;

$act = (string) ($_GET['act'] ?? 'chunk');

if ($act === 'start') { @unlink($part); bye(['ok'=>true,'started'=>$name]); }

if ($act === 'chunk') {
  $data = file_get_contents('php://input');
  if ($data === false || $data === '') bye(['ok'=>false,'reason'=>'empty_chunk'], 400);
  $n = file_put_contents($part, $data, FILE_APPEND | LOCK_EX);
  if ($n === false) bye(['ok'=>false,'reason'=>'write_failed'], 500);
  bye(['ok'=>true,'added'=>$n,'size'=>filesize($part)]);
}

if ($act === 'finish') {
  if (!is_file($part)) bye(['ok'=>false,'reason'=>'nothing_uploaded'], 400);
  $want_size = (int) ($_GET['size'] ?? 0);
  $have      = (int) filesize($part);
  if ($want_size > 0 && $have !== $want_size) {
    bye(['ok'=>false,'reason'=>'size_mismatch','have'=>$have,'want'=>$want_size], 400);
  }
  if (!@rename($part, $final)) bye(['ok'=>false,'reason'=>'rename_failed'], 500);
  bye(['ok'=>true,'file'=>$name,'size'=>$have,'sha'=>hash_file('sha256', $final)]);
}

if ($act === 'list') {
  $out = [];
  foreach (['' , 'subjects'] as $d) {
    $p = __DIR__ . '/../private/notes' . ($d === '' ? '' : '/' . $d);
    foreach (glob($p . '/*.zip') ?: [] as $f) $out[($d ? $d . '/' : '') . basename($f)] = filesize($f);
  }
  bye(['ok'=>true,'count'=>count($out),'files'=>$out]);
}

bye(['ok'=>false,'reason'=>'bad_act'], 400);
