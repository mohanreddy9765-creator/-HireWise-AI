import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, UserCheck } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { MOTION_EASE } from "@/lib/motion";
import { formatScreeningDateTime } from "@/lib/utils";
import { SkeletonBlock } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { user, isPreviewMode } = useAuth();
  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("Recruiter");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => (await api.get("/settings")).data,
    enabled: !isPreviewMode,
  });

  useEffect(() => {
    if (data?.profile) {
      setFullName(data.profile.full_name || "");
      setCompany(data.profile.company || "");
      setRole(data.profile.role || "Recruiter");
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () =>
      (await api.patch("/settings/profile", { full_name: fullName, company, role })).data,
    onSuccess: () => {
      setErr("");
      setMsg("Recruiter profile updated successfully.");
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (e: any) => {
      setMsg("");
      setErr(e?.response?.data?.detail || "Failed to save profile.");
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPreviewMode) {
      setErr("Saving profile requires the FastAPI backend + Supabase to be connected.");
      return;
    }
    saveMutation.mutate();
  };

  if (!isPreviewMode && isLoading) {
    return (
      <div className="space-y-6 max-w-2xl">
        <SkeletonBlock className="h-10 w-64" />
        <SkeletonBlock className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  const memberSince = formatScreeningDateTime(data?.profile?.created_at);
  const initials = (fullName || user?.email || "R").slice(0, 2).toUpperCase();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Recruiter Profile & Settings</h1>
        <p className="text-sm text-slate-500">Manage your basic recruiter account details.</p>
      </div>

      <motion.form
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: MOTION_EASE }}
        onSubmit={handleSave}
        className="space-y-6 max-w-2xl"
      >
        <Card className="hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <motion.div
                whileHover={{ scale: 1.06 }}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-purple-600 text-sm font-bold text-white shadow-sm"
              >
                {initials}
              </motion.div>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-blue-600" /> Recruiter Profile
                </CardTitle>
                <CardDescription>
                  Basic details associated with your HireWise AI recruiter account.
                </CardDescription>
              </div>
            </div>
            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">Active</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Full Name</Label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Morgan"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>Work Email</Label>
                <Input value={user?.email || "Not available"} disabled className="bg-slate-50 text-slate-500" />
              </div>

              <div className="space-y-1.5">
                <Label>Role / Title</Label>
                <Input
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Technical Recruiter"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Company / Organization</Label>
                <Input
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Acme Corp"
                />
              </div>
            </div>

            {memberSince && (
              <div className="rounded-md border bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <strong>Account Created:</strong> {memberSince.date} at {memberSince.time}
              </div>
            )}
          </CardContent>
        </Card>

        <AnimatePresence>
          {err && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-600"
            >
              {err}
            </motion.p>
          )}
          {msg && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
            >
              {msg}
            </motion.p>
          )}
        </AnimatePresence>

        <Button
          type="submit"
          disabled={saveMutation.isPending}
          className="gap-2 bg-gradient-to-r from-blue-600 to-purple-600 shadow-sm hover:from-blue-700 hover:to-purple-700 hover:shadow-md"
        >
          {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {saveMutation.isPending ? "Saving..." : "Save Profile"}
        </Button>
      </motion.form>
    </div>
  );
}
