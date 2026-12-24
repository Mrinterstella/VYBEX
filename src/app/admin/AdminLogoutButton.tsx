"use client";

export default function AdminLogoutButton() {
  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    window.location.href = "/admin/login";
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-obsidian-500 hover:text-red-400 transition-colors rounded text-left"
    >
      ⬡ Sign out
    </button>
  );
}
