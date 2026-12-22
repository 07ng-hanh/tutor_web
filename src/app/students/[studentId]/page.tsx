import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CheckSquare,
  ClipboardCheck,
  FileText,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ErrorBankPanel } from "@/components/errors/error-bank-panel";
import { DataExportCard } from "@/components/export/data-export-card";
import { AssignmentsPanel } from "@/components/homework/assignments-panel";
import { AdjustmentSuggestionsCard } from "@/components/intake/adjustment-suggestions-card";
import { PhaseStudyPacksPanel } from "@/components/plan/phase-study-packs-panel";
import { PlanPhaseTable } from "@/components/plan/plan-phase-table";
import { ReportsTabPanel } from "@/components/reports/reports-tab-panel";
import { CreateSessionButton } from "@/components/students/create-session-button";
import { DeleteStudentDialog } from "@/components/students/delete-student-dialog";
import { FourSkillsFocusPanel } from "@/components/students/four-skills-focus-panel";
import { StudentSessionsTable } from "@/components/students/student-sessions-table";
import { TuitionPanel } from "@/components/tuition/tuition-panel";
import { TextbookExtractPanel } from "@/components/vocab/textbook-extract-panel";
import { VocabFsrsPanel } from "@/components/vocab/vocab-fsrs-panel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatIsoDateVN } from "@/lib/date-utils";
import { isGeminiConfigured } from "@/lib/env";
import { buildFourSkillsSummary } from "@/lib/four-skills-summary";
import { buildIntakeSuggestions } from "@/lib/intake-suggestions";
import { buildPhaseStudyPacks } from "@/lib/phase-study-pack";
import { fetchStudentDetailData } from "@/lib/queries/tutor-data";
import { isB1PrelimSubjectCode } from "@/lib/ai/generate-feedback";
import {
  b1PrelimMetricsSchema,
  eslMetricsSchema,
  type B1PrelimMetrics,
  type EslMetrics,
} from "@/lib/schemas/assessment";
import { requireOwner } from "@/lib/supabase/auth";

const ALLOWED_STUDENT_TABS = new Set([
  "overview",
  "sessions",
  "phase-packs",
  "reports",
  "plan",
  "vocab",
  "errors",
  "homework",
  "tuition",
  "intake",
]);

async function StudentDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ tab?: string; phase?: string }>;
}) {
  const [{ studentId }, query] = await Promise.all([params, searchParams]);
  const initialTab =
    query.tab && ALLOWED_STUDENT_TABS.has(query.tab) ? query.tab : "overview";
  const parsedInitialPhase = query.phase
    ? Number.parseInt(query.phase, 10)
    : Number.NaN;
  const initialPhaseNumber =
    Number.isInteger(parsedInitialPhase) && parsedInitialPhase >= 1
      ? parsedInitialPhase
      : null;
  const { supabase, userId, email } = await requireOwner();
  const detail = await fetchStudentDetailData(supabase, userId, studentId);

  if (!detail) {
    notFound();
  }

  const {
    student,
    subjects,
    plans,
    phases,
    sessions,
    assessments,
    notes,
    submissionCountsBySession,
    submissions,
    reports,
    assignments,
    vocabCards,
    errorItems,
    textbookBatches,
    tuitionPayments,
  } = detail;

  const geminiConfigured = isGeminiConfigured();

  const planMap = new Map(plans.map((p) => [p.subject_id, p]));
  const phaseStudyPacks = buildPhaseStudyPacks({
    studentStartDate: student.start_date,
    currentPhaseNumber: subjects[0]?.current_phase_index ?? null,
    phases,
    sessions,
    submissions,
  });

  const approvedAssessments = assessments.filter((a) => a.status === "approved");
  const fourSkillsSummary = buildFourSkillsSummary({
    student,
    phases,
    approvedAssessments,
    submissions,
  });

  const primarySubject =
    subjects.find((s) => {
      const plan = planMap.get(s.id);
      return plan && phases.some((p) => p.plan_id === plan.id);
    }) ?? subjects[0];
  const primaryPlan = primarySubject
    ? planMap.get(primarySubject.id)
    : undefined;
  const primaryPhases = primaryPlan
    ? phases.filter((p) => p.plan_id === primaryPlan.id)
    : [];

  const pendingDrafts = assessments.filter((a) => a.status === "draft");
  const latestDraftSessionId = pendingDrafts[0]?.session_id ?? null;
  const draftReports = reports.filter((r) => r.status === "draft");

  const eslSubject = subjects.find((s) => s.code.toUpperCase() === "ESL");
  const b1Subject = subjects.find((s) => isB1PrelimSubjectCode(s.code));

  const eslIntake = eslSubject
    ? assessments.find(
        (a) =>
          a.subject_id === eslSubject.id &&
          a.is_intake &&
          a.status === "approved"
      )
    : undefined;
  const b1Intake = b1Subject
    ? assessments.find(
        (a) =>
          a.subject_id === b1Subject.id &&
          a.is_intake &&
          a.status === "approved"
      )
    : undefined;

  const parsedEslIntake = eslIntake
    ? eslMetricsSchema.safeParse(eslIntake.metrics)
    : null;
  const parsedB1Intake = b1Intake
    ? b1PrelimMetricsSchema.safeParse(b1Intake.metrics)
    : null;
  const eslMetrics: EslMetrics | null =
    parsedEslIntake && parsedEslIntake.success ? parsedEslIntake.data : null;
  const b1Metrics: B1PrelimMetrics | null =
    parsedB1Intake && parsedB1Intake.success ? parsedB1Intake.data : null;
  const suggestions =
    eslMetrics || b1Metrics ? buildIntakeSuggestions(eslMetrics, b1Metrics) : [];

  return (
    <AppShell
      ownerEmail={email}
      activeNav={
        initialTab === "vocab"
          ? "vocab"
          : initialTab === "errors"
            ? "errors"
            : "students"
      }
      primaryStudentId={student.id}
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <Link
              href="/"
              className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Về Dashboard
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {student.full_name}
              </h1>
              <Badge variant="outline" translate="no">
                {student.student_code}
              </Badge>
              {student.target_level ? (
                <Badge variant="secondary">Mục tiêu {student.target_level}</Badge>
              ) : null}
            </div>
            <p className="text-sm tabular-nums text-muted-foreground">
              Lộ trình: {formatIsoDateVN(student.start_date)} –{" "}
              {formatIsoDateVN(student.end_date)} · 4 kỹ năng (Nghe · Nói · Đọc
              · Viết) · Bài tập B1 Preliminary
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/students/${student.id}/intake`}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <ClipboardCheck className="size-4 text-primary" aria-hidden="true" />
              Đánh giá đầu vào
            </Link>
            <CreateSessionButton
              studentId={student.id}
              subjectIds={subjects.map((s) => s.id)}
            />
          </div>
        </div>

        {pendingDrafts.length > 0 && latestDraftSessionId ? (
          <Alert className="border-primary/40 bg-accent/50">
            <CheckSquare aria-hidden="true" />
            <AlertTitle>
              Có {pendingDrafts.length} bản nháp AI đang chờ duyệt
            </AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Dữ liệu nháp chưa được đưa vào tổng hợp Điểm làm tốt / Cần cải
                thiện và báo cáo cho tới khi bạn bấm &ldquo;Duyệt&rdquo;.
              </span>
              <Link
                href={`/students/${student.id}/sessions/${latestDraftSessionId}/review`}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                Mở màn hình duyệt
              </Link>
            </AlertDescription>
          </Alert>
        ) : null}

        {draftReports.length > 0 && draftReports[0] ? (
          <Alert className="border-primary/40 bg-accent/50">
            <FileText aria-hidden="true" />
            <AlertTitle>
              Có {draftReports.length} báo cáo 2 tuần (bản nháp) chờ hoàn tất
            </AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Giai đoạn {draftReports[0].period_label} đã kết thúc. Mở trình
                soạn A4 để rà soát và xuất PNG/PDF gửi phụ huynh.
              </span>
              <Link
                href={`/students/${student.id}/reports/${draftReports[0].id}`}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                Mở báo cáo A4
              </Link>
            </AlertDescription>
          </Alert>
        ) : null}

        <Tabs key={initialTab} defaultValue={initialTab}>
          <TabsList className="grid h-auto! w-full grid-cols-2 gap-1.5 rounded-xl border bg-muted/60 p-1.5 sm:flex sm:flex-wrap sm:items-center sm:justify-start">
            <TabsTrigger
              value="overview"
              className="min-h-10 flex-none cursor-pointer justify-center px-3 py-2 text-xs font-medium sm:text-sm"
            >
              Điểm mạnh &amp; Cải thiện
            </TabsTrigger>
            <TabsTrigger
              value="sessions"
              className="min-h-10 flex-none cursor-pointer justify-center px-3 py-2 text-xs font-medium sm:text-sm"
            >
              Buổi học ({sessions.length})
            </TabsTrigger>
            <TabsTrigger
              value="phase-packs"
              className="min-h-10 flex-none cursor-pointer justify-center px-3 py-2 text-xs font-medium sm:text-sm"
            >
              Tổng hợp Phase
            </TabsTrigger>
            <TabsTrigger
              value="reports"
              className="min-h-10 flex-none cursor-pointer justify-center px-3 py-2 text-xs font-medium sm:text-sm"
            >
              Báo cáo A4 ({reports.length})
            </TabsTrigger>
            <TabsTrigger
              value="plan"
              className="min-h-10 flex-none cursor-pointer justify-center px-3 py-2 text-xs font-medium sm:text-sm"
            >
              Lộ trình
            </TabsTrigger>
            <TabsTrigger
              value="vocab"
              className="min-h-10 flex-none cursor-pointer justify-center px-3 py-2 text-xs font-medium sm:text-sm"
            >
              Từ vựng ({vocabCards.length})
            </TabsTrigger>
            <TabsTrigger
              value="errors"
              className="min-h-10 flex-none cursor-pointer justify-center px-3 py-2 text-xs font-medium sm:text-sm"
            >
              Ngân hàng lỗi ({errorItems.length})
            </TabsTrigger>
            <TabsTrigger
              value="homework"
              className="min-h-10 flex-none cursor-pointer justify-center px-3 py-2 text-xs font-medium sm:text-sm"
            >
              Bài về nhà ({assignments.length})
            </TabsTrigger>
            <TabsTrigger
              value="tuition"
              className="min-h-10 flex-none cursor-pointer justify-center px-3 py-2 text-xs font-medium sm:text-sm"
            >
              Học phí ({tuitionPayments.length})
            </TabsTrigger>
            <TabsTrigger
              value="intake"
              className="min-h-10 flex-none cursor-pointer justify-center px-3 py-2 text-xs font-medium sm:text-sm"
            >
              Đầu vào
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Trọng tâm 4 kỹ năng — Điểm làm tốt & Cần cải thiện */}
          <TabsContent value="overview" className="mt-4">
            <FourSkillsFocusPanel
              summary={fourSkillsSummary}
              studentId={student.id}
              latestSessionId={sessions[0]?.id ?? null}
            />
          </TabsContent>

          {/* Tab 2: Lộ trình gộp duy nhất */}
          <TabsContent value="plan" className="mt-4 flex flex-col gap-5">
            {primarySubject ? (
              <PlanPhaseTable
                studentId={student.id}
                subject={primarySubject}
                phases={primaryPhases}
              />
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Chưa có lộ trình</CardTitle>
                </CardHeader>
              </Card>
            )}
          </TabsContent>

          {/* Tab 3: Tổng hợp Từ vựng & Ngữ pháp theo Phase */}
          <TabsContent value="phase-packs" className="mt-4">
            <PhaseStudyPacksPanel
              key={initialPhaseNumber ?? "default"}
              studentId={student.id}
              packs={phaseStudyPacks}
              initialPhaseNumber={initialPhaseNumber}
            />
          </TabsContent>

          {/* Tab 4: Danh sách buổi học & ghi chú/bài làm */}
          <TabsContent value="sessions" className="mt-4">
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base">
                    Lịch sử buổi học, ghi chú &amp; duyệt feedback
                  </CardTitle>
                  <CardDescription>
                    Mỗi buổi có 1 ghi chú chung (Ôn từ vựng · B1
                    Reading/Listening/Speaking · Writing về nhà). Bấm{" "}
                    <strong>Sửa</strong> để mở thẳng trang ghi chú của buổi,{" "}
                    <strong>Xóa</strong> để xóa 1 hàng buổi học, hoặc chọn ngày
                    bất kỳ khi tạo buổi mới.
                  </CardDescription>
                </div>
                <CreateSessionButton
                  studentId={student.id}
                  subjectIds={subjects.map((s) => s.id)}
                  label="+ Tạo buổi học"
                />
              </CardHeader>
              <CardContent>
                <StudentSessionsTable
                  studentId={student.id}
                  sessions={sessions}
                  notes={notes}
                  submissionCountsBySession={submissionCountsBySession}
                  assessments={assessments}
                />
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 5: Kết quả đánh giá đầu vào gộp 4 kỹ năng */}
          <TabsContent value="intake" className="mt-4 flex flex-col gap-5">
            {!eslMetrics && !b1Metrics ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Chưa có đánh giá đầu vào Buổi 1 đã duyệt
                  </CardTitle>
                  <CardDescription>
                    Hoàn thành form Buổi 1 để ghi nhận mức nền tảng 4 kỹ năng
                    (Nghe · Nói · Đọc · Viết) với bài tập B1 Preliminary.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Link
                    href={`/students/${student.id}/intake`}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    <ClipboardCheck className="size-4" aria-hidden="true" />
                    Mở form đánh giá đầu vào
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Đánh giá đầu vào 4 kỹ năng (Đã duyệt)
                    </CardTitle>
                    <CardDescription>
                      Tổng hợp nền tảng Nghe · Nói · Đọc · Viết và kết quả bài
                      tập B1 Preliminary.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    {eslMetrics ? (
                      <div className="rounded-lg border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Hạng mục</TableHead>
                              <TableHead>Giá trị đầu vào</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            <TableRow>
                              <TableCell className="font-medium">
                                4 kỹ năng CEFR
                              </TableCell>
                              <TableCell className="tabular-nums">
                                Nghe: {eslMetrics.levels.listening} · Nói:{" "}
                                {eslMetrics.levels.speaking} · Đọc:{" "}
                                {eslMetrics.levels.reading} · Viết:{" "}
                                {eslMetrics.levels.writing}
                              </TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell className="font-medium">
                                Vocabulary
                              </TableCell>
                              <TableCell className="whitespace-normal">
                                Quiz: {eslMetrics.vocabulary.quizScore ?? "—"}
                                /100 · Nhóm yếu:{" "}
                                {eslMetrics.vocabulary.weakGroups.join(", ") ||
                                  "—"}
                              </TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell className="font-medium">
                                Fluency &amp; Confidence
                              </TableCell>
                              <TableCell className="tabular-nums">
                                {eslMetrics.fluency.wordsPerResponse ?? "—"}{" "}
                                từ/câu ·{" "}
                                {eslMetrics.fluency.hesitationCount ?? "—"} ngập
                                ngừng · Confidence {eslMetrics.confidence}/5
                              </TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </div>
                    ) : null}

                    {b1Metrics ? (
                      <div className="rounded-lg border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Phần bài tập B1 Preliminary</TableHead>
                              <TableHead>Đúng / Tổng</TableHead>
                              <TableHead>Thời gian</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {b1Metrics.scoreBySection.map((sec) => (
                              <TableRow key={sec.section}>
                                <TableCell className="font-medium">
                                  {sec.section}
                                </TableCell>
                                <TableCell className="tabular-nums">
                                  {sec.correct}/{sec.total}
                                </TableCell>
                                <TableCell className="tabular-nums">
                                  {sec.durationMinutes ?? "—"} phút
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>

                <AdjustmentSuggestionsCard suggestions={suggestions} />
              </>
            )}
          </TabsContent>

          <TabsContent value="homework" className="mt-4">
            <AssignmentsPanel
              studentId={student.id}
              subjects={subjects}
              assignments={assignments}
            />
          </TabsContent>

          <TabsContent value="vocab" className="mt-4 flex flex-col gap-5">
            <TextbookExtractPanel
              studentId={student.id}
              subjects={subjects}
              batches={textbookBatches}
              geminiConfigured={geminiConfigured}
            />
            <VocabFsrsPanel
              studentId={student.id}
              subjects={subjects}
              cards={vocabCards}
            />
          </TabsContent>

          <TabsContent value="errors" className="mt-4">
            <ErrorBankPanel
              studentId={student.id}
              studentCode={student.student_code}
              errorItems={errorItems}
              geminiConfigured={geminiConfigured}
            />
          </TabsContent>

          <TabsContent value="tuition" className="mt-4">
            <TuitionPanel
              student={student}
              sessions={sessions}
              payments={tuitionPayments}
            />
          </TabsContent>

          <TabsContent value="reports" className="mt-4">
            <ReportsTabPanel
              studentId={student.id}
              reports={reports}
              phases={phases}
            />
          </TabsContent>
        </Tabs>

        {/* Sao lưu & Xuất dữ liệu (CSV / JSON) */}
        <DataExportCard
          studentId={student.id}
          studentCode={student.student_code}
        />

        {/* Vùng nguy hiểm: xóa toàn bộ dữ liệu học sinh */}
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-base text-destructive">
              Quyền riêng tư &amp; Xóa dữ liệu học sinh
            </CardTitle>
            <CardDescription>
              Xóa vĩnh viễn toàn bộ hồ sơ học sinh, buổi học, ghi chú, đánh giá
              và mọi tệp bài làm trong Supabase Storage.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DeleteStudentDialog
              studentId={student.id}
              studentCode={student.student_code}
              studentName={student.full_name}
            />
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

export default function StudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Đang tải thông tin học sinh…
        </div>
      }
    >
      <StudentDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
