import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, FileText, Loader2, Trash2, UploadCloud, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { MOTION_EASE, tableRowVariants } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BulkScreenAllControl } from "@/components/screening/BulkScreenAllControl";

interface UploadResult {
  fileName: string;
  status: "uploading" | "done" | "error";
  uploadPercent?: number;
  candidateId?: string;
  candidateName?: string;
  error?: string;
}

const VALID_EXTENSIONS = ["pdf", "docx"];

export function UploadResumePage() {
  const queryClient = useQueryClient();
  const { isPreviewMode } = useAuth();
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<UploadResult[]>([]);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState("");

  const addValidFiles = (incoming: File[]) => {
    setValidationError("");
    const accepted: File[] = [];
    const rejected: string[] = [];

    for (const file of incoming) {
      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      if (VALID_EXTENSIONS.includes(ext)) {
        accepted.push(file);
      } else {
        rejected.push(file.name);
      }
    }

    if (rejected.length > 0) {
      setValidationError(`Unsupported format skipped: ${rejected.join(", ")}. Only PDF and DOCX are allowed.`);
    }
    if (accepted.length > 0) {
      setFiles((prev) => [...prev, ...accepted]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      addValidFiles(Array.from(e.target.files));
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addValidFiles(Array.from(e.dataTransfer.files));
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleUpload = async () => {
    if (files.length === 0) return;
    if (isPreviewMode) {
      setValidationError("Uploading & parsing resumes requires the FastAPI backend + Supabase to be connected.");
      return;
    }

    setUploading(true);
    const initial: UploadResult[] = files.map((f) => ({
      fileName: f.name,
      status: "uploading",
      uploadPercent: 0,
    }));
    setResults(initial);

    const uploadOne = async (file: File, index: number) => {
      const formData = new FormData();
      formData.append("file", file);
      try {
        const res = await api.post("/resumes/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" },
          onUploadProgress: (evt) => {
            if (evt.total) {
              const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
              setResults((prev) =>
                prev.map((item, idx) => (idx === index ? { ...item, uploadPercent: pct } : item))
              );
            }
          },
        });
        setResults((prev) =>
          prev.map((item, idx) =>
            idx === index
              ? {
                  ...item,
                  status: "done",
                  uploadPercent: 100,
                  candidateId: res.data.candidate.id,
                  candidateName: res.data.candidate.full_name,
                }
              : item
          )
        );
      } catch (err: any) {
        setResults((prev) =>
          prev.map((item, idx) =>
            idx === index
              ? {
                  ...item,
                  status: "error",
                  error: err?.response?.data?.detail || err?.message || "Upload failed",
                }
              : item
          )
        );
      }
    };

    // Upload concurrently in batches of 3 for fast multi-file throughput
    const CONCURRENCY = 3;
    for (let i = 0; i < files.length; i += CONCURRENCY) {
      const batch = files.slice(i, i + CONCURRENCY);
      await Promise.all(batch.map((f, offset) => uploadOne(f, i + offset)));
    }
    setUploading(false);
    setFiles([]);
    queryClient.invalidateQueries({ queryKey: ["candidates"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    // Refresh again after background Gemini enrichment completes
    setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
    }, 4500);
  };

  const uploadedCandidateIds = results
    .filter((r) => r.status === "done" && r.candidateId)
    .map((r) => r.candidateId as string);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Resume Upload & Parsing</h1>
        <p className="text-sm text-slate-500">
          Drag and drop PDF or DOCX resumes. HireWise AI extracts text via PyMuPDF/python-docx and parses candidate profiles with Gemini.
        </p>
      </div>

      <BulkScreenAllControl
        candidateIds={uploadedCandidateIds.length > 0 ? uploadedCandidateIds : undefined}
        title="Screen All Candidates"
        description={
          uploadedCandidateIds.length > 0
            ? `Screen your ${uploadedCandidateIds.length} newly uploaded candidate(s) against a job description in one click.`
            : "Screen all eligible uploaded resumes against a selected job description in one click."
        }
      />

      <Card className="hover:shadow-md">
        <CardHeader>
          <CardTitle>Drag & Drop Resume Uploader</CardTitle>
          <CardDescription>Supported formats: .pdf, .docx (max 10 MB per file)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "group flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-12 transition-all duration-200",
              isDragging
                ? "scale-[1.01] border-purple-500 bg-purple-50/70 shadow-sm"
                : "border-slate-300 bg-slate-50/70 hover:border-blue-500 hover:bg-blue-50/40"
            )}
          >
            <motion.div
              animate={isDragging ? { scale: 1.1, y: -3 } : { scale: 1, y: 0 }}
              transition={{ duration: 0.2, ease: MOTION_EASE }}
              className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-purple-600 text-white shadow-sm transition-transform duration-200 group-hover:scale-105"
            >
              <UploadCloud className="h-6 w-6" />
            </motion.div>
            <span className="text-sm font-semibold text-slate-800">
              {isDragging ? "Drop your resumes here" : "Drag & drop PDF or DOCX files here, or click to browse"}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              Batch upload supported • Stored securely in Supabase Storage
            </span>
            <input
              type="file"
              accept=".pdf,.docx"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <AnimatePresence>
            {validationError && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"
              >
                {validationError}
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {files.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="space-y-3"
              >
                <div className="text-sm font-medium text-slate-700">
                  Queued Files ({files.length})
                </div>
                <div className="divide-y rounded-lg border bg-white">
                  {files.map((f, idx) => (
                    <motion.div
                      key={`${f.name}-${idx}`}
                      variants={tableRowVariants}
                      initial="initial"
                      animate="animate"
                      className="flex items-center justify-between px-4 py-2.5 text-sm transition-colors hover:bg-slate-50"
                    >
                      <span className="flex items-center gap-2 font-medium text-slate-800">
                        <FileText className="h-4 w-4 text-blue-600" /> {f.name}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-slate-500">
                          {(f.size / 1024).toFixed(1)} KB
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFile(idx)}
                          className="text-slate-400 transition-colors hover:text-rose-600"
                          title="Remove file"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
                <Button
                  onClick={handleUpload}
                  disabled={uploading}
                  className="gap-2 bg-gradient-to-r from-blue-600 to-purple-600 shadow-sm hover:from-blue-700 hover:to-purple-700 hover:shadow-md"
                >
                  {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {uploading ? "Uploading & Parsing with Gemini..." : `Upload & Parse (${files.length})`}
                </Button>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {results.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-2 pt-2"
              >
                <div className="text-sm font-semibold text-slate-800">Processing Results</div>
                <div className="divide-y rounded-lg border bg-white">
                  {results.map((r, idx) => (
                    <motion.div
                      key={idx}
                      variants={tableRowVariants}
                      initial="initial"
                      animate="animate"
                      className="flex flex-col gap-2 px-4 py-3 text-sm"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-medium text-slate-900">{r.fileName}</div>
                          {r.candidateName && (
                            <div className="text-xs text-slate-500">Parsed as: {r.candidateName}</div>
                          )}
                          {r.error && <div className="text-xs text-rose-600">{r.error}</div>}
                        </div>
                        <div className="flex items-center gap-3">
                          {r.status === "uploading" && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-blue-600">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              {r.uploadPercent !== undefined && r.uploadPercent < 100
                                ? `Uploading ${r.uploadPercent}%`
                                : "Parsing with Gemini..."}
                            </span>
                          )}
                          {r.status === "done" && (
                            <>
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                              <Button size="sm" variant="outline" asChild>
                                <Link to={`/candidates/${r.candidateId}`}>View Profile</Link>
                              </Button>
                            </>
                          )}
                          {r.status === "error" && <XCircle className="h-4 w-4 text-rose-600" />}
                        </div>
                      </div>
                      {r.status === "uploading" && r.uploadPercent !== undefined && (
                        <Progress value={r.uploadPercent} className="h-1.5" />
                      )}
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </CardContent>
      </Card>
    </div>
  );
}
