<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\Exam;
use App\Models\ExamResult;
use App\Models\Option;
use App\Models\Question;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ExamController extends Controller
{
    /**
     * Daftar ujian (Tutor & Admin Bimbel).
     */
    public function index(Request $request)
    {
        $user = auth()->user();
        $query = Exam::with(['classroom:id,name', 'tutor:id,name'])
            ->withCount(['questions', 'attempts']);

        if ($user->role === 'tutor') {
            $query->where('tutor_id', $user->id);
        }

        if ($request->filled('classroom_id')) {
            $query->where('classroom_id', $request->classroom_id);
        }

        if ($request->has('is_published')) {
            $query->where('is_published', filter_var($request->is_published, FILTER_VALIDATE_BOOLEAN));
        }

        $exams = $query->orderBy('created_at', 'desc')->get();

        return response()->json([
            'success' => true,
            'data'    => $exams,
        ], 200);
    }

    /**
     * Buat paket ujian CBT baru.
     */
    public function store(Request $request)
    {
        $request->validate([
            'classroom_id'     => 'required|exists:classrooms,id',
            'title'            => 'required|string|max:200',
            'start_time'       => 'required|date',
            'end_time'         => 'required|date|after:start_time',
            'duration_minutes' => 'required|integer|min:1',
            'is_published'     => 'nullable|boolean',
            'tenant_id'        => 'nullable|exists:tenants,id',
        ]);

        $user = auth()->user();
        $classroom = Classroom::find($request->classroom_id);

        if ($classroom->tenant_id && $classroom->tenant_id !== $user->tenant_id && $user->role !== 'super_admin') {
            return response()->json([
                'success' => false,
                'message' => 'Kelas tidak valid untuk tenant Anda.',
            ], 422);
        }

        $examData = [
            'classroom_id'     => $request->classroom_id,
            'tutor_id'         => $user->role === 'tutor' ? $user->id : ($request->input('tutor_id', $user->id)),
            'title'            => $request->title,
            'start_time'       => $request->start_time,
            'end_time'         => $request->end_time,
            'duration_minutes' => $request->duration_minutes,
            'is_published'     => $request->boolean('is_published', false),
        ];

        if ($user->role === 'super_admin' && $request->filled('tenant_id')) {
            $examData['tenant_id'] = $request->tenant_id;
        }

        $exam = Exam::create($examData);

        // Catat Audit Trail (MR-7)
        \App\Models\ActivityLog::record('CREATE_EXAM', [
            'exam_id' => $exam->id,
            'title'   => $exam->title,
        ], $user);

        return response()->json([
            'success' => true,
            'message' => 'Paket ujian CBT berhasil dibuat.',
            'data'    => $exam->load(['classroom:id,name', 'tutor:id,name']),
        ], 201);
    }

    /**
     * Detail satu ujian.
     */
    public function show($id)
    {
        $exam = Exam::with(['classroom:id,name', 'tutor:id,name'])
            ->withCount(['questions', 'attempts'])
            ->find($id);

        if (!$exam) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data'    => $exam,
        ], 200);
    }

    /**
     * Update data ujian.
     */
    public function update(Request $request, $id)
    {
        $exam = Exam::find($id);

        if (!$exam) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian tidak ditemukan.',
            ], 404);
        }

        $request->validate([
            'classroom_id'     => 'sometimes|required|exists:classrooms,id',
            'title'            => 'sometimes|required|string|max:200',
            'start_time'       => 'sometimes|required|date',
            'end_time'         => 'sometimes|required|date',
            'duration_minutes' => 'sometimes|required|integer|min:1',
            'is_published'     => 'nullable|boolean',
        ]);

        $exam->update($request->only([
            'classroom_id',
            'title',
            'start_time',
            'end_time',
            'duration_minutes',
            'is_published',
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Ujian berhasil diperbarui.',
            'data'    => $exam->load(['classroom:id,name', 'tutor:id,name']),
        ], 200);
    }

    /**
     * Hapus ujian.
     */
    public function destroy($id)
    {
        $exam = Exam::find($id);

        if (!$exam) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian tidak ditemukan.',
            ], 404);
        }

        $exam->delete();

        return response()->json([
            'success' => true,
            'message' => 'Ujian berhasil dihapus.',
        ], 200);
    }

    /**
     * Toggle status publikasi ujian (ER-5.1).
     */
    public function togglePublish($id)
    {
        $exam = Exam::find($id);

        if (!$exam) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian tidak ditemukan.',
            ], 404);
        }

        $exam->is_published = !$exam->is_published;
        $exam->save();

        // Catat Audit Trail (MR-7)
        \App\Models\ActivityLog::record($exam->is_published ? 'PUBLISH_EXAM' : 'UNPUBLISH_EXAM', [
            'exam_id' => $exam->id,
            'title'   => $exam->title,
        ]);

        return response()->json([
            'success' => true,
            'message' => $exam->is_published ? 'Ujian berhasil dipublikasikan ke siswa.' : 'Ujian ditarik dari publikasi.',
            'data'    => [
                'id'           => $exam->id,
                'is_published' => $exam->is_published,
            ],
        ], 200);
    }

    /**
     * Ambil soal ujian lengkap dengan kunci jawaban (Khusus Tutor/Admin).
     */
    public function getQuestions($id)
    {
        $exam = Exam::find($id);

        if (!$exam) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian tidak ditemukan.',
            ], 404);
        }

        $questions = Question::with('options')
            ->where('exam_id', $exam->id)
            ->get();

        return response()->json([
            'success' => true,
            'data'    => [
                'exam_id'         => $exam->id,
                'exam_title'      => $exam->title,
                'total_questions' => $questions->count(),
                'questions'       => $questions,
            ],
        ], 200);
    }

    /**
     * Tambah butir soal ke ujian beserta 4 opsi pilihan ganda dan kunci jawaban.
     */
    public function addQuestion(Request $request, $id)
    {
        $exam = Exam::find($id);

        if (!$exam) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian tidak ditemukan.',
            ], 404);
        }

        $request->validate([
            'text'              => 'required|string',
            'question_type'     => 'nullable|in:multiple_choice,multiple_select,essay',
            'essay_answer_key'  => 'nullable|string',
            'options'           => 'required_unless:question_type,essay|array|min:2|max:8',
            'options.*.letter'  => 'required_unless:question_type,essay|string|in:A,B,C,D,E,F,G,H',
            'options.*.text'    => 'required_unless:question_type,essay|string',
            'correct_letter'    => 'nullable|string|in:A,B,C,D,E,F,G,H',
            'correct_letters'   => 'nullable|array|min:1',
            'correct_letters.*' => 'string|in:A,B,C,D,E,F,G,H',
        ]);

        $qType = $request->input('question_type', 'multiple_choice');
        $correctLetters = [];
        if ($qType !== 'essay') {
            if (is_array($request->correct_letters) && count($request->correct_letters) > 0) {
                $correctLetters = array_values(array_unique(array_map('strtoupper', $request->correct_letters)));
            } elseif ($request->filled('correct_letter')) {
                $correctLetters = [strtoupper($request->correct_letter)];
            }
            if (empty($correctLetters)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Pilih minimal 1 kunci jawaban yang benar.',
                ], 422);
            }
            if ($qType === 'multiple_choice' && count($correctLetters) > 1) {
                $qType = 'multiple_select';
            }
        }

        return DB::transaction(function () use ($exam, $request, $qType, $correctLetters) {
            $question = Question::create([
                'exam_id'          => $exam->id,
                'text'             => $request->text,
                'question_type'    => $qType,
                'essay_answer_key' => $qType === 'essay' ? $request->input('essay_answer_key') : null,
            ]);

            if ($qType !== 'essay' && is_array($request->options)) {
                foreach ($request->options as $opt) {
                    $letter = strtoupper($opt['letter']);
                    Option::create([
                        'question_id' => $question->id,
                        'letter'      => $letter,
                        'text'        => $opt['text'],
                        'is_correct'  => in_array($letter, $correctLetters, true),
                    ]);
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Soal dan pilihan jawaban berhasil ditambahkan.',
                'data'    => $question->load('options'),
            ], 201);
        });
    }

    /**
     * Unduh template Word (.docx) siap isi untuk import soal massal.
     * GET /api/exams/template/word
     */
    public function downloadWordTemplate()
    {
        $lines = [
            'TEMPLATE SOAL BIMS (WORD .DOCX)',
            'Petunjuk: Tulis soal bernomor (1., 2., ...), opsi A-D (atau E), lalu baris "Jawaban: <Huruf>" di bawah setiap soal.',
            '',
            '1. Berapa hasil dari 2 + 3?',
            'A. 4',
            'B. 5',
            'C. 6',
            'D. 7',
            'Jawaban: B',
            '',
            '2. Ibu kota negara Indonesia adalah?',
            'A. Bandung',
            'B. Jakarta',
            'C. Surabaya',
            'D. Medan',
            'Jawaban: B',
            '',
            '3. Planet terdekat dengan Matahari adalah?',
            'A. Merkurius',
            'B. Venus',
            'C. Bumi',
            'D. Mars',
            'Jawaban: A',
        ];

        $paragraphsXml = '';
        foreach ($lines as $idx => $text) {
            if ($text === '') {
                $paragraphsXml .= '<w:p/>';
                continue;
            }
            $escaped = htmlspecialchars($text, ENT_XML1 | ENT_QUOTES, 'UTF-8');
            if ($idx === 0) {
                $paragraphsXml .= "<w:p><w:r><w:rPr><w:b/><w:sz w:val=\"28\"/></w:rPr><w:t>{$escaped}</w:t></w:r></w:p>";
            } elseif ($idx === 1) {
                $paragraphsXml .= "<w:p><w:r><w:rPr><w:i/><w:color w:val=\"555555\"/></w:rPr><w:t>{$escaped}</w:t></w:r></w:p>";
            } else {
                $paragraphsXml .= "<w:p><w:r><w:t xml:space=\"preserve\">{$escaped}</w:t></w:r></w:p>";
            }
        }

        $contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            . '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            . '<Default Extension="xml" ContentType="application/xml"/>'
            . '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
            . '</Types>';

        $rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
            . '</Relationships>';

        $documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            . '<w:body>' . $paragraphsXml . '<w:sectPr/></w:body>'
            . '</w:document>';

        $tmpPath = tempnam(sys_get_temp_dir(), 'bims_tpl_') . '.docx';
        $zip = new \ZipArchive();
        $zip->open($tmpPath, \ZipArchive::CREATE | \ZipArchive::OVERWRITE);
        $zip->addFromString('[Content_Types].xml', $contentTypes);
        $zip->addFromString('_rels/.rels', $rels);
        $zip->addFromString('word/document.xml', $documentXml);
        $zip->close();

        return response()->download(
            $tmpPath,
            'template-soal-bims.docx',
            ['Content-Type' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
        )->deleteFileAfterSend(true);
    }

    /**
     * Import soal secara massal dari file Word (.docx), Excel (.xlsx), CSV (.csv), atau TXT (.txt).
     * POST /api/exams/{id}/questions/import
     */
    public function importQuestions(Request $request, $id)
    {
        $exam = Exam::find($id);
        if (!$exam) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian tidak ditemukan.',
            ], 404);
        }

        $request->validate([
            'file' => 'required|file|mimes:docx,xlsx,csv,txt|max:10240',
        ], [
            'file.required' => 'Silakan pilih file Word (.docx) atau Excel/CSV (.xlsx, .csv).',
            'file.mimes'    => 'Format file harus berupa .docx, .xlsx, .csv, atau .txt.',
            'file.max'      => 'Ukuran file maksimal 10 MB.',
        ]);

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());
        $path = $file->getRealPath();

        try {
            if ($ext === 'xlsx') {
                $rows = $this->readXlsxRows($path);
                $parsed = $this->parseSpreadsheetQuestions($rows);
            } elseif ($ext === 'csv') {
                $rows = $this->readCsvRows($path);
                $parsed = $this->parseSpreadsheetQuestions($rows);
            } elseif ($ext === 'docx') {
                $lines = $this->readDocxLines($path);
                $parsed = $this->parseTextQuestions($lines);
            } else {
                $content = file_get_contents($path) ?: '';
                $lines = preg_split('/\r\n|\r|\n/', $content);
                $parsed = $this->parseTextQuestions($lines);
            }
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal membaca file: ' . $e->getMessage(),
            ], 422);
        }

        if (empty($parsed)) {
            return response()->json([
                'success' => false,
                'message' => 'Tidak ada soal valid yang ditemukan di dalam file. Pastikan format sesuai panduan.',
            ], 422);
        }

        $created = DB::transaction(function () use ($exam, $parsed) {
            $items = [];
            foreach ($parsed as $qData) {
                $correctList = $qData['correct_letters'] ?? [$qData['correct_letter'] ?? 'A'];
                $qType = count($correctList) > 1 ? 'multiple_select' : 'multiple_choice';
                $question = Question::create([
                    'exam_id'       => $exam->id,
                    'text'          => $qData['text'],
                    'question_type' => $qType,
                ]);

                foreach ($qData['options'] as $opt) {
                    Option::create([
                        'question_id' => $question->id,
                        'letter'      => $opt['letter'],
                        'text'        => $opt['text'],
                        'is_correct'  => in_array($opt['letter'], $correctList, true),
                    ]);
                }
                $items[] = $question->load('options');
            }
            return $items;
        });

        return response()->json([
            'success' => true,
            'message' => 'Berhasil mengimpor ' . count($created) . ' soal.',
            'data'    => [
                'imported_count'  => count($created),
                'total_questions' => Question::where('exam_id', $exam->id)->count(),
                'questions'       => $created,
            ],
        ], 201);
    }

    private function readCsvRows(string $path): array
    {
        $raw = file_get_contents($path) ?: '';
        $raw = preg_replace('/^\xEF\xBB\xBF/', '', $raw); // strip UTF-8 BOM
        $firstLine = strtok($raw, "\r\n") ?: '';
        $delimiter = substr_count($firstLine, ';') > substr_count($firstLine, ',') ? ';' : ',';

        $rows = [];
        if (($handle = fopen($path, 'r')) !== false) {
            while (($data = fgetcsv($handle, 0, $delimiter)) !== false) {
                if (count($data) === 1 && trim((string) $data[0]) === '') {
                    continue;
                }
                $rows[] = array_map(fn ($v) => trim((string) preg_replace('/^\xEF\xBB\xBF/', '', (string) $v)), $data);
            }
            fclose($handle);
        }
        return $rows;
    }

    private function readXlsxRows(string $path): array
    {
        $zip = new \ZipArchive();
        if ($zip->open($path) !== true) {
            throw new \RuntimeException('File .xlsx tidak valid.');
        }

        $sharedStrings = [];
        $ssXml = $zip->getFromName('xl/sharedStrings.xml');
        if ($ssXml !== false) {
            $ss = @simplexml_load_string($ssXml);
            if ($ss && isset($ss->si)) {
                foreach ($ss->si as $si) {
                    if (isset($si->t)) {
                        $sharedStrings[] = (string) $si->t;
                    } else {
                        $txt = '';
                        foreach ($si->r as $r) {
                            $txt .= (string) ($r->t ?? '');
                        }
                        $sharedStrings[] = $txt;
                    }
                }
            }
        }

        $sheetXml = $zip->getFromName('xl/worksheets/sheet1.xml');
        $zip->close();
        if ($sheetXml === false) {
            throw new \RuntimeException('Sheet1 tidak ditemukan pada file .xlsx.');
        }

        $sheet = @simplexml_load_string($sheetXml);
        if ($sheet === false || !isset($sheet->sheetData->row)) {
            return [];
        }

        $rows = [];
        foreach ($sheet->sheetData->row as $row) {
            $rowVals = [];
            foreach ($row->c as $c) {
                $ref = (string) ($c['r'] ?? '');
                preg_match('/^([A-Z]+)/', $ref, $m);
                $colIdx = isset($m[1]) ? $this->colLettersToIndex($m[1]) : count($rowVals);
                $type = (string) ($c['t'] ?? '');
                $val = '';
                if ($type === 's') {
                    $idx = (int) ($c->v ?? 0);
                    $val = $sharedStrings[$idx] ?? '';
                } elseif ($type === 'inlineStr') {
                    $val = (string) ($c->is->t ?? '');
                } else {
                    $val = (string) ($c->v ?? '');
                }
                while (count($rowVals) < $colIdx) {
                    $rowVals[] = '';
                }
                $rowVals[$colIdx] = trim($val);
            }
            if (array_filter($rowVals, fn ($v) => $v !== '')) {
                $rows[] = $rowVals;
            }
        }
        return $rows;
    }

    private function colLettersToIndex(string $letters): int
    {
        $idx = 0;
        $len = strlen($letters);
        for ($i = 0; $i < $len; $i++) {
            $idx = $idx * 26 + (ord($letters[$i]) - ord('A') + 1);
        }
        return $idx - 1;
    }

    private function readDocxLines(string $path): array
    {
        $zip = new \ZipArchive();
        if ($zip->open($path) !== true) {
            throw new \RuntimeException('File .docx tidak valid.');
        }
        $docXml = $zip->getFromName('word/document.xml');
        $zip->close();
        if ($docXml === false) {
            throw new \RuntimeException('Isi dokumen Word tidak ditemukan.');
        }

        $xml = @simplexml_load_string($docXml);
        if ($xml === false) {
            throw new \RuntimeException('XML dokumen Word tidak dapat dibaca.');
        }
        $xml->registerXPathNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main');
        $paragraphs = $xml->xpath('//w:body/w:p') ?: $xml->xpath('//w:p') ?: [];

        $lines = [];
        foreach ($paragraphs as $p) {
            $p->registerXPathNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main');
            $texts = $p->xpath('.//w:t') ?: [];
            $line = '';
            foreach ($texts as $t) {
                $line .= (string) $t;
            }
            $line = trim($line);
            if ($line !== '') {
                $lines[] = $line;
            }
        }
        return $lines;
    }

    private function parseSpreadsheetQuestions(array $rows): array
    {
        $questions = [];
        $letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

        foreach ($rows as $rowIdx => $row) {
            $row = array_values($row);
            if (count($row) < 3) {
                continue;
            }

            // Lewati baris header
            $firstLower = strtolower($row[0] ?? '');
            if ($rowIdx === 0 && (
                str_contains($firstLower, 'pertanyaan') ||
                str_contains($firstLower, 'question') ||
                str_contains($firstLower, 'soal') ||
                $firstLower === 'no'
            )) {
                continue;
            }

            // Jika kolom 0 adalah nomor urut ("1", "2", ...), geser 1 kolom
            $offset = (is_numeric($row[0]) && count($row) >= 5 && !is_numeric($row[1] ?? '')) ? 1 : 0;
            $qText = trim((string) ($row[$offset] ?? ''));
            if ($qText === '') {
                continue;
            }

            // Cek kolom jawaban di akhir baris (huruf A-H tunggal atau dipisah koma, mis. "A, C")
            $lastIdx = count($row) - 1;
            while ($lastIdx > $offset && trim((string) $row[$lastIdx]) === '') {
                $lastIdx--;
            }

            $correctLetters = ['A'];
            $optEndIdx = $lastIdx;
            $lastVal = strtoupper(trim((string) ($row[$lastIdx] ?? '')));
            if ($lastVal !== '' && preg_match('/^[A-H](?:\s*,\s*[A-H])*$/', $lastVal) && ($lastIdx - $offset) >= 3) {
                $correctLetters = array_values(array_unique(array_map('trim', explode(',', $lastVal))));
                $optEndIdx = $lastIdx - 1;
            }

            $options = [];
            for ($i = $offset + 1, $lIdx = 0; $i <= $optEndIdx && $lIdx < 8; $i++, $lIdx++) {
                $optText = trim((string) ($row[$i] ?? ''));
                if ($optText !== '') {
                    $options[] = [
                        'letter' => $letters[$lIdx],
                        'text'   => $optText,
                    ];
                }
            }

            if (count($options) < 2) {
                continue;
            }
            $validLetters = collect($options)->pluck('letter')->all();
            $correctLetters = array_values(array_intersect($correctLetters, $validLetters));
            if (empty($correctLetters)) {
                $correctLetters = [$options[0]['letter']];
            }

            $questions[] = [
                'text'            => $qText,
                'options'         => $options,
                'correct_letter'  => $correctLetters[0],
                'correct_letters' => $correctLetters,
            ];
        }

        return $questions;
    }

    private function parseTextQuestions(array $lines): array
    {
        $questions = [];
        $current = null;

        $flush = function () use (&$current, &$questions) {
            if ($current && $current['text'] !== '' && count($current['options']) >= 2) {
                $validLetters = collect($current['options'])->pluck('letter')->all();
                $cl = array_values(array_unique(array_intersect($current['correct_letters'] ?? [], $validLetters)));
                if (empty($cl)) {
                    $cl = [$current['options'][0]['letter']];
                }
                $current['correct_letters'] = $cl;
                $current['correct_letter'] = $cl[0];
                $questions[] = $current;
            }
            $current = null;
        };

        foreach ($lines as $rawLine) {
            $line = trim((string) $rawLine);
            if ($line === '') {
                continue;
            }

            // Cek baris kunci jawaban: "Jawaban: B" atau "Jawaban: A, C"
            if (preg_match('/^(?:jawaban|kunci(?:\s+jawaban)?|answer)\s*[:=]\s*([A-Ha-h](?:\s*,\s*[A-Ha-h])*)\b/i', $line, $m)) {
                if ($current) {
                    $parsedLetters = array_values(array_unique(array_map(
                        fn ($x) => strtoupper(trim($x)),
                        explode(',', $m[1])
                    )));
                    $current['correct_letters'] = $parsedLetters;
                    $current['correct_letter'] = $parsedLetters[0];
                }
                continue;
            }

            // Cek baris opsi A-H: "A. teks", "A) teks", "*A. teks", "A. teks *"
            if (preg_match('/^(\*)?\s*([A-Ha-h])\s*[\.\)]\s*(.+)$/', $line, $m)) {
                if (!$current) {
                    continue;
                }
                $isStarred = !empty($m[1]);
                $letter = strtoupper($m[2]);
                $optText = trim($m[3]);
                if (str_ends_with($optText, '*')) {
                    $isStarred = true;
                    $optText = trim(substr($optText, 0, -1));
                }
                $current['options'][] = [
                    'letter' => $letter,
                    'text'   => $optText,
                ];
                if ($isStarred) {
                    $current['correct_letters'][] = $letter;
                    $current['correct_letter'] = $current['correct_letters'][0];
                }
                continue;
            }

            // Jika sudah ada opsi sebelumnya, atau baris baru dimulai dengan nomor soal ("1. ..."), mulai soal baru
            $isNumbered = preg_match('/^\d+\s*[\.\)]\s*(.+)$/', $line, $nm) === 1;
            if ($current && (count($current['options']) > 0 || $isNumbered)) {
                $flush();
            }

            $qText = $isNumbered ? $nm[1] : $line;
            if (!$current) {
                $current = [
                    'text'            => trim((string) $qText),
                    'options'         => [],
                    'correct_letter'  => null,
                    'correct_letters' => [],
                ];
            } else {
                $current['text'] .= ' ' . trim((string) $qText);
            }
        }

        $flush();
        return $questions;
    }

    /**
     * Hapus satu butir soal.
     */
    public function deleteQuestion($id, $questionId)
    {
        $question = Question::where('exam_id', $id)->where('id', $questionId)->first();

        if (!$question) {
            return response()->json([
                'success' => false,
                'message' => 'Soal tidak ditemukan.',
            ], 404);
        }

        $question->delete();

        return response()->json([
            'success' => true,
            'message' => 'Soal berhasil dihapus.',
        ], 200);
    }

    /**
     * Rekap seluruh nilai siswa di ujian ini (MR-6).
     */
    public function getResults($id)
    {
        $exam = Exam::find($id);

        if (!$exam) {
            return response()->json([
                'success' => false,
                'message' => 'Ujian tidak ditemukan.',
            ], 404);
        }

        $results = ExamResult::with('user:id,name,email,phone')
            ->where('exam_id', $exam->id)
            ->orderBy('score', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'data'    => [
                'exam_id'       => $exam->id,
                'exam_title'    => $exam->title,
                'total_results' => $results->count(),
                'results'       => $results,
            ],
        ], 200);
    }
}
