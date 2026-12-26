
import { useEffect, useState } from "react";

import SidebarLayout from "@/components/layout/SidebarLayout";
import DashboardLayout from "@/components/layout/DashboardLayout";

import Profile from "@/components/dashboard/Profile";
import AddStudents from "@/components/dashboard/AddStudents";
import StudentInfo from "@/components/dashboard/StudentInfo";
import EditStudents from "@/components/dashboard/EditStudents";
import FaceEnrollment from "@/components/dashboard/FaceEnrollment";
import FaceVerification from "@/components/dashboard/FaceVerification";

function HomePage({
  username = "Username",
  role = "Administrator",
  profileImage = "",
  onLogout,
  searchStudentById,
  enrollStudentFace,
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

      case "student-info":
        return <StudentInfo />;

      case "edit-students":
        return <EditStudents />;

      case "face-enrollment":
        return (
          <FaceEnrollment
            onSearch={searchStudentById}
            onEnroll={enrollStudentFace}
          />
        );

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
    <div className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-col gap-6 p-4 md:flex-row">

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
  );
}

export default HomePage;
