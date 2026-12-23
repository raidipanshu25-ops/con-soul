import { ClerkProvider } from "@clerk/nextjs";

export function ClerkScopedProvider({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      publishableKey={
        process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
        "pk_test_Y2xlcmsuY29uLXNvdWwuaW4k"
      }
    >
      {children}
    </ClerkProvider>
  );
}
