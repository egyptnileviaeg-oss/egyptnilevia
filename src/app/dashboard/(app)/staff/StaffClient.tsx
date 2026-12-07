"use client";

import { startTransition, useActionState, useState } from "react";
import { Form } from "react-aria-components";
import { Button } from "@/components/ui/Button";
import { Checkbox, CheckboxGroup } from "@/components/ui/Choice";
import { Alert } from "@/components/ui/Feedback";
import { TextField } from "@/components/ui/Field";
import { ConfirmDialog, Drawer } from "@/components/ui/Overlay";
import { addStaffAction, inviteStaffAction, setRolesAction, setSuspendedAction, type ActionState, type AddStaffState } from "../actions";
import { UserPlus } from "lucide-react";

export type RoleOption = { id: string; name: string; description: string };
const idle: ActionState = { status: "idle" };

function Result({ state }: { state: ActionState }) {
  if (state.status === "error") return <Alert tone="error">{state.message}</Alert>;
  if (state.status === "success") {
    return (
      <div role="status">
        <Alert tone="success">{state.message}</Alert>
      </div>
    );
  }
  return null;
}

function RoleChoices({ roles, defaultValue }: { roles: RoleOption[]; defaultValue?: string[] }) {
  return (
    <CheckboxGroup name="roleIds" label="Roles" defaultValue={defaultValue} isRequired>
      {roles.map((r) => (
        <Checkbox key={r.id} value={r.id}>
          <span>
            <span className="font-medium text-charcoal-900">{r.name}</span>
            <span className="block text-sm text-grey-500">{r.description}</span>
          </span>
        </Checkbox>
      ))}
    </CheckboxGroup>
  );
}

export function InviteForm({ roles }: { roles: RoleOption[] }) {
  const [state, action, pending] = useActionState(inviteStaffAction, idle);
  return (
    // A successful invite remounts the form so the fields clear; on error the typed values stay.
    <Form
      key={state.status === "success" ? state.message : "invite"}
      action={action}
      className="flex flex-col gap-5"
    >
      <Result state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="email" type="email" label="Work email" isRequired />
        <TextField name="name" label="Name" description="Optional; they can change it." />
      </div>
      <RoleChoices roles={roles} />
      <p className="text-sm text-grey-500">
        The invitation link is valid for 72 hours and works once. New staff must set up two-factor
        authentication.
      </p>
      <Button type="submit" isPending={pending} className="self-start">
        Send invitation
      </Button>
    </Form>
  );
}

/** "Add new staff" (D-067): name, work email and roles; shows the one-time set-up link to share. */
export function AddStaffButton({ roles }: { roles: RoleOption[] }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<AddStaffState, FormData>(addStaffAction, idle);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <Button onPress={() => setOpen(true)} className="self-start">
        <UserPlus aria-hidden className="size-4" /> Add new staff
      </Button>
      <Drawer isOpen={open} onOpenChange={setOpen} title="Add new staff" closeLabel="Close">
        <Form key={state.status === "success" ? state.link : "add"} action={action} className="flex flex-col gap-5">
          <Result state={state} />
          {state.status === "success" && state.link && (
            <div className="flex flex-col gap-2 rounded-lg border border-grey-200 bg-grey-50 p-3">
              <p className="text-sm font-medium text-charcoal-900">One-time set-up link</p>
              <code className="text-xs break-all text-grey-700">{state.link}</code>
              <Button
                variant="secondary"
                size="sm"
                className="self-start"
                onPress={() => {
                  void navigator.clipboard?.writeText(state.link!).then(() => setCopied(true));
                }}
              >
                {copied ? "Copied" : "Copy link"}
              </Button>
            </div>
          )}
          <TextField name="name" label="Full name" isRequired />
          <TextField name="email" type="email" label="Work email" isRequired />
          <RoleChoices roles={roles} />
          <p className="text-sm text-grey-500">
            Roles decide which dashboard sections the person can open and change; edit what each role allows under
            Staff → Roles. The person sets their own password and two-step sign-in from the link, which works once
            within 72 hours. You can change their roles or suspend their access from the staff list at any time.
          </p>
          <Button type="submit" isPending={pending} className="self-start">
            Add staff member
          </Button>
        </Form>
      </Drawer>
    </>
  );
}

export function StaffRowActions({
  member,
  roles,
  canEditRoles,
  canSuspend,
}: {
  member: { id: string; name: string; status: string; roleIds: string[] };
  roles: RoleOption[];
  canEditRoles: boolean;
  canSuspend: boolean;
}) {
  const [rolesOpen, setRolesOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [rolesState, rolesAction, rolesPending] = useActionState(setRolesAction, idle);
  const [suspendState, suspendAction] = useActionState(setSuspendedAction, idle);
  const suspended = member.status === "SUSPENDED";
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2">
        {canEditRoles && (
          <Button variant="secondary" size="sm" onPress={() => setRolesOpen(true)}>
            Edit roles
          </Button>
        )}
        {canSuspend && (
          <Button variant={suspended ? "secondary" : "ghost"} size="sm" onPress={() => setConfirmOpen(true)}>
            {suspended ? "Reactivate" : "Suspend"}
          </Button>
        )}
      </div>
      {suspendState.status === "error" && <p className="text-sm text-danger-600">{suspendState.message}</p>}
      <Drawer
        isOpen={rolesOpen}
        onOpenChange={setRolesOpen}
        title={`Roles for ${member.name}`}
        closeLabel="Close"
      >
        <Form action={rolesAction} className="flex flex-col gap-5">
          <Result state={rolesState} />
          <input type="hidden" name="userId" value={member.id} />
          <RoleChoices
            roles={roles}
            defaultValue={member.roleIds.filter((id) => roles.some((r) => r.id === id))}
          />
          <Button type="submit" isPending={rolesPending} className="self-start">
            Save roles
          </Button>
        </Form>
      </Drawer>
      <ConfirmDialog
        isOpen={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={suspended ? `Reactivate ${member.name}?` : `Suspend ${member.name}?`}
        message={
          suspended
            ? "They will be able to sign in again with their password and authenticator app."
            : "They are signed out everywhere at once and cannot sign in until reactivated. Their history is kept."
        }
        confirmLabel={suspended ? "Reactivate" : "Suspend"}
        cancelLabel="Cancel"
        closeLabel="Close"
        destructive={!suspended}
        onConfirm={async () => {
          const data = new FormData();
          data.set("userId", member.id);
          data.set("suspend", suspended ? "0" : "1");
          startTransition(() => suspendAction(data));
        }}
      />
    </div>
  );
}
