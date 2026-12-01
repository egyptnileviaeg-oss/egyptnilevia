import { Logo } from "@/components/brand/Logo";

/** Sign-in, invitation and 2FA screens: a single centred panel on the grey canvas. */
export default function StaffPublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <Logo variant="full-color" height={96} alt="Egypt Nilevia" priority />
      <div className="mt-8 w-full max-w-md rounded-[6px] border border-grey-200 bg-white p-6 shadow-sm sm:p-8">
        {children}
      </div>
    </main>
  );
}
