
import { useEffect, useState } from "react";

import { Card } from "@/components/ui/card";

import SidebarLayout from "@/components/layout/SidebarLayout";
import DashboardLayout from "@/components/layout/DashboardLayout";

import Profile from "@/components/dashboard/Profile";
import AddStudents from "@/components/dashboard/AddStudents";
import EditStudents from "@/components/dashboard/EditStudents";
import FaceEnrollment from "@/components/dashboard/FaceEnrollment";
import FaceVerification from "@/components/dashboard/FaceVerification";

function HomePage({
  username = "Username",
  role = "Administrator",
  profileImage = "",
  onLogout,
}) {
  // Profile is the default page
  const [activeModule, setActiveModule] = useState("profile");

  const [isDark, setIsDark] = useState(() => {
    if (typeof document === "undefined") return false;

    return document.documentElement.classList.contains("dark");
  });

  const user = {
    username,
    role,
    profileImage,
  };

  // Apply the selected theme
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  // Select the page to display
  const renderContent = () => {
    switch (activeModule) {
      case "add-students":
        return <AddStudents />;

      case "edit-students":
        return <EditStudents />;

      case "face-enrollment":
        return <FaceEnrollment />;

      case "face-verification":
        return <FaceVerification />;

      default:
        return (
          <Profile
            user={user}
            isDark={isDark}
            onThemeChange={setIsDark}
            onLogout={onLogout}
          />
        );
    }
  };

  return (
    <Card className="h-dvh overflow-hidden rounded-none border-0 bg-background p-4 text-foreground shadow-none sm:p-6">
      <div className="mx-auto flex h-full min-h-0 w-full max-w-[1600px] flex-col gap-6 md:flex-row">

        {/* Left navigation */}
        <SidebarLayout
          user={user}
          activeModule={activeModule}
          onModuleChange={setActiveModule}
          onProfileClick={() => setActiveModule("profile")}
        />

        {/* Right dashboard content */}
        <DashboardLayout>
          {renderContent()}
        </DashboardLayout>

      </div>
    </Card>
  );
}

export default HomePage;
