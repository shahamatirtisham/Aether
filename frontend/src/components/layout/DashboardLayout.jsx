
import {
  Card,
  CardContent,
} from "@/components/ui/card";

function DashboardLayout({ children }) {
  return (
    <Card className="flex min-w-0 flex-1 flex-col rounded-2xl">
      <CardContent className="flex flex-col p-5 sm:p-8">
        {children}
      </CardContent>
    </Card>
  );
}

export default DashboardLayout;
