import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { ExamBankTable } from "@/components/exams/exam-bank-table";
import { ExamUploadDialog } from "@/components/exams/exam-upload-dialog";
import { fetchExamBankData } from "@/lib/queries/phase2-data";
import { requireOwner } from "@/lib/supabase/auth";

async function ExamBankContent() {
  const { supabase, userId, email } = await requireOwner();
  const { exams, usages, students, subjects, sessions } =
    await fetchExamBankData(supabase, userId);

  return (
    <AppShell
      ownerEmail={email}
      activeNav="exams"
      primaryStudentId={students[0]?.id}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Kho đề thi nội bộ
            </h1>
            <p className="text-sm text-muted-foreground">
              Lưu đề PDF/ảnh/audio bản quyền dùng nội bộ, AI đề xuất nhãn từ
              PDF/ảnh, lọc nhanh và theo dõi đề đã giao cho từng học sinh.
            </p>
          </div>

          <ExamUploadDialog />
        </div>

        <ExamBankTable
          exams={exams}
          usages={usages}
          students={students}
          subjects={subjects}
          sessions={sessions}
        />
      </div>
    </AppShell>
  );
}

export default function ExamsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          Đang tải kho đề…
        </div>
      }
    >
      <ExamBankContent />
    </Suspense>
  );
}
