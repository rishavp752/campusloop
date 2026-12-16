"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark";

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    let themeToApply: Theme = "dark";
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const urlTheme = urlParams.get("theme");
      if (urlTheme === "light" || urlTheme === "dark") {
        themeToApply = urlTheme;
        localStorage.setItem("campusloop-theme", urlTheme);
      } else {
        const savedTheme = localStorage.getItem("campusloop-theme") as Theme | null;
        if (savedTheme === "light" || savedTheme === "dark") {
          themeToApply = savedTheme;
        } else {
          const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
          themeToApply = prefersDark ? "dark" : "light";
        }
      }
    } catch (e) {
      // fallback
    }

    setThemeState(themeToApply);
    applyTheme(themeToApply);
  }, []);

  const applyTheme = (t: Theme) => {
    const root = document.documentElement;
    if (t === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  };

  const setTheme = (t: Theme) => {
    setThemeState(t);
    try {
      localStorage.setItem("campusloop-theme", t);
      document.cookie = `campusloop_theme=${t}; path=/; max-age=31536000; SameSite=Lax`;
    } catch (e) {}
    applyTheme(t);
  };

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
