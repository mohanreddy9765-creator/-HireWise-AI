import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Loader2, Play, Sparkles, Trophy } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { SAMPLE_PREVIEW_CANDIDATES, SAMPLE_PREVIEW_JOBS } from "@/lib/samplePreview";
import { Candidate, Job } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { isPreviewMode } = useAuth();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [candidateSearch, setCandidateSearch] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const { data: fetchedJob, isLoading } = useQuery<Job>({
    queryKey: ["job", id],
    queryFn: async () => (await api.get(`/jobs/${id}`)).data,
    enabled: !isPreviewMode,
  });

  const { data: fetchedCandidates = [] } = useQuery<Candidate[]>({
    queryKey: ["candidates"],
    queryFn: async () => (await api.get("/candidates")).data,
    enabled: !isPreviewMode,
  });

  const job = isPreviewMode
    ? SAMPLE_PREVIEW_JOBS.find((j) => j.id === id) || SAMPLE_PREVIEW_JOBS[0]
    : fetchedJob;
  const candidates = isPreviewMode ? SAMPLE_PREVIEW_CANDIDATES : fetchedCandidates;

  const batchMutation = useMutation({
    mutationFn: async (candidateIds: string[]) =>
      (await api.post("/screenings/batch", { job_id: id, candidate_ids: candidateIds })).data,
    onSuccess: (res) => {
      setStatusMsg(`Queued ${res.queued} candidate(s) for AI screening. Check Rankings shortly.`);
      setSelectedIds([]);
      queryClient.invalidateQueries({ queryKey: ["rankings", id] });
    },
  });

  const toggleCandidate = (cid: string) => {
    setSelectedIds((prev) =>
      prev.includes(cid) ? prev.filter((x) => x !== cid) : [...prev, cid]
    );
  };

  const filteredCandidates = candidates.filter((c) => {
    if (!candidateSearch.trim()) return true;
    const q = candidateSearch.toLowerCase();
    return (
      c.full_name.toLowerCase().includes(q) ||
      (c.current_title || "").toLowerCase().includes(q) ||
      (c.email || "").toLowerCase().includes(q)
    );
  });

  const eligibleIds = filteredCandidates
    .filter((c) => (c.resumes?.length || 0) > 0)
    .map((c) => c.id);
  const allEligibleSelected =
    eligibleIds.length > 0 && eligibleIds.every((cid) => selectedIds.includes(cid));

  const toggleSelectAll = () => {
    if (allEligibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(eligibleIds);
    }
  };

  if (isLoading || !job) {
    return <div className="text-sm text-slate-500">Loading job details...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/jobs">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{job.title}</h1>
            <p className="text-sm text-slate-500">
              {job.department || "General"} • {job.location} • Min {job.min_experience_years} yrs • {job.education_level}
            </p>
          </div>
        </div>
        <Button asChild className="gap-2">
          <Link to={`/jobs/${job.id}/rankings`}>
            <Trophy className="h-4 w-4" /> View Rankings
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Job Description & Requirements</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="whitespace-pre-line text-sm text-slate-700">{job.description}</p>
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase text-slate-500">Required Skills</div>
            <div className="flex flex-wrap gap-1.5">
              {job.required_skills.map((s) => (
                <Badge key={s}>{s}</Badge>
              ))}
            </div>
          </div>
          {job.preferred_skills.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase text-slate-500">Preferred Skills</div>
              <div className="flex flex-wrap gap-1.5">
                {job.preferred_skills.map((s) => (
                  <Badge key={s} variant="secondary">{s}</Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> Run AI Candidate Screening
            </CardTitle>
            <CardDescription>Select candidates with parsed resumes to screen against this job.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {eligibleIds.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleSelectAll}
                disabled={batchMutation.isPending}
              >
                {allEligibleSelected ? "Deselect All" : `Select All (${eligibleIds.length})`}
              </Button>
            )}
            <Button
              disabled={selectedIds.length === 0 || batchMutation.isPending}
              onClick={() => batchMutation.mutate(selectedIds)}
              className="gap-2 bg-gradient-to-r from-blue-600 to-purple-600 shadow-sm hover:from-blue-700 hover:to-purple-700 hover:shadow-md"
            >
              {batchMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {batchMutation.isPending
                ? "Queueing..."
                : `Screen Selected (${selectedIds.length})`}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <AnimatePresence>
            {statusMsg && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
              >
                {statusMsg}{" "}
                <Link to={`/jobs/${job.id}/rankings`} className="font-semibold underline">
                  Go to Rankings
                </Link>
              </motion.div>
            )}
          </AnimatePresence>
          {candidates.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-500">
              No candidates available.{" "}
              <Link to="/upload" className="text-primary underline">Upload resumes first</Link>.
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-slate-50 px-3 py-2">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    disabled={eligibleIds.length === 0}
                    checked={allEligibleSelected}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <span>
                    {allEligibleSelected
                      ? `All ${eligibleIds.length} eligible selected`
                      : `Select all eligible (${eligibleIds.length})`}
                  </span>
                </label>
                <input
                  type="text"
                  placeholder="Filter candidates..."
                  value={candidateSearch}
                  onChange={(e) => setCandidateSearch(e.target.value)}
                  className="h-8 w-56 rounded-md border border-slate-200 bg-white px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="divide-y rounded-lg border">
                {filteredCandidates.map((c) => {
                const hasResume = (c.resumes?.length || 0) > 0;
                const isSelected = selectedIds.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className={`flex cursor-pointer items-center justify-between p-3 transition ${
                      isSelected ? "bg-blue-50/50" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        disabled={!hasResume}
                        checked={selectedIds.includes(c.id)}
                        onChange={() => toggleCandidate(c.id)}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      <div>
                        <div className="text-sm font-medium text-slate-900">{c.full_name}</div>
                        <div className="text-xs text-slate-500">
                          {c.current_title || "No title"} • {c.total_experience_years} yrs exp
                        </div>
                      </div>
                    </div>
                    <Badge variant={hasResume ? "outline" : "destructive"}>
                      {hasResume ? "Resume Ready" : "No Resume"}
                    </Badge>
                  </label>
                );
              })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
