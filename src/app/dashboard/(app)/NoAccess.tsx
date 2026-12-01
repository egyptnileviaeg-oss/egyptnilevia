import { EmptyState } from "@/components/ui/States";

/** Shown when a signed-in staff member opens a section their roles do not include. */
export function NoAccess() {
  return (
    <EmptyState
      title="You do not have access to this section"
      description="Ask a Super Administrator or Administrator if you need it for your work."
    />
  );
}
