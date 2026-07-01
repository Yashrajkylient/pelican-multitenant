"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Trash2 } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";

type Permission = "edit" | "view";

type SharedUser = {
  id: string;
  name: string;
  email: string;
  permission: Permission;
};

type PendingRequest = {
  id: string;
  name?: string;
  email: string;
  wanted: Permission;
};

const sampleDirectory: Array<{ name: string; email: string }> = [];

function uid(prefix = "") {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function initials(name?: string, email?: string) {
  if (name) {
    const parts = name.trim().split(/\s+/).slice(0, 2);
    return parts.map(p => p[0]?.toUpperCase() ?? "").join("");
  }
  if (email) {
    return (email[0] || "").toUpperCase();
  }
  return "?";
}

function avatarColor(seed: string) {
  const h = Array.from(seed).reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 360;
  return `hsl(${h} 70% 60%)`;
}

export default function ShareWithUsersDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [shared, setShared] = useState<SharedUser[]>([]);
  const [pending, setPending] = useState<PendingRequest[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const suggestionsRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const suggestions = useMemo(() => {
    const lower = query.toLowerCase().trim();
    if (!lower) return [];
    return sampleDirectory
      .filter(d => {
        const inShared = shared.some(s => s.email.toLowerCase() === d.email.toLowerCase());
        const inPending = pending.some(p => p.email.toLowerCase() === d.email.toLowerCase());
        return (
          !inShared &&
          !inPending &&
          (d.name.toLowerCase().includes(lower) || d.email.toLowerCase().includes(lower))
        );
      })
      .slice(0, 6);
  }, [query, shared, pending]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2000);
  };

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(e.target as Node) &&
        inputRef.current !== e.target
      ) {
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  const handleShareAction = () => {
    if (!query.trim()) {
      showToast("Enter a person or email");
      return;
    }
    showToast("Added!");
    setQuery("");
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleShareAction();
    }
  };

  const approvePending = (id: string) => {
    const p = pending.find(x => x.id === id);
    if (!p) return;
    setPending(prev => prev.filter(x => x.id !== id));
    const name = p.name ?? p.email.split("@")[0];
    setShared(prev => [{ id: uid("u_"), name, email: p.email, permission: p.wanted }, ...prev]);
    showToast("Request approved");
  };

  const denyPending = (id: string) => {
    setPending(prev => prev.filter(x => x.id !== id));
    showToast("Request denied");
  };

  const removeShared = (id: string) => {
    setShared(prev => prev.filter(s => s.id !== id));
    showToast("User removed");
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg p-6">
        <DialogHeader className="flex items-center justify-between">
          <DialogTitle>Share with users</DialogTitle>
        </DialogHeader>

        {/* search input */}
        <div className="flex gap-2 mb-4">
          <div className="flex-1 relative" ref={suggestionsRef}>
            <input
              ref={inputRef}
              className="w-full border rounded-lg px-3 py-2 outline-none"
              placeholder="Search people or type email"
              value={query}
              onChange={e => {
                setQuery(e.target.value);
                setSuggestionsOpen(true);
              }}
              onKeyDown={onKeyDown}
            />
            {suggestionsOpen && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 mt-1 bg-white border rounded-lg shadow z-10 overflow-hidden">
                {suggestions.map(s => (
                  <button
                    key={s.email}
                    onClick={() => {
                      showToast("Added " + s.name);
                      setSuggestionsOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-gray-50 flex items-center gap-3"
                  >
                    <div
                      style={{ backgroundColor: avatarColor(s.email) }}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white font-medium"
                    >
                      {initials(s.name)}
                    </div>
                    <div className="flex flex-col text-sm">
                      <span className="font-medium">{s.name}</span>
                      <span className="text-xs text-gray-500">{s.email}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={handleShareAction}
            className="px-4 rounded-md bg-orange-500 hover:bg-orange-600 text-white font-semibold"
          >
            Share
          </button>
        </div>

        {/* pending requests */}
        {pending.length > 0 && (
          <div className="space-y-3 mb-4">
            {pending.map(p => (
              <div key={p.id} className="flex items-start gap-3 p-2 border rounded-md">
                <div
                  style={{ backgroundColor: avatarColor(p.email) }}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold"
                >
                  {initials(p.name, p.email)}
                </div>
                <div className="flex-1">
                  <div className="text-sm font-medium">{p.name ?? p.email.split("@")[0]}</div>
                  <div className="text-xs text-gray-500">
                    {p.name ?? p.email.split("@")[0]} wants to{" "}
                    {p.wanted === "edit" ? "edit" : "view"} {p.email}
                  </div>
                </div>
                {/* ✅ changed from flex-col to flex-row */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => denyPending(p.id)}
                    className="px-3 py-1 border rounded-md text-sm text-gray-600 hover:bg-gray-50"
                  >
                    Deny
                  </button>
                  <button
                    onClick={() => approvePending(p.id)}
                    className="px-3 py-1 rounded-md bg-orange-500 text-white text-sm hover:bg-orange-600"
                  >
                    Approve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* shared users */}
        <div className="divide-y">
          {shared.map(s => (
            <div key={s.id} className="flex items-center justify-between py-2">
              <div className="flex items-center gap-3">
                <div
                  style={{ backgroundColor: avatarColor(s.email) }}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold"
                >
                  {initials(s.name, s.email)}
                </div>
                <div>
                  <div className="text-sm font-medium">{s.name}</div>
                  <div className="text-xs text-gray-500">{s.email}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <select
                  value={s.permission}
                  onChange={e =>
                    setShared(prev =>
                      prev.map(u =>
                        u.id === s.id ? { ...u, permission: e.target.value as Permission } : u
                      )
                    )
                  }
                  className="text-sm px-2 py-1 border rounded-md bg-white"
                >
                  <option value="edit">Can edit</option>
                  <option value="view">Can view</option>
                </select>
                <button
                  onClick={() => removeShared(s.id)}
                  className="p-1 rounded hover:bg-gray-50 text-red-500"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {toast && (
          <div className="fixed bottom-6 right-6 bg-black text-white px-4 py-2 rounded-md shadow-md">
            {toast}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
