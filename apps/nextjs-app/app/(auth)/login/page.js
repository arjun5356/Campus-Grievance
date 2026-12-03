import { LoginView } from "@/react/views/auth/login-view";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }) {
  const params = await searchParams;
  return <LoginView next={params.next} notice={params.message} />;
}
