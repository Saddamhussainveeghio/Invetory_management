import React from "react";
import { LucideIcon } from "lucide-react";

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  color: "blue" | "emerald" | "amber" | "rose" | "indigo";
  description?: string;
  target?: string;
  trend?: {
    direction: "up" | "down" | "neutral";
    label: string;
  };
}

export default function MetricCard({
  title,
  value,
  icon: Icon,
  color,
  description,
  target,
  trend,
}: MetricCardProps) {
  const colorMap = {
    blue: {
      bg: "bg-gradient-to-br from-blue-50/60 via-white to-indigo-50/40",
      iconBg: "bg-gradient-to-tr from-blue-600 to-indigo-600",
      text: "text-blue-900",
      border: "border-blue-200/70",
      shadow: "shadow-[0_8px_30px_rgb(59,130,246,0.06)] hover:shadow-[0_8px_30px_rgb(59,130,246,0.12)]",
      glow: "bg-blue-500",
    },
    emerald: {
      bg: "bg-gradient-to-br from-emerald-50/60 via-white to-teal-50/40",
      iconBg: "bg-gradient-to-tr from-emerald-500 to-teal-600",
      text: "text-emerald-900",
      border: "border-emerald-200/70",
      shadow: "shadow-[0_8px_30px_rgb(16,185,129,0.06)] hover:shadow-[0_8px_30px_rgb(16,185,129,0.12)]",
      glow: "bg-emerald-500",
    },
    amber: {
      bg: "bg-gradient-to-br from-amber-50/60 via-white to-yellow-50/40",
      iconBg: "bg-gradient-to-tr from-amber-500 to-yellow-600",
      text: "text-amber-900",
      border: "border-amber-200/70",
      shadow: "shadow-[0_8px_30px_rgb(245,158,11,0.06)] hover:shadow-[0_8px_30px_rgb(245,158,11,0.12)]",
      glow: "bg-amber-500",
    },
    rose: {
      bg: "bg-gradient-to-br from-rose-50/60 via-white to-pink-50/40",
      iconBg: "bg-gradient-to-tr from-rose-500 to-pink-600",
      text: "text-rose-900",
      border: "border-rose-200/70",
      shadow: "shadow-[0_8px_30px_rgb(244,63,94,0.06)] hover:shadow-[0_8px_30px_rgb(244,63,94,0.12)]",
      glow: "bg-rose-500",
    },
    indigo: {
      bg: "bg-gradient-to-br from-indigo-50/60 via-white to-purple-50/40",
      iconBg: "bg-gradient-to-tr from-indigo-500 to-purple-600",
      text: "text-indigo-900",
      border: "border-indigo-200/70",
      shadow: "shadow-[0_8px_30px_rgb(99,102,241,0.06)] hover:shadow-[0_8px_30px_rgb(99,102,241,0.12)]",
      glow: "bg-indigo-500",
    },
  };

  const selectedColor = colorMap[color];

  return (
    <div
      id={`metric-card-${title.toLowerCase().replace(/[^a-z0-9]/g, "-")}`}
      className={`relative p-6 ${selectedColor.bg} rounded-2xl border ${selectedColor.border} ${selectedColor.shadow} overflow-hidden transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between`}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1 z-10">
          <p className="text-[10px] font-black text-zinc-400 tracking-widest uppercase font-mono">
            {title}
          </p>
          <h3 className="text-2xl font-black font-sans text-zinc-900 tracking-tight">
            {value}
          </h3>
        </div>
        <div className={`p-3 rounded-xl ${selectedColor.iconBg} text-white shadow-md z-10`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <div className="mt-5 pt-3 border-t border-zinc-100 flex flex-col gap-1 text-[11px] z-10">
        {target && (
          <div className="flex items-center justify-between">
            <span className="text-zinc-500">Target / Benchmark</span>
            <span className="font-bold text-zinc-700 font-mono bg-zinc-100/80 px-2 py-0.5 rounded-md">{target}</span>
          </div>
        )}
        {description && (
          <p className="text-zinc-500 leading-normal">{description}</p>
        )}
        {trend && (
          <div className="flex items-center gap-1.5 mt-0.5">
            <span
              className={`font-semibold ${
                trend.direction === "up"
                  ? "text-emerald-600"
                  : trend.direction === "down"
                    ? "text-rose-600"
                    : "text-zinc-500"
              }`}
            >
              {trend.direction === "up" ? "▲" : trend.direction === "down" ? "▼" : "•"}
            </span>
            <span className="text-zinc-600 font-bold">{trend.label}</span>
          </div>
        )}
      </div>

      {/* Background soft accent gradient */}
      <div
        className={`absolute -right-6 -bottom-6 w-32 h-32 rounded-full opacity-[0.07] filter blur-2xl ${selectedColor.glow}`}
      />
    </div>
  );
}
