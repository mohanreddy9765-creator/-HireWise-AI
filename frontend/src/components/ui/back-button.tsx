import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { MOTION_EASE } from "@/lib/motion";
import { Button } from "@/components/ui/button";

interface BackButtonProps {
  fallbackTo: string;
  label?: string;
}

export function BackButton({ fallbackTo, label = "Go back" }: BackButtonProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(fallbackTo);
    }
  };

  return (
    <motion.div
      whileHover={{ x: -2 }}
      whileTap={{ scale: 0.94 }}
      transition={{ duration: 0.15, ease: MOTION_EASE }}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={handleBack}
        aria-label={label}
        title={label}
        className="rounded-lg hover:bg-slate-100"
      >
        <ArrowLeft className="h-4 w-4" />
      </Button>
    </motion.div>
  );
}
