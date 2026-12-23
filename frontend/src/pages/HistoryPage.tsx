import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { tableRowVariants } from "@/lib/motion";
import { formatDecision } from "@/lib/utils";
import { SkeletonBlock } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function HistoryPage() {
  const { data: history = [], isLoading } = useQuery({
    queryKey: ["history"],
    queryFn: async () => (await api.get("/history")).data,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Screening History</h1>
        <p className="text-sm text-slate-500">Audit trail of AI screening runs and recruiter decisions.</p>
      </div>

      <Card className="hover:shadow-md">
        <CardHeader>
          <CardTitle>Audit Log</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3 py-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonBlock key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : history.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">No screening activity logged yet.</div>
          ) : (
            <div className="relative space-y-1 pl-4 before:absolute before:bottom-3 before:left-1.5 before:top-3 before:w-px before:bg-slate-200">
              {history.map((item: any, idx: number) => {
                const dec = formatDecision(item.new_decision);
                return (
                  <motion.div
                    key={item.id}
                    variants={tableRowVariants}
                    initial="initial"
                    animate="animate"
                    transition={{ delay: Math.min(idx * 0.03, 0.3) }}
                    className="relative flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-3 text-sm transition-colors hover:bg-slate-50"
                  >
                    <span
                      className={`absolute -left-[13px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full ring-4 ring-white ${
                        item.action_type === "ai_screened" ? "bg-purple-500" : "bg-blue-600"
                      }`}
                    />
                    <div>
                      <div className="font-medium text-slate-900">
                        {item.screenings?.candidates?.full_name || "Candidate"} —{" "}
                        <span className="text-slate-600">{item.screenings?.jobs?.title || "Job"}</span>
                      </div>
                      <div className="text-xs text-slate-500">{item.notes}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="outline">
                        {item.action_type === "ai_screened" ? "AI Screened" : "Decision Updated"}
                      </Badge>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${dec.color}`}>
                        {dec.label}
                      </span>
                      {item.screening_id && (
                        <Link
                          to={`/screenings/${item.screening_id}`}
                          className="text-xs font-medium text-blue-600 transition-colors hover:text-blue-700 hover:underline"
                        >
                          View Report
                        </Link>
                      )}
                      <span className="text-xs tabular-nums text-slate-400">
                        {new Date(item.created_at).toLocaleString()}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
