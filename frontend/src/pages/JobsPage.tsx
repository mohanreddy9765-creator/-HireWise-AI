import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Briefcase, Loader2, MapPin, Plus, Trash2, Trophy } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { SAMPLE_PREVIEW_JOBS } from "@/lib/samplePreview";
import {
  backdropVariants,
  modalVariants,
  MOTION_EASE,
  staggerContainerVariants,
  staggerItemVariants,
} from "@/lib/motion";
import { Job } from "@/types";
import { SkeletonBlock } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function JobsPage() {
  const queryClient = useQueryClient();
  const { isPreviewMode } = useAuth();
  const [jobToDelete, setJobToDelete] = useState<Job | null>(null);

  const { data: jobs = [], isLoading } = useQuery<Job[]>({
    queryKey: ["jobs"],
    queryFn: async () => (await api.get("/jobs")).data,
    enabled: !isPreviewMode,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/jobs/${id}`),
    onSuccess: () => {
      setJobToDelete(null);
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
  });

  const displayJobs = isPreviewMode ? SAMPLE_PREVIEW_JOBS : jobs;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Jobs Management</h1>
          <p className="text-sm text-slate-500">
            Manage open positions, required skills, and candidate rankings.
          </p>
        </div>
        <Button asChild className="gap-2 bg-gradient-to-r from-blue-600 to-purple-600 shadow-sm hover:from-blue-700 hover:to-purple-700 hover:shadow-md">
          <Link to="/jobs/new">
            <Plus className="h-4 w-4" /> Create Job
          </Link>
        </Button>
      </div>

      {!isPreviewMode && isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-48 w-full rounded-xl" />
          ))}
        </div>
      ) : displayJobs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-500">
            No jobs created yet. Click <strong>Create Job</strong> to add your first role.
          </CardContent>
        </Card>
      ) : (
        <motion.div
          variants={staggerContainerVariants}
          initial="initial"
          animate="animate"
          className="grid gap-4 md:grid-cols-2"
        >
          {displayJobs.map((job) => (
            <motion.div
              key={job.id}
              variants={staggerItemVariants}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2, ease: MOTION_EASE }}
            >
              <Card className="flex h-full flex-col justify-between hover:border-blue-200/90 hover:shadow-md">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg">
                        <Link to={`/jobs/${job.id}`} className="transition-colors hover:text-blue-600">
                          {job.title}
                        </Link>
                      </CardTitle>
                      <CardDescription className="mt-1 flex items-center gap-3">
                        <span className="inline-flex items-center gap-1">
                          <Briefcase className="h-3.5 w-3.5" /> {job.department || "General"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" /> {job.location}
                        </span>
                      </CardDescription>
                    </div>
                    <Badge variant={job.status === "open" ? "default" : "secondary"}>{job.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {job.required_skills.slice(0, 6).map((skill) => (
                      <Badge key={skill} variant="outline" className="hover:bg-slate-50">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex items-center justify-between border-t pt-3">
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/jobs/${job.id}`}>Details & Screen</Link>
                      </Button>
                      <Button size="sm" variant="secondary" asChild className="gap-1.5">
                        <Link to={`/jobs/${job.id}/rankings`}>
                          <Trophy className="h-3.5 w-3.5 text-purple-600" /> Rankings
                        </Link>
                      </Button>
                    </div>
                    {!isPreviewMode && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-slate-400 hover:text-rose-600"
                        onClick={() => setJobToDelete(job)}
                        title="Delete job"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {jobToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              variants={backdropVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
              onClick={() => !deleteMutation.isPending && setJobToDelete(null)}
            />
            <motion.div
              variants={modalVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="relative z-10 w-full max-w-md rounded-xl border bg-white p-6 shadow-xl"
            >
              <h3 className="text-lg font-semibold text-slate-900">Delete Job Opening</h3>
              <p className="mt-2 text-sm text-slate-600">
                Are you sure you want to delete <strong>{jobToDelete.title}</strong>? Associated screening records for this job will also be removed.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setJobToDelete(null)}
                  disabled={deleteMutation.isPending}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => deleteMutation.mutate(jobToDelete.id)}
                  disabled={deleteMutation.isPending}
                  className="gap-1.5"
                >
                  {deleteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {deleteMutation.isPending ? "Deleting..." : "Delete Job"}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
