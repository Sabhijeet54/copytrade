// app/(auth)/layout.tsx

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-white">
            <span className="bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
              CopyTrade
            </span>
          </h1>
          <p className="text-slate-400 mt-2">Indian Stock Market Copy Trading</p>
        </div>

        {/* Children */}
        {children}

        {/* Footer */}
        <p className="text-center text-slate-500 text-sm mt-8">
          © 2026 CopyTrade. All rights reserved.
        </p>
      </div>
    </div>
  );
}
