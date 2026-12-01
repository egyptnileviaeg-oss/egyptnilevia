"use client";

import { startTransition, useActionState, useState } from "react";
import { Form } from "react-aria-components";
import { Button } from "@/components/ui/Button";
import { Checkbox, CheckboxGroup } from "@/components/ui/Choice";
import { Alert } from "@/components/ui/Feedback";
import { TextField } from "@/components/ui/Field";
import { ConfirmDialog, Drawer } from "@/components/ui/Overlay";
import { inviteStaffAction, setRolesAction, setSuspendedAction, type ActionState } from "../actions";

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
