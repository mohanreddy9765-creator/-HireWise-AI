import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { dropdownVariants, MOTION_EASE } from "@/lib/motion";
import { Job } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

interface BulkScreenAllControlProps {
  candidateIds?: string[];
  title?: string;
  description?: string;
  selectedJobId?: string;
  onJobChange?: (jobId: string) => void;
}

interface BatchStatusState {
  total: number;
  completed: number;
  pending: number;
  failed: number;
  skipped: number;
  retried: number;
}

export function BulkScreenAllControl({
  candidateIds,
  title = "Bulk AI Screening",
  description = "Select a job description and screen all eligible uploaded candidates together in one click.",
  selectedJobId: controlledJobId,
  onJobChange,
}: BulkScreenAllControlProps) {
  const queryClient = useQueryClient();
  const { isPreviewMode } = useAuth();

  const [internalJobId, setInternalJobId] = useState("");
  const selectedJobId = controlledJobId !== undefined ? controlledJobId : internalJobId;
  const setSelectedJobId = (id: string) => {
    setInternalJobId(id);
    onJobChange?.(id);
  };
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [activeIds, setActiveIds] = useState<string[]>([]);
  const [batchMeta, setBatchMeta] = useState<{ skipped: number; retried: number } | null>(null);
  const [progress, setProgress] = useState<BatchStatusState | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const { data: jobs = [] } = useQuery<Job[]>({
    queryKey: ["jobs"],
    queryFn: async () => (await api.get("/jobs")).data,
    enabled: !isPreviewMode,
  });

  useEffect(() => {
    if (!selectedJobId && jobs.length > 0) {
      const openJob = jobs.find((j) => j.status === "open") || jobs[0];
      setSelectedJobId(openJob.id);
    }
  }, [jobs, selectedJobId]);

  // Poll batch status while activeIds exist and pending > 0
  useEffect(() => {
    if (activeIds.length === 0) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await api.post("/screenings/batch-status", { screening_ids: activeIds });
        if (cancelled) return;
        const { total, completed, pending, failed } = res.data;
        setProgress({
          total,
          completed,
          pending,
          failed,
          skipped: batchMeta?.skipped || 0,
          retried: batchMeta?.retried || 0,
        });

        if (pending === 0) {
          setActiveIds([]);
          queryClient.invalidateQueries({ queryKey: ["screenings"] });
          queryClient.invalidateQueries({ queryKey: ["candidates"] });
          queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
          queryClient.invalidateQueries({ queryKey: ["rankings", selectedJobId] });
        }
      } catch {
        // Keep polling transiently if a single poll fails
      }
    };

    poll();
    const timer = setInterval(poll, 2500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [activeIds, batchMeta, queryClient, selectedJobId]);

  const startBulkScreening = async (retryFailedOnly = false) => {
    setErrorMsg("");
    setInfoMsg("");
    setConfirmOpen(false);

    if (isPreviewMode) {
      setErrorMsg("Bulk screening requires the FastAPI backend + Gemini + Supabase to be connected.");
      return;
    }
    if (!selectedJobId) {
      setErrorMsg("Please select or create a job description first.");
      return;
    }

    setIsStarting(true);
    try {
      const payload: Record<string, any> = {
        job_id: selectedJobId,
        retry_failed: true,
      };
      if (candidateIds && candidateIds.length > 0 && !retryFailedOnly) {
        payload.candidate_ids = candidateIds;
      }

      const res = await api.post("/screenings/bulk-all", payload);
      const { queued, skipped_already_screened, retried_failed, screening_ids, total_eligible } = res.data;

      if (total_eligible === 0) {
        setInfoMsg("No eligible uploaded resumes found to screen.");
        setProgress(null);
      } else if (queued === 0) {
        setInfoMsg(
          `All ${skipped_already_screened} eligible candidate(s) have already been screened for this job.`
        );
        setProgress(null);
      } else {
        setBatchMeta({ skipped: skipped_already_screened, retried: retried_failed });
        setProgress({
          total: queued,
          completed: 0,
          pending: queued,
          failed: 0,
          skipped: skipped_already_screened,
          retried: retried_failed,
        });
        setActiveIds(screening_ids);
      }
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || err?.message || "Failed to start bulk screening.");
    } finally {
      setIsStarting(false);
    }
  };

  const selectedJob = jobs.find((j) => j.id === selectedJobId);
  const isRunning = activeIds.length > 0 && (progress?.pending ?? 0) > 0;
  const doneCount = (progress?.completed ?? 0) + (progress?.failed ?? 0);
  const pct = progress && progress.total > 0 ? Math.round((doneCount / progress.total) * 100) : 0;

  return (
    <Card className="border-blue-100 bg-gradient-to-r from-blue-50/50 via-white to-purple-50/50">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-purple-600" /> {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            className="h-10 min-w-[260px] flex-1 max-w-md rounded-md border border-input bg-white px-3 text-sm"
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            disabled={isRunning || isStarting}
          >
            <option value="">Select Job Description...</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} ({j.status})
              </option>
            ))}
          </select>

          <Button
            type="button"
            disabled={!selectedJobId || isRunning || isStarting}
            onClick={() => setConfirmOpen(true)}
            className="gap-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
          >
            {isRunning || isStarting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Screening in Progress...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" /> Screen All Candidates
              </>
            )}
          </Button>
        </div>

        {/* Confirmation Box */}
        <AnimatePresence>
          {confirmOpen && (
            <motion.div
              variants={dropdownVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="rounded-lg border border-blue-200 bg-white p-4 shadow-sm"
            >
              <div className="text-sm font-semibold text-slate-900">
                Confirm Bulk AI Screening
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Screen {candidateIds && candidateIds.length > 0 ? `${candidateIds.length} uploaded` : "all eligible"} candidates against{" "}
                <strong>{selectedJob?.title || "selected job"}</strong>? Already-screened candidates for this job will be skipped, and any failed runs will be retried.
              </p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" onClick={() => startBulkScreening(false)}>
                  Confirm & Start Screening
                </Button>
                <Button size="sm" variant="outline" onClick={() => setConfirmOpen(false)}>
                  Cancel
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {errorMsg && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </motion.div>
          )}

          {infoMsg && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="flex items-center justify-between rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800"
            >
              <span>{infoMsg}</span>
              <Link to="/screenings" className="font-semibold underline">
                View Screening Results
              </Link>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Real-Time Progress UI */}
        <AnimatePresence>
          {progress && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.25, ease: MOTION_EASE }}
              className="space-y-3 rounded-lg border bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-semibold text-slate-900">
                  Screening Candidates: {doneCount}/{progress.total}
                </span>
                <span className="text-xs font-medium text-slate-500">{pct}% complete</span>
              </div>

              <Progress value={pct} />

              <div className="flex flex-wrap gap-4 text-xs">
                <span className="font-medium text-emerald-700">
                  • Completed: {progress.completed}
                </span>
                <span className="font-medium text-blue-700">
                  • Pending: {progress.pending}
                </span>
                <span className="font-medium text-rose-700">
                  • Failed: {progress.failed}
                </span>
                {progress.skipped > 0 && (
                  <span className="text-slate-500">
                    • Skipped (already screened): {progress.skipped}
                  </span>
                )}
              </div>

              {progress.pending === 0 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                >
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    Bulk screening finished! {progress.completed} candidate(s) evaluated.
                  </div>
                  <div className="flex items-center gap-2">
                    {progress.failed > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => startBulkScreening(true)}
                        className="gap-1.5 text-xs"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Retry Failed ({progress.failed})
                      </Button>
                    )}
                    <Button size="sm" variant="outline" asChild>
                      <Link to="/screenings">View Screening Results</Link>
                    </Button>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
