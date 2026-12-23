import React, { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Loader2, Trash2, UserCheck } from "lucide-react";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { MOTION_EASE } from "@/lib/motion";
import { formatScreeningDateTime } from "@/lib/utils";
import { SkeletonBlock } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

async function resizeImageToDataUrl(file: File, maxSize = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported"));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => reject(new Error("Invalid image file"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { user, isPreviewMode } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("Recruiter");
  const [avatarUrl, setAvatarUrl] = useState<string>("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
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
    const metaAvatar = (user?.user_metadata?.avatar_url as string | undefined) || "";
    setAvatarUrl(metaAvatar);
  }, [data, user]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErr("Please select a valid image file (PNG, JPG, WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErr("Profile image must be under 5 MB.");
      return;
    }

    setErr("");
    setMsg("");
    setUploadingPhoto(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      const { error: authErr } = await supabase.auth.updateUser({
        data: { avatar_url: dataUrl },
      });
      if (authErr) throw authErr;
      setAvatarUrl(dataUrl);
      setMsg("Profile photo updated.");
    } catch (e: any) {
      setErr(e?.message || "Failed to upload profile photo.");
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemovePhoto = async () => {
    setErr("");
    setMsg("");
    setUploadingPhoto(true);
    try {
      const { error: authErr } = await supabase.auth.updateUser({
        data: { avatar_url: "" },
      });
      if (authErr) throw authErr;
      setAvatarUrl("");
      setMsg("Profile photo removed.");
    } catch (e: any) {
      setErr(e?.message || "Failed to remove profile photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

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
      <div className="space-y-6">
        <SkeletonBlock className="h-10 w-64" />
        <SkeletonBlock className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  const memberSince = formatScreeningDateTime(data?.profile?.created_at);
  const initials = (fullName || user?.email || "R").slice(0, 2).toUpperCase();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Recruiter Profile & Settings</h1>
        <p className="text-sm text-slate-500">Manage your recruiter account details and profile photo.</p>
      </div>

      <motion.form
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: MOTION_EASE }}
        onSubmit={handleSave}
        className="w-full space-y-6"
      >
        <Card className="w-full hover:shadow-md">
          <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-4 border-b bg-slate-50/50">
            <div className="flex items-center gap-4">
              <div className="relative group">
                <motion.div
                  whileHover={{ scale: 1.05 }}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-16 w-16 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-blue-600 to-purple-600 text-lg font-bold text-white shadow-sm ring-2 ring-white"
                  title="Click to upload profile photo"
                >
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Recruiter avatar" className="h-full w-full object-cover" />
                  ) : (
                    initials
                  )}
                </motion.div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  aria-label="Upload profile photo"
                  className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border bg-white text-slate-700 shadow-sm transition hover:bg-slate-50"
                >
                  {uploadingPhoto ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </div>

              <div>
                <CardTitle className="flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-blue-600" /> Recruiter Profile
                </CardTitle>
                <CardDescription>
                  Update your name, role, company, and profile image.
                </CardDescription>
                <div className="mt-2 flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingPhoto}
                  >
                    {uploadingPhoto ? "Uploading..." : "Upload Photo"}
                  </Button>
                  {avatarUrl && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="gap-1 text-rose-600 hover:text-rose-700"
                      onClick={handleRemovePhoto}
                      disabled={uploadingPhoto}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </Button>
                  )}
                </div>
              </div>
            </div>
            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">Active Account</Badge>
          </CardHeader>

          <CardContent className="space-y-5 pt-6">
            <div className="grid gap-5 md:grid-cols-2">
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

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={saveMutation.isPending}
            className="gap-2 bg-gradient-to-r from-blue-600 to-purple-600 shadow-sm hover:from-blue-700 hover:to-purple-700 hover:shadow-md"
          >
            {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {saveMutation.isPending ? "Saving..." : "Save Profile"}
          </Button>
        </div>
      </motion.form>
    </div>
  );
}
