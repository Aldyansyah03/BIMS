<?php

namespace App\Support;

use ZipArchive;

/**
 * Minimal, zero-dependency XLSX writer producing clean, styled multi-sheet Excel workbooks.
 */
class SimpleXlsxWriter
{
    /** @var array<int, array{name:string, title:?string, headers:array, rows:array, summary:?array}> */
    private array $sheets = [];

    public function addSheet(string $name, ?string $title, array $headers, array $rows, ?array $summary = null): void
    {
        $cleanName = preg_replace('/[\\\\\/\?\*\[\]:]/', '-', $name);
        $cleanName = mb_substr($cleanName ?: 'Sheet', 0, 31);
        $this->sheets[] = [
            'name'    => $cleanName,
            'title'   => $title,
            'headers' => array_values($headers),
            'rows'    => $rows,
            'summary' => $summary,
        ];
    }

    public function toBinary(): string
    {
        $entries = [
            '[Content_Types].xml'        => $this->contentTypesXml(),
            '_rels/.rels'                => $this->rootRelsXml(),
            'xl/workbook.xml'            => $this->workbookXml(),
            'xl/_rels/workbook.xml.rels' => $this->workbookRelsXml(),
            'xl/styles.xml'              => $this->stylesXml(),
        ];

        foreach ($this->sheets as $i => $sheet) {
            $idx = $i + 1;
            $entries["xl/worksheets/sheet{$idx}.xml"] = $this->sheetXml($sheet);
        }

        if (class_exists(ZipArchive::class)) {
            $tmpFile = @tempnam(sys_get_temp_dir(), 'bims_xlsx_');
            if ($tmpFile !== false) {
                $zip = new ZipArchive();
                if ($zip->open($tmpFile, ZipArchive::CREATE | ZipArchive::OVERWRITE) === true) {
                    foreach ($entries as $name => $content) {
                        $zip->addFromString($name, $content);
                    }
                    $zip->close();
                    $bytes = @file_get_contents($tmpFile);
                    @unlink($tmpFile);
                    if (is_string($bytes) && $bytes !== '') {
                        return $bytes;
                    }
                }
                @unlink($tmpFile);
            }
        }

        return $this->buildPurePhpZip($entries);
    }

    /**
     * Pure-PHP in-memory ZIP builder (fallback jika ekstensi php-zip tidak tersedia di server).
     *
     * @param array<string, string> $entries
     */
    private function buildPurePhpZip(array $entries): string
    {
        $data = '';
        $centralDir = '';
        $offset = 0;
        $count = 0;

        foreach ($entries as $name => $content) {
            $crc = crc32($content);
            $uncLen = strlen($content);
            $compressed = function_exists('gzdeflate') ? gzdeflate($content, 6) : false;
            if ($compressed !== false) {
                $method = 8; // deflate
                $payload = $compressed;
            } else {
                $method = 0; // store
                $payload = $content;
            }
            $compLen = strlen($payload);
            $nameLen = strlen($name);

            $localHeader = "\x50\x4b\x03\x04"
                . pack('vvvvvVVVvv', 20, 0, $method, 0, 0, $crc, $compLen, $uncLen, $nameLen, 0)
                . $name;
            $data .= $localHeader . $payload;

            $centralHeader = "\x50\x4b\x01\x02"
                . pack('vvvvvvVVVvvvvvVV', 20, 20, 0, $method, 0, 0, $crc, $compLen, $uncLen, $nameLen, 0, 0, 0, 0, 0, $offset)
                . $name;
            $centralDir .= $centralHeader;
            $offset += strlen($localHeader) + $compLen;
            $count++;
        }

        $eocd = "\x50\x4b\x05\x06"
            . pack('vvvvVVv', 0, 0, $count, $count, strlen($centralDir), $offset, 0);

        return $data . $centralDir . $eocd;
    }

    private function colLetter(int $index): string
    {
        $letter = '';
        $n = $index + 1;
        while ($n > 0) {
            $rem = ($n - 1) % 26;
            $letter = chr(65 + $rem) . $letter;
            $n = intdiv($n - 1, 26);
        }
        return $letter;
    }

    private function esc(string $val): string
    {
        $clean = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', $val) ?? '';
        return htmlspecialchars($clean, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }

    private function sheetXml(array $sheet): string
    {
        $headers = $sheet['headers'];
        $rows = $sheet['rows'];
        $summary = $sheet['summary'];
        $title = $sheet['title'];
        $colCount = max(1, count($headers));

        // Calculate column widths
        $widths = array_fill(0, $colCount, 10);
        foreach ($headers as $c => $h) {
            $widths[$c] = max($widths[$c], mb_strlen((string) $h) + 4);
        }
        foreach ($rows as $row) {
            foreach ($row as $c => $val) {
                if ($c < $colCount) {
                    $widths[$c] = max($widths[$c], min(42, mb_strlen((string) $val) + 3));
                }
            }
        }
        if ($summary) {
            foreach ($summary as $c => $val) {
                if ($c < $colCount) {
                    $widths[$c] = max($widths[$c], min(42, mb_strlen((string) $val) + 3));
                }
            }
        }

        $colsXml = '<cols>';
        foreach ($widths as $c => $w) {
            $colNum = $c + 1;
            $colsXml .= "<col min=\"{$colNum}\" max=\"{$colNum}\" width=\"{$w}\" customWidth=\"1\"/>";
        }
        $colsXml .= '</cols>';

        $rowsXml = '';
        $r = 1;
        $mergeCells = [];

        // Optional Title Banner
        if ($title) {
            $lastCol = $this->colLetter($colCount - 1);
            $rowsXml .= "<row r=\"{$r}\" ht=\"26\" customHeight=\"1\">";
            $rowsXml .= "<c r=\"A{$r}\" t=\"inlineStr\" s=\"1\"><is><t>" . $this->esc($title) . "</t></is></c>";
            for ($c = 1; $c < $colCount; $c++) {
                $ref = $this->colLetter($c) . $r;
                $rowsXml .= "<c r=\"{$ref}\" s=\"1\"/>";
            }
            $rowsXml .= '</row>';
            if ($colCount > 1) {
                $mergeCells[] = "A{$r}:{$lastCol}{$r}";
            }
            $r += 2; // blank row after title
        }

        // Header Row (style 2: dark blue bg, white bold text)
        $rowsXml .= "<row r=\"{$r}\" ht=\"24\" customHeight=\"1\">";
        foreach ($headers as $c => $h) {
            $ref = $this->colLetter($c) . $r;
            $rowsXml .= "<c r=\"{$ref}\" t=\"inlineStr\" s=\"2\"><is><t>" . $this->esc((string) $h) . "</t></is></c>";
        }
        $rowsXml .= '</row>';
        $r++;

        // Data Rows
        foreach ($rows as $row) {
            $rowsXml .= "<row r=\"{$r}\" ht=\"20\" customHeight=\"1\">";
            for ($c = 0; $c < $colCount; $c++) {
                $val = $row[$c] ?? '';
                $ref = $this->colLetter($c) . $r;
                $style = $this->pickDataStyle($val, $c);
                $rowsXml .= $this->cellXml($ref, $val, $style);
            }
            $rowsXml .= '</row>';
            $r++;
        }

        // Summary Row (style 6: bold gray bg)
        if ($summary) {
            $rowsXml .= "<row r=\"{$r}\" ht=\"22\" customHeight=\"1\">";
            for ($c = 0; $c < $colCount; $c++) {
                $val = $summary[$c] ?? '';
                $ref = $this->colLetter($c) . $r;
                $rowsXml .= $this->cellXml($ref, $val, 6);
            }
            $rowsXml .= '</row>';
        }

        $mergeXml = '';
        if (!empty($mergeCells)) {
            $mergeXml = '<mergeCells count="' . count($mergeCells) . '">';
            foreach ($mergeCells as $mc) {
                $mergeXml .= "<mergeCell ref=\"{$mc}\"/>";
            }
            $mergeXml .= '</mergeCells>';
        }

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<sheetViews><sheetView workbookViewId="0"/></sheetViews>'
            . '<sheetFormatPr defaultRowHeight="15"/>'
            . $colsXml
            . '<sheetData>' . $rowsXml . '</sheetData>'
            . $mergeXml
            . '</worksheet>';
    }

    private function pickDataStyle(mixed $val, int $colIndex): int
    {
        $str = (string) $val;
        if (str_contains($str, '(Benar)') || $str === 'Benar' || $str === 'Selesai') {
            return 4; // green
        }
        if (str_contains($str, '(Salah)') || $str === 'Salah' || $str === 'Belum Mengerjakan') {
            return 5; // red
        }
        if (is_numeric($val) && $colIndex !== 0) {
            return 7; // centered numeric
        }
        return $colIndex === 0 ? 7 : 3; // col 0 centered, text left
    }

    private function cellXml(string $ref, mixed $val, int $style): string
    {
        if (is_int($val) || is_float($val) || (is_string($val) && is_numeric($val) && !str_starts_with($val, '0') && strlen($val) < 12)) {
            return "<c r=\"{$ref}\" t=\"n\" s=\"{$style}\"><v>{$val}</v></c>";
        }
        return "<c r=\"{$ref}\" t=\"inlineStr\" s=\"{$style}\"><is><t xml:space=\"preserve\">" . $this->esc((string) $val) . '</t></is></c>';
    }

    private function contentTypesXml(): string
    {
        $overrides = '';
        foreach ($this->sheets as $i => $_) {
            $idx = $i + 1;
            $overrides .= "<Override PartName=\"/xl/worksheets/sheet{$idx}.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>";
        }
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            . '<Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>'
            . '<Default Extension="xml" ContentType="application/xml"/>'
            . '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            . '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            . $overrides
            . '</Types>';
    }

    private function rootRelsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            . '</Relationships>';
    }

    private function workbookXml(): string
    {
        $sheetsXml = '';
        foreach ($this->sheets as $i => $s) {
            $idx = $i + 1;
            $sheetsXml .= '<sheet name="' . $this->esc($s['name']) . "\" sheetId=\"{$idx}\" r:id=\"rId{$idx}\"/>";
        }
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            . '<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="16000" windowHeight="9000"/></bookViews>'
            . '<sheets>' . $sheetsXml . '</sheets>'
            . '</workbook>';
    }

    private function workbookRelsXml(): string
    {
        $rels = '';
        foreach ($this->sheets as $i => $_) {
            $idx = $i + 1;
            $rels .= "<Relationship Id=\"rId{$idx}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet{$idx}.xml\"/>";
        }
        $styleIdx = count($this->sheets) + 1;
        $rels .= "<Relationship Id=\"rId{$styleIdx}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/>";
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . $rels
            . '</Relationships>';
    }

    private function stylesXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<fonts count="5">'
            . '<font><sz val="11"/><color rgb="FF1F2937"/><name val="Calibri"/></font>'
            . '<font><b/><sz val="13"/><color rgb="FF0D47A1"/><name val="Calibri"/></font>'
            . '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>'
            . '<font><b/><sz val="11"/><color rgb="FF1E6B3A"/><name val="Calibri"/></font>'
            . '<font><b/><sz val="11"/><color rgb="FFB42318"/><name val="Calibri"/></font>'
            . '</fonts>'
            . '<fills count="7">'
            . '<fill><patternFill patternType="none"/></fill>'
            . '<fill><patternFill patternType="gray125"/></fill>'
            . '<fill><patternFill patternType="solid"><fgColor rgb="FFEEF4FF"/><bgColor indexed="64"/></patternFill></fill>'
            . '<fill><patternFill patternType="solid"><fgColor rgb="FF0D47A1"/><bgColor indexed="64"/></patternFill></fill>'
            . '<fill><patternFill patternType="solid"><fgColor rgb="FFE6F4EA"/><bgColor indexed="64"/></patternFill></fill>'
            . '<fill><patternFill patternType="solid"><fgColor rgb="FFFDE7E5"/><bgColor indexed="64"/></patternFill></fill>'
            . '<fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>'
            . '</fills>'
            . '<borders count="2">'
            . '<border><left/><right/><top/><bottom/><diagonal/></border>'
            . '<border><left style="thin"><color rgb="FFD1D5DB"/></left><right style="thin"><color rgb="FFD1D5DB"/></right><top style="thin"><color rgb="FFD1D5DB"/></top><bottom style="thin"><color rgb="FFD1D5DB"/></bottom><diagonal/></border>'
            . '</borders>'
            . '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            . '<cellXfs count="8">'
            . '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
            . '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'
            . '<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
            . '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'
            . '<xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
            . '<xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
            . '<xf numFmtId="0" fontId="1" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
            . '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
            . '</cellXfs>'
            . '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
            . '<dxfs count="0"/>'
            . '<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>'
            . '</styleSheet>';
    }
}
