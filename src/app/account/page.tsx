"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function Account() {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <main style={{ maxWidth: 420 }}>
      <h1>Set your password</h1>
      <form
        className="card yard"
        onSubmit={async (e) => {
          e.preventDefault();
          if (pw.length < 10) return setMsg("Use at least 10 characters.");
          const { error } = await supabaseBrowser().auth.updateUser({ password: pw });
          if (error) setMsg(error.message);
          else router.replace("/");
        }}
      >
        <label>New password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <button>Save and continue</button>
        {msg && <div className="msg err">{msg}</div>}
      </form>
    </main>
  );
}
