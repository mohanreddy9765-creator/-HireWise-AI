import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, CheckCircle2, HelpCircle, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { staggerContainerVariants, staggerItemVariants } from "@/lib/motion";
import { Screening } from "@/types";
import { formatDecision, formatRecommendation, formatScore } from "@/lib/utils";
import { AnimatedNumber, SkeletonBlock } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

export function ScreeningReportPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [decision, setDecision] = useState("pending_review");
  const [notes, setNotes] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  const { data: report, isLoading } = useQuery<Screening>({
    queryKey: ["screening", id],
    queryFn: async () => (await api.get(`/screenings/${id}`)).data,
  });

  useEffect(() => {
    if (report) {
      setDecision(report.human_decision);
      setNotes(report.human_notes || "");
    }
  }, [report]);

  const decisionMutation = useMutation({
    mutationFn: async () =>
      (await api.patch(`/screenings/${id}/decision`, { human_decision: decision, human_notes: notes })).data,
    onSuccess: () => {
      setSavedMsg("Recruiter decision saved and logged to history.");
      queryClient.invalidateQueries({ queryKey: ["screening", id] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      queryClient.invalidateQueries({ queryKey: ["history"] });
    },
  });

  if (isLoading || !report) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-12 w-72" />
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
        <SkeletonBlock className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  const rec = formatRecommendation(report.ai_recommendation);
  const dec = formatDecision(report.human_decision);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link to={`/jobs/${report.job_id}/rankings`}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Screening Report: {report.candidates?.full_name || "Candidate"}
            </h1>
            <p className="text-sm text-slate-500">
              Role: {report.jobs?.title} • Model: {report.model_used || "Gemini"} • {report.processing_time_ms} ms
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${rec.color}`}>
            AI Advisory: {rec.label}
          </span>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${dec.color}`}>
            Recruiter: {dec.label}
          </span>
        </div>
      </div>

      {/* Score Overview */}
      <motion.div
        variants={staggerContainerVariants}
        initial="initial"
        animate="animate"
        className="grid gap-4 md:grid-cols-4"
      >
        <motion.div variants={staggerItemVariants}>
          <Card className="hover:shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-slate-500">Overall Match</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-3xl font-bold text-primary">
                <AnimatedNumber value={Math.round(report.overall_score || 0)} suffix="%" />
              </div>
              <Progress value={report.overall_score} />
            </CardContent>
          </Card>
        </motion.div>
        <motion.div variants={staggerItemVariants}>
          <Card className="hover:shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-slate-500">Skills Match</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-2xl font-bold">
                <AnimatedNumber value={Math.round(report.skills_score || 0)} suffix="%" />
              </div>
              <Progress value={report.skills_score} />
            </CardContent>
          </Card>
        </motion.div>
        <motion.div variants={staggerItemVariants}>
          <Card className="hover:shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-slate-500">Experience Fit</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-2xl font-bold">
                <AnimatedNumber value={Math.round(report.experience_score || 0)} suffix="%" />
              </div>
              <Progress value={report.experience_score} />
            </CardContent>
          </Card>
        </motion.div>
        <motion.div variants={staggerItemVariants}>
          <Card className="hover:shadow-md">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-slate-500">Education Fit</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-2xl font-bold">
                <AnimatedNumber value={Math.round(report.education_score || 0)} suffix="%" />
              </div>
              <Progress value={report.education_score} />
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>

      {/* Explainable Tabs */}
      <Tabs defaultValue="summary">
        <TabsList>
          <TabsTrigger value="summary">Executive Summary</TabsTrigger>
          <TabsTrigger value="skills">Skills Matching</TabsTrigger>
          <TabsTrigger value="experience">Experience Analysis</TabsTrigger>
          <TabsTrigger value="education">Education Analysis</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>AI Screening Summary</CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-relaxed text-slate-700">
              {report.ai_summary}
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" /> Key Strengths
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                  {report.strengths.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-amber-700">
                  <XCircle className="h-4 w-4" /> Identified Gaps
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                  {report.gaps.map((g, i) => <li key={i}>{g}</li>)}
                </ul>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-primary" /> Suggested Interview Questions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
                {report.interview_questions.map((q, i) => <li key={i}>{q}</li>)}
              </ol>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="skills">
          <Card>
            <CardHeader>
              <CardTitle>Skills Matching Breakdown</CardTitle>
              <CardDescription>{report.skills_analysis?.rationale}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="mb-2 text-xs font-semibold uppercase text-emerald-700">Matched Required Skills</div>
                <div className="flex flex-wrap gap-1.5">
                  {(report.skills_analysis?.matched_required_skills || []).map((s) => (
                    <Badge key={s} className="bg-emerald-100 text-emerald-800">{s}</Badge>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 text-xs font-semibold uppercase text-rose-700">Missing Required Skills</div>
                <div className="flex flex-wrap gap-1.5">
                  {(report.skills_analysis?.missing_required_skills || []).map((s) => (
                    <Badge key={s} variant="destructive">{s}</Badge>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 text-xs font-semibold uppercase text-blue-700">Transferable / Preferred Skills</div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    ...(report.skills_analysis?.matched_preferred_skills || []),
                    ...(report.skills_analysis?.transferable_skills || []),
                  ].map((s) => (
                    <Badge key={s} variant="secondary">{s}</Badge>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 text-xs font-semibold uppercase text-slate-500">Resume Evidence</div>
                <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                  {(report.skills_analysis?.evidence || []).map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="experience">
          <Card>
            <CardHeader>
              <CardTitle>Experience Analysis</CardTitle>
              <CardDescription>{report.experience_analysis?.rationale}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <strong>Estimated Relevant Years:</strong>{" "}
                {report.experience_analysis?.estimated_relevant_years ?? 0} yrs
              </div>
              <div>
                <strong>Seniority Alignment:</strong>{" "}
                {report.experience_analysis?.seniority_alignment || "N/A"}
              </div>
              <div>
                <strong>Relevant Roles:</strong>{" "}
                {(report.experience_analysis?.relevant_roles || []).join(", ") || "None"}
              </div>
              <div>
                <div className="mb-1 font-semibold">Evidence:</div>
                <ul className="list-disc space-y-1 pl-5 text-slate-700">
                  {(report.experience_analysis?.evidence || []).map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="education">
          <Card>
            <CardHeader>
              <CardTitle>Education & Certifications Analysis</CardTitle>
              <CardDescription>{report.education_analysis?.rationale}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <strong>Highest Degree:</strong> {report.education_analysis?.highest_degree || "N/A"}
              </div>
              <div>
                <strong>Meets Job Requirement:</strong>{" "}
                {report.education_analysis?.meets_requirement ? "Yes" : "No / Partial"}
              </div>
              <div>
                <strong>Certifications:</strong>{" "}
                {(report.education_analysis?.relevant_certifications || []).join(", ") || "None listed"}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Human-in-the-Loop Decision Panel */}
      <Card className="border-primary/30 bg-blue-50/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" /> Human-in-the-Loop Recruiter Decision
          </CardTitle>
          <CardDescription>
            AI provides advisory insights only. Final hiring and progression decisions are made by you.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Recruiter Decision</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
                value={decision}
                onChange={(e) => setDecision(e.target.value)}
              >
                <option value="pending_review">Pending Review</option>
                <option value="shortlisted">Shortlisted</option>
                <option value="interview">Move to Interview</option>
                <option value="hold">On Hold</option>
                <option value="rejected">Not Selected (Rejected)</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Review Notes</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add rationale, interview feedback, or next steps..."
            />
          </div>
          <AnimatePresence>
            {savedMsg && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="text-sm font-medium text-emerald-700"
              >
                {savedMsg}
              </motion.p>
            )}
          </AnimatePresence>
          <Button
            onClick={() => decisionMutation.mutate()}
            disabled={decisionMutation.isPending}
            className="gap-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
          >
            {decisionMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {decisionMutation.isPending ? "Saving..." : "Save Recruiter Decision"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
