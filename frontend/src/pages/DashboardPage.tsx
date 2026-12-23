import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Briefcase,
  CheckCircle2,
  Clock,
  FileCheck,
  FileText,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { SAMPLE_PREVIEW_CANDIDATES, SAMPLE_PREVIEW_JOBS } from "@/lib/samplePreview";
import { MOTION_EASE, staggerContainerVariants, staggerItemVariants } from "@/lib/motion";
import { formatDecision, formatRecommendation, formatScore } from "@/lib/utils";
import { AnimatedNumber, SkeletonBlock } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const PIE_COLORS = ["#2563eb", "#7c3aed", "#f59e0b", "#ef4444"];

export function DashboardPage() {
  const { isPreviewMode } = useAuth();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: async () => (await api.get("/dashboard/stats")).data,
    enabled: !isPreviewMode,
  });

  const { data: jobs = [] } = useQuery({
    queryKey: ["jobs"],
    queryFn: async () => (await api.get("/jobs")).data,
    enabled: !isPreviewMode,
  });

  const { data: candidates = [] } = useQuery({
    queryKey: ["candidates"],
    queryFn: async () => (await api.get("/candidates")).data,
    enabled: !isPreviewMode,
  });

  if (!isPreviewMode && isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <SkeletonBlock className="h-7 w-56" />
            <SkeletonBlock className="h-4 w-80" />
          </div>
          <div className="flex gap-3">
            <SkeletonBlock className="h-10 w-28" />
            <SkeletonBlock className="h-10 w-32" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <SkeletonBlock className="h-80 w-full rounded-xl" />
          <SkeletonBlock className="h-80 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (!isPreviewMode && error) {
    const errDetail =
      (error as any)?.response?.data?.detail ||
      (error as any)?.message ||
      "Unknown network error";
    return (
      <Card className="border-rose-200 bg-rose-50">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6 text-sm text-rose-700">
          <div>
            Could not load dashboard metrics ({errDetail}). If the Render free-tier backend is waking up, wait a few seconds and retry.
          </div>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const displayJobs = isPreviewMode ? SAMPLE_PREVIEW_JOBS : jobs;
  const displayCandidates = isPreviewMode ? SAMPLE_PREVIEW_CANDIDATES : candidates;
  const resumesUploadedCount = displayCandidates.reduce(
    (acc: number, c: any) => acc + (c.resumes?.length || 0),
    0
  );

  const kpis = isPreviewMode
    ? {
        total_jobs: displayJobs.length,
        open_jobs: displayJobs.filter((j: any) => j.status === "open").length,
        total_candidates: displayCandidates.length,
        resumes_uploaded: resumesUploadedCount,
        total_screenings: 0,
        shortlisted_count: 0,
        average_score: 0,
      }
    : {
        ...(data?.kpis || {}),
        resumes_uploaded: resumesUploadedCount,
      };

  const recDist = data?.recommendation_distribution || [
    { name: "Strong Match", value: 0 },
    { name: "Potential Match", value: 0 },
    { name: "Needs Review", value: 0 },
    { name: "Low Match", value: 0 },
  ];
  const decDist = data?.decision_distribution || [
    { name: "Pending Review", value: 0 },
    { name: "Shortlisted", value: 0 },
    { name: "Interview", value: 0 },
    { name: "On Hold", value: 0 },
    { name: "Rejected", value: 0 },
  ];
  const recentScreenings = data?.recent_screenings || [];

  const kpiCards = [
    {
      label: "Total Jobs",
      value: Number(kpis.total_jobs ?? 0),
      sub: `${kpis.open_jobs ?? 0} currently open`,
      icon: Briefcase,
      iconColor: "text-blue-600",
      accentBg: "bg-blue-50",
    },
    {
      label: "Total Candidates",
      value: Number(kpis.total_candidates ?? 0),
      sub: "Active profiles",
      icon: Users,
      iconColor: "text-purple-600",
      accentBg: "bg-purple-50",
    },
    {
      label: "Resumes Uploaded",
      value: Number(kpis.resumes_uploaded ?? 0),
      sub: "PDF & DOCX parsed",
      icon: FileText,
      iconColor: "text-blue-600",
      accentBg: "bg-blue-50",
    },
    {
      label: "Candidates Screened",
      value: Number(kpis.total_screenings ?? 0),
      sub: `Avg score: ${kpis.average_score ?? 0}%`,
      icon: FileCheck,
      iconColor: "text-purple-600",
      accentBg: "bg-purple-50",
    },
    {
      label: "Shortlisted for Review",
      value: Number(kpis.shortlisted_count ?? 0),
      sub: "Human-reviewed",
      icon: Clock,
      iconColor: "text-emerald-600",
      accentBg: "bg-emerald-50",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Recruitment Dashboard</h1>
          <p className="text-sm text-slate-500">
            Overview of job openings, candidate resumes, AI screenings, and human reviews.
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" asChild>
            <Link to="/jobs/new">Create Job</Link>
          </Button>
          <Button asChild className="bg-gradient-to-r from-blue-600 to-purple-600 shadow-sm hover:from-blue-700 hover:to-purple-700 hover:shadow-md">
            <Link to="/upload">Upload Resumes</Link>
          </Button>
        </div>
      </div>

      {/* 5 Required KPI Cards with staggered entrance */}
      <motion.div
        variants={staggerContainerVariants}
        initial="initial"
        animate="animate"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.label}
              variants={staggerItemVariants}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2, ease: MOTION_EASE }}
            >
              <Card className="group h-full border-slate-200/80 hover:border-blue-200/90 hover:shadow-md">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {item.label}
                  </CardTitle>
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${item.accentBg} transition-transform duration-200 group-hover:scale-110`}
                  >
                    <Icon className={`h-4 w-4 ${item.iconColor}`} />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-slate-900">
                    <AnimatedNumber value={item.value} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{item.sub}</p>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Candidate Screening Charts */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.15, ease: MOTION_EASE }}
        className="grid gap-6 lg:grid-cols-2"
      >
        <Card className="hover:shadow-md">
          <CardHeader>
            <CardTitle>Candidate Screening Chart (Match Tiers)</CardTitle>
            <CardDescription>AI advisory match distribution across completed screenings</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={recDist}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label
                  isAnimationActive
                  animationDuration={650}
                >
                  {recDist.map((_: unknown, idx: number) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md">
          <CardHeader>
            <CardTitle>Recruiter Review Pipeline</CardTitle>
            <CardDescription>Human-in-the-loop candidate decision breakdown</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={decDist}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Bar
                  dataKey="value"
                  fill="#7c3aed"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive
                  animationDuration={650}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </motion.div>

      {/* Recent Candidates & Recent Job Openings */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.22, ease: MOTION_EASE }}
        className="grid gap-6 lg:grid-cols-2"
      >
        <Card className="hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Candidates</CardTitle>
              <CardDescription>
                {isPreviewMode ? "Sample preview candidates" : "Latest parsed candidate profiles"}
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/candidates">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {displayCandidates.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No candidates uploaded yet.</p>
            ) : (
              <div className="divide-y">
                {displayCandidates.slice(0, 5).map((c: any) => (
                  <div
                    key={c.id}
                    className="-mx-2 flex items-center justify-between rounded-lg px-2 py-3 transition-colors hover:bg-slate-50"
                  >
                    <div>
                      <Link
                        to={`/candidates/${c.id}`}
                        className="font-medium text-slate-900 transition-colors hover:text-blue-600"
                      >
                        {c.full_name}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {c.current_title || "Role N/A"} • {c.total_experience_years} yrs exp
                      </div>
                    </div>
                    <div className="flex gap-1">
                      {(c.parsed_data?.skills || []).slice(0, 2).map((s: string) => (
                        <Badge key={s} variant="secondary">{s}</Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Job Openings</CardTitle>
              <CardDescription>
                {isPreviewMode ? "Sample preview jobs" : "Active positions open for screening"}
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/jobs">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {displayJobs.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No job openings yet.</p>
            ) : (
              <div className="divide-y">
                {displayJobs.slice(0, 5).map((j: any) => (
                  <div
                    key={j.id}
                    className="-mx-2 flex items-center justify-between rounded-lg px-2 py-3 transition-colors hover:bg-slate-50"
                  >
                    <div>
                      <Link
                        to={`/jobs/${j.id}`}
                        className="font-medium text-slate-900 transition-colors hover:text-blue-600"
                      >
                        {j.title}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {j.department || "General"} • {j.location}
                      </div>
                    </div>
                    <Badge variant={j.status === "open" ? "default" : "secondary"}>{j.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Recent Screening Activity */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.28, ease: MOTION_EASE }}
      >
        <Card className="hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Screening Activity</CardTitle>
              <CardDescription>Latest AI evaluations and recruiter review statuses</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/screenings">View All Results</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentScreenings.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                {isPreviewMode
                  ? "No AI screening results in preview mode. Connect FastAPI + Gemini to run live screenings."
                  : "No screenings yet. Create a job and upload resumes to run your first AI screening."}
              </p>
            ) : (
              <div className="divide-y">
                {recentScreenings.map((item: any) => {
                  const rec = formatRecommendation(item.ai_recommendation);
                  const dec = formatDecision(item.human_decision);
                  return (
                    <div
                      key={item.id}
                      className="-mx-2 flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-3 transition-colors hover:bg-slate-50"
                    >
                      <div>
                        <Link
                          to={`/screenings/${item.id}`}
                          className="font-medium text-slate-900 transition-colors hover:text-blue-600"
                        >
                          {item.candidates?.full_name || "Candidate"}
                        </Link>
                        <div className="text-xs text-slate-500">
                          {item.jobs?.title || "Job"} • {item.candidates?.current_title || "Role N/A"}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${rec.color}`}>
                          {rec.label}
                        </span>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${dec.color}`}>
                          {dec.label}
                        </span>
                        <div className="flex items-center gap-1 text-sm font-semibold text-slate-900">
                          <CheckCircle2 className="h-4 w-4 text-blue-600" />
                          {formatScore(item.overall_score)}%
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
