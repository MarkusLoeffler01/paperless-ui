import Container from "@mui/material/Container";
import { redirect } from "next/navigation";
import { AppDashboard } from "@/components/app/AppDashboard";
import { getServerSession } from "@/lib/session";

export default async function AppPage() {
  const session = await getServerSession();

  if (!session) {
    redirect("/sign-in");
  }

  return (
    <Container maxWidth="md" sx={{ px: { xs: 2, sm: 3 }, py: { xs: 3, sm: 5 } }}>
      <AppDashboard
        user={{
          email: session.user.email,
          name: session.user.name
        }}
      />
    </Container>
  );
}
