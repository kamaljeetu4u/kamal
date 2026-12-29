<?php
/* =========================================================================
   make-links.php  --  EK BAAR CHALANE WALI FILE

   Ye Razorpay par har pack ka apna payment link bana deti hai, sahi
   callback URL ke saath. Uske baad payment hote hi student apne aap
   download page par pahunch jaata hai.

   KAISE CHALAYEIN
     1. _private/secrets.php me apni Razorpay keys daal do
     2. Browser me kholo:  https://bpharmnotes.com/make-links.php?go=1
     3. Chal jaane ke baad IS FILE KO DELETE KAR DO

   Dobara chalane par purane link hi istemal honge, naye nahi banenge.
   ========================================================================= */

declare(strict_types=1);
header('Content-Type: text/plain; charset=utf-8');

$BASE = is_dir(__DIR__ . '/../private') ? __DIR__ . '/../private' : __DIR__ . '/_private';
$S = @include $BASE . '/secrets.php';
if (!is_array($S) || empty($S['key_id']) || empty($S['key_secret'])) {
  exit("ROKO: secrets.php nahi mili ya usme keys nahi hain.\nDekha yahan: $BASE\n");
}
if (($_GET['go'] ?? '') !== '1') {
  exit("Chalane ke liye kholo:  make-links.php?go=1\n");
}

const SITE = 'https://bpharmnotes.com';
$OUT = __DIR__ . '/paylinks.json';
$have = is_file($OUT) ? (json_decode((string)file_get_contents($OUT), true) ?: []) : [];

/* kaun kaun se link banane hain */
$packs = [];
foreach (range(1, 8) as $n) {
  $packs["sem$n-eng"]  = [199, "B.Pharm Notes - Semester $n (English)"];
  $packs["sem$n-hing"] = [299, "B.Pharm Notes - Semester $n (English + Hinglish)"];
}
$packs['all-eng']  = [999,  'B.Pharm Notes - Poora B.Pharm (English)'];
$packs['all-hing'] = [1499, 'B.Pharm Notes - Poora B.Pharm (English + Hinglish)'];

$subjects = json_decode((string)@file_get_contents(__DIR__ . '/subjects.json'), true) ?: [];
foreach ($subjects as $code) {
  if (!preg_match('/^[A-Z]{2,4}\d{3}[A-Z]{0,2}$/', (string)$code)) continue;
  $packs["sub:$code-eng"]  = [49, "B.Pharm Notes - $code (English)"];
  $packs["sub:$code-hing"] = [69, "B.Pharm Notes - $code (English + Hinglish)"];
}

echo "Banane hain: " . count($packs) . " link\n";
echo "Pehle se bane hue: " . count($have) . "\n\n";

$made = 0; $skip = 0; $fail = 0;
foreach ($packs as $key => [$amount, $desc]) {
  if (!empty($have[$key])) { $skip++; continue; }

  $body = json_encode([
    'amount'          => $amount * 100,
    'currency'        => 'INR',
    'description'     => $desc,
    'accept_partial'  => false,
    'reference_id'    => $key . '-' . bin2hex(random_bytes(3)),
    'callback_url'    => SITE . '/thanks.html?pack=' . rawurlencode($key),
    'callback_method' => 'get',
    'reminder_enable' => false,
    'notes'           => ['pack' => $key],
    'options'         => ['checkout' => ['name' => 'B.Pharm Notes']],
  ]);

  $ch = curl_init('https://api.razorpay.com/v1/payment_links');
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_POSTFIELDS     => $body,
    CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
    CURLOPT_USERPWD        => $S['key_id'] . ':' . $S['key_secret'],
    CURLOPT_TIMEOUT        => 25,
  ]);
  $res  = curl_exec($ch);
  $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);

  $j = json_decode((string)$res, true);
  if ($code === 200 && !empty($j['short_url'])) {
    $have[$key] = $j['short_url'];
    file_put_contents($OUT, json_encode($have, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES), LOCK_EX);
    printf("  OK   %-18s Rs %-5d %s\n", $key, $amount, $j['short_url']);
    $made++;
  } else {
    $msg = $j['error']['description'] ?? ('HTTP ' . $code);
    printf("  FAIL %-18s %s\n", $key, $msg);
    $fail++;
    if ($code === 401) { echo "\nKeys galat lag rahi hain. _private/secrets.php check karo.\n"; break; }
  }
  usleep(250000);
}

echo "\n--------------------------------------------\n";
echo "Naye bane : $made\n";
echo "Pehle se  : $skip\n";
echo "Fail      : $fail\n";
echo "Save hua  : paylinks.json\n\n";
echo $fail === 0 && $made + $skip === count($packs)
  ? "Sab ho gaya. Ab IS FILE KO DELETE KAR DO (make-links.php).\n"
  : "Kuch reh gaya. Dobara ?go=1 se chala lo, jo bane hain wo dobara nahi banenge.\n";
