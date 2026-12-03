
import { NavLink, Link } from "react-router-dom";

const teacherLinks = [
  { label: "Dashboard", path: "/teacher/dashboard", icon: "⌂" },
  { label: "Attendance", path: "/teacher/attendance", icon: "✓" },
  { label: "Students", path: "/teacher/students", icon: "♙" },
  { label: "Courses", path: "/teacher/courses", icon: "▤" },
  { label: "Reports", path: "/teacher/reports", icon: "▥" },
];

const staffLinks = [
  { label: "Dashboard", path: "/staff/dashboard", icon: "⌂" },
  { label: "Dining Check-in", path: "/staff/dining", icon: "✓" },
  { label: "Meal Records", path: "/staff/meals", icon: "▤" },
  { label: "Students", path: "/staff/students", icon: "♙" },
  { label: "Hall Management", path: "/staff/halls", icon: "⌂" },
  { label: "Dining Reports", path: "/staff/reports", icon: "▥" },
];

function DashboardLayout({ role, title, children }) {
  const isTeacher = role === "teacher";
  const links = isTeacher ? teacherLinks : staffLinks;

  const dashboardPath = isTeacher
    ? "/teacher/dashboard"
    : "/staff/dashboard";

  return (
    <div className="min-h-screen bg-slate-100 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-950 text-white flex flex-col">
        <div className="px-6 py-7 border-b border-slate-800">
          <h1 className="text-2xl font-bold tracking-wide">
            Aether
          </h1>

          <p className="text-xs text-slate-400 mt-1">
            {isTeacher ? "Teacher Portal" : "Staff Portal"}
          </p>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          {links.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              end
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-lg
                transition ${
                  isActive
                    ? "bg-blue-600 text-white"
                    : "text-slate-300 hover:bg-slate-800"
                }`
              }
            >
              <span className="text-lg">{link.icon}</span>
              <span>{link.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <Link
            to={dashboardPath}
            className="block text-sm text-slate-400 hover:text-white"
          >
            Back to Dashboard
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        <header className="h-20 bg-white border-b border-slate-200 px-8 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-800">
              {title}
            </h2>

            <p className="text-sm text-slate-500">
              Welcome to Aether
            </p>
          </div>

          <Link
            to="/profile"
            className="flex items-center gap-3 hover:bg-slate-100 p-2 rounded-lg"
          >
            <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
              U
            </div>

            <div className="hidden sm:block">
              <p className="text-sm font-medium text-slate-800">
                User
              </p>

              <p className="text-xs text-slate-500 capitalize">
                {role}
              </p>
            </div>
          </Link>
        </header>

        <main className="p-6 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
