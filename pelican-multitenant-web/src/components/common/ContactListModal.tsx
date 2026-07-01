"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Link from "next/link";
interface ContactListModalProps {
    contacts: { id: number; number: string; type: string }[];
}

export default function ContactListModal({ contacts }: ContactListModalProps) {
    const [open, setOpen] = useState(false);

    const firstTwo = contacts.slice(0, 2);
    return (
        <>
            <div className="flex items-center gap-2">
                <div>
                    {firstTwo.map((c, idx) => (
                        <span key={c.id || idx}>
                            {c.number}
                            {idx < firstTwo.length - 1 ? ", " : ""}
                        </span>
                    ))}
                </div>

                {contacts.length > 2 && (
                    <Link
                        href="#"
                        onClick={(e) => {
                            e.preventDefault();
                            setOpen(true);
                        }}
                        className="text-xs text-blue-600 hover:text-blue-700 underline normal-case"
                    >
                        show all
                    </Link>
                )}
            </div>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Additional Contacts</DialogTitle>
                    </DialogHeader>

                    <div className="space-y-3">
                        {contacts.map((c, idx) => (
                            <div
                                key={c.id || idx}
                                className="p-2 rounded-md bg-purple-light border text-sm font-medium"
                            >
                                {c.type === "phone_number"
                                    ? "Primary"
                                    : `Contact ${idx + 1}`}
                                <div>{c.number}</div>
                            </div>
                        ))}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
