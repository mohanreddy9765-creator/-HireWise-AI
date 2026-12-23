import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Eye, Loader2, Play, Search, Trash2, Upload, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { SAMPLE_PREVIEW_CANDIDATES } from "@/lib/samplePreview";
import { backdropVariants, modalVariants, tableRowVariants } from "@/lib/motion";
import { Candidate, Job, Screening } from "@/types";
import { formatDecision } from "@/lib/utils";
import { SkeletonBlock } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BulkScreenAllControl } from "@/components/screening/BulkScreenAllControl";

export function CandidatesPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { isPreviewMode } = useAuth();
  const [search, setSearch] = useState("");
  const [selectedJobId, setSelectedJobId] = useState("");
  const [screeningCandidateId, setScreeningCandidateId] = useState<string | null>(null);
  const [candidateToDelete, setCandidateToDelete] = useState<Candidate | null>(null);
  const [rowError, setRowError] = useState("");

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

  const { data: candidates = [], isLoading } = useQuery<Candidate[]>({
    queryKey: ["candidates", search],
    queryFn: async () => (await api.get("/candidates", { params: search ? { search } : {} })).data,
    enabled: !isPreviewMode,
  });

  const { data: screenings = [] } = useQuery<Screening[]>({
    queryKey: ["screenings"],
    queryFn: async () => (await api.get("/screenings")).data,
    enabled: !isPreviewMode,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/candidates/${id}`),
    onSuccess: () => {
      setCandidateToDelete(null);
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
    },
  });

  const screenSingleMutation = useMutation({
    mutationFn: async (candidateId: string) => {
      setScreeningCandidateId(candidateId);
      setRowError("");
      return (
        await api.post("/screenings/run", {
          job_id: selectedJobId,
          candidate_id: candidateId,
        })
      ).data;
    },
    onSuccess: (screening) => {
      setScreeningCandidateId(null);
      queryClient.invalidateQueries({ queryKey: ["screenings"] });
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      navigate(`/screenings/${screening.id}`);
    },
    onError: (err: any) => {
      setScreeningCandidateId(null);
      setRowError(err?.response?.data?.detail || err?.message || "Failed to screen candidate.");
    },
  });

  const handleScreenCandidate = (candidate: Candidate) => {
    setRowError("");
    if (isPreviewMode) {
      setRowError("AI Screening requires the FastAPI backend + Gemini + Supabase to be connected.");
      return;
    }
    if (!selectedJobId) {
      setRowError("Please select or create a job description first.");
      return;
    }
    if (!candidate.resumes || candidate.resumes.length === 0) {
      setRowError(`${candidate.full_name} has no uploaded resume to screen.`);
      return;
    }
    screenSingleMutation.mutate(candidate.id);
  };

  const displayCandidates = isPreviewMode
    ? SAMPLE_PREVIEW_CANDIDATES.filter((c) => {
        if (!search) return true;
        const q = search.toLowerCase();
        return (
          c.full_name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.current_title.toLowerCase().includes(q)
        );
      })
    : candidates;

  const latestScreeningByCandidate = new Map<string, Screening>();
  for (const s of screenings) {
    if (!latestScreeningByCandidate.has(s.candidate_id)) {
      latestScreeningByCandidate.set(s.candidate_id, s);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Candidate Management</h1>
          <p className="text-sm text-slate-500">
            Search parsed candidate profiles, applied jobs, and screening statuses.
          </p>
        </div>
        <Button asChild className="gap-2 bg-gradient-to-r from-blue-600 to-purple-600 shadow-sm hover:from-blue-700 hover:to-purple-700 hover:shadow-md">
          <Link to="/upload">
            <Upload className="h-4 w-4" /> Upload Resumes
          </Link>
        </Button>
      </div>

      <BulkScreenAllControl
        title="Screen All Candidates"
        description="Process all eligible uploaded candidates against a selected job description with real-time progress."
        selectedJobId={selectedJobId}
        onJobChange={setSelectedJobId}
      />

      <div className="group relative max-w-md">
        <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400 transition-colors group-focus-within:text-blue-600" />
        <Input
          placeholder="Search by name, email, or title..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="bg-white pl-9 pr-9"
        />
        <AnimatePresence>
          {search && (
            <motion.button
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.15 }}
              type="button"
              aria-label="Clear search"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-2.5 rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {rowError && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
          >
            {rowError}
          </motion.div>
        )}
      </AnimatePresence>

      <Card className="hover:shadow-md">
        <CardHeader>
          <CardTitle>Candidate Directory ({displayCandidates.length})</CardTitle>
          <CardDescription>
            {isPreviewMode
              ? "Showing sample preview candidates. Connect FastAPI + Supabase for live parsed profiles."
              : "All candidates parsed from uploaded PDF and DOCX resumes."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!isPreviewMode && isLoading ? (
            <div className="space-y-3 py-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <SkeletonBlock key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : displayCandidates.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-12 text-center text-sm text-slate-500"
            >
              No candidates found.{" "}
              <Link to="/upload" className="font-medium text-blue-600 underline">
                Upload a resume
              </Link>{" "}
              to get started.
            </motion.div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-slate-50/70 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Candidate Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Skills</th>
                    <th className="px-4 py-3">Experience</th>
                    <th className="px-4 py-3">Applied Job</th>
                    <th className="px-4 py-3">Screening Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {displayCandidates.map((c, idx) => {
                    const latestScreening = latestScreeningByCandidate.get(c.id);
                    const dec = latestScreening
                      ? formatDecision(latestScreening.human_decision)
                      : { label: "Not Screened", color: "bg-slate-100 text-slate-600" };
                    const skills = c.parsed_data?.skills || [];
                    const isRowScreening = screeningCandidateId === c.id;

                    return (
                      <motion.tr
                        key={c.id}
                        variants={tableRowVariants}
                        initial="initial"
                        animate="animate"
                        transition={{ delay: Math.min(idx * 0.03, 0.3) }}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-900">{c.full_name}</div>
                          <div className="text-xs text-slate-500">{c.current_title || "Role N/A"}</div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">{c.email || "—"}</td>
                        <td className="px-4 py-3.5">
                          <div className="flex max-w-xs flex-wrap gap-1">
                            {skills.slice(0, 3).map((s) => (
                              <Badge key={s} variant="secondary">
                                {s}
                              </Badge>
                            ))}
                            {skills.length > 3 && (
                              <Badge variant="outline">+{skills.length - 3}</Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">
                          {c.total_experience_years ?? 0} yrs
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {latestScreening?.jobs?.title || "Unassigned"}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${dec.color}`}>
                            {dec.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              onClick={() => handleScreenCandidate(c)}
                              disabled={screeningCandidateId !== null}
                              className="gap-1.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
                              title="Run AI screening for this candidate"
                            >
                              {isRowScreening ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Screening...
                                </>
                              ) : (
                                <>
                                  <Play className="h-3.5 w-3.5" /> Screen
                                </>
                              )}
                            </Button>
                            <Button size="sm" variant="outline" asChild className="gap-1.5">
                              <Link to={`/candidates/${c.id}`}>
                                <Eye className="h-3.5 w-3.5" /> View Profile
                              </Link>
                            </Button>
                            {!isPreviewMode && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="text-slate-400 hover:text-rose-600"
                                onClick={() => setCandidateToDelete(c)}
                                title="Delete candidate"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Candidate Confirmation Modal */}
      <AnimatePresence>
        {candidateToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              variants={backdropVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
              onClick={() => !deleteMutation.isPending && setCandidateToDelete(null)}
            />
            <motion.div
              variants={modalVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="relative z-10 w-full max-w-md rounded-xl border bg-white p-6 shadow-xl"
            >
              <h3 className="text-lg font-semibold text-slate-900">Delete Candidate</h3>
              <p className="mt-2 text-sm text-slate-600">
                Are you sure you want to delete <strong>{candidateToDelete.full_name}</strong> and their uploaded resume/screening records?
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setCandidateToDelete(null)}
                  disabled={deleteMutation.isPending}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => deleteMutation.mutate(candidateToDelete.id)}
                  disabled={deleteMutation.isPending}
                  className="gap-1.5"
                >
                  {deleteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {deleteMutation.isPending ? "Deleting..." : "Delete Candidate"}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
