
import React, { useEffect, useState } from "react";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";

import {
  UserRound,
  UserPlus,
  UserPen,
  ScanFace,
  Scan,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
} from "lucide-react";

// --------------------------------------------------
// Navigation modules
// --------------------------------------------------

const modules = [
  {
    id: "add-students",
    label: "Add Students",
    icon: UserPlus,
  },
  {
    id: "edit-students",
    label: "Edit Students",
    icon: UserPen,
  },
  {
    id: "face-enrollment",
    label: "Face Enrollment",
    icon: ScanFace,
  },
  {
    id: "verify-students",
    label: "Verify Students",
    icon: Scan,
  },
];

// --------------------------------------------------
// Sidebar component
// --------------------------------------------------

function Sidebar({
  username,
  role,
  profileImage,
  activeModule,
  onModuleChange,
  onLogout,
  mobileOpen,
  onClose,
}) {
  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={onClose}
        />
      )}

      <Card
        className={`
          fixed inset-y-4 left-4 z-50
          flex w-[260px] flex-col overflow-hidden
          rounded-2xl border-border
          transition-transform duration-300
          md:static md:inset-auto md:z-auto
          md:translate-x-0
          ${
            mobileOpen
              ? "translate-x-0"
              : "-translate-x-[calc(100%+1rem)] md:translate-x-0"
          }
        `}
      >
        {/* Profile section */}
        <div className="p-5">
          <div className="flex items-center gap-3">
            <Avatar className="size-11">
              <AvatarImage
                src={profileImage}
                alt={username}
              />
              <AvatarFallback>
                <UserRound className="size-5" />
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {username}
              </p>

              <p className="truncate text-xs text-muted-foreground">
                {role}
              </p>
            </div>

            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={onClose}
              aria-label="Close navigation"
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        <Separator />

        {/* Navigation */}
        <nav className="flex-1 space-y-2 overflow-y-auto p-3">
          {modules.map((module) => {
            const Icon = module.icon;
            const isActive = activeModule === module.id;

            return (
              <Button
                key={module.id}
                variant={isActive ? "secondary" : "ghost"}
                className={`
                  h-11 w-full justify-start gap-3
                  ${
                    isActive
                      ? "bg-primary/10 text-primary hover:bg-primary/15"
                      : "text-muted-foreground"
                  }
                `}
                onClick={() => {
                  onModuleChange(module.id);
                  onClose();
                }}
              >
                <Icon className="size-4 shrink-0" />

                <span className="truncate">
                  {module.label}
                </span>
              </Button>
            );
          })}
        </nav>

        <Separator />

        {/* Sidebar footer */}
        <div className="p-3">
          <p className="text-center text-xs text-muted-foreground">
            Student Management System
          </p>
        </div>
      </Card>
    </>
  );
}

// --------------------------------------------------
// Welcome page
// --------------------------------------------------

function WelcomeContent({ username, role, profileImage }) {
  return (
    <div className="flex flex-col items-center justify-center gap-6 text-center sm:flex-row sm:text-left">
      <Avatar className="size-28 border-4 border-background shadow-sm">
        <AvatarImage
          src={profileImage}
          alt={username}
        />

        <AvatarFallback>
          <UserRound className="size-14 text-muted-foreground" />
        </AvatarFallback>
      </Avatar>

      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Welcome, {username}
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Welcome to your student management dashboard.
          </p>
        </div>

        <div className="space-y-2 text-sm">
          <p>
            <span className="font-medium">Username:</span>{" "}
            <span className="text-muted-foreground">
              {username}
            </span>
          </p>

          <p>
            <span className="font-medium">Role:</span>{" "}
            <span className="text-muted-foreground">
              {role}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

// --------------------------------------------------
// Placeholder for future modules
// --------------------------------------------------

function ModulePlaceholder({ moduleId }) {
  const module = modules.find((item) => item.id === moduleId);

  if (!module) return null;

  const Icon = module.icon;

  return (
    <div className="flex min-h-[300px] flex-col items-center justify-center gap-4 text-center">
      <div className="flex size-16 items-center justify-center rounded-full bg-primary/10">
        <Icon className="size-8 text-primary" />
      </div>

      <div className="space-y-2">
        <h2 className="text-xl font-semibold">
          {module.label}
        </h2>

        <p className="max-w-sm text-sm text-muted-foreground">
          This module is not implemented yet. You can add
          its functionality here later.
        </p>
      </div>
    </div>
  );
}

// --------------------------------------------------
// Main HomePage component
// --------------------------------------------------

function HomePage({
  username = "Username",
  role = "Administrator",
  profileImage = "",
  onLogout,
}) {
  const [activeModule, setActiveModule] = useState(null);
  const [isDark, setIsDark] = useState(() => {
    if (typeof document === "undefined") return false;

    return document.documentElement.classList.contains("dark");
  });

  const [mobileOpen, setMobileOpen] = useState(false);

  // Apply the theme using your existing CSS variables
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  // Handle logout
  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    }
  };

  // Render the selected module
  const renderContent = () => {
    if (!activeModule) {
      return (
        <WelcomeContent
          username={username}
          role={role}
          profileImage={profileImage}
        />
      );
    }

    return <ModulePlaceholder moduleId={activeModule} />;
  };

  return (
    <div className="min-h-screen bg-background p-4 text-foreground sm:p-6">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1600px] gap-4 sm:min-h-[calc(100vh-3rem)]">

        {/* Left navigation card */}
        <Sidebar
          username={username}
          role={role}
          profileImage={profileImage}
          activeModule={activeModule}
          onModuleChange={setActiveModule}
          onLogout={handleLogout}
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
        />

        {/* Right content card */}
        <Card className="flex min-w-0 flex-1 flex-col rounded-2xl">

          {/* Content header */}
          <div className="flex items-center justify-between p-4 sm:p-6">

            {/* Mobile navigation button */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="size-5" />
            </Button>

            {/* Theme toggle */}
            <div className="ml-auto flex items-center gap-2">
              <Sun className="size-4 text-muted-foreground" />

              <Switch
                checked={isDark}
                onCheckedChange={setIsDark}
                aria-label="Toggle dark mode"
              />

              <Moon className="size-4 text-muted-foreground" />
            </div>
          </div>

          <Separator />

          {/* Main content area */}
          <CardContent className="flex flex-1 flex-col p-5 sm:p-8">
            <div className="flex flex-1 items-center justify-center">
              <div className="w-full">
                {renderContent()}
              </div>
            </div>

            {/* Logout button */}
            <div className="mt-8 flex justify-end">
              <Button
                variant="destructive"
                onClick={handleLogout}
                className="gap-2"
              >
                <LogOut className="size-4" />
                Logout
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default HomePage;
