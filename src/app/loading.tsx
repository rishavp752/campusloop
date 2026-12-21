export default function Loading() {
  return (
    <div className="max-w-5xl mx-auto px-6 md:px-10 py-8 md:py-10 animate-pulse">
      <div className="flex flex-col gap-3 mb-8">
        <div className="h-3 w-28 rounded-full bg-border/60" />
        <div className="h-9 w-64 max-w-full rounded-xl bg-border/70" />
        <div className="h-4 w-96 max-w-full rounded-lg bg-border/45" />
      </div>

      <div className="hairline-b mb-7" />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="rounded-2xl hairline bg-surface-elevated/70 p-5 flex flex-col gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-border/60 shrink-0" />
              <div className="flex-1 flex flex-col gap-2">
                <div className="h-3.5 w-3/5 rounded-md bg-border/70" />
                <div className="h-2.5 w-2/5 rounded-md bg-border/45" />
              </div>
            </div>
            <div className="h-3 w-full rounded-md bg-border/45 mt-1" />
            <div className="h-3 w-4/5 rounded-md bg-border/45" />
            <div className="flex items-center gap-2 pt-2">
              <div className="h-6 w-16 rounded-lg bg-border/50" />
              <div className="h-6 w-20 rounded-lg bg-border/40" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
