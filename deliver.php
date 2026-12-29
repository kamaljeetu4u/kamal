<?php
/* =========================================================================
   bpharmnotes.com  --  SECURE DELIVERY
   Payment ko Razorpay se khud verify karke hi PDF bhejta hai.

   Kaam kaise karta hai:
     1. Student pay karta hai
     2. Razorpay use thanks.html par bhejta hai, payment id ke saath
     3. Ye file Razorpay se poochti hai "ye payment sach me hua?"
     4. Amount bhi check karti hai
     5. Tabhi file bhejti hai -- seedha stream, link kahin banta nahi

   Isme kuch edit nahi karna. Settings _private/secrets.php me hain.
   ========================================================================= */

declare(strict_types=1);
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, private');
header('Access-Control-Allow-Origin: https://bpharmnotes.com');

/* Settings aur notes public_html ke BAHAR rehte hain, taaki har git deploy
   par mit na jaayein -- aur web se waha pahuncha hi nahi ja sakta. */
function base_dir(): string {
  foreach ([__DIR__ . '/../private', __DIR__ . '/_private'] as $d) {
    if (is_dir($d)) return $d;
  }
  return __DIR__ . '/../private';
}
define('BASE', base_dir());

$CFG = BASE . '/secrets.php';
if (!is_file($CFG)) { out(['ok'=>false,'reason'=>'not_configured','looked_in'=>BASE], 503); }
$S = require $CFG;

/* ---- pack ka naam -> keemat aur file ---- */
const PACKS = [
  'sem1-eng'=>[199,'Semester1-English.zip'],              'sem1-hing'=>[299,'Semester1-English-Hinglish.zip'],
  'sem2-eng'=>[199,'Semester2-English.zip'],              'sem2-hing'=>[299,'Semester2-English-Hinglish.zip'],
  'sem3-eng'=>[199,'Semester3-English.zip'],              'sem3-hing'=>[299,'Semester3-English-Hinglish.zip'],
  'sem4-eng'=>[199,'Semester4-English.zip'],              'sem4-hing'=>[299,'Semester4-English-Hinglish.zip'],
  'sem5-eng'=>[199,'Semester5-English.zip'],              'sem5-hing'=>[299,'Semester5-English-Hinglish.zip'],
  'sem6-eng'=>[199,'Semester6-English.zip'],              'sem6-hing'=>[299,'Semester6-English-Hinglish.zip'],
  'sem7-eng'=>[199,'Semester7-English.zip'],              'sem7-hing'=>[299,'Semester7-English-Hinglish.zip'],
  'sem8-eng'=>[199,'Semester8-English.zip'],              'sem8-hing'=>[299,'Semester8-English-Hinglish.zip'],
  'all-eng' =>[999,'BPharm-Complete-English.zip'],        'all-hing' =>[1499,'BPharm-Complete-English-Hinglish.zip'],
];
const SUB_PRICE   = ['eng'=>49, 'hing'=>69];
const MAX_DOWNLOAD = 6;
const MAX_SUBJECTS = 8;   /* isse zyada par semester pack hi sasta padta hai */

function out(array $j, int $code = 200): never {
  http_response_code($code);
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode($j); exit;
}

/* ---- pack parse karo ---- */
function resolve_pack(string $pack): ?array {
  if (strlen($pack) > 140) return null;
  if (isset(PACKS[$pack])) {
    [$price, $file] = PACKS[$pack];
    return ['price'=>$price, 'file'=>$file, 'key'=>$pack, 'label'=>label_for($pack)];
  }
  /* Kai subject ek saath: multi:BP104T,BP203T-hing */
  if (preg_match('/^multi:([A-Z0-9,]{5,120})-(eng|hing)$/', $pack, $m)) {
    $codes = array_values(array_unique(array_filter(explode(',', $m[1]))));
    sort($codes);
    if (count($codes) < 2 || count($codes) > MAX_SUBJECTS) return null;
    $suffix = $m[2] === 'hing' ? 'English-Hinglish' : 'English';
    $files = [];
    foreach ($codes as $c) {
      if (!preg_match('/^[A-Z]{2,4}\d{3}[A-Z]{0,2}$/', $c)) return null;
      $files[] = 'subjects/' . $c . '-' . $suffix . '.zip';
    }
    return [
      'price' => SUB_PRICE[$m[2]] * count($codes),
      'file'  => $files[0],
      'files' => $files,
      'key'   => 'multi:' . implode(',', $codes) . '-' . $m[2],
      'label' => count($codes) . ' subjects - ' .
                 ($m[2] === 'hing' ? 'English + Hinglish' : 'English only'),
    ];
  }

  if (preg_match('/^sub:([A-Z]{2,4}\d{3}[A-Z]{0,2})-(eng|hing)$/', $pack, $m)) {
    $suffix = $m[2] === 'hing' ? 'English-Hinglish' : 'English';
    return [
      'price' => SUB_PRICE[$m[2]],
      'file'  => 'subjects/' . $m[1] . '-' . $suffix . '.zip',
      'key'   => $pack,
      'label' => $m[1] . ' - ' . ($m[2] === 'hing' ? 'English + Hinglish' : 'English only'),
    ];
  }
  return null;
}

function label_for(string $pack): string {
  if (preg_match('/^sem(\d)-(eng|hing)$/', $pack, $m))
    return 'Semester ' . $m[1] . ' - ' . ($m[2]==='hing' ? 'English + Hinglish' : 'English only');
  if (preg_match('/^all-(eng|hing)$/', $pack, $m))
    return 'Poora B.Pharm - ' . ($m[1]==='hing' ? 'English + Hinglish' : 'English only');
  return $pack;
}

/* ---- Razorpay se payment verify karo ---- */
function verify_payment(array $S, string $pid): array {
  if (!preg_match('/^pay_[A-Za-z0-9]{8,32}$/', $pid)) return ['ok'=>false,'reason'=>'bad_payment_id'];
  $ch = curl_init('https://api.razorpay.com/v1/payments/' . rawurlencode($pid));
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_USERPWD        => $S['key_id'] . ':' . $S['key_secret'],
    CURLOPT_TIMEOUT        => 15,
    CURLOPT_SSL_VERIFYPEER => true,
  ]);
  $body = curl_exec($ch);
  $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  /* Razorpay kabhi 404 deta hai, kabhi 400 "id does not exist" -- dono ka
     matlab ek hi hai: aisa koi payment hai hi nahi. */
  if ($code === 404) return ['ok'=>false,'reason'=>'payment_not_found'];
  if ($code === 400) {
    $e = json_decode((string)$body, true);
    $msg = strtolower((string)($e['error']['description'] ?? ''));
    if (str_contains($msg, 'does not exist') || str_contains($msg, 'not a valid id')) {
      return ['ok'=>false,'reason'=>'payment_not_found'];
    }
  }
  if ($code !== 200) {
    $e = json_decode((string)$body, true);
    return ['ok'=>false,'reason'=>'gateway_error','http'=>$code,
            'says'=>(string)($e['error']['description'] ?? '')];
  }
  $p = json_decode((string)$body, true);
  if (!is_array($p))      return ['ok'=>false,'reason'=>'gateway_error'];
  if (($p['status'] ?? '') !== 'captured') return ['ok'=>false,'reason'=>'not_captured'];
  return ['ok'=>true,'payment'=>$p];
}

/* ---- order ka record (ek chhoti json file) ---- */
function order_path(string $pid): string {
  return BASE . '/orders/' . preg_replace('/[^A-Za-z0-9_]/','',$pid) . '.json';
}
function order_read(string $pid): array {
  $f = order_path($pid);
  if (!is_file($f)) return [];
  $j = json_decode((string)file_get_contents($f), true);
  return is_array($j) ? $j : [];
}
function order_write(string $pid, array $j): void {
  $dir = BASE . '/orders';
  if (!is_dir($dir)) @mkdir($dir, 0700, true);
  @file_put_contents(order_path($pid), json_encode($j), LOCK_EX);
}

/* ---- check: payment sahi hai, pack sahi hai, limit bachi hai ---- */
function check_order(array $S, ?string $pack, ?string $pid): array {
  $info = $pack ? resolve_pack($pack) : null;
  if (!$info) return ['ok'=>false,'reason'=>'unknown_pack','code'=>400];
  if (!$pid)  return ['ok'=>false,'reason'=>'no_payment_id','code'=>400];

  $v = verify_payment($S, $pid);
  if (!$v['ok']) return ['ok'=>false,'reason'=>$v['reason'],'code'=>$v['reason']==='bad_payment_id'?400:402];

  /* Poora daam chahiye -- sirf tab kam chalega jab link hi coupon ke saath
     banaya gaya tha aur wo kam daam link ke apne notes me likha hai. */
  $paise = (int)($v['payment']['amount'] ?? 0);
  $want  = $info['price'] * 100;
  $noted_paise = (int)($v['payment']['notes']['paise'] ?? 0);
  if ($noted_paise > 0 && $noted_paise < $want) $want = $noted_paise;
  if ($paise + 1 < $want) return ['ok'=>false,'reason'=>'amount_short','code'=>402];

  $rec = order_read($pid);
  if (!empty($rec['pack']) && $rec['pack'] !== $info['key'])
    return ['ok'=>false,'reason'=>'already_used_for_other_pack','code'=>409];

  $noted = $v['payment']['notes']['pack'] ?? null;
  if ($noted && $noted !== $info['key'])
    return ['ok'=>false,'reason'=>'pack_mismatch','code'=>409];

  return ['ok'=>true,'info'=>$info,'payment'=>$v['payment'],'used'=>(int)($rec['count'] ?? 0)];
}

/* ================= routes ================= */
$action = $_GET['a'] ?? '';
$pack   = isset($_GET['pack']) ? (string)$_GET['pack'] : null;
$pid    = (string)($_GET['payment_id'] ?? $_GET['razorpay_payment_id'] ?? '');

if ($action === 'health') out(['ok'=>true,'service'=>'bpharmnotes delivery']);


/* Kaun se pack ready hain -- sirf naam aur size, koi file bahar nahi jaati. */
if ($action === 'stock') {
  $sem = []; $missing = [];
  foreach (PACKS as $k => [$price, $file]) {
    $f = BASE . '/notes/' . $file;
    if (is_file($f) && filesize($f) > 1000) $sem[] = $k; else $missing[] = $k;
  }
  $subs = glob(BASE . '/notes/subjects/*.zip') ?: [];
  out([
    'ok'           => true,
    'semester_packs' => count($sem) . ' / ' . count(PACKS),
    'subject_zips'   => count($subs),
    'missing'        => $missing,
  ]);
}

/* Coupon ki jaanch aur coupon wala payment link. */
function coupon_find(string $code): ?array {
  if (!preg_match('/^[A-Z0-9]{3,20}$/', $code)) return null;
  $file = BASE . '/coupons.php';
  $all  = is_file($file) ? (require $file) : [];
  $c    = is_array($all) ? ($all[$code] ?? null) : null;
  if (!is_array($c)) return null;
  if (!empty($c['until']) && strtotime((string)$c['until']) < time()) return null;
  $usedFile = BASE . '/coupon-use.json';
  $used = is_file($usedFile) ? (json_decode((string)file_get_contents($usedFile), true) ?: []) : [];
  if (!empty($c['max']) && (int)($used[$code] ?? 0) >= (int)$c['max']) return null;
  $c['off'] = max(0, min(90, (int)($c['off'] ?? 0)));   /* 90% se zyada chhoot nahi */
  return $c;
}
function coupon_price(int $price, int $off): int {
  $n = (int) round($price * (100 - $off) / 100);
  return max(10, $n);                                   /* Razorpay ki sabse chhoti rakam */
}

if ($action === 'coupon' || $action === 'buy') {
  $info = $pack ? resolve_pack($pack) : null;
  if (!$info) out(['ok'=>false,'reason'=>'unknown_pack'], 400);

  $code = strtoupper(trim((string)($_GET['coupon'] ?? $_GET['code'] ?? '')));
  $c    = $code === '' ? null : coupon_find($code);
  if ($action === 'coupon' && !$c) out(['ok'=>false,'reason'=>'no_such_coupon'], 404);
  if ($code !== '' && !$c && $action === 'buy') $code = '';   /* coupon na chale to poora daam */

  $off = $c ? (int)$c['off'] : 0;
  $now = $off > 0 ? coupon_price((int)$info['price'], $off) : (int)$info['price'];
  $reply = ['ok'=>true,'code'=>$code,'off'=>$off,
            'was'=>(int)$info['price'],'now'=>$now,'label'=>$info['label']];

  if ($action === 'coupon') out($reply);

  $body = [
    'amount'          => $now * 100,
    'currency'        => 'INR',
    'description'     => $info['label'] . ($code !== '' ? ' (' . $code . ')' : ''),
    'callback_url'    => 'https://bpharmnotes.com/thanks.html?pack=' . rawurlencode($info['key']),
    'callback_method' => 'get',
    'notes'           => ['pack'=>$info['key'], 'paise'=>(string)($now*100)] +
                         ($code !== '' ? ['coupon'=>$code] : []),
  ];
  $ch = curl_init('https://api.razorpay.com/v1/payment_links');
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_USERPWD        => $S['key_id'] . ':' . $S['key_secret'],
    CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
    CURLOPT_POSTFIELDS     => json_encode($body),
    CURLOPT_TIMEOUT        => 20,
  ]);
  $res  = curl_exec($ch);
  $http = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  $j = json_decode((string)$res, true);
  if ($http !== 200 || empty($j['short_url'])) out(['ok'=>false,'reason'=>'link_failed'], 502);

  $reply['url'] = $j['short_url'];
  out($reply);
}

/* Students ka feedback. Jo paisa de chuke hain unka alag se nishaan lagta hai. */
if ($action === 'feedback') {
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(['ok'=>false,'reason'=>'post_only'], 405);

  $msg = trim((string)($_POST['message'] ?? ''));
  if (mb_strlen($msg) < 10)   out(['ok'=>false,'reason'=>'too_short'], 400);
  if (mb_strlen($msg) > 2000) $msg = mb_substr($msg, 0, 2000);

  $clean = function (string $s, int $n): string {
    $s = preg_replace('/[\x00-\x1f\x7f]/u', ' ', $s);
    return trim(mb_substr($s, 0, $n));
  };

  $name   = $clean((string)($_POST['name'] ?? ''), 60);
  $sem    = $clean((string)($_POST['sem'] ?? ''), 40);
  $clg    = $clean((string)($_POST['college'] ?? ''), 80);
  $stars  = max(0, min(5, (int)($_POST['stars'] ?? 0)));
  $canUse = !empty($_POST['canuse']);
  $pid    = (string)($_POST['payment_id'] ?? '');

  /* Kharidar hai ya nahi -- Razorpay se hi poochte hain, kisi ke kehne par nahi. */
  $verified = false; $contact = ''; $pack = '';
  if (preg_match('/^pay_[A-Za-z0-9]{8,32}$/', $pid)) {
    $v = verify_payment($S, $pid);
    if (!empty($v['ok'])) {
      $verified = true;
      $contact  = (string)($v['payment']['contact'] ?? '');
      $pack     = (string)($v['payment']['notes']['pack'] ?? '');
    }
  }

  /* Ek hi jagah se baar baar na aaye */
  $ip   = (string)($_SERVER['REMOTE_ADDR'] ?? '');
  $dir  = BASE . '/feedback';
  if (!is_dir($dir)) @mkdir($dir, 0700, true);
  if (!$verified) {
    $gate = $dir . '/.rate-' . md5($ip);
    if (is_file($gate) && (time() - (int)filemtime($gate)) < 600)
      out(['ok'=>false,'reason'=>'too_soon'], 429);
    @touch($gate);
  }

  $row = [
    'at'=>gmdate('c'), 'stars'=>$stars, 'name'=>$name, 'sem'=>$sem, 'college'=>$clg,
    'message'=>$msg, 'verified'=>$verified, 'contact'=>$contact, 'pack'=>$pack,
    'can_use_on_site'=>$canUse,
  ];
  @file_put_contents($dir . '/' . gmdate('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.json',
                     json_encode($row, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);

  /* Ek seedhi-sadhi file jo File Manager me kholkar padhi ja sake */
  $line = sprintf(
    "%s  |  %s  |  %s%s%s  |  %s\n  %s\n  site par dikha sakte hain: %s\n\n",
    gmdate('d M Y H:i') . ' UTC',
    $verified ? 'KHARIDAR (' . $contact . ')' : 'sirf visitor',
    $stars ? $stars . '/5' : 'rating nahi',
    $name ? '  |  ' . $name : '',
    $sem ? '  |  ' . $sem : '',
    $pack ?: ($clg ?: '-'),
    str_replace("\n", "\n  ", $msg),
    $canUse ? 'HAAN' : 'nahi'
  );
  @file_put_contents($dir . '/feedback.txt', $line, FILE_APPEND | LOCK_EX);

  out(['ok'=>true, 'verified'=>$verified]);
}

if ($action === 'check') {
  $r = check_order($S, $pack, $pid ?: null);
  if (!$r['ok']) out(array_filter([
      'ok'=>false, 'reason'=>$r['reason'],
      'http'=>$r['http'] ?? null, 'says'=>$r['says'] ?? null,
    ], fn($v) => $v !== null), $r['code'] ?? 402);
  out(['ok'=>true,'label'=>$r['info']['label'],'left'=>max(0, MAX_DOWNLOAD - $r['used'])]);
}

if ($action === '' || $action === 'download') {
  $r = check_order($S, $pack, $pid ?: null);
  if (!$r['ok']) out(['ok'=>false,'reason'=>$r['reason']], $r['code'] ?? 402);
  if ($r['used'] >= MAX_DOWNLOAD) out(['ok'=>false,'reason'=>'limit_reached','max'=>MAX_DOWNLOAD], 429);
  $stored = order_read($pid);

  /* Ek pack = ek zip; kai subject = kai zip, sab ek me jud jaati hain. */
  $base  = realpath(BASE . '/notes');
  $wants = $r['info']['files'] ?? [$r['info']['file']];
  $reals = [];
  foreach ($wants as $w) {
    $rp = realpath(BASE . '/notes/' . $w);
    if ($rp === false || $base === false || !str_starts_with($rp, $base . DIRECTORY_SEPARATOR))
      out(['ok'=>false,'reason'=>'file_not_ready'], 503);
    $reals[] = $rp;
  }
  $real = $reals[0];

  /* Kharidar ka naam aur number har page par. Isse leak karne wala pakda jaata hai. */
  $buyer = [
    'name'    => trim((string)($_GET['name'] ?? ($stored['name'] ?? ''))),
    'contact' => (string)($r['payment']['contact'] ?? ''),
  ];
  $buyer['name'] = preg_replace('/[^\p{L}\p{N} .\'-]/u', '', $buyer['name']);
  $buyer['name'] = trim(mb_substr($buyer['name'], 0, 48));

  /* Coupon tabhi gina jaata hai jab paisa sach me aaya -- link banane par nahi. */
  if ((int)($stored['count'] ?? 0) === 0) {
    $usedCode = strtoupper((string)($r['payment']['notes']['coupon'] ?? ''));
    if ($usedCode !== '') {
      $uf = BASE . '/coupon-use.json';
      $u  = is_file($uf) ? (json_decode((string)file_get_contents($uf), true) ?: []) : [];
      $u[$usedCode] = (int)($u[$usedCode] ?? 0) + 1;
      @file_put_contents($uf, json_encode($u), LOCK_EX);
    }
  }

  order_write($pid, [
    'pack'    => $r['info']['key'],
    'count'   => $r['used'] + 1,
    'amount'  => ((int)($r['payment']['amount'] ?? 0)) / 100,
    'contact' => $buyer['contact'],
    'email'   => $r['payment']['email'] ?? '',
    'name'    => $buyer['name'],
    'at'      => gmdate('c'),
  ]);

  $serve = $real;
  $tmpdir = BASE . '/tmp';
  if (!is_dir($tmpdir)) @mkdir($tmpdir, 0700, true);
  $tmp = $tmpdir . '/' . bin2hex(random_bytes(8)) . '.zip';

  @set_time_limit(300);
  require_once __DIR__ . '/lib/vendor/autoload.php';
  require_once __DIR__ . '/lib/stamp.php';
  $made = (count($reals) > 1)
        ? stamp_many($reals, $tmp, stamp_line($buyer))
        : stamp_zip($real, $tmp, stamp_line($buyer));
  if ($made && is_file($tmp) && filesize($tmp) > 1000) {
    $serve = $tmp;
  } else {
    @unlink($tmp);
    $tmp = null;
    if (count($reals) > 1) out(['ok'=>false,'reason'=>'pack_build_failed'], 500);
  }

  $name = (count($reals) > 1)
        ? ('BPharm-Notes-' . count($reals) . '-subjects.zip')
        : preg_replace('/[^A-Za-z0-9._-]/', '', basename($real));
  header('Content-Type: application/zip');
  header('Content-Disposition: attachment; filename="' . $name . '"');
  header('Content-Length: ' . filesize($serve));
  header('X-Accel-Buffering: no');
  while (ob_get_level()) ob_end_clean();
  readfile($serve);
  if ($tmp) @unlink($tmp);
  exit;
}

out(['ok'=>false,'reason'=>'not_found'], 404);
