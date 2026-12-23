import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Loader2, Play } from "lucide-react";
import { BackButton } from "@/components/ui/back-button";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { SAMPLE_PREVIEW_CANDIDATES, SAMPLE_PREVIEW_JOBS } from "@/lib/samplePreview";
import { Candidate, Job } from "@/types";
import { formatRecommendation, formatScore } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function CandidateDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isPreviewMode } = useAuth();
  const [selectedJobId, setSelectedJobId] = useState("");
  const [screeningError, setScreeningError] = useState("");

  const { data: fetchedCandidate, isLoading } = useQuery<Candidate>({
    queryKey: ["candidate", id],
    queryFn: async () => (await api.get(`/candidates/${id}`)).data,
    enabled: !isPreviewMode,
  });

  const { data: fetchedJobs = [] } = useQuery<Job[]>({
    queryKey: ["jobs"],
    queryFn: async () => (await api.get("/jobs")).data,
    enabled: !isPreviewMode,
  });

  const candidate = isPreviewMode
    ? SAMPLE_PREVIEW_CANDIDATES.find((c) => c.id === id) || SAMPLE_PREVIEW_CANDIDATES[0]
    : fetchedCandidate;
  const jobs = isPreviewMode ? SAMPLE_PREVIEW_JOBS : fetchedJobs;

  useEffect(() => {
    if (!selectedJobId && jobs.length > 0) {
      setSelectedJobId(jobs[0].id);
    }
  }, [jobs, selectedJobId]);

  const runScreening = useMutation({
    mutationFn: async () =>
      (await api.post("/screenings/run", { job_id: selectedJobId, candidate_id: id })).data,
    onSuccess: (screening) => {
      setScreeningError("");
      queryClient.invalidateQueries({ queryKey: ["candidate", id] });
      navigate(`/screenings/${screening.id}`);
    },
    onError: (err: any) => {
      setScreeningError(err?.response?.data?.detail || err?.message || "AI Screening failed.");
    },
  });

  const handleRunScreening = () => {
    setScreeningError("");
    if (isPreviewMode) {
      setScreeningError("AI Screening requires a connected FastAPI + Gemini backend.");
      return;
    }
    if (!selectedJobId) {
      setScreeningError("Please create or select a job first.");
      return;
    }
    if (!latestResume) {
      setScreeningError("This candidate has no uploaded resume to screen.");
      return;
    }
    runScreening.mutate();
  };

  const handleDownload = async (resumeId: string) => {
    const res = await api.get(`/resumes/${resumeId}/download`);
    if (res.data.url) {
      window.open(res.data.url, "_blank");
    }
  };

  if (isLoading || !candidate) {
    return <div className="text-sm text-slate-500">Loading candidate profile...</div>;
  }

  const latestResume = candidate.resumes?.[0];
  const parsed = candidate.parsed_data || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BackButton fallbackTo="/candidates" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{candidate.full_name}</h1>
            <p className="text-sm text-slate-500">
              {candidate.current_title || "Role N/A"} • {candidate.email} • {candidate.total_experience_years} yrs exp
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {latestResume && (
            <Button variant="outline" size="sm" onClick={() => handleDownload(latestResume.id)} className="gap-1.5">
              <Download className="h-4 w-4" /> Download Resume
            </Button>
          )}
          <select
            className="h-9 rounded-md border border-input bg-white px-3 text-sm"
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
          >
            <option value="">Select Job to Screen...</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            disabled={runScreening.isPending}
            onClick={handleRunScreening}
            className="gap-1.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
          >
            {runScreening.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            {runScreening.isPending ? "Screening..." : "Run AI Screening"}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {screeningError && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
          >
            {screeningError}
          </motion.div>
        )}
      </AnimatePresence>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Parsed Profile</TabsTrigger>
          <TabsTrigger value="resume">Raw Resume Text</TabsTrigger>
          <TabsTrigger value="screenings">
            Screenings ({candidate.screenings?.length || 0})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Skills</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
              {(parsed.skills || []).map((s) => (
                <Badge key={s} variant="secondary">{s}</Badge>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Work Experience</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {(parsed.work_experience || []).length > 0 ? (
                (parsed.work_experience || []).map((exp, idx) => (
                  <div key={idx} className="border-l-2 border-primary/40 pl-4">
                    <div className="font-semibold text-slate-900">{exp.role}</div>
                    <div className="text-xs text-slate-500">
                      {exp.company} • {exp.duration}
                    </div>
                    <ul className="mt-1 list-disc pl-4 text-sm text-slate-700">
                      {exp.highlights?.map((h, i) => <li key={i}>{h}</li>)}
                    </ul>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No work experience listed.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Projects</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {(() => {
                const structuredProjects = parsed.projects || [];
                const screeningProjects = (candidate.screenings || [])
                  .flatMap((s) => s.experience_analysis?.projects_and_achievements || [])
                  .filter((p) => p && p !== "Information not available in resume");

                if (structuredProjects.length > 0) {
                  return structuredProjects.map((proj, idx) => (
                    <div key={idx} className="border-l-2 border-purple-400/60 pl-4 space-y-1.5">
                      <div className="font-semibold text-slate-900">{proj.name || `Project ${idx + 1}`}</div>
                      {proj.description && <p className="text-sm text-slate-700">{proj.description}</p>}
                      {proj.technologies && proj.technologies.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {proj.technologies.map((tech) => (
                            <Badge key={tech} variant="outline">{tech}</Badge>
                          ))}
                        </div>
                      )}
                      {proj.highlights && proj.highlights.length > 0 && (
                        <ul className="list-disc pl-4 text-sm text-slate-700">
                          {proj.highlights.map((h, i) => <li key={i}>{h}</li>)}
                        </ul>
                      )}
                    </div>
                  ));
                }

                if (screeningProjects.length > 0) {
                  return (
                    <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                      {Array.from(new Set(screeningProjects)).map((p, idx) => (
                        <li key={idx}>{p}</li>
                      ))}
                    </ul>
                  );
                }

                return <p className="text-sm text-slate-500">No projects</p>;
              })()}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Education</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {(parsed.education || []).map((edu, idx) => (
                <div key={idx}>
                  <span className="font-medium">{edu.degree}</span> {edu.field && `in ${edu.field}`} —{" "}
                  {edu.institution} ({edu.year})
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="resume">
          <Card>
            <CardHeader>
              <CardTitle>{latestResume?.file_name || "No resume uploaded"}</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="max-h-[500px] overflow-auto whitespace-pre-wrap rounded-lg bg-slate-100 p-4 text-xs text-slate-800">
                {latestResume?.raw_text || "No extracted text available."}
              </pre>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="screenings" className="space-y-3">
          {(candidate.screenings || []).map((s) => {
            const rec = formatRecommendation(s.ai_recommendation);
            return (
              <Card key={s.id}>
                <CardContent className="flex items-center justify-between py-4">
                  <div>
                    <Link to={`/screenings/${s.id}`} className="font-medium text-slate-900 hover:text-primary">
                      {s.jobs?.title || "Job Screening"}
                    </Link>
                    <div className="text-xs text-slate-500">Status: {s.status}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${rec.color}`}>
                      {rec.label}
                    </span>
                    <span className="font-bold text-slate-900">{formatScore(s.overall_score)}%</span>
                    <Button size="sm" variant="outline" asChild>
                      <Link to={`/screenings/${s.id}`}>View Report</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>
      </Tabs>
    </div>
  );
}
