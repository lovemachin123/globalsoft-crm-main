/**
 * GlobalSoft CRM Theme System
 *
 * 지원일 (Jiwon-1): Current/legacy theme
 * 지원이 (Jiwon-2): Premium ice-blue light theme (DEFAULT)
 * 지원삼 (Jiwon-3): Premium dark inverse of Jiwon-2
 */

export type ThemeId = "jiwon-1" | "jiwon-2" | "jiwon-3";

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  preview: {
    bg: string;
    accent: string;
    surface: string;
  };
}

export const themes: ThemeDefinition[] = [
  {
    id: "jiwon-2",
    name: "지원이",
    description: "밝고 차분한 아이스 블루 프리미엄",
    preview: { bg: "#f0f4f8", accent: "#2563eb", surface: "#ffffff" },
  },
  {
    id: "jiwon-3",
    name: "지원삼",
    description: "세련된 다크 프리미엄",
    preview: { bg: "#0c1222", accent: "#60a5fa", surface: "#141c2e" },
  },
  {
    id: "jiwon-1",
    name: "지원일",
    description: "클래식 엔터프라이즈",
    preview: { bg: "#f8fafc", accent: "#1E3A8A", surface: "#ffffff" },
  },
];

export const DEFAULT_THEME: ThemeId = "jiwon-2";

const THEME_STORAGE_KEY = "globalsoft_theme";

export function getStoredTheme(): ThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME;
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  if (stored && themes.some((t) => t.id === stored)) return stored as ThemeId;
  return DEFAULT_THEME;
}

export function setStoredTheme(id: ThemeId) {
  if (typeof window === "undefined") return;
  localStorage.setItem(THEME_STORAGE_KEY, id);
}
