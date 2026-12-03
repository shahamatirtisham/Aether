
import { Link } from "react-router-dom";

function Login() {
  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center px-4 py-10">

      {/* Login Card */}
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10">

        {/* Logo */}
        <div className="flex flex-col items-center mb-8">

          <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-200">
            <span className="text-white text-3xl font-bold">
              A
            </span>
          </div>

          <h1 className="text-3xl font-bold text-slate-800 mt-4">
            Aether
          </h1>

          <p className="text-sm text-slate-500 mt-2 text-center">
            Smart Campus Management System
          </p>

        </div>

        {/* Heading */}
        <div className="mb-7">
          <h2 className="text-xl font-semibold text-slate-800">
            Welcome back!
          </h2>

          <p className="text-sm text-slate-500 mt-2">
            Please enter your credentials to access your account.
          </p>
        </div>

        {/* Login Form */}
        <form className="space-y-5">

          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-slate-700 mb-2"
            >
              Email Address
            </label>

            <input
              id="email"
              type="email"
              placeholder="Enter your email"
              autoComplete="email"
              className="w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-slate-700 mb-2"
            >
              Password
            </label>

            <input
              id="password"
              type="password"
              placeholder="Enter your password"
              autoComplete="current-password"
              className="w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* Remember Me */}
          <div className="flex items-center justify-between gap-3 text-sm">

            <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 rounded border-slate-300 accent-blue-600"
              />

              Remember me
            </label>

            <button
              type="button"
              className="text-blue-600 hover:text-blue-700 hover:underline"
            >
              Forgot password?
            </button>

          </div>

          {/* Login Button */}
          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-3 transition duration-200 shadow-sm"
          >
            Login
          </button>

        </form>

        {/* Footer */}
        <div className="mt-8 pt-6 border-t border-slate-100 text-center">

          <p className="text-sm text-slate-500">
            Don't have an account?{" "}

            <button
              type="button"
              className="font-medium text-blue-600 hover:text-blue-700 hover:underline"
            >
              Contact Administrator
            </button>
          </p>

        </div>

      </div>

      {/* Footer Text */}
      <div className="absolute bottom-4 text-center text-xs text-slate-400">
        © 2026 Aether · Smart Campus Management
      </div>

    </div>
  );
}

export default Login;
