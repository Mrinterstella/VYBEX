/**
 * Explicitly opt the login page out of the admin layout (which requires auth)
 * by using its own layout. The middleware already allows /admin/login unauthenticated.
 */
export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
