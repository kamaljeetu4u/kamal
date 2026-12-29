<?php
/* Har kharidar ke naam aur number ke saath notes par mohar lagata hai.
   Zip andar se padhte hain, har PDF par footer line, phir nayi zip. */
declare(strict_types=1);

function stamp_line(array $buyer): string {
  $bits = [];
  if (($buyer['name'] ?? '') !== '')    $bits[] = $buyer['name'];
  if (($buyer['contact'] ?? '') !== '') $bits[] = $buyer['contact'];
  $who = $bits ? implode('  |  ', $bits) : 'bpharmnotes.com';
  return 'Licensed to ' . $who . '   -   bpharmnotes.com';
}

/* Ek PDF par mohar. Na ho paaye to original hi lauta dete hain. */
function stamp_pdf(string $bytes, string $line): string {
  try {
    $pdf = new setasign\Fpdi\Fpdi();
    $pdf->SetAutoPageBreak(false);
    $pdf->SetMargins(0, 0, 0);
    $n = $pdf->setSourceFile(
      setasign\Fpdi\PdfParser\StreamReader::createByString($bytes)
    );
    for ($i = 1; $i <= $n; $i++) {
      $id = $pdf->importPage($i);
      $sz = $pdf->getTemplateSize($id);
      $pdf->AddPage($sz['orientation'], [$sz['width'], $sz['height']]);
      $pdf->useTemplate($id);
      $pdf->SetFont('Helvetica', '', 7);
      $pdf->SetTextColor(130, 130, 130);
      $pdf->SetXY(8, $sz['height'] - 8);
      $pdf->Cell(0, 4, $line, 0, 0, 'L');
    }
    return $pdf->Output('S');
  } catch (Throwable $e) {
    return $bytes;
  }
}

/* Poori zip par mohar. Nayi zip ka path lautata hai. */
function stamp_zip(string $srcZip, string $outZip, string $line): bool {
  $in = new ZipArchive();
  if ($in->open($srcZip) !== true) return false;
  $out = new ZipArchive();
  if ($out->open($outZip, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
    $in->close();
    return false;
  }
  for ($i = 0; $i < $in->numFiles; $i++) {
    $name = $in->getNameIndex($i);
    if ($name === false || str_ends_with($name, '/')) continue;
    $data = $in->getFromIndex($i);
    if ($data === false) continue;
    if (strtolower(substr($name, -4)) === '.pdf') {
      $data = stamp_pdf($data, $line);
    }
    $out->addFromString($name, $data);
    unset($data);
  }
  $in->close();
  return $out->close();
}

/* Kai zip ek me: har subject apne folder me, har PDF par mohar. */
function stamp_many(array $srcZips, string $outZip, string $line): bool {
  $out = new ZipArchive();
  if ($out->open($outZip, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) return false;
  foreach ($srcZips as $src) {
    $folder = preg_replace('/\.zip$/i', '', basename($src));
    $in = new ZipArchive();
    if ($in->open($src) !== true) continue;
    for ($i = 0; $i < $in->numFiles; $i++) {
      $name = $in->getNameIndex($i);
      if ($name === false || str_ends_with($name, '/')) continue;
      $data = $in->getFromIndex($i);
      if ($data === false) continue;
      if (strtolower(substr($name, -4)) === '.pdf') $data = stamp_pdf($data, $line);
      $out->addFromString($folder . '/' . basename($name), $data);
      unset($data);
    }
    $in->close();
  }
  return $out->close();
}
