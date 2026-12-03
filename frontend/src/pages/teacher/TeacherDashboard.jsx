
import { Link } from "react-router-dom";
import DashboardLayout from "../../components/layouts/DashboardLayout";

const stats = [
  {
    title: "Total Students",
    value: "240",
    description: "Students in assigned classes",
    color: "bg-blue-100 text-blue-700",
  },
  {
    title: "Present Today",
    value: "218",
    description: "Students marked present",
    color: "bg-green-100 text-green-700",
  },
  {
    title: "Absent Today",
    value: "22",
    description: "Students marked absent",
    color: "bg-red-100 text-red-700",
  },
];

function TeacherDashboard() {
  return (
    <DashboardLayout
      role="teacher"
      title="Teacher Dashboard"
    >
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-800">
          Good morning, Teacher!
        </h1>

        <p className="text-slate-500 mt-2">
          Here is your classroom overview for today.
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

      {/* Main Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
          <h2 className="text-lg font-semibold text-slate-800 mb-4">
            Today's Classes
          </h2>

          <div className="space-y-4">
            <div className="flex justify-between items-center border-b pb-4">
              <div>
                <p className="font-medium text-slate-700">
                  Introduction to Programming
                </p>
                <p className="text-sm text-slate-500">
                  9:00 AM – 10:30 AM
                </p>
              </div>

              <span className="text-sm bg-green-100 text-green-700 px-3 py-1 rounded-full">
                Completed
              </span>
            </div>

            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium text-slate-700">
                  Data Structures
                </p>
                <p className="text-sm text-slate-500">
                  11:00 AM – 12:30 PM
                </p>
              </div>

              <span className="text-sm bg-blue-100 text-blue-700 px-3 py-1 rounded-full">
                Upcoming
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
              to="/teacher/attendance"
              className="block bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-lg transition"
            >
              <p className="font-semibold">Take Attendance</p>
              <p className="text-sm text-blue-100 mt-1">
                Record attendance for your classes
              </p>
            </Link>

            <Link
              to="/teacher/students"
              className="block bg-slate-100 hover:bg-slate-200 text-slate-800 p-4 rounded-lg transition"
            >
              <p className="font-semibold">Manage Students</p>
              <p className="text-sm text-slate-500 mt-1">
                View your student records
              </p>
            </Link>

            <Link
              to="/teacher/reports"
              className="block bg-slate-100 hover:bg-slate-200 text-slate-800 p-4 rounded-lg transition"
            >
              <p className="font-semibold">View Reports</p>
              <p className="text-sm text-slate-500 mt-1">
                Review attendance summaries
              </p>
            </Link>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}

export default TeacherDashboard;
