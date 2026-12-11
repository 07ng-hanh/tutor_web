import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck, FileEdit } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AdjustmentSuggestionsCard } from "@/components/intake/adjustment-suggestions-card";
import { CreateSessionButton } from "@/components/students/create-session-button";
import { DeleteStudentDialog } from "@/components/students/delete-student-dialog";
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
import { formatIsoDateVN, formatShortRangeVN } from "@/lib/date-utils";
import { buildIntakeSuggestions } from "@/lib/intake-suggestions";
import { fetchStudentDetailData } from "@/lib/queries/tutor-data";
import type { AeasMetrics, EslMetrics } from "@/lib/schemas/assessment";
import { requireOwner } from "@/lib/supabase/auth";

async function StudentDetailContent({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const { studentId } = await params;
  const { supabase, userId, email } = await requireOwner();
  const detail = await fetchStudentDetailData(supabase, userId, studentId);

  if (!detail) {
    notFound();
  }

  const {
    student,
    subjects,
    templates,
    plans,
    phases,
    sessions,
    assessments,
    noteCountsBySession,
    submissionCountsBySession,
  } = detail;

  const templateMap = new Map(templates.map((t) => [t.id, t]));
  const planMap = new Map(plans.map((p) => [p.subject_id, p]));

  const eslSubject = subjects.find((s) => s.code === "ESL");
  const aeasSubject = subjects.find((s) => s.code === "AEAS");

  const eslIntake = eslSubject
    ? assessments.find((a) => a.subject_id === eslSubject.id && a.is_intake)
    : undefined;
  const aeasIntake = aeasSubject
    ? assessments.find((a) => a.subject_id === aeasSubject.id && a.is_intake)
    : undefined;

  const eslMetrics = eslIntake ? (eslIntake.metrics as EslMetrics) : null;
  const aeasMetrics = aeasIntake ? (aeasIntake.metrics as AeasMetrics) : null;
  const suggestions =
    eslMetrics || aeasMetrics
      ? buildIntakeSuggestions(eslMetrics, aeasMetrics)
      : [];

  return (
    <AppShell
      ownerEmail={email}
      activeNav="students"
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
              {formatIsoDateVN(student.end_date)} · {subjects.length} môn riêng (
              {subjects.map((s) => s.code).join(", ")})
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

        <Tabs defaultValue="subjects">
          <TabsList className="w-full justify-start overflow-x-auto sm:w-fit">
            <TabsTrigger value="subjects" className="min-h-9 cursor-pointer px-3">
              Môn học &amp; Template
            </TabsTrigger>
            <TabsTrigger value="sessions" className="min-h-9 cursor-pointer px-3">
              Buổi học ({sessions.length})
            </TabsTrigger>
            <TabsTrigger value="intake" className="min-h-9 cursor-pointer px-3">
              Kết quả đầu vào
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Môn học & Template tham số */}
          <TabsContent value="subjects" className="mt-4 flex flex-col gap-5">
            {subjects.map((subject) => {
              const template = subject.template_id
                ? templateMap.get(subject.template_id)
                : undefined;
              const plan = planMap.get(subject.id);
              const subjectPhases = plan
                ? phases.filter((p) => p.plan_id === plan.id)
                : [];
              const parameters = [
                ...(template?.parameters ?? []),
                ...(subject.custom_parameters ?? []),
              ];

              return (
                <Card key={subject.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">
                          Môn <span translate="no">{subject.name}</span> —{" "}
                          {template?.name ?? "Tự cấu hình"}
                        </CardTitle>
                        <CardDescription>
                          {template?.description ??
                            "Template tham số đánh giá theo từng môn."}
                        </CardDescription>
                      </div>
                      <Badge variant="outline" translate="no">
                        {subject.code}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-5">
                    <div>
                      <h3 className="mb-2 text-sm font-semibold text-foreground">
                        Tham số đánh giá cấu hình theo template
                      </h3>
                      <div className="rounded-lg border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Tham số</TableHead>
                              <TableHead>Kiểu giá trị</TableHead>
                              <TableHead>Nguồn dữ liệu</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {parameters.map((param) => (
                              <TableRow key={param.key}>
                                <TableCell className="font-medium whitespace-normal">
                                  {param.label}
                                </TableCell>
                                <TableCell className="whitespace-normal text-muted-foreground">
                                  {param.valueType}
                                </TableCell>
                                <TableCell className="whitespace-normal text-muted-foreground">
                                  {param.source}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>

                    {subjectPhases.length > 0 ? (
                      <div>
                        <h3 className="mb-2 text-sm font-semibold text-foreground">
                          Khung 5 Phase (2 tuần / phase)
                        </h3>
                        <div className="rounded-lg border">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Phase</TableHead>
                                <TableHead>Thời gian</TableHead>
                                <TableHead>Buổi/tuần</TableHead>
                                <TableHead>Trọng tâm Expected</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {subjectPhases.map((phase) => (
                                <TableRow key={phase.id}>
                                  <TableCell className="font-medium whitespace-normal">
                                    {phase.name}
                                  </TableCell>
                                  <TableCell className="tabular-nums text-xs">
                                    {formatShortRangeVN(
                                      phase.start_date,
                                      phase.end_date
                                    )}
                                  </TableCell>
                                  <TableCell className="tabular-nums text-xs">
                                    {phase.sessions_per_week} buổi ·{" "}
                                    {phase.delivery_mode}
                                  </TableCell>
                                  <TableCell className="whitespace-normal text-xs text-muted-foreground">
                                    {phase.expected_skills ??
                                      phase.expected_vocab ??
                                      "—"}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          {/* Tab 2: Danh sách buổi học & ghi chú/bài làm */}
          <TabsContent value="sessions" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Lịch sử buổi học &amp; workspace ghi chú / file
                </CardTitle>
                <CardDescription>
                  Bấm vào từng buổi để gõ ghi chú thô hoặc upload bài làm của
                  học sinh.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Buổi</TableHead>
                        <TableHead>Ngày</TableHead>
                        <TableHead>Phase / Tuần</TableHead>
                        <TableHead>Ghi chú / File</TableHead>
                        <TableHead>Mở</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sessions.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={5}
                            className="py-6 text-center text-muted-foreground"
                          >
                            Chưa có buổi học nào. Bấm &ldquo;+ Tạo buổi hôm nay&rdquo; ở trên.
                          </TableCell>
                        </TableRow>
                      ) : (
                        sessions.map((session) => {
                          const notesCount = noteCountsBySession.filter(
                            (n) => n.session_id === session.id
                          ).length;
                          const subsCount = submissionCountsBySession.filter(
                            (sub) => sub.session_id === session.id
                          ).length;

                          return (
                            <TableRow key={session.id}>
                              <TableCell className="font-medium">
                                {session.session_type === "intake"
                                  ? `Buổi ${session.session_number} (Đầu vào)`
                                  : `Buổi ${session.session_number}`}
                              </TableCell>
                              <TableCell className="tabular-nums text-xs">
                                {formatIsoDateVN(session.session_date)}
                              </TableCell>
                              <TableCell className="tabular-nums text-xs text-muted-foreground">
                                Phase {session.phase_number ?? "—"} · Tuần{" "}
                                {session.week_number ?? "—"}
                              </TableCell>
                              <TableCell className="tabular-nums text-xs text-muted-foreground">
                                {notesCount} ghi chú · {subsCount} bài làm
                              </TableCell>
                              <TableCell>
                                <Link
                                  href={`/students/${student.id}/sessions/${session.id}`}
                                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                                >
                                  <FileEdit className="size-3.5" aria-hidden="true" />
                                  Ghi chú &amp; File
                                </Link>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 3: Kết quả đánh giá đầu vào */}
          <TabsContent value="intake" className="mt-4 flex flex-col gap-5">
            {!eslMetrics && !aeasMetrics ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Chưa có đánh giá đầu vào Buổi 1
                  </CardTitle>
                  <CardDescription>
                    Hoàn thành form Buổi 1 để ghi nhận mức nền tảng ESL / AEAS và
                    nhận gợi ý điều chỉnh lộ trình.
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
                {eslMetrics ? (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Tóm tắt đầu vào <span translate="no">ESL</span> (Approved)
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="rounded-lg border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Tham số</TableHead>
                              <TableHead>Giá trị đầu vào</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            <TableRow>
                              <TableCell className="font-medium">
                                4 kỹ năng CEFR
                              </TableCell>
                              <TableCell className="tabular-nums">
                                Listening: {eslMetrics.levels.listening} · Speaking:{" "}
                                {eslMetrics.levels.speaking} · Reading:{" "}
                                {eslMetrics.levels.reading} · Writing:{" "}
                                {eslMetrics.levels.writing}
                              </TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell className="font-medium">
                                Vocabulary
                              </TableCell>
                              <TableCell className="whitespace-normal">
                                Quiz: {eslMetrics.vocabulary.quizScore ?? "—"}/100 ·
                                Nhóm yếu:{" "}
                                {eslMetrics.vocabulary.weakGroups.join(", ") || "—"}
                              </TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell className="font-medium">
                                Fluency &amp; Confidence
                              </TableCell>
                              <TableCell className="tabular-nums">
                                {eslMetrics.fluency.wordsPerResponse ?? "—"} từ/câu ·{" "}
                                {eslMetrics.fluency.hesitationCount ?? "—"} ngập ngừng ·{" "}
                                Confidence {eslMetrics.confidence}/5
                              </TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </div>
                    </CardContent>
                  </Card>
                ) : null}

                {aeasMetrics ? (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Tóm tắt đầu vào <span translate="no">AEAS</span> (Approved)
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="rounded-lg border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Section</TableHead>
                              <TableHead>Đúng / Tổng</TableHead>
                              <TableHead>Thời gian</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {aeasMetrics.scoreBySection.map((sec) => (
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
                    </CardContent>
                  </Card>
                ) : null}

                <AdjustmentSuggestionsCard suggestions={suggestions} />
              </>
            )}
          </TabsContent>
        </Tabs>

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
}: {
  params: Promise<{ studentId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Đang tải thông tin học sinh…
        </div>
      }
    >
      <StudentDetailContent params={params} />
    </Suspense>
  );
}
