"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ClipboardCopy,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { updateSubmissionPairsAction } from "@/app/actions/sessions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import { formatSemicolonPairs } from "@/lib/schemas/submission-analysis";

interface EditableRow {
  id: string;
  term: string;
  meaningVi: string;
}

function toEditableRows(
  items: Array<{ term: string; meaningVi: string }>
): EditableRow[] {
  return items.map((item, idx) => ({
    id: `row-${idx}-${item.term}`,
    term: item.term,
    meaningVi: item.meaningVi,
  }));
}

export function SubmissionPairsEditor({
  submissionId,
  studentId,
  sessionId,
  sectionKind,
  initialItems,
  onSaved,
}: {
  submissionId: string;
  studentId: string;
  sessionId: string;
  sectionKind: "vocabulary" | "grammar";
  initialItems: Array<{ term: string; meaningVi: string }>;
  onSaved?: (teacherFeedback: string) => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [rows, setRows] = useState<EditableRow[]>(() =>
    toEditableRows(initialItems)
  );
  const [newTerm, setNewTerm] = useState("");
  const [newMeaning, setNewMeaning] = useState("");
  const [dirty, setDirty] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isVocab = sectionKind === "vocabulary";
  const termHeader = isVocab
    ? "Từ gốc tiếng Anh"
    : "Từ / Phrase gốc tiếng Anh";
  const emptyLabel = isVocab
    ? "Chưa có từ vựng nào được khoanh tròn hoặc gạch chân. Bạn có thể thêm thủ công bên dưới."
    : "Chưa có điểm ngữ pháp nào. Bạn có thể thêm thủ công bên dưới.";

  const pairString = formatSemicolonPairs(
    rows
      .filter((r) => r.term.trim().length > 0)
      .map((r) => ({ term: r.term, meaning: r.meaningVi }))
  );

  function handleUpdateRow(
    rowId: string,
    field: "term" | "meaningVi",
    value: string
  ) {
    setRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
    );
    setDirty(true);
    setNotice(null);
  }

  function handleDeleteRow(rowId: string) {
    setRows((prev) => prev.filter((row) => row.id !== rowId));
    setDirty(true);
    setNotice(null);
  }

  function handleAddRow() {
    const term = newTerm.trim();
    if (!term) return;
    const meaningVi = newMeaning.trim();
    setRows((prev) => [
      ...prev,
      { id: `new-${Date.now()}-${prev.length}`, term, meaningVi },
    ]);
    setNewTerm("");
    setNewMeaning("");
    setDirty(true);
    setNotice(null);
    setError(null);
  }

  function handleAddKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddRow();
    }
  }

  async function handleCopyList() {
    if (!pairString) return;
    await navigator.clipboard.writeText(pairString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleSave() {
    setError(null);
    setNotice(null);
    const cleanedItems = rows
      .map((r) => ({
        term: r.term.trim(),
        meaningVi: r.meaningVi.trim(),
      }))
      .filter((r) => r.term.length > 0);

    startTransition(async () => {
      const res = await updateSubmissionPairsAction({
        submissionId,
        studentId,
        sessionId,
        items: cleanedItems,
      });
      if (!res.ok) {
        setError(res.error ?? "Không lưu được danh sách.");
        return;
      }
      setRows(toEditableRows(cleanedItems));
      setDirty(false);
      setNotice(
        isVocab
          ? `Đã lưu bảng Từ vựng (${res.count ?? cleanedItems.length} từ).`
          : `Đã lưu bảng Ngữ pháp (${res.count ?? cleanedItems.length} mục).`
      );
      if (res.teacherFeedback) {
        onSaved?.(res.teacherFeedback);
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="text-xs font-semibold text-foreground">
            {isVocab
              ? `Bảng Từ vựng (${rows.length})`
              : `Bảng Ngữ pháp (${rows.length})`}
          </p>
          {dirty ? (
            <Badge variant="outline" className="text-[11px]">
              Chưa lưu
            </Badge>
          ) : null}
        </div>
        <Button
          type="button"
          size="sm"
          disabled={isPending || !dirty}
          onClick={handleSave}
          className="min-h-9 cursor-pointer text-xs"
        >
          <Save data-icon="inline-start" aria-hidden="true" />
          {isPending
            ? "Đang lưu…"
            : isVocab
              ? "Lưu bảng Từ vựng"
              : "Lưu bảng Ngữ pháp"}
        </Button>
      </div>

      <div className="max-h-72 overflow-y-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{termHeader}</TableHead>
              <TableHead>Nghĩa tiếng Việt</TableHead>
              <TableHead className="w-14 text-center">Xóa</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="py-4 text-center text-xs text-muted-foreground"
                >
                  {emptyLabel}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="p-1.5 align-middle">
                    <Input
                      aria-label={termHeader}
                      value={row.term}
                      onChange={(e) =>
                        handleUpdateRow(row.id, "term", e.target.value)
                      }
                      className="h-9 text-xs font-medium"
                      translate="no"
                    />
                  </TableCell>
                  <TableCell className="p-1.5 align-middle">
                    <Input
                      aria-label="Nghĩa tiếng Việt"
                      value={row.meaningVi}
                      onChange={(e) =>
                        handleUpdateRow(row.id, "meaningVi", e.target.value)
                      }
                      className="h-9 text-xs"
                    />
                  </TableCell>
                  <TableCell className="p-1.5 text-center align-middle">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Xóa ${row.term}`}
                      onClick={() => handleDeleteRow(row.id)}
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

      {/* Thêm mục mới thủ công */}
      <div className="grid gap-2 rounded-lg border bg-muted/20 p-2.5 sm:grid-cols-[1fr_1fr_auto]">
        <Input
          aria-label={
            isVocab ? "Thêm từ tiếng Anh mới" : "Thêm cụm ngữ pháp mới"
          }
          placeholder={
            isVocab
              ? "Từ/cụm tiếng Anh mới…"
              : "Cấu trúc / cụm sai -> đúng…"
          }
          value={newTerm}
          onChange={(e) => setNewTerm(e.target.value)}
          onKeyDown={handleAddKeyDown}
          className="h-9 bg-card text-xs"
        />
        <Input
          aria-label="Thêm nghĩa tiếng Việt mới"
          placeholder="Nghĩa / giải thích tiếng Việt…"
          value={newMeaning}
          onChange={(e) => setNewMeaning(e.target.value)}
          onKeyDown={handleAddKeyDown}
          className="h-9 bg-card text-xs"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!newTerm.trim()}
          onClick={handleAddRow}
          className="h-9 cursor-pointer text-xs"
        >
          <Plus data-icon="inline-start" aria-hidden="true" />
          Thêm
        </Button>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      ) : null}
      {notice ? (
        <Alert>
          <AlertDescription className="text-xs">{notice}</AlertDescription>
        </Alert>
      ) : null}

      {pairString ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs">
              {isVocab
                ? "Danh sách copy (Word1,Definition1;Word2,Definition2…)"
                : "Danh sách copy (Word/Phrase1,Definition1;…)"}
            </Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyList}
              className="min-h-8 cursor-pointer text-xs"
            >
              {copied ? (
                <>
                  <Check data-icon="inline-start" aria-hidden="true" />
                  Đã copy
                </>
              ) : (
                <>
                  <ClipboardCopy data-icon="inline-start" aria-hidden="true" />
                  Copy
                </>
              )}
            </Button>
          </div>
          <Textarea
            rows={3}
            readOnly
            value={pairString}
            className="font-mono text-xs"
          />
        </div>
      ) : null}
    </div>
  );
}
