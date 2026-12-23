import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Briefcase, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { MOTION_EASE } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function CreateJobPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isPreviewMode } = useAuth();

  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [location, setLocation] = useState("Remote");
  const [employmentType, setEmploymentType] = useState("Full-time");
  const [minExp, setMinExp] = useState("2");
  const [eduLevel, setEduLevel] = useState("Bachelor's Degree");
  const [reqSkills, setReqSkills] = useState("");
  const [prefSkills, setPrefSkills] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  const createMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title,
        department,
        location,
        employment_type: employmentType,
        min_experience_years: Number(minExp) || 0,
        education_level: eduLevel,
        required_skills: reqSkills.split(",").map((s) => s.trim()).filter(Boolean),
        preferred_skills: prefSkills.split(",").map((s) => s.trim()).filter(Boolean),
        description,
      };
      return (await api.post("/jobs", payload)).data;
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      navigate(`/jobs/${created.id}`);
    },
    onError: (err: any) => {
      const data = err?.response?.data;
      if (Array.isArray(data?.errors) && data.errors.length > 0) {
        const details = data.errors
          .map((e: any) => `${(e.loc || []).slice(-1)[0] || "field"}: ${e.msg}`)
          .join("; ");
        setError(details);
        return;
      }
      setError(
        data?.detail ||
          "Could not save job. Ensure the FastAPI backend is running and authenticated."
      );
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (isPreviewMode) {
      setError("Creating jobs requires a connected FastAPI + Supabase backend.");
      return;
    }
    createMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/jobs">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Create Job Opening</h1>
          <p className="text-sm text-slate-500">
            Define role requirements and skills for Gemini + LangGraph candidate screening.
          </p>
        </div>
      </div>

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-blue-600" /> Job Specification
          </CardTitle>
          <CardDescription>
            All fields are persisted to Supabase PostgreSQL via FastAPI.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Job Title</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Senior Backend Engineer"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Department</Label>
              <Input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Engineering"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Location</Label>
              <Input value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Employment Type</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value)}
              >
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
                <option value="Internship">Internship</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Minimum Experience (Years)</Label>
              <Input
                type="number"
                step="0.5"
                min="0"
                value={minExp}
                onChange={(e) => setMinExp(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Education Requirement</Label>
              <Input value={eduLevel} onChange={(e) => setEduLevel(e.target.value)} />
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label>Required Skills (comma-separated)</Label>
              <Input
                value={reqSkills}
                onChange={(e) => setReqSkills(e.target.value)}
                placeholder="Python, FastAPI, PostgreSQL, React"
              />
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label>Preferred Skills (comma-separated)</Label>
              <Input
                value={prefSkills}
                onChange={(e) => setPrefSkills(e.target.value)}
                placeholder="LangGraph, Google Gemini, Docker"
              />
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label>Job Description</Label>
              <Textarea
                className="min-h-[140px]"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe responsibilities, technical stack, and key qualifications..."
                required
              />
            </div>

            <AnimatePresence>
              {error && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: MOTION_EASE }}
                  className="md:col-span-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-600"
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <div className="md:col-span-2 flex justify-end gap-3">
              <Button type="button" variant="outline" asChild>
                <Link to="/jobs">Cancel</Link>
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="gap-2 bg-gradient-to-r from-blue-600 to-purple-600 shadow-sm hover:from-blue-700 hover:to-purple-700 hover:shadow-md"
              >
                {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {createMutation.isPending ? "Creating Job..." : "Publish Job"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
