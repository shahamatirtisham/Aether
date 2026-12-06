
import React, { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";

import { Eye, EyeOff } from "lucide-react";
import { motion } from "framer-motion";

function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = (e) => {
    e.preventDefault();

    setError("");

    // Example validation only
    if (username !== "admin" || password !== "123456") {
      setError("Invalid username or password.");
      return;
    }

    console.log("Login successful");

    // Add your authentication API here
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8 font-sans">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-sm"
      >
        <Card className="w-full">

          {/* Header */}
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-semibold tracking-tight">
              Welcome Back
            </CardTitle>

            <CardDescription>
              Please enter your login credentials.
            </CardDescription>
          </CardHeader>

          {/* Login Form */}
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-5">

              {/* Username */}
              <div className="space-y-2">
                <Label htmlFor="username">
                  Username
                </Label>

                <Input
                  id="username"
                  type="text"
                  placeholder="Enter your username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError("");
                  }}
                  autoComplete="username"
                  required
                />
              </div>

              {/* Password */}
              <div className="space-y-2">
                <Label htmlFor="password">
                  Password
                </Label>

                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError("");
                    }}
                    autoComplete="current-password"
                    className="pr-10"
                    required
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword((prev) => !prev)
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Error Message */}
              {error && (
                <p
                  role="alert"
                  className="text-sm font-medium text-destructive"
                >
                  {error}
                </p>
              )}

              {/* Login Button */}
              <Button type="submit" className="w-full">
                Login
              </Button>
            </form>
          </CardContent>

          {/* Footer */}
          <CardFooter className="flex flex-col gap-1 text-center text-sm text-muted-foreground">
            <p>Forgot password?</p>

            <p>
              Contact your{" "}
              <a
                href=""
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                administrator
              </a>
            </p>
          </CardFooter>

        </Card>
      </motion.div>
    </div>
  );
}

export default LoginPage;
