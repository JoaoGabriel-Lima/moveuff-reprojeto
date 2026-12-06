export default function ControlLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="min-h-dvh w-full bg-background-full text-text-primary">{children}</div>;
}
