"use client";

import { AmountField } from "@/components/amount-field";
import { ConfirmSaveForm } from "@/components/confirm-save-form";
import { InlineError, ManualForm } from "@/components/manual-form";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createHead, updateHead, createDonor, updateDonor, createSubhead, updateSubhead } from "@/lib/actions";
import { moneyFieldError, requiredText, type FieldErrors } from "@/lib/form-checks";
import { paisaToInput } from "@/lib/money";
import { usernameError } from "@/lib/usernames";
import { createUser, updateUser } from "@/lib/user-actions";

const HEAD_WARNING = "Are you sure? This head's name and budget appear in all reports.";
const SUBHEAD_WARNING = "Are you sure? This subhead's name appears on expenses and in all reports.";
const DONOR_WARNING = "Are you sure? This donor's name, type, and pledge appear in all reports.";
const USER_WARNING = "Are you sure? This changes the person's access to the accounts.";

export function AddHeadDialog() {
  return (
    <Dialog>
      <DialogTrigger className={buttonVariants()}>Add head</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a head</DialogTitle>
          <DialogDescription>A head is a budget category for the renovation.</DialogDescription>
        </DialogHeader>
        <ManualForm action={createHead} className="grid gap-4" validate={validateHead}>
          {(pending, errors) => (
            <>
              <div className="grid gap-2">
                <Label htmlFor="new-head-name">Name</Label>
                <Input id="new-head-name" name="name" maxLength={120} className="h-11" />
                <InlineError message={errors.name} />
              </div>
              <AmountField id="new-head-budget" name="budget" label="Assigned budget (PKR)" defaultValue="0" />
              <InlineError message={errors.budget} />
              <Button type="submit" className="h-11" disabled={pending} loading={pending} loadingText="Saving...">
                Save head
              </Button>
            </>
          )}
        </ManualForm>
      </DialogContent>
    </Dialog>
  );
}

export function EditHeadDialog({
  head,
}: {
  head: { id: string; name: string; budgetPaisa: number };
}) {
  return (
    <Dialog>
      <DialogTrigger className={buttonVariants({ variant: "outline", size: "sm" })}>Edit</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit {head.name}</DialogTitle>
          <DialogDescription>Saving asks you to confirm, because reports use this name and budget.</DialogDescription>
        </DialogHeader>
        <ConfirmSaveForm action={updateHead} validate={validateHead} warning={HEAD_WARNING} submitLabel="Yes, save head">
          <input type="hidden" name="id" value={head.id} />
          <div className="grid gap-2">
            <Label htmlFor={`head-name-${head.id}`}>Name</Label>
            <Input id={`head-name-${head.id}`} name="name" required defaultValue={head.name} maxLength={120} className="h-11" />
          </div>
          <AmountField
            id={`head-budget-${head.id}`}
            name="budget"
            label="Assigned budget (PKR)"
            defaultValue={paisaToInput(head.budgetPaisa)}
          />
        </ConfirmSaveForm>
      </DialogContent>
    </Dialog>
  );
}

export function AddSubheadDialog() {
  return (
    <Dialog>
      <DialogTrigger className={buttonVariants()}>Add subhead</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a subhead</DialogTitle>
          <DialogDescription>A subhead is the type of work or invoice, such as Paint or Plumbing.</DialogDescription>
        </DialogHeader>
        <ManualForm action={createSubhead} className="grid gap-4" validate={validateSubhead}>
          {(pending, errors) => (
            <>
              <div className="grid gap-2">
                <Label htmlFor="new-subhead-name">Name</Label>
                <Input id="new-subhead-name" name="name" maxLength={120} className="h-11" />
                <InlineError message={errors.name} />
              </div>
              <Button type="submit" className="h-11" disabled={pending} loading={pending} loadingText="Saving...">
                Save subhead
              </Button>
            </>
          )}
        </ManualForm>
      </DialogContent>
    </Dialog>
  );
}

export function EditSubheadDialog({ subhead }: { subhead: { id: string; name: string } }) {
  return (
    <Dialog>
      <DialogTrigger className={buttonVariants({ variant: "outline", size: "sm" })}>Edit</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit {subhead.name}</DialogTitle>
          <DialogDescription>Saving asks you to confirm, because expenses and reports use this name.</DialogDescription>
        </DialogHeader>
        <ConfirmSaveForm action={updateSubhead} validate={validateSubhead} warning={SUBHEAD_WARNING} submitLabel="Yes, save subhead">
          <input type="hidden" name="id" value={subhead.id} />
          <div className="grid gap-2">
            <Label htmlFor={`subhead-name-${subhead.id}`}>Name</Label>
            <Input
              id={`subhead-name-${subhead.id}`}
              name="name"
              required
              defaultValue={subhead.name}
              maxLength={120}
              className="h-11"
            />
          </div>
        </ConfirmSaveForm>
      </DialogContent>
    </Dialog>
  );
}

export function AddDonorDialog({ types }: { types: { id: string; name: string }[] }) {
  return (
    <Dialog>
      <DialogTrigger className={buttonVariants()}>Add donor</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a donor</DialogTitle>
          <DialogDescription>The name has to be unique. Choose the donor type exactly.</DialogDescription>
        </DialogHeader>
        <ManualForm action={createDonor} className="grid gap-4" validate={validateDonor}>
          {(pending, errors) => (
            <>
          <div className="grid gap-2">
            <Label htmlFor="new-donor-name">Name</Label>
            <Input id="new-donor-name" name="name" maxLength={120} className="h-11" />
            <InlineError message={errors.name} />
          </div>
          <AmountField id="new-donor-pledged" name="pledged" label="Pledged amount (PKR)" defaultValue="0" />
          <InlineError message={errors.pledged} />
          <div className="grid gap-2">
            <Label htmlFor="new-donor-type">Donor type</Label>
            <select id="new-donor-type" name="donorTypeId" defaultValue="" className="field">
              <option value="" disabled>
                Select a type
              </option>
              {types.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
            <InlineError message={errors.donorTypeId} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="new-donor-phone">Phone</Label>
              <Input id="new-donor-phone" name="phone" maxLength={40} className="h-11" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-donor-email">Email</Label>
              <Input id="new-donor-email" name="email" type="email" maxLength={160} className="h-11" />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="new-donor-notes">Notes</Label>
            <Textarea id="new-donor-notes" name="notes" maxLength={1000} />
          </div>
          <Button type="submit" disabled={pending} loading={pending} loadingText="Saving...">
            Save donor
          </Button>
            </>
          )}
        </ManualForm>
      </DialogContent>
    </Dialog>
  );
}

export function EditDonorDialog({
  donor,
  types,
}: {
  donor: {
    id: string;
    name: string;
    donorTypeId: string;
    phone: string | null;
    email: string | null;
    notes: string | null;
    pledgedPaisa: number;
  };
  types: { id: string; name: string }[];
}) {
  return (
    <Dialog>
      <DialogTrigger className={buttonVariants({ variant: "outline", size: "sm" })}>Edit</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit {donor.name}</DialogTitle>
          <DialogDescription>Saving asks you to confirm, because reports use this pledge.</DialogDescription>
        </DialogHeader>
        <ConfirmSaveForm action={updateDonor} validate={validateDonor} warning={DONOR_WARNING} submitLabel="Yes, save donor">
          <input type="hidden" name="id" value={donor.id} />
          <div className="grid gap-2">
            <Label htmlFor={`donor-name-${donor.id}`}>Name</Label>
            <Input id={`donor-name-${donor.id}`} name="name" required defaultValue={donor.name} maxLength={120} className="h-11" />
          </div>
          <AmountField
            id={`donor-pledged-${donor.id}`}
            name="pledged"
            label="Pledged amount (PKR)"
            defaultValue={paisaToInput(donor.pledgedPaisa)}
          />
          <div className="grid gap-2">
            <Label htmlFor={`donor-type-${donor.id}`}>Donor type</Label>
            <select id={`donor-type-${donor.id}`} name="donorTypeId" required defaultValue={donor.donorTypeId} className="field">
              {types.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor={`donor-phone-${donor.id}`}>Phone</Label>
              <Input id={`donor-phone-${donor.id}`} name="phone" defaultValue={donor.phone ?? ""} maxLength={40} className="h-11" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`donor-email-${donor.id}`}>Email</Label>
              <Input id={`donor-email-${donor.id}`} name="email" type="email" defaultValue={donor.email ?? ""} maxLength={160} className="h-11" />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`donor-notes-${donor.id}`}>Notes</Label>
            <Textarea id={`donor-notes-${donor.id}`} name="notes" defaultValue={donor.notes ?? ""} maxLength={1000} />
          </div>
        </ConfirmSaveForm>
      </DialogContent>
    </Dialog>
  );
}

export function AddUserDialog() {
  return (
    <Dialog>
      <DialogTrigger className={buttonVariants()}>Add user</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create an account</DialogTitle>
          <DialogDescription>Share the password privately. There is no public sign-up.</DialogDescription>
        </DialogHeader>
        <ManualForm action={createUser} className="grid gap-4" validate={(fd) => validateUser(fd, true)}>
          {(pending, errors) => (
            <>
              <div className="grid gap-2">
                <Label htmlFor="new-user-name">Name</Label>
                <Input id="new-user-name" name="name" maxLength={120} className="h-11" />
                <InlineError message={errors.name} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new-user-username">Username</Label>
                <Input id="new-user-username" name="username" autoComplete="off" className="h-11" />
                <InlineError message={errors.username} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new-user-email">Email (optional)</Label>
                <Input id="new-user-email" name="email" type="email" className="h-11" />
                <InlineError message={errors.email} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new-user-role">Role</Label>
                <select id="new-user-role" name="role" defaultValue="user" className="field">
                  <option value="user">Data entry</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new-user-password">Password</Label>
                <Input id="new-user-password" name="password" type="password" autoComplete="new-password" className="h-11" />
                <InlineError message={errors.password} />
              </div>
              <Button type="submit" disabled={pending} loading={pending} loadingText="Saving...">
                Create user
              </Button>
            </>
          )}
        </ManualForm>
      </DialogContent>
    </Dialog>
  );
}

export function EditUserDialog({
  account,
}: {
  account: {
    id: string;
    name: string;
    username: string;
    email: string | null;
    role: string;
    active: boolean;
  };
}) {
  return (
    <Dialog>
      <DialogTrigger className={buttonVariants({ variant: "outline", size: "sm" })}>Edit</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit {account.username}</DialogTitle>
          <DialogDescription>Saving asks you to confirm, because this changes access.</DialogDescription>
        </DialogHeader>
        <ConfirmSaveForm action={updateUser} validate={(fd) => validateUser(fd, false)} warning={USER_WARNING} submitLabel="Yes, save user">
          <input type="hidden" name="id" value={account.id} />
          <div className="grid gap-2">
            <Label htmlFor={`user-name-${account.id}`}>Name</Label>
            <Input id={`user-name-${account.id}`} name="name" required defaultValue={account.name} className="h-11" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`user-username-${account.id}`}>Username</Label>
            <Input id={`user-username-${account.id}`} name="username" required defaultValue={account.username} className="h-11" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`user-email-${account.id}`}>Email (optional)</Label>
            <Input id={`user-email-${account.id}`} name="email" type="email" defaultValue={account.email ?? ""} className="h-11" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`user-role-${account.id}`}>Role</Label>
            <select id={`user-role-${account.id}`} name="role" defaultValue={account.role === "admin" ? "admin" : "user"} className="field">
              <option value="user">Data entry</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="active" defaultChecked={account.active} className="size-4 accent-primary" />
            Active — inactive accounts cannot sign in
          </label>
          <div className="grid gap-2">
            <Label htmlFor={`user-password-${account.id}`}>Reset password</Label>
            <Input
              id={`user-password-${account.id}`}
              name="newPassword"
              type="password"
              autoComplete="new-password"
              className="h-11"
              placeholder="Leave blank to keep the current password"
            />
          </div>
        </ConfirmSaveForm>
      </DialogContent>
    </Dialog>
  );
}

function validateHead(formData: FormData): FieldErrors {
  const errors: FieldErrors = {};
  const name = requiredText(String(formData.get("name") ?? ""), "Enter a head name.");
  if (name) errors.name = name;
  const budget = moneyFieldError(String(formData.get("budget") ?? ""), true);
  if (budget) errors.budget = budget;
  return errors;
}

function validateSubhead(formData: FormData): FieldErrors {
  const errors: FieldErrors = {};
  const name = requiredText(String(formData.get("name") ?? ""), "Enter a subhead name.");
  if (name) errors.name = name;
  return errors;
}

function validateDonor(formData: FormData): FieldErrors {
  const errors: FieldErrors = {};
  const name = requiredText(String(formData.get("name") ?? ""), "Enter the donor's name.");
  if (name) errors.name = name;
  const pledged = moneyFieldError(String(formData.get("pledged") ?? ""), true);
  if (pledged) errors.pledged = pledged;
  const typeId = String(formData.get("donorTypeId") ?? "");
  if (!typeId) errors.donorTypeId = "Choose a donor type.";
  const email = String(formData.get("email") ?? "").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email, or leave it blank.";
  return errors;
}

function validateUser(formData: FormData, passwordRequired: boolean): FieldErrors {
  const errors: FieldErrors = {};
  const name = requiredText(String(formData.get("name") ?? ""), "Enter a name.");
  if (name) errors.name = name;
  const username = usernameError(String(formData.get("username") ?? ""));
  if (username) errors.username = username;
  const email = String(formData.get("email") ?? "").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email, or leave it blank.";
  const password = String(formData.get(passwordRequired ? "password" : "newPassword") ?? "");
  if ((passwordRequired || password) && password.length < 8) errors.password = "Password must be at least 8 characters.";
  return errors;
}
