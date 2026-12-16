<?php

namespace App\Http\Controllers;

use App\Models\DailyReport;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class DailyReportController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()->role === 'collaborator', 403);
        $reports = DailyReport::query()->where('user_id', $request->user()->id)
            ->orderByDesc('report_date')->orderByDesc('created_at')->get();

        return Inertia::render('Reports/Index', [
            'reports' => $reports,
            'today' => now()->toDateString(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless($request->user()->role === 'collaborator', 403);
        $data = $this->validatedData($request, true);
        $file = $data['file'];
        unset($data['file']);

        $path = $file->store('daily-reports/'.$request->user()->id, 'local');

        $request->user()->dailyReports()->create([
            ...$data,
            'original_name' => $this->originalName($file->getClientOriginalName()),
            'file_path' => $path,
            'owner_name' => $request->user()->name,
        ]);

        return back()->with('success', 'Rapport déposé avec succès.');
    }

    public function update(Request $request, DailyReport $dailyReport): RedirectResponse
    {
        abort_unless($request->user()->role === 'collaborator' && $dailyReport->user_id === $request->user()->id, 403);

        $data = $this->validatedData($request, false);
        $oldPath = $dailyReport->file_path;
        $file = $data['file'] ?? null;
        unset($data['file']);

        if ($file) {
            $data['file_path'] = $file->store('daily-reports/'.$request->user()->id, 'local');
            $data['original_name'] = $this->originalName($file->getClientOriginalName());
        }
        $data['owner_name'] = $request->user()->name;

        $dailyReport->update($data);

        if ($file && $oldPath !== $dailyReport->file_path) {
            Storage::disk('local')->delete($oldPath);
        }

        return back()->with('success', $file ? 'Rapport remplacé avec succès.' : 'Rapport mis à jour.');
    }

    public function destroy(Request $request, DailyReport $dailyReport): RedirectResponse
    {
        abort_unless($request->user()->role === 'collaborator' && $dailyReport->user_id === $request->user()->id, 403);

        Storage::disk('local')->delete($dailyReport->file_path);
        $dailyReport->delete();

        return back()->with('success', 'Rapport supprimé.');
    }

    public function view(Request $request, DailyReport $dailyReport)
    {
        $this->authorizeRead($request, $dailyReport);

        abort_unless(Storage::disk('local')->exists($dailyReport->file_path), 404);

        return Storage::disk('local')->response($dailyReport->file_path, $this->downloadName($dailyReport), [
            'Content-Type' => 'application/pdf',
            'X-Content-Type-Options' => 'nosniff',
        ], 'inline');
    }

    public function download(Request $request, DailyReport $dailyReport)
    {
        $this->authorizeRead($request, $dailyReport);

        abort_unless(Storage::disk('local')->exists($dailyReport->file_path), 404);

        return Storage::disk('local')->download($dailyReport->file_path, $this->downloadName($dailyReport), [
            'Content-Type' => 'application/pdf',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function authorizeRead(Request $request, DailyReport $dailyReport): void
    {
        abort_unless($request->user()->isAdmin() || $dailyReport->user_id === $request->user()->id, 403);
    }

    private function downloadName(DailyReport $dailyReport): string
    {
        $name = basename(str_replace('\\', '/', $dailyReport->original_name));

        $name = Str::of($name)->replaceMatches('/[^\pL\pN._-]+/u', '_')->toString();

        return str_ends_with(strtolower($name), '.pdf') ? $name : $name.'.pdf';
    }

    private function originalName(string $name): string
    {
        return basename(str_replace('\\', '/', $name));
    }

    /** @return array<string, mixed> */
    private function validatedData(Request $request, bool $fileRequired): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'report_date' => ['required', 'date_format:Y-m-d'],
            'file' => [$fileRequired ? 'required' : 'nullable', 'file', 'mimes:pdf', 'mimetypes:application/pdf', 'max:20480'],
        ], [
            'file.required' => 'Veuillez sélectionner un rapport PDF.',
            'file.mimes' => 'Le rapport doit être au format PDF.',
            'file.mimetypes' => 'Le rapport doit être un fichier PDF valide.',
            'file.max' => 'Le rapport PDF ne peut pas dépasser 20 Mo.',
        ]);
    }
}
