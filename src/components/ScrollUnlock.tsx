"use client";
import { useEffect } from "react";

/** Public pages: clear any scroll lock left by the app's phone menu. */
export default function ScrollUnlock() {
  useEffect(() => {
    document.documentElement.classList.remove("nav-open");
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
  }, []);
  return null;
}
