"use client";

import { LogOut } from "lucide-react";
import { useAuth } from "./auth-provider";

export default function LogoutButton() {
  const { logout, user } = useAuth();

  return (
    <button
      className="userButton"
      onClick={logout}
      aria-label="Logout"
      title={`Logout ${user?.email ?? ""}`}
    >
      <span>{user?.name ?? "User"}</span>
      <LogOut size={17} />
    </button>
  );
}
