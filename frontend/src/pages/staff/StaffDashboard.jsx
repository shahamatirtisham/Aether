
import { Link } from "react-router-dom";
import DashboardLayout from "../../components/layouts/DashboardLayout";

const stats = [
  {
    title: "Eligible Students",
    value: "350",
    description: "Students with dining access",
    color: "bg-blue-100 text-blue-700",
  },
  {
    title: "Meals Served",
    value: "275",
    description: "Students served today",
    color: "bg-green-100 text-green-700",
  },
  {
    title: "Remaining Students",
    value: "75",
    description: "Students yet to collect meals",
    color: "bg-orange-100 text-orange-700",
  },
];

function StaffDashboard() {
  return (
    <DashboardLayout
      role="staff"
      title="Staff Dashboard"
    >
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-800">
          Dining Overview
        </h1>

        <p className="text-slate-500 mt-2">
          Monitor dining activity and student access.
        </p>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {stats.map((stat) => (
          <div
            key={stat.title}
            className="bg-white rounded-xl p-6 shadow-sm border border-slate-200"
          >
            <p className="text-sm text-slate-500">
              {stat.title}
            </p>

            <h2 className="text-3xl font-bold text-slate-800 mt-3">
              {stat.value}
            </h2>

            <p className="text-xs text-slate-400 mt-2">
              {stat.description}
            </p>
          </div>
        ))}
      </div>

      {/* Dining Information */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
          <h2 className="text-lg font-semibold text-slate-800 mb-4">
            Today's Meal Summary
          </h2>

          <div className="space-y-4">
            <div className="flex justify-between border-b pb-4">
              <div>
                <p className="font-medium text-slate-700">
                  Breakfast
                </p>
                <p className="text-sm text-slate-500">
                  7:00 AM – 9:00 AM
                </p>
              </div>

              <span className="text-sm text-slate-600">
                90 / 100 served
              </span>
            </div>

            <div className="flex justify-between border-b pb-4">
              <div>
                <p className="font-medium text-slate-700">
                  Lunch
                </p>
                <p className="text-sm text-slate-500">
                  12:00 PM – 2:00 PM
                </p>
              </div>

              <span className="text-sm text-slate-600">
                185 / 250 served
              </span>
            </div>

            <div className="flex justify-between">
              <div>
                <p className="font-medium text-slate-700">
                  Dinner
                </p>
                <p className="text-sm text-slate-500">
                  7:00 PM – 9:00 PM
                </p>
              </div>

              <span className="text-sm text-slate-600">
                Not started
              </span>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
          <h2 className="text-lg font-semibold text-slate-800 mb-4">
            Quick Actions
          </h2>

          <div className="space-y-3">
            <Link
              to="/staff/dining"
              className="block bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-lg transition"
            >
              <p className="font-semibold">Dining Check-in</p>
              <p className="text-sm text-blue-100 mt-1">
                Validate student dining access
              </p>
            </Link>

            <Link
              to="/staff/meals"
              className="block bg-slate-100 hover:bg-slate-200 text-slate-800 p-4 rounded-lg transition"
            >
              <p className="font-semibold">Meal Records</p>
              <p className="text-sm text-slate-500 mt-1">
                View today's meal collection
              </p>
            </Link>

            <Link
              to="/staff/students"
              className="block bg-slate-100 hover:bg-slate-200 text-slate-800 p-4 rounded-lg transition"
            >
              <p className="font-semibold">Student Management</p>
              <p className="text-sm text-slate-500 mt-1">
                View residential student information
              </p>
            </Link>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}

export default StaffDashboard;
