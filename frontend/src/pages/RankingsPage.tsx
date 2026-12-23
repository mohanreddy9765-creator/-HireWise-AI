import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, RefreshCw, Trophy } from "lucide-react";
import { api } from "@/lib/api";
import { tableRowVariants } from "@/lib/motion";
import { Job, Screening } from "@/types";
import { formatDecision, formatRecommendation, formatScore } from "@/lib/utils";
import { SkeletonBlock } from "@/components/motion/MotionPrimitives";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function RankingsPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data: job } = useQuery<Job>({
    queryKey: ["job", id],
    queryFn: async () => (await api.get(`/jobs/${id}`)).data,
  });

  const { data: rankings = [], isLoading, refetch } = useQuery<Screening[]>({
    queryKey: ["rankings", id],
    queryFn: async () => (await api.get(`/jobs/${id}/rankings`)).data,
    refetchInterval: 5000,
  });

  const decisionMutation = useMutation({
    mutationFn: async ({ screeningId, decision }: { screeningId: string; decision: string }) =>
      api.patch(`/screenings/${screeningId}/decision`, {
        human_decision: decision,
        human_notes: `Updated from rankings leaderboard`,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rankings", id] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link to={`/jobs/${id}`}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
              <Trophy className="h-6 w-6 text-amber-500" /> Candidate Rankings
            </h1>
            <p className="text-sm text-slate-500">{job?.title || "Job"} — Weighted AI Leaderboard</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-1.5">
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ranked Candidates ({rankings.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3 py-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <SkeletonBlock key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : rankings.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No completed screenings for this job yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 pr-4">Rank</th>
                    <th className="py-3 pr-4">Candidate</th>
                    <th className="py-3 pr-4">Overall</th>
                    <th className="py-3 pr-4">Skills</th>
                    <th className="py-3 pr-4">Exp</th>
                    <th className="py-3 pr-4">Edu</th>
                    <th className="py-3 pr-4">AI Advisory</th>
                    <th className="py-3 pr-4">Human Decision</th>
                    <th className="py-3">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rankings.map((r, index) => {
                    const rec = formatRecommendation(r.ai_recommendation);
                    const dec = formatDecision(r.human_decision);
                    return (
                      <motion.tr
                        key={r.id}
                        variants={tableRowVariants}
                        initial="initial"
                        animate="animate"
                        transition={{ delay: Math.min(index * 0.03, 0.3) }}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        <td className="py-3 pr-4 font-bold text-slate-700">#{index + 1}</td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900">
                            {r.candidates?.full_name || "Candidate"}
                          </div>
                          <div className="text-xs text-slate-500">{r.candidates?.current_title}</div>
                        </td>
                        <td className="py-3 pr-4 font-bold text-primary">{formatScore(r.overall_score)}%</td>
                        <td className="py-3 pr-4">{formatScore(r.skills_score)}%</td>
                        <td className="py-3 pr-4">{formatScore(r.experience_score)}%</td>
                        <td className="py-3 pr-4">{formatScore(r.education_score)}%</td>
                        <td className="py-3 pr-4">
                          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${rec.color}`}>
                            {rec.label}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          <select
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${dec.color}`}
                            value={r.human_decision}
                            onChange={(e) =>
                              decisionMutation.mutate({ screeningId: r.id, decision: e.target.value })
                            }
                          >
                            <option value="pending_review">Pending Review</option>
                            <option value="shortlisted">Shortlisted</option>
                            <option value="interview">Interview</option>
                            <option value="hold">On Hold</option>
                            <option value="rejected">Rejected</option>
                          </select>
                        </td>
                        <td className="py-3">
                          <Button size="sm" variant="outline" asChild>
                            <Link to={`/screenings/${r.id}`}>Report</Link>
                          </Button>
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
    </div>
  );
}
