"use client";

import { useState, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Eye, EyeOff } from "lucide-react";

import { login } from "@/lib/auth";
import { toast } from "@/components/ui/toast";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [versionLabel, setVersionLabel] = useState("v32_2026-03-26");
  const [clientIP, setClientIP] = useState("");
  const [isInternalNetwork, setIsInternalNetwork] = useState(true);
  const [maskingEnabled, setMaskingEnabled] = useState(false);

  useEffect(() => {
    // 클라이언트 IP 조회
    fetch("/api/admin/client-ip")
      .then(r => r.json())
      .then(d => {
        const ip = d.ip || "";
        setClientIP(ip);
        // 내부망 IP 범위 확인
        const isInternal = isInternalIP(ip);
        setIsInternalNetwork(isInternal);
        setMaskingEnabled(d.masking_enabled || false);
      })
      .catch(() => {
        setClientIP("");
        setIsInternalNetwork(true);
      });
  }, []);

  const isInternalIP = (ip: string): boolean => {
    if (!ip) return true;
    // 192.168.0.0/16
    if (ip.startsWith("192.168.")) return true;
    // 10.0.0.0/8
    if (ip.startsWith("10.")) return true;
    // 172.16.0.0/12
    if (ip.startsWith("172.")) {
      const secondOctet = parseInt(ip.split(".")[1]);
      if (secondOctet >= 16 && secondOctet <= 31) return true;
    }
    // localhost
    if (ip === "127.0.0.1" || ip === "localhost") return true;
    return false;
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email || !password) {
      toast.error("이메일과 비밀번호를 입력하세요.");
      return;
    }
    setLoading(true);
    try {
      await login(email, password);
      toast.success("로그인 성공!");
      window.location.href = "/";
    } catch (err: any) {
      toast.error(err?.message || "로그인 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden" style={{ background: "#edf1f8" }}>
      {/* Ambient background — structured light */}
      <div className="absolute inset-0">
        {/* Base gradient */}
        <div className="absolute inset-0" style={{ background: "linear-gradient(145deg, #e8eef6 0%, #dde5f0 40%, #d4dfee 70%, #cdd8ea 100%)" }} />

        {/* Signature light arcs — deliberate, rare, positional */}
        <div className="absolute" style={{
          top: "8%", left: "15%", width: "55%", height: "45%",
          background: "radial-gradient(ellipse at 40% 50%, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.15) 40%, transparent 70%)",
          borderRadius: "50%",
          filter: "blur(2px)",
        }} />
        <div className="absolute" style={{
          bottom: "5%", right: "10%", width: "40%", height: "35%",
          background: "radial-gradient(ellipse at 60% 40%, rgba(191,219,254,0.12) 0%, transparent 60%)",
          borderRadius: "50%",
        }} />

        {/* Refracted edge line — signature */}
        <div className="absolute" style={{
          top: "28%", left: "30%", width: "40%", height: "1px",
          background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.6) 30%, rgba(255,255,255,0.7) 50%, rgba(255,255,255,0.6) 70%, transparent 100%)",
        }} />
        <div className="absolute" style={{
          top: "68%", left: "20%", width: "25%", height: "1px",
          background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.4) 50%, transparent 100%)",
          transform: "rotate(8deg)",
        }} />

        {/* Corner ambient glow */}
        <div className="absolute" style={{
          top: "-15%", right: "-10%", width: "45%", height: "45%",
          background: "radial-gradient(circle, rgba(219,234,254,0.2) 0%, transparent 60%)",
          borderRadius: "50%",
        }} />
      </div>

      {/* Soft overlay */}
      <div className="absolute inset-0" style={{ background: "rgba(255,255,255,0.04)", backdropFilter: "blur(0.5px)" }} />

      {/* Auth panel */}
      <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-[420px]">
          {/* Device IP & Network Info */}
          <div className="mb-4 text-center">
            {clientIP && (
              <div style={{ fontSize: "12px", color: "#4a5568", marginBottom: "8px" }}>
                <div style={{ marginBottom: "4px" }}>
                  접속 IP: <span style={{ fontWeight: 600, color: "#2563eb" }}>{clientIP}</span>
                </div>
                <div style={{ marginBottom: "8px" }}>
                  네트워크: <span style={{ fontWeight: 600, color: isInternalNetwork ? "#059669" : "#dc2626" }}>
                    {isInternalNetwork ? "내부망" : "외부망"}
                  </span>
                </div>
              </div>
            )}
            {!isInternalNetwork && maskingEnabled && (
              <div style={{
                fontSize: "12px",
                color: "#dc2626",
                fontWeight: 600,
                backgroundColor: "rgba(220, 38, 38, 0.1)",
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid rgba(220, 38, 38, 0.2)",
              }}>
                ⚠️ 외부망에서 접속한경우 데이터가 마스킹 처리됩니다
              </div>
            )}
          </div>

          <section style={{
            borderRadius: "24px",
            background: "linear-gradient(155deg, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.72) 50%, rgba(232,238,246,0.6) 100%)",
            border: "1px solid rgba(255,255,255,0.55)",
            boxShadow: "0 20px 60px rgba(100,130,175,0.14), 0 8px 24px rgba(100,130,175,0.08)",
            backdropFilter: "blur(24px) saturate(180%)",
            WebkitBackdropFilter: "blur(24px) saturate(180%)",
          }}>
            <div style={{ padding: "40px 36px 36px" }}>
              {/* Logo */}
              <div className="text-center">
                <div className="mx-auto mb-3 flex justify-center">
                  <div className="relative h-[44px] w-[240px] md:h-[48px] md:w-[260px]">
                    <Image
                      src="/images/globalsoft-logo.svg"
                      alt="GlobalSoft"
                      fill
                      priority
                      className="object-contain"
                    />
                  </div>
                </div>
                <p style={{ fontSize: "12px", color: "#8896a8", fontWeight: 500, letterSpacing: "0.04em" }}>
                  {versionLabel}
                </p>
              </div>

              {/* Form panel */}
              <div style={{
                marginTop: "32px",
                borderRadius: "16px",
                border: "1px solid rgba(225,231,239,0.7)",
                background: "rgba(255,255,255,0.6)",
                padding: "28px 24px",
                boxShadow: "0 4px 16px rgba(130,155,190,0.06)",
                backdropFilter: "blur(12px)",
              }}>
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label htmlFor="email" style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#4a5568", marginBottom: "6px" }}>
                      이메일
                    </label>
                    <input
                      id="email"
                      type="email"
                      placeholder="GlobalSoft ID"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      style={{
                        width: "100%",
                        background: "transparent",
                        border: "none",
                        borderBottom: "2px solid #d0dae8",
                        padding: "10px 2px",
                        fontSize: "14px",
                        color: "#1a2332",
                        outline: "none",
                        transition: "border-color 0.2s",
                      }}
                      onFocus={(e) => { e.target.style.borderBottomColor = "#2563eb"; }}
                      onBlur={(e) => { e.target.style.borderBottomColor = "#d0dae8"; }}
                    />
                  </div>

                  <div>
                    <label htmlFor="password" style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#4a5568", marginBottom: "6px" }}>
                      비밀번호
                    </label>
                    <div className="relative">
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="비밀번호 입력"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        style={{
                          width: "100%",
                          background: "transparent",
                          border: "none",
                          borderBottom: "2px solid #d0dae8",
                          padding: "10px 36px 10px 2px",
                          fontSize: "14px",
                          color: "#1a2332",
                          outline: "none",
                          transition: "border-color 0.2s",
                        }}
                        onFocus={(e) => { e.target.style.borderBottomColor = "#2563eb"; }}
                        onBlur={(e) => { e.target.style.borderBottomColor = "#d0dae8"; }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 flex items-center pr-1 transition-colors"
                        style={{ color: "#8896a8" }}
                        aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보이기"}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    style={{
                      marginTop: "8px",
                      height: "46px",
                      width: "100%",
                      borderRadius: "12px",
                      border: "none",
                      background: "linear-gradient(135deg, #2563eb 0%, #3b82f6 50%, #60a5fa 100%)",
                      color: "#fff",
                      fontSize: "15px",
                      fontWeight: 700,
                      letterSpacing: "0.01em",
                      boxShadow: "0 8px 24px rgba(37,99,235,0.25)",
                      transition: "all 0.2s",
                      cursor: loading ? "not-allowed" : "pointer",
                      opacity: loading ? 0.6 : 1,
                    }}
                  >
                    {loading ? "로그인 중..." : "로그인"}
                  </button>
                </form>
              </div>

              {/* Footer links */}
              <div className="mt-5 flex items-center justify-center gap-4" style={{ fontSize: "12px", fontWeight: 500, color: "#7c8798" }}>
                <button type="button" className="transition-colors hover:text-blue-600">
                  회원가입
                </button>
                <span style={{ height: "14px", width: "1px", background: "#ccd8e5" }} />
                <button type="button" className="transition-colors hover:text-blue-600">
                  비밀번호를 잊으셨나요?
                </button>
              </div>
            </div>
          </section>

          <p className="mt-6 text-center" style={{ fontSize: "11px", color: "#8896a8" }}>
            &copy; 2026 GlobalSoft. All rights reserved.
          </p>
        </div>
      </div>
    </main>
  );
}
