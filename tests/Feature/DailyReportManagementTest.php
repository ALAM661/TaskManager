<?php

namespace Tests\Feature;

use App\Models\DailyReport;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DailyReportManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_collaborators_can_upload_list_view_download_replace_and_delete_only_their_own_reports(): void
    {
        Storage::fake('local');
        $owner = User::factory()->create(['role' => 'collaborator']);
        $other = User::factory()->create(['role' => 'collaborator']);
        $admin = User::factory()->create(['role' => 'admin']);
        $today = now()->toDateString();
        $pdf = UploadedFile::fake()->create('rapport-initial.pdf', 120, 'application/pdf');

        $this->actingAs($owner)->post(route('reports.store'), [
            'title' => 'Rapport quotidien',
            'report_date' => $today,
            'file' => $pdf,
        ])->assertRedirect()->assertSessionHasNoErrors();

        $report = DailyReport::where('user_id', $owner->id)->firstOrFail();
        $this->assertSame('Rapport quotidien', $report->title);
        $this->assertSame($owner->name, $report->owner_name);
        $this->assertSame('rapport-initial.pdf', $report->original_name);
        Storage::disk('local')->assertExists($report->file_path);

        $this->actingAs($owner)->get(route('reports.index'))
            ->assertInertia(fn (Assert $page) => $page->component('Reports/Index')
                ->has('reports', 1)->where('reports.0.id', $report->id));
        $this->actingAs($owner)->get(route('reports.view', $report))->assertOk()->assertHeader('content-type', 'application/pdf');
        $this->actingAs($owner)->get(route('reports.download', $report))->assertDownload('rapport-initial.pdf');

        $this->actingAs($other)->get(route('reports.view', $report))->assertForbidden();
        $this->actingAs($other)->get(route('reports.download', $report))->assertForbidden();
        $this->actingAs($other)->patch(route('reports.update', $report), [
            'title' => 'Intrusion', 'report_date' => $today,
        ])->assertForbidden();
        $this->actingAs($other)->delete(route('reports.destroy', $report))->assertForbidden();

        $replacement = UploadedFile::fake()->create('rapport-remplace.pdf', 160, 'application/pdf');
        $this->actingAs($owner)->patch(route('reports.update', $report), [
            'title' => 'Rapport remplacé',
            'report_date' => $today,
            'file' => $replacement,
        ])->assertRedirect()->assertSessionHasNoErrors();

        $report->refresh();
        $this->assertSame('Rapport remplacé', $report->title);
        $this->assertSame('rapport-remplace.pdf', $report->original_name);
        Storage::disk('local')->assertExists($report->file_path);
        $this->assertDatabaseMissing('daily_reports', ['original_name' => 'rapport-initial.pdf']);

        $this->actingAs($admin)->get(route('reports.download', $report))->assertDownload('rapport-remplace.pdf');
        $this->actingAs($admin)->patch(route('reports.update', $report), [
            'title' => 'Admin ne modifie pas', 'report_date' => $today,
        ])->assertForbidden();

        $path = $report->file_path;
        $this->actingAs($owner)->delete(route('reports.destroy', $report))->assertRedirect();
        $this->assertDatabaseMissing('daily_reports', ['id' => $report->id]);
        Storage::disk('local')->assertMissing($path);
    }

    public function test_report_upload_rejects_non_pdf_and_files_larger_than_twenty_megabytes(): void
    {
        Storage::fake('local');
        $owner = User::factory()->create(['role' => 'collaborator']);
        $payload = ['title' => 'Rapport', 'report_date' => now()->toDateString()];

        $this->actingAs($owner)->post(route('reports.store'), [
            ...$payload,
            'file' => UploadedFile::fake()->create('notes.txt', 10, 'text/plain'),
        ])->assertSessionHasErrors('file');

        $this->actingAs($owner)->post(route('reports.store'), [
            ...$payload,
            'file' => UploadedFile::fake()->create('trop-grand.pdf', 20_481, 'application/pdf'),
        ])->assertSessionHasErrors('file');

        $this->assertDatabaseCount('daily_reports', 0);
    }

    public function test_admin_sees_the_real_daily_report_on_cards_and_can_filter_profile_reports_by_period(): void
    {
        Storage::fake('local');
        $admin = User::factory()->create(['role' => 'admin']);
        $collaborator = User::factory()->create(['role' => 'collaborator', 'name' => 'Nora Martin']);
        $today = now()->toDateString();
        $yesterday = now()->subDay()->toDateString();

        foreach ([['Rapport du jour', $today], ['Rapport précédent', $yesterday]] as [$title, $date]) {
            $file = UploadedFile::fake()->create(str_replace(' ', '-', strtolower($title)).'.pdf', 100, 'application/pdf');
            $path = $file->store('daily-reports/'.$collaborator->id, 'local');
            $collaborator->dailyReports()->create([
                'title' => $title,
                'report_date' => $date,
                'original_name' => $file->getClientOriginalName(),
                'file_path' => $path,
                'owner_name' => $collaborator->name,
            ]);
        }

        $this->actingAs($admin)->get(route('admin.collaborators.index'))
            ->assertInertia(fn (Assert $page) => $page->component('Admin/Collaborators/Index')
                ->where('collaborators.0.name', $collaborator->name)
                ->where('today', $today)
                ->has('collaborators.0.daily_reports', 2)
                ->where('collaborators.0.daily_reports.0.title', 'Rapport du jour')
                ->where('collaborators.0.daily_reports.1.title', 'Rapport précédent'));

        $this->actingAs($admin)->get(route('admin.collaborators.show', [
            'user' => $collaborator->id,
            'date_from' => $today,
            'date_to' => $today,
        ]))->assertInertia(fn (Assert $page) => $page->component('Admin/Collaborators/Show')
            ->has('reports', 1)->where('reports.0.title', 'Rapport du jour'));

        $report = $collaborator->dailyReports()->whereDate('report_date', $today)->firstOrFail();
        $this->actingAs($admin)->get(route('reports.view', $report))->assertOk();
        $this->actingAs($admin)->get(route('reports.download', $report))->assertDownload($report->original_name);
        $this->actingAs($collaborator)->get(route('admin.collaborators.show', $collaborator))->assertForbidden();
    }

    public function test_permanently_deleting_a_collaborator_keeps_their_report_and_private_file(): void
    {
        Storage::fake('local');
        $admin = User::factory()->create(['role' => 'admin']);
        $collaborator = User::factory()->create(['role' => 'collaborator']);
        $file = UploadedFile::fake()->create('archive.pdf', 100, 'application/pdf');
        $path = $file->store('daily-reports/'.$collaborator->id, 'local');
        $report = $collaborator->dailyReports()->create([
            'title' => 'Rapport archivé',
            'report_date' => now()->toDateString(),
            'original_name' => 'archive.pdf',
            'file_path' => $path,
            'owner_name' => $collaborator->name,
        ]);

        $this->actingAs($admin)->delete(route('admin.users.destroy', $collaborator))->assertRedirect();

        $this->assertDatabaseMissing('users', ['id' => $collaborator->id]);
        $this->assertDatabaseHas('daily_reports', [
            'id' => $report->id,
            'user_id' => null,
            'owner_name' => $collaborator->name,
        ]);
        Storage::disk('local')->assertExists($path);
        $this->actingAs($admin)->get(route('reports.download', $report))->assertDownload('archive.pdf');
    }
}
