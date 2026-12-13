"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Save, Trash2 } from "lucide-react";
import {
  createTuitionPaymentAction,
  deleteTuitionPaymentAction,
  updateStudentTuitionRateAction,
  updateTuitionPaymentStatusAction,
} from "@/app/actions/tuition";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatIsoDateVN, getTodayIsoDateVN } from "@/lib/date-utils";
import type {
  SessionRow,
  StudentRow,
  TuitionPaymentRow,
  TuitionPaymentStatus,
} from "@/lib/types/database";

const STATUS_LABELS: Record<TuitionPaymentStatus, string> = {
  paid: "Đã thu đủ",
  partial: "Thu một phần",
  unpaid: "Chưa thu",
};

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)} đ`;
}

interface MonthBucket {
  monthKey: string;
  taught: number;
  scheduled: number;
  cancelled: number;
}

export function TuitionPanel({
  student,
  sessions,
  payments,
}: {
  student: StudentRow;
  sessions: SessionRow[];
  payments: TuitionPaymentRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [rateVnd, setRateVnd] = useState(student.tuition_rate_vnd || 0);
  const [billingNote, setBillingNote] = useState(
    student.tuition_billing_note ?? ""
  );

  const todayIso = getTodayIsoDateVN();
  const [periodLabel, setPeriodLabel] = useState(
    `Tháng ${todayIso.slice(5, 7)}/${todayIso.slice(0, 4)}`
  );
  const [sessionsCount, setSessionsCount] = useState(8);
  const [amountVnd, setAmountVnd] = useState((student.tuition_rate_vnd || 0) * 8);
  const [status, setStatus] = useState<TuitionPaymentStatus>("paid");
  const [paidDate, setPaidDate] = useState(todayIso);
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const monthMap = new Map<string, MonthBucket>();
  let totalTaught = 0;
  let totalScheduled = 0;

  for (const sess of sessions) {
    const key = sess.session_date.slice(0, 7);
    const bucket = monthMap.get(key) ?? {
      monthKey: key,
      taught: 0,
      scheduled: 0,
      cancelled: 0,
    };
    if (sess.status === "cancelled") {
      bucket.cancelled += 1;
    } else if (sess.status === "scheduled") {
      bucket.scheduled += 1;
      totalScheduled += 1;
    } else {
      bucket.taught += 1;
      totalTaught += 1;
    }
    monthMap.set(key, bucket);
  }

  const monthlyRows = Array.from(monthMap.values()).sort((a, b) =>
    b.monthKey.localeCompare(a.monthKey)
  );

  const estimatedTotalVnd = totalTaught * (student.tuition_rate_vnd || 0);
  const paidTotalVnd = payments
    .filter((p) => p.status !== "unpaid")
    .reduce((acc, p) => acc + p.amount_vnd, 0);
  const paidSessionsTotal = payments
    .filter((p) => p.status !== "unpaid")
    .reduce((acc, p) => acc + p.sessions_count, 0);
  const remainingVnd = Math.max(0, estimatedTotalVnd - paidTotalVnd);

  function handleSaveRate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await updateStudentTuitionRateAction({
        studentId: student.id,
        tuitionRateVnd: rateVnd,
        tuitionBillingNote: billingNote,
      });
      if (!res.ok) {
        setError(res.error ?? "Không lưu được đơn giá.");
        return;
      }
      setAmountVnd(rateVnd * sessionsCount);
      setNotice("Đã lưu đơn giá học phí và ghi chú thu phí.");
      router.refresh();
    });
  }

  function handleAddPayment(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await createTuitionPaymentAction({
        studentId: student.id,
        periodLabel,
        sessionsCount,
        amountVnd,
        status,
        paidDate: paidDate || undefined,
        note,
      });
      if (!res.ok) {
        setError(res.error ?? "Không lưu được đợt thu học phí.");
        return;
      }
      setNote("");
      setNotice("Đã ghi nhận đợt thu học phí mới.");
      router.refresh();
    });
  }

  function handleStatusChange(paymentId: string, nextStatus: TuitionPaymentStatus) {
    setError(null);
    startTransition(async () => {
      const res = await updateTuitionPaymentStatusAction({
        paymentId,
        studentId: student.id,
        status: nextStatus,
      });
      if (!res.ok) setError(res.error ?? "Không đổi được trạng thái.");
      router.refresh();
    });
  }

  function handleDeletePayment(paymentId: string) {
    setError(null);
    startTransition(async () => {
      const res = await deleteTuitionPaymentAction({
        paymentId,
        studentId: student.id,
      });
      if (!res.ok) setError(res.error ?? "Không xóa được bản ghi.");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Tổng quan đếm buổi & học phí (bảng số liệu, không biểu đồ) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Số buổi đã dạy / đang học</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {totalTaught} buổi
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            + {totalScheduled} buổi đã lên lịch · Đã thu {paidSessionsTotal} buổi
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Tạm tính theo buổi đã dạy</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatVnd(estimatedTotalVnd)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Đơn giá: {formatVnd(student.tuition_rate_vnd || 0)} / buổi
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Tổng đã thu</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-primary">
              {formatVnd(paidTotalVnd)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {payments.length} đợt ghi nhận thanh toán
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Chênh lệch cần đối chiếu</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatVnd(remainingVnd)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {remainingVnd === 0
              ? "Đã thu đủ hoặc đang đóng trước"
              : "Cần đối chiếu cho các buổi đã dạy"}
          </CardContent>
        </Card>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {notice ? (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Cấu hình đơn giá mỗi buổi */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cấu hình đơn giá học phí</CardTitle>
            <CardDescription>
              Đơn giá mỗi buổi (120 phút) để tự động tính tạm tính theo bảng đếm
              buổi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveRate} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="tuition-rate">Đơn giá mỗi buổi (VNĐ)</Label>
                <Input
                  id="tuition-rate"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={10000}
                  value={rateVnd}
                  onChange={(e) => setRateVnd(Math.max(0, Number(e.target.value) || 0))}
                  className="h-11 tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="tuition-note">Ghi chú chu kỳ thu phí</Label>
                <Input
                  id="tuition-note"
                  value={billingNote}
                  onChange={(e) => setBillingNote(e.target.value)}
                  placeholder="Ví dụ: Thu theo gói 8 buổi hoặc cuối mỗi tháng…"
                  className="h-11"
                />
              </div>
              <Button
                type="submit"
                disabled={isPending}
                className="min-h-11 w-fit cursor-pointer"
              >
                <Save data-icon="inline-start" aria-hidden="true" />
                Lưu đơn giá
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Bảng đếm buổi theo tháng */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Bảng đếm buổi theo tháng</CardTitle>
            <CardDescription>
              Tự động tổng hợp từ danh sách buổi học của học sinh.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tháng</TableHead>
                    <TableHead>Đã dạy</TableHead>
                    <TableHead>Dự kiến</TableHead>
                    <TableHead>Hủy</TableHead>
                    <TableHead>Tạm tính</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {monthlyRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-5 text-center text-muted-foreground"
                      >
                        Chưa có buổi học nào để thống kê.
                      </TableCell>
                    </TableRow>
                  ) : (
                    monthlyRows.map((row) => (
                      <TableRow key={row.monthKey}>
                        <TableCell className="tabular-nums font-medium">
                          {row.monthKey.slice(5, 7)}/{row.monthKey.slice(0, 4)}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {row.taught}
                        </TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {row.scheduled}
                        </TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {row.cancelled}
                        </TableCell>
                        <TableCell className="tabular-nums font-medium">
                          {formatVnd(row.taught * (student.tuition_rate_vnd || 0))}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Lịch sử thu học phí */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Sổ thu học phí ({payments.length} đợt)
          </CardTitle>
          <CardDescription>
            Ghi nhận từng đợt thanh toán theo gói buổi hoặc theo tháng.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form
            onSubmit={handleAddPayment}
            className="grid gap-2.5 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2 lg:grid-cols-6"
          >
            <div className="flex flex-col gap-1">
              <Label htmlFor="pay-period" className="text-xs">
                Kỳ thu
              </Label>
              <Input
                id="pay-period"
                value={periodLabel}
                onChange={(e) => setPeriodLabel(e.target.value)}
                required
                className="h-10 text-xs"
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="pay-sessions" className="text-xs">
                Số buổi
              </Label>
              <Input
                id="pay-sessions"
                type="number"
                inputMode="numeric"
                min={0}
                value={sessionsCount}
                onChange={(e) => {
                  const n = Math.max(0, Number(e.target.value) || 0);
                  setSessionsCount(n);
                  if (rateVnd > 0) setAmountVnd(n * rateVnd);
                }}
                className="h-10 tabular-nums text-xs"
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="pay-amount" className="text-xs">
                Số tiền (VNĐ)
              </Label>
              <Input
                id="pay-amount"
                type="number"
                inputMode="numeric"
                min={0}
                step={10000}
                value={amountVnd}
                onChange={(e) =>
                  setAmountVnd(Math.max(0, Number(e.target.value) || 0))
                }
                className="h-10 tabular-nums text-xs"
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="pay-status" className="text-xs">
                Trạng thái
              </Label>
              <select
                id="pay-status"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as TuitionPaymentStatus)
                }
                className="h-10 rounded-lg border border-input bg-card px-2 text-xs text-foreground"
              >
                {(Object.keys(STATUS_LABELS) as TuitionPaymentStatus[]).map(
                  (st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st]}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="pay-date" className="text-xs">
                Ngày thu
              </Label>
              <Input
                id="pay-date"
                type="date"
                value={paidDate}
                onChange={(e) => setPaidDate(e.target.value)}
                className="h-10 text-xs"
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="pay-note" className="text-xs">
                Ghi chú &amp; Thêm
              </Label>
              <div className="flex gap-1.5">
                <Input
                  id="pay-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="CK / tiền mặt…"
                  className="h-10 text-xs"
                />
                <Button
                  type="submit"
                  disabled={isPending}
                  className="h-10 shrink-0 cursor-pointer px-3 text-xs"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Lưu
                </Button>
              </div>
            </div>
          </form>

          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kỳ thanh toán</TableHead>
                  <TableHead>Số buổi</TableHead>
                  <TableHead>Số tiền</TableHead>
                  <TableHead>Ngày thu</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Ghi chú</TableHead>
                  <TableHead className="w-12">Xóa</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-5 text-center text-muted-foreground"
                    >
                      Chưa ghi nhận đợt thu học phí nào.
                    </TableCell>
                  </TableRow>
                ) : (
                  payments.map((pay) => (
                    <TableRow key={pay.id}>
                      <TableCell className="font-medium">
                        {pay.period_label}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {pay.sessions_count} buổi
                      </TableCell>
                      <TableCell className="tabular-nums font-medium">
                        {formatVnd(pay.amount_vnd)}
                      </TableCell>
                      <TableCell className="tabular-nums text-xs text-muted-foreground">
                        {pay.paid_date ? formatIsoDateVN(pay.paid_date) : "—"}
                      </TableCell>
                      <TableCell>
                        <select
                          aria-label={`Trạng thái đợt ${pay.period_label}`}
                          value={pay.status}
                          disabled={isPending}
                          onChange={(e) =>
                            handleStatusChange(
                              pay.id,
                              e.target.value as TuitionPaymentStatus
                            )
                          }
                          className="h-9 rounded-lg border border-input bg-card px-2 text-xs text-foreground"
                        >
                          {(
                            Object.keys(STATUS_LABELS) as TuitionPaymentStatus[]
                          ).map((st) => (
                            <option key={st} value={st}>
                              {STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </TableCell>
                      <TableCell className="whitespace-normal text-xs text-muted-foreground">
                        {pay.note ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Xóa đợt thu ${pay.period_label}`}
                          disabled={isPending}
                          onClick={() => handleDeletePayment(pay.id)}
                          className="cursor-pointer text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
