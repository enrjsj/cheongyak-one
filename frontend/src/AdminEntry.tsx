import { useEffect, useState, type FormEvent } from "react";
import { fetchCurrentMember, loginMember, logoutMember, type MemberProfile } from "./api";
import AdminSyncDialog from "./AdminSyncDialog";
import "./adminEntry.css";

// Keep operator sessions separate from guest bookmarks and comparison state.
export default function AdminEntry() {
  const [operator, setOperator] = useState<MemberProfile>();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchCurrentMember().then(profile => {
      if (active && profile?.role === "ADMIN") setOperator(profile);
    }).catch(() => {
      if (active) setError("로그인 상태를 확인하지 못했습니다. 다시 로그인해주세요.");
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const profile = await loginMember(String(data.get("email")).trim(), String(data.get("password")));
      if (profile.role !== "ADMIN") {
        await logoutMember();
        setError("운영 권한이 필요합니다.");
        return;
      }
      setOperator(profile);
      setOpen(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "로그인하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await logoutMember();
      setOperator(undefined);
    } catch {
      setError("로그아웃하지 못했습니다. 다시 시도해주세요.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="admin-entry">
    <title>청약한눈 운영 관리</title>
    <meta name="robots" content="noindex" />
    <section aria-labelledby="operator-title">
      <a href="/">청약한눈으로 돌아가기</a>
      <h1 id="operator-title">운영자 전용</h1>
      {operator ? <>
        <button type="button" disabled={busy} onClick={() => setOpen(true)}>운영 관리 열기</button>
        <button className="secondary-button" type="button" disabled={busy} onClick={signOut}>로그아웃</button>
      </> : <form onSubmit={signIn}>
        <label>이메일<input name="email" type="email" autoComplete="username" required maxLength={320} /></label>
        <label>비밀번호<input name="password" type="password" autoComplete="current-password" required maxLength={72} /></label>
        <button type="submit" disabled={busy}>{busy ? "확인 중…" : "운영자 로그인"}</button>
      </form>}
      {error && <p role="alert">{error}</p>}
    </section>
    {operator && <AdminSyncDialog open={open} currentMemberId={operator.id} onClose={() => setOpen(false)} />}
  </main>;
}
