
import { UserRound, Sun, Moon, LogOut } from "lucide-react";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";

import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { Separator } from "@/components/ui/separator";

function Profile({
  user,
  isDark,
  onThemeChange,
  onLogout,
}) {
  return (
    <div className="flex min-h-[calc(100vh-180px)] flex-col">

      {/* Theme Toggle */}
      <div className="mt-auto flex justify-end">
        <Toggle
          variant="outline"
          size="lg"
          pressed={isDark}
          onPressedChange={onThemeChange}
          aria-label="Toggle dark mode"
          className="gap-2"
        >
          {isDark ? (
            <>
            <Sun className="size-4" />
            Light
            </>
          ) : (
            <>
            <Moon className="size-4" />
            Dark
            </>
          )}
        </Toggle>
      </div>

      {/* Profile Information */}
      <div className="flex flex-1 items-start justify-start py-4">
        <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">

          <Avatar className="size-28 border-4 border-background shadow-sm">
            <AvatarImage
              src={user.profileImage}
              alt={user.username}
            />

            <AvatarFallback>
              <UserRound className="size-14 text-muted-foreground" />
            </AvatarFallback>
          </Avatar>

          <div className="space-y-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Welcome, {user.username}
              </h1>

              <p className="mt-2 text-sm text-muted-foreground">
                Welcome to your dashboard.
              </p>
            </div>

            <Separator />

            <div className="space-y-2 text-sm">
              <p>
                <span className="font-medium">Username:</span>{" "}
                <span className="text-muted-foreground">
                  {user.username}
                </span>
              </p>

              <p>
                <span className="font-medium">Role:</span>{" "}
                <span className="text-muted-foreground">
                  {user.role}
                </span>
              </p>
            </div>
          </div>

        </div>
      </div>

      {/* Logout */}
      <div className="flex justify-end">
        <Button
          variant="destructive"
          size="lg"
          onClick={onLogout}
          className="gap-2"
        >
          <LogOut className="size-4" />
          Logout
        </Button>
      </div>

    </div>
  );
}

export default Profile;
