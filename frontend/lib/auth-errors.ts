export function getNextAuthErrorMessage(errorParam: string | null): string {
  if (!errorParam) return "";
  switch (errorParam) {
    case "OAuthCallback":
    case "OAuthSignin":
      return "Google sign-in could not be completed. Please try again.";
    case "OAuthAccountNotLinked":
      return "An account already exists with this email using a different sign-in method.";
    case "AccessDenied":
      return "Access was denied during sign-in. Please try again.";
    case "Configuration":
      return "Temporary authentication server configuration issue. Please try again.";
    default:
      return "Unable to sign in. Please verify your credentials and try again.";
  }
}
