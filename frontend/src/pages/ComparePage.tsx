import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { MOTION_EASE, staggerContainerVariants, staggerItemVariants } from "@/lib/motion";
import { Candidate, Job, Screening } from "@/types";
import { formatDecision, formatRecommendation, formatScore } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const RADAR_COLORS = [
  "#2563eb",
  "#7c3aed",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
  "#f97316",
  "#6366f1",
  "#14b8a6",
  "#ef4444",
];
const MISSING_TEXT = "Information not available in resume";

function formatVal(val: string | null | undefined): string {
  return val && val.trim() ? val.trim() : MISSING_TEXT;
}

export function ComparePage() {
  const { isPreviewMode } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialJobId = searchParams.get("jobId") || "";
  const initialCandidates = (searchParams.get("candidates") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const [jobId, setJobId] = useState(initialJobId);
  const [selectedCandidates, setSelectedCandidates] = useState<string[]>(initialCandidates);
  const [submittedJobId, setSubmittedJobId] = useState(initialJobId);
  const [submittedCandidates, setSubmittedCandidates] = useState<string[]>(
    initialJobId && initialCandidates.length >= 2 ? initialCandidates : []
  );

  const { data: jobs = [] } = useQuery<Job[]>({
    queryKey: ["jobs"],
    queryFn: async () => (await api.get("/jobs")).data,
    enabled: !isPreviewMode,
  });

  const { data: candidates = [] } = useQuery<Candidate[]>({
    queryKey: ["candidates"],
    queryFn: async () => (await api.get("/candidates")).data,
    enabled: !isPreviewMode,
  });

  const compareQuery = useQuery<Screening[]>({
    queryKey: ["compare", submittedJobId, submittedCandidates],
    queryFn: async () =>
      (
        await api.post("/screenings/compare", {
          job_id: submittedJobId,
          candidate_ids: submittedCandidates,
        })
      ).data,
    enabled: !isPreviewMode && Boolean(submittedJobId) && submittedCandidates.length >= 2,
  });

  const handleCompare = () => {
    setSubmittedJobId(jobId);
    setSubmittedCandidates(selectedCandidates);
    setSearchParams(
      { jobId, candidates: selectedCandidates.join(",") },
      { replace: true }
    );
  };

  const toggleCandidate = (cid: string) => {
    setSelectedCandidates((prev) => {
      if (prev.includes(cid)) return prev.filter((x) => x !== cid);
      if (prev.length >= 10) return prev;
      return [...prev, cid];
    });
  };

  const results = compareQuery.data || [];
  const compareError =
    (compareQuery.error as any)?.response?.data?.detail ||
    (compareQuery.isError ? "Failed to compare candidates." : "");

  const radarData = [
    {
      metric: "Overall",
      ...Object.fromEntries(
        results.map((r) => [r.candidates?.full_name || r.candidate_id, r.overall_score])
      ),
    },
    {
      metric: "Skills",
      ...Object.fromEntries(
        results.map((r) => [r.candidates?.full_name || r.candidate_id, r.skills_score])
      ),
    },
    {
      metric: "Experience",
      ...Object.fromEntries(
        results.map((r) => [r.candidates?.full_name || r.candidate_id, r.experience_score])
      ),
    },
    {
      metric: "Education",
      ...Object.fromEntries(
        results.map((r) => [r.candidates?.full_name || r.candidate_id, r.education_score])
      ),
    },
  ];

  const selectedJob = jobs.find((j) => j.id === jobId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Candidate Comparison</h1>
        <p className="text-sm text-slate-500">
          Compare 2 to 10 screened candidates side-by-side.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Select Job & Candidates (2–10)</CardTitle>
          <CardDescription>
            Choose a job and 2–10 candidates with completed AI screenings ({selectedCandidates.length}/10 selected).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <select
            className="h-10 w-full max-w-md rounded-md border border-input bg-white px-3 text-sm"
            value={jobId}
            onChange={(e) => setJobId(e.target.value)}
          >
            <option value="">Choose a Job...</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-2">
            {candidates.map((c) => {
              const active = selectedCandidates.includes(c.id);
              return (
                <motion.button
                  key={c.id}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  onClick={() => toggleCandidate(c.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? "border-blue-600 bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-sm"
                      : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                  }`}
                >
                  {c.full_name}
                </motion.button>
              );
            })}
          </div>

          <AnimatePresence>
            {compareError && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="text-sm text-rose-600"
              >
                {compareError}
              </motion.p>
            )}
          </AnimatePresence>

          <Button
            disabled={!jobId || selectedCandidates.length < 2 || compareQuery.isFetching}
            onClick={handleCompare}
            className="gap-2 bg-gradient-to-r from-blue-600 to-purple-600 shadow-sm hover:from-blue-700 hover:to-purple-700 hover:shadow-md"
          >
            {compareQuery.isFetching && <Loader2 className="h-4 w-4 animate-spin" />}
            {compareQuery.isFetching ? "Comparing..." : "Compare Candidates"}
          </Button>
        </CardContent>
      </Card>

      {compareQuery.isSuccess && results.length === 0 && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardContent className="py-6 text-sm text-amber-800">
            No completed AI screenings found for the selected candidates on{" "}
            <strong>{selectedJob?.title || "this job"}</strong>. Run AI screening first to compare them.
          </CardContent>
        </Card>
      )}

      {results.length > 0 && (
        <>
          {/* Radar Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Multi-Dimension Radar Comparison</CardTitle>
              <CardDescription>
                Visualizing Overall, Skills, Experience, and Education match scores
              </CardDescription>
            </CardHeader>
            <CardContent className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="metric" />
                  <PolarRadiusAxis domain={[0, 100]} />
                  {results.map((r, idx) => {
                    const name = r.candidates?.full_name || r.candidate_id;
                    return (
                      <Radar
                        key={r.id}
                        name={name}
                        dataKey={name}
                        stroke={RADAR_COLORS[idx % RADAR_COLORS.length]}
                        fill={RADAR_COLORS[idx % RADAR_COLORS.length]}
                        fillOpacity={0.2}
                      />
                    );
                  })}
                  <Legend />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Side-by-Side Comparison Table */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-blue-600" /> Side-by-Side Comparison Matrix
              </CardTitle>
              <CardDescription>
                Job Requirements vs. Candidate Qualifications for {results[0].jobs?.title || selectedJob?.title}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Criteria</th>
                      {results.map((r) => (
                        <th key={r.id} className="px-4 py-3 font-semibold text-slate-900">
                          {r.candidates?.full_name || MISSING_TEXT}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-700">Email</td>
                      {results.map((r) => (
                        <td key={r.id} className="px-4 py-3 text-slate-600">
                          {formatVal(r.candidates?.email)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-700">Current / Previous Role</td>
                      {results.map((r) => (
                        <td key={r.id} className="px-4 py-3 text-slate-600">
                          {formatVal(r.candidates?.current_title)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-700">
                        Experience (Req: {results[0].jobs?.min_experience_years ?? 0} yrs)
                      </td>
                      {results.map((r) => (
                        <td key={r.id} className="px-4 py-3 text-slate-700">
                          {r.candidates?.total_experience_years !== undefined &&
                          r.candidates?.total_experience_years !== null
                            ? `${r.candidates.total_experience_years} yrs total (${
                                r.experience_analysis?.estimated_relevant_years ?? 0
                              } yrs relevant)`
                            : MISSING_TEXT}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-700">
                        Education (Req: {results[0].jobs?.education_level || "Any"})
                      </td>
                      {results.map((r) => (
                        <td key={r.id} className="px-4 py-3 text-slate-600">
                          {formatVal(
                            r.education_analysis?.highest_degree || r.candidates?.education_summary
                          )}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-700">Overall Match Score</td>
                      {results.map((r) => (
                        <td key={r.id} className="px-4 py-3 font-bold text-blue-600">
                          {formatScore(r.overall_score)}%
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-700">AI Recommendation</td>
                      {results.map((r) => {
                        const rec = formatRecommendation(r.ai_recommendation);
                        return (
                          <td key={r.id} className="px-4 py-3">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${rec.color}`}
                            >
                              {rec.label}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                    <tr>
                      <td className="px-4 py-3 font-medium text-slate-700">Recruiter Decision</td>
                      {results.map((r) => {
                        const dec = formatDecision(r.human_decision);
                        return (
                          <td key={r.id} className="px-4 py-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${dec.color}`}
                            >
                              {dec.label}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Individual Detailed Candidate Evaluation Sections */}
          <motion.div
            variants={staggerContainerVariants}
            initial="initial"
            animate="animate"
            className="space-y-6"
          >
            {results.map((r) => {
              const rec = formatRecommendation(r.ai_recommendation);
              const dec = formatDecision(r.human_decision);
              const cand = r.candidates || {};
              const job = r.jobs || selectedJob;
              const candSkills = cand.parsed_data?.skills || [];
              const reqSkills = job?.required_skills || [];
              const matchedSkills = r.skills_analysis?.matched_required_skills || [];
              const missingSkills = r.skills_analysis?.missing_required_skills || [];
              const selectionReasons =
                r.selection_reasons || r.experience_analysis?.selection_reasons || r.strengths || [];
              const rejectionReasons =
                r.rejection_reasons || r.experience_analysis?.rejection_reasons || r.gaps || [];
              const projects =
                r.projects_and_achievements ||
                r.experience_analysis?.projects_and_achievements ||
                [];
              const isRejected =
                r.human_decision === "rejected" || r.ai_recommendation === "low_match";

              return (
                <motion.div
                  key={r.id}
                  variants={staggerItemVariants}
                  transition={{ duration: 0.3, ease: MOTION_EASE }}
                >
                <Card className="overflow-hidden border-slate-200 shadow-sm hover:shadow-md">
                  <CardHeader className="border-b bg-slate-50/70">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <CardTitle className="text-xl text-slate-900">
                          {cand.full_name || MISSING_TEXT}
                        </CardTitle>
                        <CardDescription className="mt-1">
                          {formatVal(cand.current_title)} • {formatVal(cand.email)} •{" "}
                          {cand.total_experience_years ?? 0} yrs total experience
                        </CardDescription>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-bold text-blue-700">
                          Match: {formatScore(r.overall_score)}%
                        </div>
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-semibold ${rec.color}`}
                        >
                          AI: {rec.label}
                        </span>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${dec.color}`}
                        >
                          Recruiter: {dec.label}
                        </span>
                        <Button size="sm" variant="outline" asChild className="gap-1">
                          <Link to={`/screenings/${r.id}`}>
                            Full Report <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-6 pt-6">
                    {/* Decision Summary */}
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="rounded-lg border bg-slate-50/50 p-4 text-xs space-y-1.5">
                        <div className="font-semibold uppercase text-slate-500">
                          Candidate Snapshot
                        </div>
                        <div>
                          <strong>Email:</strong> {formatVal(cand.email)}
                        </div>
                        <div>
                          <strong>Role:</strong> {formatVal(cand.current_title)}
                        </div>
                        <div>
                          <strong>Experience:</strong>{" "}
                          {cand.total_experience_years !== undefined
                            ? `${cand.total_experience_years} yrs`
                            : MISSING_TEXT}
                        </div>
                        <div>
                          <strong>Education:</strong>{" "}
                          {formatVal(
                            r.education_analysis?.highest_degree || cand.education_summary
                          )}
                        </div>
                        <div className="pt-1">
                          <strong>Skills:</strong>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {candSkills.length > 0 ? (
                              candSkills.slice(0, 6).map((s) => (
                                <Badge key={s} variant="secondary">
                                  {s}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-slate-500">{MISSING_TEXT}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-lg border bg-white p-4 text-xs space-y-2 md:col-span-2">
                        <div className="flex items-center gap-1.5 font-semibold uppercase text-slate-500">
                          <ShieldCheck className="h-4 w-4 text-blue-600" /> AI & Recruiter Summary
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="rounded-md border bg-slate-50 p-2.5">
                            <div className="text-[11px] font-semibold text-slate-500">
                              AI Recommendation
                            </div>
                            <div className="mt-1 font-semibold text-slate-900">{rec.label}</div>
                          </div>
                          <div className="rounded-md border bg-slate-50 p-2.5">
                            <div className="text-[11px] font-semibold text-slate-500">
                              Recruiter Decision
                            </div>
                            <div className="mt-1 font-semibold text-slate-900">{dec.label}</div>
                            {r.human_notes && (
                              <div className="mt-1 text-slate-600">Notes: {r.human_notes}</div>
                            )}
                          </div>
                        </div>
                        <p className="leading-relaxed text-slate-700">
                          {r.ai_summary || MISSING_TEXT}
                        </p>
                      </div>
                    </div>

                    {/* Selection vs. Rejection Reasons (concise top points) */}
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4">
                        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-800">
                          <CheckCircle2 className="h-4 w-4" />
                          Reasons for Selection
                        </div>
                        <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                          {selectionReasons.length > 0 ? (
                            selectionReasons.slice(0, 4).map((reason, idx) => <li key={idx}>{reason}</li>)
                          ) : (
                            <li>{MISSING_TEXT}</li>
                          )}
                        </ul>
                        {projects.length > 0 && projects[0] !== MISSING_TEXT && (
                          <div className="mt-3 border-t border-emerald-200/60 pt-2">
                            <div className="mb-1 flex items-center gap-1 text-xs font-semibold text-emerald-800">
                              <Award className="h-3.5 w-3.5" /> Key Projects & Achievements
                            </div>
                            <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                              {projects.slice(0, 3).map((p, idx) => (
                                <li key={idx}>{p}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      <div
                        className={`rounded-lg border p-4 ${
                          isRejected
                            ? "border-rose-300 bg-rose-50/60"
                            : "border-amber-200 bg-amber-50/40"
                        }`}
                      >
                        <div
                          className={`mb-2 flex items-center gap-2 text-sm font-semibold ${
                            isRejected ? "text-rose-800" : "text-amber-800"
                          }`}
                        >
                          {isRejected ? (
                            <XCircle className="h-4 w-4" />
                          ) : (
                            <AlertTriangle className="h-4 w-4" />
                          )}
                          Reasons for Rejection / Gaps
                        </div>
                        <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                          {rejectionReasons.length > 0 ? (
                            rejectionReasons.slice(0, 4).map((reason, idx) => <li key={idx}>{reason}</li>)
                          ) : (
                            <li>No major gaps identified.</li>
                          )}
                        </ul>
                      </div>
                    </div>

                    {/* D. Job Description Matching Breakdown */}
                    <div className="rounded-lg border p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <div className="text-sm font-semibold text-slate-900">
                          Job Description Matching ({job?.title || "Selected Job"})
                        </div>
                        <span className="text-xs font-semibold text-blue-700">
                          Overall Job Match: {formatScore(r.overall_score)}%
                        </span>
                      </div>

                      <div className="grid gap-4 md:grid-cols-3 text-xs">
                        <div className="space-y-2">
                          <div className="font-semibold text-slate-700">
                            Skills ({formatScore(r.skills_score)}%)
                          </div>
                          <Progress value={r.skills_score} />
                          <div>
                            <span className="font-medium text-slate-600">JD Required:</span>{" "}
                            {reqSkills.length > 0 ? reqSkills.join(", ") : "None specified"}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {matchedSkills.map((s) => (
                              <Badge key={s} className="bg-emerald-100 text-emerald-800">
                                ✓ {s}
                              </Badge>
                            ))}
                            {missingSkills.map((s) => (
                              <Badge key={s} variant="destructive">
                                ✗ {s}
                              </Badge>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="font-semibold text-slate-700">
                            Experience ({formatScore(r.experience_score)}%)
                          </div>
                          <Progress value={r.experience_score} />
                          <div>
                            <strong>Required:</strong> {job?.min_experience_years ?? 0} yrs
                          </div>
                          <div>
                            <strong>Available:</strong> {cand.total_experience_years ?? 0} yrs total (
                            {r.experience_analysis?.estimated_relevant_years ?? 0} yrs relevant)
                          </div>
                          <p className="text-slate-600">
                            {r.experience_analysis?.rationale || MISSING_TEXT}
                          </p>
                        </div>

                        <div className="space-y-2">
                          <div className="font-semibold text-slate-700">
                            Education ({formatScore(r.education_score)}%)
                          </div>
                          <Progress value={r.education_score} />
                          <div>
                            <strong>Required:</strong> {job?.education_level || "Any"}
                          </div>
                          <div>
                            <strong>Candidate:</strong>{" "}
                            {formatVal(
                              r.education_analysis?.highest_degree || cand.education_summary
                            )}
                          </div>
                          <p className="text-slate-600">
                            {r.education_analysis?.rationale || MISSING_TEXT}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                </motion.div>
              );
            })}
          </motion.div>
        </>
      )}
    </div>
  );
}
