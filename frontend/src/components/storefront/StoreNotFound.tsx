import Link from "next/link";

export function StoreNotFound({ host, what = "store", backHref }: { host: string; what?: string; backHref?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <h1 className="text-2xl font-bold text-slate-900">{what === "store" ? "Store Not Found" : `${what} not found`}</h1>
      <p className="mt-2 text-sm text-slate-500">
        {what === "store" ? (
          <>
            No active Zellpro store matches <span className="font-mono">{decodeURIComponent(host)}</span>.
          </>
        ) : (
          "It may have been removed or renamed."
        )}
      </p>
      {backHref && (
        <Link href={backHref} className="mt-5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
          Back to the store
        </Link>
      )}
    </div>
  );
}
