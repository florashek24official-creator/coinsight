"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createLoanContactAction } from "@/lib/loans/actions";
import { Loader2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";

interface LoanContactDialogProps {
  trigger?: React.ReactNode;
  onSuccess?: () => void;
}

export function LoanContactDialog({
  trigger,
  onSuccess,
}: LoanContactDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name || name.trim().length === 0) {
      toast.error("Contact name is required.");
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await createLoanContactAction({
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to create contact.");
        setIsSubmitting(false);
        return;
      }

      toast.success("Contact added successfully.");
      setOpen(false);
      setName("");
      setEmail("");
      setPhone("");
      setNotes("");
      router.refresh();
      onSuccess?.();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to add contact.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          (trigger as React.ReactElement) || (
            <Button variant="outline" size="sm" className="gap-1.5 font-medium">
              <UserPlus className="size-4" />
              Add Contact
            </Button>
          )
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="size-5 text-primary" />
            New Counterparty Contact
          </DialogTitle>
          <DialogDescription>
            Add a person or business entity to associate with loan agreements.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="contact_name" className="text-sm font-medium">
              Full Name *
            </Label>
            <Input
              id="contact_name"
              placeholder="e.g. Anand Sharma, Acme Corp"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="contact_email" className="text-sm font-medium">
                Email (optional)
              </Label>
              <Input
                id="contact_email"
                type="email"
                placeholder="anand@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact_phone" className="text-sm font-medium">
                Phone (optional)
              </Label>
              <Input
                id="contact_phone"
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="contact_notes" className="text-sm font-medium">
              Notes (optional)
            </Label>
            <Input
              id="contact_notes"
              placeholder="e.g. Colleague, friend, vendor"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="gap-2">
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Save Contact
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
